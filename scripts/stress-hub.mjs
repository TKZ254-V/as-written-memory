#!/usr/bin/env node
/**
 * 中枢压力测试（0.9.4）：
 *   1. 7 个器官并行日终收尾（20 轮）：慢器官不按器官数累加总耗时；
 *   2. 卡死 / 同步抛错 / 异步拒绝混合：超时隔离、每个器官都有结果、无未处理拒绝；
 *   3. 异步回调拒绝风暴：500 次 wake × (7 器官 + 5 异步订阅者) 全部接住；
 *   4. 高频登记 / 注销 1500 轮：上下线账本 3000 行仍可读、adminView 不卡；
 *   5. 20 路并发 runDailyClose：所有调用都返回完整 7 项结果。
 *
 * 全部在临时目录运行，不碰真实数据；只打印与断言性能 / 稳定性指标。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHub, HUB_LIFECYCLE_FILE, SLOT_IDS } from '../lib/hub.js'
import { createPaths } from '../lib/paths.js'

const TZ = 'Asia/Shanghai'
const NOW = Date.parse('2026-12-26T22:00:00+08:00')
const roots = []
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
function makeWorld() {
	const root = mkdtempSync(join(tmpdir(), 'rwss-stress-'))
	roots.push(root)
	const paths = createPaths(root, { globalAgents: [] })
	for (const dir of [paths.personaDir, paths.runDir, paths.auditDir, paths.segmentsDir, paths.sharedDir, paths.privateDir]) {
		mkdirSync(dir, { recursive: true })
	}
	return { root, paths }
}
function makeHub(world, logger) {
	return createHub({ paths: world.paths, config: { timeZone: TZ }, logger, now: () => NOW })
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const closePayload = (index) => ({
	day: '2026-12-26',
	runId: `stress-${index}`,
	trigger: 'daily',
	window: { start: '2026-12-25T20:00:00.000Z', end: '2026-12-26T16:00:00.000Z' },
	dates: ['2026-12-25', '2026-12-26'],
})
const silent = { info() {}, warn() {}, error() {} }
const startedAll = Date.now()

// ---------- 1. 7 器官并行日终（20 轮） ----------
{
	console.log('\n[1] 7 个器官并行日终：20 轮')
	const hub = makeHub(makeWorld(), silent)
	const delays = [30, 30, 30, 30, 30, 30, 90] // 顺序执行每轮 ≥ 270ms；并行只受最慢 90ms 约束
	SLOT_IDS.forEach((slot, index) => {
		hub.registerModule({
			slot,
			id: `stress-organ-${index}`,
			name: `压测器官${index}`,
			async onEvent(event, detail) {
				await sleep(delays[index])
				return { flushedRecords: index + 1, keptRecords: 1, archiveFiles: 1, runIdEcho: detail.runId }
			},
		})
	})
	const roundTimes = []
	let allOk = true
	let orderOk = true
	let detailOk = true
	for (let round = 0; round < 20; round += 1) {
		const started = Date.now()
		const report = await hub.runDailyClose({ ...closePayload(round), timeoutMs: 500 })
		roundTimes.push(Date.now() - started)
		if (report.results.length !== 7 || !report.results.every((row, i) => row.ok === true && row.moduleId === `stress-organ-${i}` && row.flushedRecords === i + 1)) allOk = false
		if (report.results.map((row) => row.slot).join(',') !== SLOT_IDS.join(',')) orderOk = false
		if (report.window.end !== '2026-12-26T16:00:00.000Z') detailOk = false
	}
	const maxRound = Math.max(...roundTimes)
	const avgRound = roundTimes.reduce((a, b) => a + b, 0) / roundTimes.length
	check('20 轮 × 7 器官全部成功且结果按登记顺序返回', allOk && orderOk && detailOk)
	check('并行收尾：单轮耗时远小于顺序累加（阈值 < 200ms，顺序 ≥ 270ms）', maxRound < 200, `avg=${avgRound.toFixed(1)}ms max=${maxRound}ms`)
	check('收尾信号携带的窗口不被器官改动', detailOk)
	hub.dispose()
}

// ---------- 2. 卡死 / 异常混合隔离 ----------
{
	console.log('\n[2] 卡死 + 同步抛错 + 异步拒绝 + 正常器官混合：10 轮')
	const warnings = []
	const hub = makeHub(makeWorld(), { info() {}, warn: (m) => warnings.push(String(m)), error() {} })
	let unhandled = 0
	const onUnhandled = () => { unhandled += 1 }
	process.on('unhandledRejection', onUnhandled)
	hub.registerModule({ slot: 'ear-mouth', id: 'hang', name: '卡死', onEvent: () => new Promise(() => {}) })
	hub.registerModule({ slot: 'eyes', id: 'sync-boom', name: '同步抛错', onEvent: () => { throw new Error('sync boom') } })
	hub.registerModule({ slot: 'hands-feet', id: 'async-boom', name: '异步拒绝', onEvent: async () => { await sleep(10); throw new Error('async boom') } })
	for (const [i, slot] of ['blank-1', 'blank-2', 'blank-3', 'blank-4'].entries()) {
		hub.registerModule({ slot, id: `good-${i}`, name: `正常${i}`, onEvent: async () => { await sleep(15); return { flushedRecords: 2 } } })
	}
	const times = []
	let structureOk = true
	for (let round = 0; round < 10; round += 1) {
		const started = Date.now()
		const report = await hub.runDailyClose({ ...closePayload(round), timeoutMs: 60 })
		times.push(Date.now() - started)
		const hangRow = report.results.find((row) => row.moduleId === 'hang')
		const syncRow = report.results.find((row) => row.moduleId === 'sync-boom')
		const asyncRow = report.results.find((row) => row.moduleId === 'async-boom')
		const goods = report.results.filter((row) => row.moduleId.startsWith('good-'))
		if (report.results.length !== 7) structureOk = false
		if (!hangRow || hangRow.ok !== false || !String(hangRow.error).includes('超时')) structureOk = false
		if (!syncRow || syncRow.ok !== false || !String(syncRow.error).includes('sync boom')) structureOk = false
		if (!asyncRow || asyncRow.ok !== false || !String(asyncRow.error).includes('async boom')) structureOk = false
		if (goods.length !== 4 || !goods.every((row) => row.ok === true && row.flushedRecords === 2)) structureOk = false
	}
	await sleep(30)
	process.off('unhandledRejection', onUnhandled)
	check('10 轮混合故障：每轮 7 项结果齐全，卡死超时、抛错隔离、正常器官全成功', structureOk)
	check('单轮总耗时只受 60ms 超时约束（< 220ms）', Math.max(...times) < 220, `times=${times.join(',')}ms`)
	check('卡死的 Promise 与迟到拒绝没有产生 unhandledRejection', unhandled === 0, `unhandled=${unhandled}`)
	check('每轮失败都记告警（10 轮 × 3 类失败 = 30 条）', warnings.length === 30, `warnings=${warnings.length}`)
	hub.dispose()
}

// ---------- 3. 异步回调拒绝风暴 ----------
{
	console.log('\n[3] 异步拒绝风暴：500 次 wake × (7 器官 + 5 异步订阅者)')
	let warnings = 0
	const hub = makeHub(makeWorld(), { info() {}, warn: () => { warnings += 1 }, error() {} })
	let unhandled = 0
	const onUnhandled = () => { unhandled += 1 }
	process.on('unhandledRejection', onUnhandled)
	SLOT_IDS.forEach((slot, index) => {
		hub.registerModule({
			slot,
			id: `reject-organ-${index}`,
			name: `拒绝器官${index}`,
			async onEvent() { throw new Error(`organ-${index} reject`) },
		})
	})
	const offs = []
	for (let i = 0; i < 5; i += 1) {
		offs.push(hub.on('wake', async () => { throw new Error(`listener-${i} reject`) }))
	}
	const started = Date.now()
	for (let i = 0; i < 500; i += 1) hub.emit('wake', { at: '2026-12-26T22:00:00.000Z' })
	const emitMs = Date.now() - started
	await sleep(60)
	for (const off of offs) off()
	process.off('unhandledRejection', onUnhandled)
	check('500 次 emit 无未处理拒绝', unhandled === 0, `unhandled=${unhandled}`)
	check('6000 个异步失败全部被接住并记告警', warnings === 500 * (7 + 5), `warnings=${warnings}`)
	check('500 次 emit 同步耗时 < 500ms', emitMs < 500, `emit=${emitMs}ms`)
	hub.dispose()
}

// ---------- 4. 高频登记 / 注销 ----------
{
	console.log('\n[4] 高频登记 / 注销 1500 轮 + adminView 读取')
	const world = makeWorld()
	const hub = makeHub(world, silent)
	const started = Date.now()
	for (let i = 0; i < 1500; i += 1) {
		const handle = hub.registerModule({ slot: 'blank-1', id: `life-${i}`, name: `高频器官${i}`, version: '0.0.1' })
		handle.dispose()
	}
	const loopMs = Date.now() - started
	const file = join(world.paths.runDir, HUB_LIFECYCLE_FILE)
	const lines = readFileSync(file, 'utf8').trim().split(/\r?\n/)
	const viewStarted = Date.now()
	let lastView = null
	for (let i = 0; i < 20; i += 1) lastView = hub.adminView()
	const viewMs = (Date.now() - viewStarted) / 20
	check('1500 轮登记 / 注销生成 3000 行上下线账本', lines.length === 3000, `lines=${lines.length}`)
	check('账本最新记录是最后一次断开且 adminView 可读', lastView.connections[0].kind === 'disconnected' && lastView.connections[0].moduleId === 'life-1499' && lastView.connections.length > 0)
	check('登记注销循环 < 3000ms', loopMs < 3000, `loop=${loopMs}ms (${(loopMs / 1500).toFixed(2)}ms/轮)`)
	check('adminView 平均单次 < 500ms', viewMs < 500, `avg=${viewMs.toFixed(1)}ms`)
	hub.dispose()
}

// ---------- 5. 20 路并发 runDailyClose ----------
{
	console.log('\n[5] 20 路并发 runDailyClose')
	const hub = makeHub(makeWorld(), silent)
	SLOT_IDS.forEach((slot, index) => {
		hub.registerModule({
			slot,
			id: `parallel-${index}`,
			name: `并发器官${index}`,
			async onEvent(event, detail) {
				await sleep(5 + (index % 4) * 3)
				return { flushedRecords: 1, runIdEcho: detail.runId }
			},
		})
	})
	const started = Date.now()
	const reports = await Promise.all(Array.from({ length: 20 }, (_, i) => hub.runDailyClose({ ...closePayload(100 + i), timeoutMs: 500 })))
	const elapsed = Date.now() - started
	let ok = reports.length === 20
	for (const [i, report] of reports.entries()) {
		if (report.results.length !== 7) ok = false
		if (!report.results.every((row) => row.ok === true && row.flushedRecords === 1)) ok = false
		if (report.runId !== `stress-${100 + i}`) ok = false
	}
	check('20 路并发全部返回完整 7 项结果，互不串轮次', ok)
	check('20 路并发总耗时 < 500ms', elapsed < 500, `elapsed=${elapsed}ms`)
	hub.dispose()
}

for (const root of roots) {
	try { rmSync(root, { recursive: true, force: true }) } catch { /* 忽略 */ }
}
console.log(`\n${passed} 项 ok / ${failed} 项 fail（总耗时 ${Date.now() - startedAll}ms）`)
process.exit(failed === 0 ? 0 : 1)