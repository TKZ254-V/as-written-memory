#!/usr/bin/env node
/**
 * 《如是我闻》器官账本压力测试（0.1.4）：
 *   1. 50,000 行活跃账本（含 200 条损坏行）：状态读取冷 / 热耗时、200 次轮询缓存命中、
 *      单次日终归档耗时与零丢行完整性；
 *   2. 连续 30 天日终：跨日累计次数、压缩后门控保持、每天归档行数对账；
 *   3. 重复信号风暴（200 次同 runId）+ 同 runId 追加合并归档。
 *
 * 全部在临时目录运行，不碰真实账本；仅打印与断言性能 / 稳定性指标。
 */
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createOrganLedger, LEDGER_DAILY_DIR, LEDGER_FILE } from '../lib/index.js'
import { createOrganStatusReader } from '../lib/organ-remote.js'

let passed = 0
let failed = 0
function check(name, cond, detail = '') {
	if (cond) {
		passed += 1
		console.log(`  ok   ${name}${detail ? ` — ${detail}` : ''}`)
	} else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}
const dirs = []
function makeDir(prefix) {
	const dir = mkdtempSync(join(tmpdir(), prefix))
	dirs.push(dir)
	return dir
}
const READER = { version: '0.1.4', slot: 'ear-mouth' }
const startedAll = Date.now()

// ---------- 1. 50,000 行大账本 ----------
{
	console.log('\n[1] 50,000 行活跃账本（含 200 条损坏行）：读取、轮询缓存、日终归档')
	const dir = makeDir('ru-shi-stress-big-')
	const BASE = Date.parse('2026-12-26T00:00:00.000Z')
	const VALID = 50000
	const lines = []
	let broken = 0
	for (let i = 0; i < VALID; i += 1) {
		lines.push(JSON.stringify({ version: 1, at: new Date(BASE + i * 1000).toISOString(), kind: 'schedule-received', event: i % 2 === 0 ? 'wake' : 'reminder', time: '08:00' }))
		if (i % 250 === 125) {
			lines.push(`<<broken-row-${i}>>`)
			broken += 1
		}
	}
	const ledgerFile = join(dir, LEDGER_FILE)
	writeFileSync(ledgerFile, `${lines.join('\n')}\n`, 'utf8')
	const sizeMB = (statSync(ledgerFile).size / 1024 / 1024).toFixed(2)
	const ledger = createOrganLedger(dir, { now: () => Date.parse('2026-12-26T23:55:00+08:00') })
	const reader = createOrganStatusReader({ ledger, ...READER, isRegistered: () => true })

	let t0 = performance.now()
	const cold = await reader()
	const coldMs = performance.now() - t0
	t0 = performance.now()
	for (let i = 0; i < 200; i += 1) await reader()
	const cached200Ms = performance.now() - t0
	t0 = performance.now()
	const single = await reader()
	const cached1Ms = performance.now() - t0
	check('50k 行账本冷读状态正确', cold.activeRecords === VALID + broken && cold.dailyCloseCount === 0 && cold.gate === 'active' && cold.lastConnection.state === 'connected', `size=${sizeMB}MB active=${cold.activeRecords}`)
	check('冷读耗时 < 3000ms', coldMs < 3000, `cold=${coldMs.toFixed(1)}ms`)
	check('缓存命中：单次热读 < 30ms', cached1Ms < 30, `hot=${cached1Ms.toFixed(3)}ms`)
	check('缓存命中：200 次轮询总耗时 < 1000ms', cached200Ms < 1000, `200次=${cached200Ms.toFixed(1)}ms (冷读的 ${(cached200Ms / coldMs).toFixed(2)} 倍)`)

	t0 = performance.now()
	const result = ledger.closeWindow({ day: '2026-12-26', runId: 'stress-big', window: { start: '2026-12-26T00:00:00.000Z', end: '2026-12-26T05:59:59.000Z' } })
	const closeMs = performance.now() - t0
	const expectedFlushed = 21600
	check('6 小时窗口落盘 21,600 条，其余与损坏行保留', result.flushedRecords === expectedFlushed && result.keptRecords === VALID - expectedFlushed + broken && result.archiveFiles === 1, `flushed=${result.flushedRecords} kept=${result.keptRecords}`)
	check('50k 账本单次日终 < 3000ms', closeMs < 3000, `close=${closeMs.toFixed(1)}ms`)
	const archiveFile = join(dir, LEDGER_DAILY_DIR, '2026-12-26-stress-big.jsonl')
	const archivedLines = readFileSync(archiveFile, 'utf8').trim().split(/\r?\n/)
	const archivedOk = archivedLines.length === expectedFlushed && archivedLines.every((line) => { const row = JSON.parse(line); return row.kind === 'schedule-received' && Date.parse(row.at) <= Date.parse('2026-12-26T05:59:59.000Z') })
	check('日终归档行数与窗口边界完全正确', archivedOk, `archiveLines=${archivedLines.length}`)
	const activeRows = ledger.readRows()
	const activeUnparsed = activeRows.filter((row) => row.kind === 'unparsed').length
	const activeValid = activeRows.filter((row) => row.kind !== 'unparsed').length
	const rawActive = readFileSync(ledgerFile, 'utf8')
	check('零丢行：落盘数 + 活跃有效行（含 1 条标记）= 原有效行', result.flushedRecords + activeValid - 1 === VALID && activeValid === VALID - expectedFlushed + 1, `flushed=${result.flushedRecords} activeValid=${activeValid}`)
	check('200 条损坏行原文完整保留（首尾抽查 + 计数）', activeUnparsed === broken && rawActive.includes('<<broken-row-125>>\n') && rawActive.includes(`<<broken-row-49875>>\n`))
	const after = await reader()
	check('归档后状态即时刷新（缓存失效）', after.activeRecords === VALID - expectedFlushed + broken + 1 && after.dailyCloseCount === 1 && after.gate === 'active', `active=${after.activeRecords} count=${after.dailyCloseCount}`)
}

// ---------- 2. 连续 30 天日终 ----------
{
	console.log('\n[2] 连续 30 天日终：跨日累计、门控保持、归档对账')
	const dir = makeDir('ru-shi-stress-30d-')
	let clock = Date.UTC(2026, 10, 1, 15, 55, 0) // 2026-11-01 23:55 +08:00
	const ledger = createOrganLedger(dir, { now: () => clock })
	const reader = createOrganStatusReader({ ledger, ...READER, isRegistered: () => true })
	const DAY = 24 * 60 * 60 * 1000
	const PER_DAY = 100
	let totalAppended = 0
	let totalArchivedRows = 0
	let monotonic = true
	let gateOk = true
	let countOk = true
	let flushedOk = true
	const dayMs = []
	for (let day = 0; day < 30; day += 1) {
		if (day > 0) clock += DAY
		for (let i = 0; i < PER_DAY; i += 1) ledger.append('schedule-received', { event: 'wake', time: '08:00' })
		totalAppended += PER_DAY
		if (day === 10) {
			ledger.append('schedule-received', { event: 'sleep', time: '23:00' })
			ledger.append('schedule-paused', { event: 'sleep' })
			totalAppended += 2
		}
		if (day === 20) {
			ledger.append('schedule-received', { event: 'wake', time: '08:00' })
			ledger.append('schedule-resumed', { event: 'wake' })
			totalAppended += 2
		}
		const dateKey = new Date(clock + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
		const startMs = clock - DAY
		const t0 = performance.now()
		const result = ledger.closeWindow({ day: dateKey, runId: `rofm-day-${day}`, window: { start: new Date(startMs).toISOString(), end: new Date(clock).toISOString() } })
		dayMs.push(performance.now() - t0)
		// 每天窗口内应落盘：前一天标记（day>0）+ 当天新增行
		const todayAdded = day === 10 || day === 20 ? PER_DAY + 2 : PER_DAY
		const expected = day === 0 ? todayAdded : todayAdded + 1
		if (result.flushedRecords !== expected) flushedOk = false
		totalArchivedRows += result.flushedRecords
		const status = await reader()
		if (status.dailyCloseCount !== day + 1) countOk = false
		if (day >= 11 && day < 20 && status.gate !== 'paused') gateOk = false
		if ((day < 10 || day >= 20) && day !== 0 && status.gate !== 'active') gateOk = false
		if (status.dailyCloseCount < 1) monotonic = false
	}
	const dailyDir = join(dir, LEDGER_DAILY_DIR)
	const dailyFiles = readFileSync(join(dailyDir, `${new Date(clock + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)}-rofm-day-29.jsonl`), 'utf8').trim().split(/\r?\n/).length
	check('30 天窗口落盘条数全部正确', flushedOk, `totalArchived=${totalArchivedRows}`)
	check('累计日终次数逐日递增到 30（不再恒为 1）', countOk)
	check('第 10 天休息暂停后，后续 10 天压缩归档仍保持 paused；第 20 天醒来后恢复 active', gateOk)
	check('归档行数对账：总归档行 = 总新增行 + 29 个跨日标记', totalArchivedRows === totalAppended + 29, `archived=${totalArchivedRows} appended=${totalAppended} lastFile=${dailyFiles}`)
	check('30 次日终平均耗时 < 50ms', Math.max(...dayMs) < 50, `avg=${(dayMs.reduce((a, b) => a + b, 0) / dayMs.length).toFixed(2)}ms max=${Math.max(...dayMs).toFixed(2)}ms`)
	const finalRows = ledger.readRows()
	check('30 天后活跃账本只剩 1 条 daily-closed 标记且带累计次数 30', finalRows.length === 1 && finalRows[0].kind === 'daily-closed' && finalRows[0].dailyCloseCount === 30, JSON.stringify(finalRows))
}

// ---------- 3. 重复信号风暴 ----------
{
	console.log('\n[3] 重复信号风暴：200 次同 runId 幂等 + 同 runId 追加合并归档')
	const dir = makeDir('ru-shi-stress-dup-')
	const clock = Date.parse('2026-12-26T23:55:00+08:00')
	const ledger = createOrganLedger(dir, { now: () => clock })
	const reader = createOrganStatusReader({ ledger, ...READER, isRegistered: () => true })
	const BATCH = 5000
	const base = Date.parse('2026-12-26T12:00:00.000Z')
	const batchLines = []
	for (let i = 0; i < BATCH; i += 1) batchLines.push(JSON.stringify({ version: 1, at: new Date(base + i).toISOString(), kind: 'schedule-received', event: 'wake' }))
	writeFileSync(join(dir, LEDGER_FILE), `${batchLines.join('\n')}\n`, 'utf8')
	const opts = { day: '2026-12-26', runId: 'storm-run', window: { start: '2026-12-26T12:00:00.000Z', end: '2026-12-26T15:50:00.000Z' } }
	const first = ledger.closeWindow(opts)
	check('首轮落盘 5,000 条', first.flushedRecords === BATCH && first.dailyCloseCount === 1, `flushed=${first.flushedRecords}`)
	const t0 = performance.now()
	let idempotentOk = true
	for (let i = 0; i < 200; i += 1) {
		const r = ledger.closeWindow(opts)
		if (r.flushedRecords !== 0 || r.dailyCloseCount !== 1 || r.archiveFiles !== 0) idempotentOk = false
	}
	const stormMs = performance.now() - t0
	const markers = ledger.readRows().filter((row) => row.kind === 'daily-closed')
	const archiveFile = join(dir, LEDGER_DAILY_DIR, '2026-12-26-storm-run.jsonl')
	const archiveCount = () => readFileSync(archiveFile, 'utf8').trim().split(/\r?\n/).length
	check('200 次重复投递全部幂等：不重复累计、不新增标记、不改归档', idempotentOk && markers.length === 1 && archiveCount() === BATCH, `markers=${markers.length} archive=${archiveCount()}`)
	check('200 次重复投递总耗时 < 1000ms', stormMs < 1000, `200次=${stormMs.toFixed(1)}ms`)

	// 同 runId 区间内又追加 100 条 → 合并进原归档，不覆盖
	const extra = []
	for (let i = 0; i < 100; i += 1) extra.push(JSON.stringify({ version: 1, at: new Date(base + 60000 + i).toISOString(), kind: 'schedule-received', event: 'reminder' }))
	writeFileSync(join(dir, LEDGER_FILE), `${readFileSync(join(dir, LEDGER_FILE), 'utf8')}${extra.join('\n')}\n`, 'utf8')
	const merged = ledger.closeWindow(opts)
	const status = await reader()
	check('同 runId 追加落盘与合并归档：归档 5,100 行且累计 2 次', merged.flushedRecords === 100 && archiveCount() === BATCH + 100 && status.dailyCloseCount === 2 && status.activeRecords === 2, `flushed=${merged.flushedRecords} archive=${archiveCount()} count=${status.dailyCloseCount}`)
}

for (const dir of dirs) {
	try { rmSync(dir, { recursive: true, force: true }) } catch { /* 忽略 */ }
}
console.log(`\n${passed} 项 ok / ${failed} 项 fail（总耗时 ${Date.now() - startedAll}ms）`)
process.exit(failed === 0 ? 0 : 1)