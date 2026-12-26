#!/usr/bin/env node
/**
 * 0.1.0 自检：《如是我闻》作为器官，向基座《如我所书》自带中枢登记 ear-mouth。
 *
 * 覆盖：
 *   - 宿主入口登记 ear-mouth（耳朵 + 口）：id / 名称 / 版本 / 能力 / onEvent；
 *   - 中枢是基座自带服务（ctx.get('shengWuZhong')），不需要另装插件；
 *   - 中枢晚于本插件加载：ctx.inject 等服务出现后补登记；
 *   - 没有 ctx.inject 的宿主：短轮询补登记并清理定时器；
 *   - 中枢未装 / 登记失败：独立运行不抛错，告警不刷屏；
 *   - 只处理作息通道事件（wake / sleep / rest-start / rest-end / reminder）；
 *   - 器官自己记录接入、断开、作息暂停 / 恢复；rofm daily-close 后按区间落盘运行账，不记录语音正文；
 *   - teardown 释放登记；版本与 package.json 一致。
 */
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, createOrganLedger, DAILY_CLOSE_EVENT, HUB_SERVICE, hubSlot, LEDGER_DAILY_DIR, LEDGER_FILE, name, PACKAGE_VERSION, RHYTHM_EVENTS } from '../lib/index.js'
import { createOrganStatusReader, installOrganRemote, ORGAN_REMOTE_METHODS, ORGAN_REMOTE_NAMESPACE, summarizeOrganLedger } from '../lib/organ-remote.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
let passed = 0
let failed = 0
function check(label, cond, detail = '') {
	if (cond) {
		passed += 1
		console.log(`  ok   ${label}`)
	} else {
		failed += 1
		console.error(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`)
	}
}
function eq(label, actual, expected) {
	check(label, Object.is(actual, expected), `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`)
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const testHome = mkdtempSync(join(tmpdir(), 'ru-shi-wo-wen-test-'))
process.env.DSH_HOME = testHome

function fakeHub({ fail = false } = {}) {
	const calls = []
	let current = null
	return {
		calls,
		disposeCount: 0,
		get registered() {
			return current
		},
		registerModule(manifest) {
			if (fail) throw new Error('槽位已被占用')
			current = manifest
			calls.push(manifest)
			return {
				slot: manifest.slot,
				id: manifest.id,
				dispose: () => {
					if (current !== manifest) return false
					current = null
					this.disposeCount += 1
					return true
				},
			}
		},
	}
}

function fakeCtx({ hub, withInject = true, withEffect = true } = {}) {
	const logs = { info: [], warn: [] }
	const state = { hub, effect: null, injectCb: null, injectDeps: null, forkDisposed: false }
	if (withInject) {
		state.inject = (deps, cb) => {
			state.injectDeps = deps
			state.injectCb = cb
			return { dispose: () => { state.forkDisposed = true } }
		}
	}
	if (withEffect) {
		state.effect = (fn) => {
			state.effectCleanup = fn()
		}
	}
	return {
		state,
		logs,
		ctx: {
			logger: { info: (m) => logs.info.push(m), warn: (m) => logs.warn.push(m) },
			get: (key) => (key === HUB_SERVICE ? state.hub : undefined),
			...(withInject ? { inject: state.inject } : {}),
			...(withEffect ? { effect: state.effect } : {}),
		},
	}
}

console.log('\n1. 版本与常量')
{
	check('插件名是 ru-shi-wo-wen', name === 'ru-shi-wo-wen')
	check('中枢服务仍是 shengWuZhong', HUB_SERVICE === 'shengWuZhong')
	check('登记槽位 ear-mouth', hubSlot === 'ear-mouth')
	check('PACKAGE_VERSION 与 package.json 一致', PACKAGE_VERSION === pkg.version, `${PACKAGE_VERSION} vs ${pkg.version}`)
	check('版本为 0.1.4', PACKAGE_VERSION === '0.1.4')
	check('只监听五类作息通道事件', JSON.stringify([...RHYTHM_EVENTS]) === JSON.stringify(['wake', 'sleep', 'rest-start', 'rest-end', 'reminder']))
	check('日终信号名固定为 daily-close', DAILY_CLOSE_EVENT === 'daily-close')
}

console.log('\n2. 中枢已就绪：登记 ear-mouth、听事件、teardown 释放')
{
	const hub = fakeHub()
	const { ctx, logs, state } = fakeCtx({ hub })
	apply(ctx)
	check('登记发生一次', hub.calls.length === 1)
	const manifest = hub.calls[0]
	check('slot=ear-mouth', manifest.slot === 'ear-mouth')
	check('id=ru-shi-wo-wen', manifest.id === 'ru-shi-wo-wen')
	check('name=如是我闻', manifest.name === '如是我闻')
	check('version 随包版本', manifest.version === PACKAGE_VERSION)
	check('能力声明含听、说、读状态、听节律和日终收尾', ['listen', 'speak', 'rest-state-reader', 'rhythm-event-listener', 'daily-close-handler'].every((cap) => manifest.capabilities.includes(cap)))
	check('manifest 提供 onEvent，但没有碰主桌 / 称呼', typeof manifest.onEvent === 'function' && manifest.mainDesk === undefined && manifest.applyText === undefined)
	check('没有给中枢提交 wakeContent（不往醒来页塞正文）', manifest.wakeContent === undefined)
	check('总是挂 ctx.inject 监听中枢热重载，初始只登记一次', JSON.stringify(state.injectDeps) === JSON.stringify(['shengWuZhong']) && typeof state.injectCb === 'function' && hub.calls.length === 1)
	state.injectCb?.()
	check('同一中枢实例再次触发 inject 不会重复登记', hub.calls.length === 1)
	const infoBefore = logs.info.length
	for (const event of RHYTHM_EVENTS) manifest.onEvent(event, { event, time: '23:00' })
	check('五类作息事件各记一条日志', logs.info.length === infoBefore + 5)
	check('日志写明《如我所书》中枢与事件名', logs.info.at(-1).includes('《如我所书》中枢作息事件：reminder'))
	manifest.onEvent('main-desk-change', { event: 'main-desk-change' })
	manifest.onEvent('module-registered', { event: 'module-registered' })
	check('基座内部事件忽略（不刷日志）', logs.info.length === infoBefore + 5)
	let threw = false
	try {
		manifest.onEvent('wake', undefined)
	} catch {
		threw = true
	}
	check('事件 detail 缺失也不抛错', !threw)
	check('未告警', logs.warn.length === 0)
	state.effectCleanup?.()
	check('teardown 释放登记', hub.registered === null && hub.disposeCount === 1)
	const ledgerPath = join(testHome, 'ru-shi-wo-wen', LEDGER_FILE)
	check('器官自己的运行账落在私有数据目录', existsSync(ledgerPath))
	const ledgerRows = readFileSync(ledgerPath, 'utf8').trim().split(/\r?\n/).map(JSON.parse)
	check('账本记录接入、作息收发、暂停恢复和断开', ledgerRows.some((r) => r.kind === 'hub-connected') && ledgerRows.filter((r) => r.kind === 'schedule-received').length === 6 && ledgerRows.filter((r) => r.kind === 'schedule-paused').length === 2 && ledgerRows.filter((r) => r.kind === 'schedule-resumed').length === 3 && ledgerRows.at(-1).kind === 'hub-disconnected', ledgerRows.map((r) => r.kind).join(','))
	check('账本不记录语音正文 / 人格 / 记忆字段', ledgerRows.every((r) => !('text' in r) && !('heard' in r) && !('reply' in r) && !('persona' in r)))
}

console.log('\n3. 中枢晚加载：ctx.inject 等服务出现后补登记')
{
	const hub = fakeHub()
	const { ctx, state } = fakeCtx({ hub: undefined })
	let cb = null
	state.inject = (deps, callback) => {
		state.injectDeps = deps
		cb = callback
		return { dispose: () => { state.forkDisposed = true } }
	}
	const wrapped = {
		...ctx,
		inject: (deps, callback) => {
			state.injectDeps = deps
			cb = callback
			return { dispose: () => { state.forkDisposed = true } }
		},
	}
	apply(wrapped)
	check('中枢未出现时不登记', hub.calls.length === 0)
	check('等待的是 shengWuZhong 服务', JSON.stringify(state.injectDeps) === JSON.stringify(['shengWuZhong']))
	state.hub = hub
	cb?.()
	check('服务出现后补登记成功', hub.calls.length === 1 && hub.registered?.slot === 'ear-mouth')
	state.effectCleanup?.()
	check('teardown 同时停 inject 并释放登记', state.forkDisposed === true && hub.disposeCount === 1)
}

console.log('\n3b. 中枢热重载：旧中枢实例被替换后在新中枢重新登记')
{
	const hub1 = fakeHub()
	const hub2 = fakeHub()
	const { ctx, state } = fakeCtx({ hub: hub1 })
	apply(ctx)
	check('先登记到旧中枢', hub1.calls.length === 1 && hub2.calls.length === 0)
	state.hub = hub2
	state.injectCb?.()
	check('中枢换成新实例后重新登记到新中枢', hub2.calls.length === 1 && hub2.registered?.slot === 'ear-mouth' && hub2.registered?.onEvent !== undefined)
	state.injectCb?.()
	check('新实例稳定后再次触发不重复登记', hub2.calls.length === 1)
	const rows = readFileSync(join(testHome, 'ru-shi-wo-wen', LEDGER_FILE), 'utf8').trim().split(/\r?\n/).map(JSON.parse)
	const tail = rows.slice(-2)
	check('器官账本记下 hub-reloaded 断开并重新接入', tail[0].kind === 'hub-disconnected' && tail[0].reason === 'hub-reloaded' && tail[1].kind === 'hub-connected', tail.map((r) => `${r.kind}:${r.reason ?? ''}`).join(','))
	state.effectCleanup?.()
	check('teardown 释放新中枢登记', hub2.disposeCount === 1)
}

console.log('\n4. 无 ctx.inject 的旧宿主：短轮询补登记并自动停表')
{
	const hub = fakeHub()
	const { ctx, state } = fakeCtx({ hub: undefined, withInject: false })
	apply(ctx)
	check('一开始中枢不在：尚未登记', hub.calls.length === 0)
	await sleep(40)
	state.hub = hub
	await sleep(230)
	check('轮询在 150ms 后补登记成功', hub.calls.length === 1 && hub.registered?.slot === 'ear-mouth')
	// 0.1.4：旧宿主也校验中枢实例更换（登记后轮询放慢到 1s），热重载后可重新接入
	const hub2 = fakeHub()
	state.hub = hub2
	await sleep(1100)
	check('旧宿主检测到中枢换实例后重新登记', hub2.calls.length === 1 && hub2.registered?.slot === 'ear-mouth')
	state.effectCleanup?.()
	check('teardown 释放登记并停表', hub2.disposeCount === 1)
}

console.log('\n5. 中枢没装 / 登记失败：独立运行，告警只记一次')
{
	const { ctx, logs, state } = fakeCtx({ hub: undefined, withInject: false, withEffect: true })
	let threw = false
	try {
		apply(ctx)
	} catch {
		threw = true
	}
	check('中枢没装时 apply 不抛错', !threw)
	state.effectCleanup?.()

	const failHub = fakeHub({ fail: true })
	const f = fakeCtx({ hub: failHub, withInject: false })
	apply(f.ctx)
	check('登记冲突 / 异常被吞掉，不抛到宿主', true)
	await sleep(380)
	check('持续失败时告警去重，不刷屏', f.logs.warn.length === 1, `warn=${f.logs.warn.length}`)
	check('告警说明是《如我所书》中枢', f.logs.warn[0]?.includes('《如我所书》中枢'))
	f.state.effectCleanup?.()
}

console.log('\n6. 私有账本边界与 rofm 区间日落盘')
{
	const sources = ['lib/index.js', 'client/src/companion.js', 'client/src/runtime.js', 'client/src/client.tsx', 'client/src/ui/Dock.tsx']
		.map((rel) => readFileSync(join(root, rel), 'utf8'))
		.join('\n')
	check('源码不再依赖《生物钟》独立插件名', !sources.includes('dsh-sheng-wu-zhong') && !sources.includes('《生物钟》'))
	const hostSource = readFileSync(join(root, 'lib/index.js'), 'utf8')
	check('宿主只写器官私有 JSONL / 日终账目录，不写基座档案', /node:fs/.test(hostSource) && hostSource.includes("join(dshHome, 'ru-shi-wo-wen')") && !hostSource.includes('ru-wo-su-shu/'))

	const dir = mkdtempSync(join(tmpdir(), 'ru-shi-close-'))
	try {
		const ledger = createOrganLedger(dir, { now: () => Date.parse('2026-12-26T23:55:00+08:00') })
		const inOne = { version: 1, at: '2026-12-26T12:10:00.000Z', kind: 'schedule-received', event: 'wake' }
		const inTwo = { version: 1, at: '2026-12-26T15:10:00.000Z', kind: 'schedule-paused', event: 'sleep' }
		const outside = { version: 1, at: '2026-12-25T15:10:00.000Z', kind: 'schedule-received', event: 'sleep' }
		const broken = '{broken-json'
		writeFileSync(join(dir, LEDGER_FILE), `${JSON.stringify(inOne)}\n${JSON.stringify(inTwo)}\n${JSON.stringify(outside)}\n${broken}\n`, 'utf8')
		const result = ledger.closeWindow({
			day: '2026-12-26',
			runId: 'rofm-20261226',
			window: { start: '2026-12-26T12:00:00.000Z', end: '2026-12-26T16:00:00.000Z' },
		})
		eq('rofm 区间内两条运行账落盘', result.flushedRecords, 2)
		eq('区间外记录和损坏行保留', result.keptRecords, 2)
		eq('生成一个日终账文件', result.archiveFiles, 1)
		const dailyFile = join(dir, LEDGER_DAILY_DIR, '2026-12-26-rofm-20261226.jsonl')
		check('日终账文件按日期和 runId 命名', existsSync(dailyFile))
		const archived = readFileSync(dailyFile, 'utf8').trim().split(/\r?\n/).map(JSON.parse)
		check('日终账只包含区间内事件', archived.length === 2 && archived.every((r) => ['wake', 'sleep'].includes(r.event)))
		const active = ledger.readRows()
		check('活跃账本移除已落盘区间并写入日终完成计数', active.filter((r) => r.kind === 'schedule-received' && r.event === 'wake').length === 0
			&& active.some((r) => r.kind === 'schedule-received' && r.event === 'sleep' && r.at.startsWith('2026-12-25'))
			&& active.some((r) => r.kind === 'unparsed')
			&& active.some((r) => r.kind === 'daily-closed' && r.flushedRecords === 2))
		eq('首次日终累计次数为 1', result.dailyCloseCount, 1)
		eq('压缩时的作息门控写入日终标记（最后是 sleep 暂停）', result.gate, 'paused')
		const rawActive = readFileSync(join(dir, LEDGER_FILE), 'utf8')
		check('活跃账本重写后损坏行按原文保留，不被包成 JSON', rawActive.includes(`${broken}\n`), rawActive)
		check('活跃账本与日终目录没有遗留临时文件', readdirSync(dir).every((n) => !n.includes('.tmp-')) && readdirSync(join(dir, LEDGER_DAILY_DIR)).every((n) => !n.includes('.tmp-')))
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}

console.log('\n7. 器官只读状态面：只给计数和最近日终结果')
{
	const rows = [
		{ at: '2026-12-26T12:00:00.000Z', kind: 'hub-connected', slot: 'ear-mouth' },
		{ at: '2026-12-26T15:00:00.000Z', kind: 'schedule-received', event: 'wake', time: '23:00' },
		{ at: '2026-12-26T15:01:00.000Z', kind: 'schedule-paused', event: 'sleep' },
		{ at: '2026-12-26T15:10:00.000Z', kind: 'daily-closed', day: '2026-12-26', runId: 'r1', flushedRecords: 3, keptRecords: 1, archiveFiles: 1 },
	]
	const summary = summarizeOrganLedger(rows, { version: PACKAGE_VERSION, slot: hubSlot, registered: true })
	check('状态面保留版本、槽位和登记态', summary.version === PACKAGE_VERSION && summary.slot === 'ear-mouth' && summary.registered === true)
	check('门控取最后一个暂停 / 恢复状态', summary.gate === 'paused')
	check('活跃记录数与日终次数来自账本', summary.activeRecords === 4 && summary.dailyCloseCount === 1)
	check('最近作息只暴露事件和时间', summary.lastSchedule.event === 'wake' && summary.lastSchedule.time === '23:00')
	check('最近日终只暴露白名单计数', summary.lastClose.flushedRecords === 3 && summary.lastClose.keptRecords === 1 && summary.lastClose.runId === 'r1')
	check('状态面不回传原始事件数组或业务正文', !('rows' in summary) && JSON.stringify(summary).includes('flushedRecords') && !JSON.stringify(summary).includes('听到的话'))
	check('remote 命名空间和无参方法固定', ORGAN_REMOTE_NAMESPACE === 'ruShiWoWen' && ORGAN_REMOTE_METHODS.map((m) => m.name).join(',') === 'organStatus')
}

console.log('\n8. 0.1.4 查错回归：跨日累计日终次数、压缩后门控保持')
{
	const dir = mkdtempSync(join(tmpdir(), 'ru-shi-count-'))
	try {
		let clock = Date.parse('2026-12-26T23:55:00+08:00')
		const ledger = createOrganLedger(dir, { now: () => clock })
		const status = createOrganStatusReader({ ledger, version: PACKAGE_VERSION, slot: hubSlot, isRegistered: () => true })
		const rows = [
			{ version: 1, at: '2026-12-26T10:00:00.000Z', kind: 'hub-connected', slot: 'ear-mouth' },
			{ version: 1, at: '2026-12-26T12:00:00.000Z', kind: 'schedule-received', event: 'sleep' },
			{ version: 1, at: '2026-12-26T12:00:01.000Z', kind: 'schedule-paused', event: 'sleep' },
		]
		writeFileSync(join(dir, LEDGER_FILE), `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`, 'utf8')
		const r1 = ledger.closeWindow({ day: '2026-12-26', runId: 'rofm-1', window: { start: '2026-12-25T09:00:00.000Z', end: '2026-12-26T15:55:00.000Z' } })
		const s1 = await status()
		eq('day1 落盘 3 条、累计 1 次、门控暂停', `${r1.flushedRecords}:${s1.dailyCloseCount}:${s1.gate}`, '3:1:paused')

		clock = Date.parse('2026-12-27T23:55:00+08:00')
		ledger.append('schedule-received', { event: 'wake', time: '08:00' })
		ledger.append('schedule-resumed', { event: 'wake' })
		const r2 = ledger.closeWindow({ day: '2026-12-27', runId: 'rofm-2', window: { start: '2026-12-26T09:00:00.000Z', end: '2026-12-27T15:55:00.000Z' } })
		const s2 = await status()
		eq('day2 窗口把 day1 的 daily-closed 标记一并归档', r2.flushedRecords, 3)
		eq('day2 后累计次数为 2（旧实现恒为 1）', `${s2.dailyCloseCount}:${s2.gate}`, '2:active')

		clock = Date.parse('2026-12-28T23:55:00+08:00')
		ledger.append('schedule-received', { event: 'sleep', time: '23:00' })
		ledger.append('schedule-paused', { event: 'sleep' })
		const r3 = ledger.closeWindow({ day: '2026-12-28', runId: 'rofm-3', window: { start: '2026-12-27T09:00:00.000Z', end: '2026-12-28T15:55:00.000Z' } })
		const s3 = await status()
		eq('day3 休息中收尾：累计 3 次，压缩后门控仍为暂停', `${r3.flushedRecords}:${s3.dailyCloseCount}:${s3.gate}`, '3:3:paused')
		eq('压缩后活跃账本只剩标记行，仍报告已连接（按当前登记态）', `${s3.activeRecords}:${s3.lastConnection.state}`, '1:connected')
		const activeRaw = readFileSync(join(dir, LEDGER_FILE), 'utf8').trim().split(/\r?\n/).map(JSON.parse)
		check('daily-closed 标记持久化累计次数与门控', activeRaw.length === 1 && activeRaw[0].kind === 'daily-closed' && activeRaw[0].dailyCloseCount === 3 && activeRaw[0].gate === 'paused', JSON.stringify(activeRaw))
		const legacy = summarizeOrganLedger([{ kind: 'daily-closed', day: 'a' }, { kind: 'daily-closed', day: 'b' }], {})
		eq('旧版无累计字段的多条标记仍能计数', legacy.dailyCloseCount, 2)
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}

console.log('\n9. 0.1.4 查错回归：重复 runId 幂等、同 runId 归档合并、非账本 JSON 行保留')
{
	const dir = mkdtempSync(join(tmpdir(), 'ru-shi-dup-'))
	try {
		const ledger = createOrganLedger(dir, { now: () => Date.parse('2026-12-26T23:55:00+08:00') })
		const rawLines = [
			JSON.stringify({ version: 1, at: '2026-12-26T12:00:00.000Z', kind: 'schedule-received', event: 'wake' }),
			'{"foo":1}',
			'123',
			'{broken-json',
			JSON.stringify({ version: 1, at: '2026-12-26T12:30:00.000Z', kind: 'schedule-received', event: 'sleep' }),
		]
		writeFileSync(join(dir, LEDGER_FILE), `${rawLines.join('\n')}\n`, 'utf8')
		const opts = { day: '2026-12-26', runId: 'rofm-dup', window: { start: '2026-12-26T12:00:00.000Z', end: '2026-12-26T15:50:00.000Z' } }
		const a = ledger.closeWindow(opts)
		eq('首次落盘区间内 2 条账本行', a.flushedRecords, 2)
		const afterFirst = readFileSync(join(dir, LEDGER_FILE), 'utf8')
		check('合法 JSON 非账本行与损坏行都按原文保留，不被吞掉也不被包成 JSON', afterFirst.includes('{"foo":1}\n') && afterFirst.includes('123\n') && afterFirst.includes('{broken-json\n'), afterFirst)
		const archiveFile = join(dir, LEDGER_DAILY_DIR, '2026-12-26-rofm-dup.jsonl')
		eq('首次归档 2 行', readFileSync(archiveFile, 'utf8').trim().split('\n').length, 2)

		const b = ledger.closeWindow(opts)
		eq('同一 runId 无新记录重复投递：幂等、不重复累计、不重复归档', `${b.flushedRecords}:${b.dailyCloseCount}:${b.archiveFiles}`, '0:1:0')
		eq('活跃账本仍只有 1 条 daily-closed 标记', ledger.readRows().filter((r) => r.kind === 'daily-closed').length, 1)

		appendFileSync(join(dir, LEDGER_FILE), `${JSON.stringify({ version: 1, at: '2026-12-26T13:00:00.000Z', kind: 'schedule-received', event: 'wake' })}\n`, 'utf8')
		const c = ledger.closeWindow(opts)
		const archivedLines = readFileSync(archiveFile, 'utf8').trim().split('\n').map(JSON.parse)
		eq('同一 runId 区间内又来新记录：只落新记录并合并进原归档，不覆盖', `${c.flushedRecords}:${archivedLines.length}`, '1:3')
		check('归档包含前后两批 3 条作息记录', archivedLines.filter((r) => r.kind === 'schedule-received').length === 3 && archivedLines.every((r) => ['wake', 'sleep'].includes(r.event)))
		eq('再次落盘后累计次数为 2', summarizeOrganLedger(ledger.readRows(), { registered: true }).dailyCloseCount, 2)

		const d = ledger.closeWindow(opts)
		eq('再重复投递仍幂等', `${d.flushedRecords}:${summarizeOrganLedger(ledger.readRows(), {}).dailyCloseCount}`, '0:2')
		eq('目录中没有遗留临时文件', readdirSync(dir).concat(readdirSync(join(dir, LEDGER_DAILY_DIR))).filter((n) => n.includes('.tmp-')).length, 0)
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}

console.log('\n10. 0.1.4 查错回归：状态读取缓存与 Cordis 风格 remote 挂载')
{
	const dir = mkdtempSync(join(tmpdir(), 'ru-shi-cache-'))
	try {
		const ledger = createOrganLedger(dir, { now: () => Date.parse('2026-12-26T23:55:00+08:00') })
		let registered = false
		const status = createOrganStatusReader({ ledger, version: PACKAGE_VERSION, slot: hubSlot, isRegistered: () => registered })
		const empty = await status()
		eq('账本不存在时状态为空且未登记', `${empty.activeRecords}:${empty.registered}:${empty.dailyCloseCount}`, '0:false:0')
		ledger.append('hub-connected', { slot: hubSlot })
		const first = await status()
		registered = true
		const second = await status()
		eq('账本变动后状态刷新，缓存不返回旧行数', `${first.activeRecords}:${second.activeRecords}`, '1:1')
		check('登记态变化立即反映，不依赖文件变化', second.registered === true)
		ledger.append('daily-closed', { day: '2026-12-26', runId: 'r1', dailyCloseCount: 4, gate: 'paused', flushedRecords: 2, keptRecords: 1, archiveFiles: 1 })
		const third = await status()
		eq('追加后读到累计次数与门控', `${third.activeRecords}:${third.dailyCloseCount}:${third.gate}`, '2:4:paused')
		eq('同一文件重复读取结果一致（命中缓存）', JSON.stringify(await status()), JSON.stringify(third))

		const provided = []
		const reflect = { provide: (name, svc) => { provided.push([name, svc]); return () => {} } }
		const cordisCtx = { get: (key) => (key === 'reflect' ? reflect : undefined) }
		Object.defineProperty(cordisCtx, 'reflect', { get() { throw new Error('cannot get property reflect without inject') } })
		const mounted1 = installOrganRemote(cordisCtx, status)
		check('ctx.reflect 直接访问抛错时回退 ctx.get(\'reflect\') 仍能挂载状态 remote', mounted1.mounted === true && provided[0]?.[0] === 'ruShiWoWen' && typeof mounted1.dispose === 'function')

		const directProvided = []
		const directCtx = { reflect: { provide: (name) => { directProvided.push(name); return () => {} } } }
		const mounted2 = installOrganRemote(directCtx, status)
		check('只有直接 reflect 属性的宿主也能挂载', mounted2.mounted === true && directProvided[0] === 'ruShiWoWen')
		const mounted3 = installOrganRemote({}, status)
		check('没有任何 reflect 时安静降级', mounted3.mounted === false && mounted3.dispose === null)
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}

console.log(`\n${passed} 项 ok / ${failed} 项 fail`)
console.log(failed === 0 ? '\n全部通过' : '\n未通过')
process.exit(failed === 0 ? 0 : 1)