#!/usr/bin/env node
/**
 * 0.9.1 自检：基座自带中枢接口（脑 + 脑干）、通用空白槽位、作息门控与设置页管理动作。
 *
 * 覆盖：
 *   - 槽位目录：ear-mouth / eyes / hands-feet 与 4 个通用空白槽共 7 个；
 *   - 登记、同槽重复登记、释放、dispose、非法 manifest、不可覆写主桌 / 称呼；
 *   - 事件订阅、器官 onEvent、异常隔离、事件顺序与幂等；
 *   - 醒睡接力、旧作息表、跨段补发、重启落在休息段、状态对账；
 *   - restState 只暴露公开字段（无 letters / 人格 / 记忆）；mainDesk 权限口径与基座一致；
 *   - 醒来页器官段落、预览标记、超长截断与模块异常不拦醒来页；
 *   - Typert remote 契约（meta / hubStatus / restState）与宿主接口边界。
 *
 * 全部跑在临时目录里，不碰真实数据。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHub, HUB_DAILY_CLOSE_TIMEOUT_MS, HUB_EVENTS, HUB_LIFECYCLE_FILE, HUB_SETTINGS_FILE, HUB_STATE_FILE, SLOTS, SLOT_IDS } from '../lib/hub.js'
import { attachOrganCloseToRofm } from '../lib/organ-close.js'
import { HOST_HUB_METHODS, installHubRemote, REMOTE_METHODS, remoteContractIssues } from '../lib/hub-remote.js'
import { createPaths } from '../lib/paths.js'
import { buildReturningPage } from '../lib/returning.js'
import { addEntry } from '../lib/schedule.js'
import { relayFile } from '../lib/schedule-relay.js'
import { writeJson } from '../lib/util.js'

let passed = 0
let failed = 0
function check(name, cond, detail = '') {
	if (cond) {
		passed += 1
		console.log(`  ok   ${name}`)
	} else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}
function show(value) {
	try {
		return typeof value === 'string' ? value : JSON.stringify(value)
	} catch {
		return String(value)
	}
}
function eq(name, actual, expected) {
	check(name, Object.is(actual, expected), `actual=${show(actual)} expected=${show(expected)}`)
}
const TZ = 'Asia/Shanghai'
const AT = (iso) => Date.parse(iso)
const silent = { info() {}, warn() {}, error() {} }
const roots = []

function makeWorld() {
	const root = mkdtempSync(join(tmpdir(), 'rwss-hub-'))
	roots.push(root)
	const paths = createPaths(root, { globalAgents: [] })
	mkdirSync(paths.personaDir, { recursive: true })
	mkdirSync(paths.runDir, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	mkdirSync(paths.segmentsDir, { recursive: true })
	mkdirSync(paths.sharedDir, { recursive: true })
	mkdirSync(paths.privateDir, { recursive: true })
	return { root, paths }
}

function setRelay(paths, events) {
	writeJson(relayFile(paths), { version: 1, updatedAt: new Date().toISOString(), events })
}

function makeHub(world, { nowRef, config = {}, frontDesk = null, autoArm = false } = {}) {
	return createHub({
		paths: world.paths,
		config: { timeZone: TZ, ...config },
		logger: silent,
		frontDesk,
		now: nowRef ?? (() => AT('2026-12-26T22:00:00+08:00')),
		autoArm,
	})
}

console.log('\n1. 槽位目录与元信息')
{
	const w = makeWorld()
	let nowMs = AT('2026-12-26T22:00:00+08:00')
	const hub = makeHub(w, { nowRef: () => nowMs })
	eq('共 7 个器官槽位', SLOT_IDS.length, 7)
	check('槽位顺序：三个已知位置在前、四个通用空白槽在后', JSON.stringify(SLOT_IDS) === JSON.stringify(['ear-mouth', 'eyes', 'hands-feet', 'blank-1', 'blank-2', 'blank-3', 'blank-4']))
	check('没有把基座自己当成器官槽位（无 persona-memory）', !SLOT_IDS.includes('persona-memory'))
	check('中枢由基座持有：meta.role=base-hub', hub.meta().role === 'base-hub')
	check('meta 标出基座拥有 persona/memory/schedule/main-desk/hub', ['persona', 'memory', 'schedule', 'main-desk', 'hub'].every((key) => hub.meta().base.owns.includes(key)))
	check('meta 列出全部事件', ['wake', 'sleep', 'rest-start', 'rest-end'].every((event) => hub.meta().events.includes(event)))
	check('meta 列出 7 个槽位', hub.meta().slots.length === 7)
	const initial = hub.slots()
	eq('初始 ear-mouth 空着', initial.find((s) => s.slot === 'ear-mouth').filled, false)
	eq('eyes 标记为预留', initial.find((s) => s.slot === 'eyes').reserved, true)
	eq('ear-mouth 不是预留', initial.find((s) => s.slot === 'ear-mouth').reserved, false)
	check('所有槽位初始可用且无互斥阻塞', initial.every((s) => s.available === true && s.blockedBy === null && s.overlaps.length === 0))
	check('后四个是不预设耳口手脚身份的通用空白槽', ['blank-1', 'blank-2', 'blank-3', 'blank-4'].every((slot) => SLOTS[slot].generic === true && !/耳|口|手|脚/.test(SLOTS[slot].title + SLOTS[slot].summary)))
	hub.dispose()
}

console.log('\n2. 登记、互斥、释放与边界')
{
	const w = makeWorld()
	const hub = makeHub(w)
	const handle = hub.registerModule({
		slot: 'ear-mouth',
		id: 'ru-shi-wo-wen',
		name: '如是我闻',
		version: '0.1.0',
		capabilities: ['listen', 'speak', 'rest-state-reader', 'rhythm-event-listener', 'listen'],
	})
	eq('登记 ear-mouth 成功', handle.slot, 'ear-mouth')
	check('登记返回 dispose', typeof handle.dispose === 'function')
	const rec = hub.module('ear-mouth')
	eq('公开记录带 id', rec.id, 'ru-shi-wo-wen')
	eq('公开记录带版本', rec.version, '0.1.0')
	check('能力去重', JSON.stringify(rec.capabilities) === JSON.stringify(['listen', 'speak', 'rest-state-reader', 'rhythm-event-listener']))
	check('公开记录不泄露回调函数', !('onEvent' in rec) && !('wakeContent' in rec) && rec.hasOnEvent === false)
	eq('ear-mouth 已占用且不可再登记', hub.slots().find((s) => s.slot === 'ear-mouth').available, false)
	check('耳口合体不再阻塞通用空白槽', ['blank-1', 'blank-2', 'blank-3', 'blank-4'].every((slot) => {
		const view = hub.slots().find((s) => s.slot === slot)
		return view.available === true && view.blockedBy === null
	}))
	check('眼与手脚合体槽也不受耳口影响', hub.slots().find((s) => s.slot === 'eyes').available && hub.slots().find((s) => s.slot === 'hands-feet').available)

	let err = ''
	try {
		hub.registerModule({ slot: 'ear-mouth', id: 'other-ear' })
	} catch (e) {
		err = e.message
	}
	check('已占用 ear-mouth 时，其他 id 不能重复登记', err.includes('冲突') && err.includes('ru-shi-wo-wen'), err)

	const eyes = hub.registerModule({ slot: 'eyes', id: 'suo-jian-suo-de', name: '所见所得', version: '0.1.0' })
	eq('眼睛槽位可登记', hub.module('eyes').id, 'suo-jian-suo-de')
	const blank1 = hub.registerModule({ slot: 'blank-1', id: 'generic-a', name: '后接入器官 A' })
	const blank2 = hub.registerModule({ slot: 'blank-2', id: 'generic-b', name: '后接入器官 B' })
	check('两个通用空白槽可各自独立登记', hub.module('blank-1').id === 'generic-a' && hub.module('blank-2').id === 'generic-b')
	const handsFeet = hub.registerModule({ slot: 'hands-feet', id: 'combo-hands-feet', name: '手脚合体' })
	check('hands-feet 与已接入的通用槽不互斥', hub.module('hands-feet').id === 'combo-hands-feet' && hub.slots().find((s) => s.slot === 'blank-1').blockedBy === null)

	eq('释放眼睛返回 true', eyes.dispose(), true)
	eq('释放后眼睛槽位为空', hub.module('eyes'), null)
	eq('重复释放返回 false', eyes.dispose(), false)
	eq('blank-2 的 dispose 不会误删 blank-1', (blank2.dispose(), hub.module('blank-2')), null)
	eq('blank-1 仍在', hub.module('blank-1').id, 'generic-a')
	blank1.dispose()
	handsFeet.dispose()

	const old = hub.registerModule({ slot: 'ear-mouth', id: 'ru-shi-wo-wen', name: '如是我闻', version: '0.1.0' })
	const newer = hub.registerModule({ slot: 'ear-mouth', id: 'ru-shi-wo-wen', name: '如是我闻', version: '0.2.0' })
	eq('同 id 原地重登记取新版', hub.module('ear-mouth').version, '0.2.0')
	eq('旧句柄 dispose 不摘掉新登记', old.dispose(), false)
	eq('新登记仍在', hub.module('ear-mouth').version, '0.2.0')
	eq('新句柄可释放', newer.dispose(), true)
	eq('释放后为空', hub.module('ear-mouth'), null)

	// 通用槽不预设耳口手脚身份：四个位置可同时接入，也不存在合体互斥。
	const blankHandles = ['blank-1', 'blank-2', 'blank-3', 'blank-4'].map((slot, i) =>
		hub.registerModule({ slot, id: `generic-${i + 1}`, name: `通用器官 ${i + 1}` }),
	)
	check('四个通用空白槽可同时登记', ['blank-1', 'blank-2', 'blank-3', 'blank-4'].every((slot, i) => hub.module(slot).id === `generic-${i + 1}`))
	check('通用槽之间没有 blocker', hub.slots().filter((s) => s.generic).every((s) => s.blockedBy === null && s.available === false))
	blankHandles.forEach((handle) => handle.dispose())

	for (const [label, manifest, keyword] of [
		['未知槽位', { slot: 'nose', id: 'x' }, '没有槽位'],
		['缺少 id', { slot: 'eyes' }, '需要模块 id'],
		['onEvent 非函数', { slot: 'eyes', id: 'x', onEvent: true }, 'onEvent 必须是函数'],
		['wakeContent 非函数', { slot: 'eyes', id: 'x', wakeContent: {} }, 'wakeContent 必须是函数'],
		['器官提供 mainDesk', { slot: 'eyes', id: 'x', mainDesk() {} }, '不能提供 mainDesk'],
		['器官提供 applyText', { slot: 'eyes', id: 'x', applyText() {} }, '不能提供 applyText'],
	]) {
		err = ''
		try {
			hub.registerModule(manifest)
		} catch (e) {
			err = e.message
		}
		check(`${label} 被拒绝`, err.includes(keyword), err)
	}
	hub.dispose()
}

console.log('\n3. 事件：订阅、onEvent、异常隔离与幂等')
{
	const w = makeWorld()
	const hub = makeHub(w)
	const seen = []
	const stateChanges = []
	const remove = hub.on('reminder', (detail) => seen.push(['listener', detail.value]))
	hub.on('state-change', () => stateChanges.push(1))
	const bad = hub.on('reminder', () => {
		throw new Error('listener boom')
	})
	const moduleEvents = []
	hub.registerModule({
		slot: 'ear-mouth',
		id: 'ru-shi-wo-wen',
		name: '如是我闻',
		onEvent(event, detail) {
			moduleEvents.push({ event, value: detail.value ?? null })
		},
	})
	const broken = hub.registerModule({
		slot: 'eyes',
		id: 'broken-organ',
		onEvent() {
			throw new Error('organ boom')
		},
	})
	const detail = hub.emit('reminder', { value: 7 })
	eq('订阅者收到事件', seen[0][1], 7)
	eq('器官只在作息通道收到 reminder', moduleEvents.filter((e) => e.event === 'reminder')[0]?.value, 7)
	eq('emit 返回 detail.event', detail.event, 'reminder')
	check('坏订阅者 / 坏器官不影响其余接收者', seen.length === 1 && moduleEvents.filter((e) => e.event === 'reminder').length === 1)
	hub.off('reminder', bad)
	remove()
	eq('off 解绑后不再收到', (hub.emit('reminder', { value: 8 }), seen.length), 1)
	check('订阅回调非函数被拒', (() => {
		try {
			hub.on('x', null)
			return false
		} catch {
			return true
		}
	})())
	broken.dispose()
	check('模块登记 / 移除都会通知内部 state-change', stateChanges.length === 3)
	hub.dispose()
}

console.log('\n4. 接力节律：sleep → rest-start → rest-end → wake')
{
	const w = makeWorld()
	setRelay(w.paths, [
		{ id: 's1', kind: 'sleep', date: '2026-12-26', time: '23:00' },
		{ id: 'w1', kind: 'wake', date: '2026-12-27', time: '07:00' },
		{ id: 's2', kind: 'sleep', date: '2026-12-27', time: '13:00' },
		{ id: 'w2', kind: 'wake', date: '2026-12-27', time: '14:00' },
	])
	let nowMs = AT('2026-12-26T22:59:00+08:00')
	const frontDesk = {
		current: { sessionId: 'desk-main', title: '主桌', source: 'front-desk' },
		readState() {
			return { current: this.current }
		},
		isCurrentMainAgent(agent) {
			return Boolean(agent && agent.id === this.current?.sessionId)
		},
	}
	const hub = makeHub(w, { nowRef: () => nowMs, frontDesk })
	const log = []
	const restingAtEmit = {}
	for (const event of HUB_EVENTS) {
		hub.on(event, (detail) => {
			log.push(`${event}@${detail.time ?? ''}`)
			if (['sleep', 'rest-start', 'rest-end', 'wake'].includes(event)) restingAtEmit[event] = hub.restState().resting
		})
	}
	const r0 = hub.restState()
	eq('睡前 phase=awake', r0.phase, 'awake')
	eq('睡前 resting=false', r0.resting, false)
	eq('主桌指针进入 restState', r0.mainSessionId, 'desk-main')
	check('restState 不含留言正文 / 人格 / 记忆字段', !JSON.stringify(r0).match(/letters|persona|memory|我是谁/))
	check('state 不含作息条目正文或事件标签', !JSON.stringify(hub.state()).includes('s1') && !JSON.stringify(hub.state()).includes('letters'))
	eq('下一棒是 sleep 23:00', hub.restState().next.kind, 'sleep')
	eq('下一棒时间 23:00', hub.restState().next.time, '23:00')

	nowMs = AT('2026-12-26T22:59:59+08:00')
	let res = hub.tick(nowMs)
	eq('睡前不催事件', res.events.length, 0)

	nowMs = AT('2026-12-26T23:00:05+08:00')
	res = hub.tick(nowMs)
	check('到点睡下：先 sleep 再 rest-start', res.events.map((e) => e.event).join(',') === 'sleep,rest-start', res.events.map((e) => e.event).join(','))
	eq('sleep 的 via=relay', res.events[0].detail.via, 'relay')
	eq('sleep 的 eventId=s1', res.events[0].detail.eventId, 's1')
	eq('rest-start 带窗口 23:00–07:00', res.events[1].detail.window, '23:00–07:00')
	eq('rest-start 带 since/time', res.events[1].detail.since.time, '23:00')
	eq('rest-start 带 until/time', res.events[1].detail.until.time, '07:00')
	eq('rest-start 带 mainSessionId', res.events[1].detail.mainSessionId, 'desk-main')
	eq('事件里已能读到 resting=true', restingAtEmit['rest-start'], true)
	const r1 = hub.restState()
	check('睡后 resting=true / phase=rest', r1.resting === true && r1.phase === 'rest')
	eq('睡后窗口', r1.window, '23:00–07:00')
	eq('睡后 next=wake 07:00', r1.next.kind + ' ' + r1.next.time, 'wake 07:00')

	nowMs = AT('2026-12-26T23:30:00+08:00')
	res = hub.tick(nowMs)
	eq('同一 sleep 不重复发事件', res.events.length, 0)

	nowMs = AT('2026-12-27T07:00:05+08:00')
	res = hub.tick(nowMs)
	check('到点醒来：先 rest-end 再 wake', res.events.map((e) => e.event).join(',') === 'rest-end,wake', res.events.map((e) => e.event).join(','))
	eq('wake 是今天第一次', res.events[1].detail.firstToday, true)
	eq('wake 的 via=relay', res.events[1].detail.via, 'relay')
	eq('wake 带 mainSessionId', res.events[1].detail.mainSessionId, 'desk-main')
	eq('rest-end 时已能读到 resting=false', restingAtEmit['rest-end'], false)
	eq('wake 时已能读到 resting=false', restingAtEmit['wake'], false)
	check('醒后 resting=false / phase=awake', hub.restState().resting === false && hub.restState().phase === 'awake')
	eq('state.firstWake 指到 w1', hub.state().firstWake.id, 'w1')
	eq('state.restForDay 8 小时 = 480 分钟', hub.state().restForDay.minutes, 480)
	eq('state.restForDay enough=true', hub.state().restForDay.enough, true)

	nowMs = AT('2026-12-27T13:00:05+08:00')
	res = hub.tick(nowMs)
	check('午睡：sleep 后 rest-start', res.events.map((e) => e.event).join(',') === 'sleep,rest-start')
	nowMs = AT('2026-12-27T14:00:05+08:00')
	res = hub.tick(nowMs)
	check('第二次醒来：rest-end + wake', res.events.map((e) => e.event).join(',') === 'rest-end,wake')
	eq('第二次醒来 firstToday=false', res.events[1].detail.firstToday, false)

	nowMs = AT('2026-12-27T14:01:00+08:00')
	res = hub.tick(nowMs)
	eq('没有新事件时不重复发', res.events.length, 0)
	check('事件顺序完整', log.join('|').includes('sleep@23:00|rest-start@23:00|rest-end@07:00|wake@07:00|sleep@13:00|rest-start@13:00|rest-end@14:00|wake@14:00'), log.join('|'))
	const stateDoc = JSON.parse(readFileSync(join(w.paths.runDir, HUB_STATE_FILE), 'utf8'))
	check('幂等文件存在且只记 fired 键', stateDoc.version === 1 && typeof stateDoc.fired === 'object' && Object.keys(stateDoc.fired).length >= 4)
	check('幂等键含 relay 事件但不含正文', JSON.stringify(stateDoc).includes('relay:2026-12-26:sleep:s1:23:00') && !JSON.stringify(stateDoc).includes('主桌'))
	hub.dispose()
}

console.log('\n5. 一次补发、重启落在休息段、状态对账')
{
	// 跨过整段睡 + 醒：按时间顺序补 sleep/rest-start/rest-end/wake
	const w = makeWorld()
	setRelay(w.paths, [
		{ id: 's1', kind: 'sleep', date: '2026-12-26', time: '23:00' },
		{ id: 'w1', kind: 'wake', date: '2026-12-27', time: '07:00' },
	])
	let nowMs = AT('2026-12-26T22:00:00+08:00')
	const hub = makeHub(w, { nowRef: () => nowMs })
	nowMs = AT('2026-12-27T08:00:00+08:00')
	let res = hub.tick(nowMs)
	check('跨过整段后按顺序补发', res.events.map((e) => e.event).join(',') === 'sleep,rest-start,rest-end,wake', res.events.map((e) => e.event).join(','))
	eq('补发完最终不在休息', hub.restState().resting, false)
	check('补发事件保留各自的时间戳', res.events[0].detail.at === '2026-12-26T15:00:00.000Z' && res.events[3].detail.at === '2026-12-26T23:00:00.000Z')
	hub.dispose()

	// 重启时落在休息段：不再补 rest-start，但醒来时仍发 rest-end + wake
	const w2 = makeWorld()
	setRelay(w2.paths, [
		{ id: 's1', kind: 'sleep', date: '2026-12-26', time: '23:00' },
		{ id: 'w1', kind: 'wake', date: '2026-12-27', time: '07:00' },
	])
	let nowMs2 = AT('2026-12-26T23:30:00+08:00')
	const hub2 = makeHub(w2, { nowRef: () => nowMs2 })
	const events2 = []
	for (const event of ['sleep', 'rest-start', 'rest-end', 'wake']) hub2.on(event, () => events2.push(event))
	eq('重启落在休息段：初始 resting=true', hub2.restState().resting, true)
	nowMs2 = AT('2026-12-26T23:45:00+08:00')
	eq('重启后不补发 sleep/rest-start', hub2.tick(nowMs2).events.length, 0)
	nowMs2 = AT('2026-12-27T07:00:05+08:00')
	res = hub2.tick(nowMs2)
	check('重启后的醒来仍发 rest-end + wake', res.events.map((e) => e.event).join(',') === 'rest-end,wake')
	check('重启不会重复补 rest-start', !events2.includes('rest-start'))
	hub2.dispose()

	// 对账：接力被改掉（睡下已不在），下一次 tick 以 reconcile 补 rest-end
	const w3 = makeWorld()
	setRelay(w3.paths, [{ id: 's1', kind: 'sleep', date: '2026-12-26', time: '23:00' }])
	let nowMs3 = AT('2026-12-26T23:00:05+08:00')
	const hub3 = makeHub(w3, { nowRef: () => nowMs3 })
	eq('只有 sleep 时处于休息段', hub3.restState().resting, true)
	setRelay(w3.paths, [])
	nowMs3 = AT('2026-12-26T23:31:00+08:00')
	res = hub3.tick(nowMs3)
	check('接力被改写后对账发出 rest-end', res.events.some((e) => e.event === 'rest-end' && e.detail.via === 'reconcile'), JSON.stringify(res.events.map((e) => e.event)))
	eq('对账后 resting=false', hub3.restState().resting, false)
	hub3.dispose()
}

console.log('\n6. 旧作息表模式：只发 wake / sleep，不造休息段')
{
	const w = makeWorld()
	addEntry(w.paths, { slot: 'wake', time: '07:00', event: '醒来', scope: 'base' })
	addEntry(w.paths, { slot: 'meal', time: '12:00', event: '吃饭', scope: 'base' })
	addEntry(w.paths, { slot: 'sleep', time: '23:00', event: '睡觉', scope: 'base' })
	let nowMs = AT('2026-12-26T06:59:00+08:00')
	const hub = makeHub(w, { nowRef: () => nowMs })
	const events = []
	for (const event of ['wake', 'sleep', 'rest-start', 'rest-end']) hub.on(event, (detail) => events.push({ event, via: detail.via, firstToday: detail.firstToday ?? null }))
	nowMs = AT('2026-12-26T07:00:05+08:00')
	let res = hub.tick(nowMs)
	check('旧表醒来发 wake via=schedule', res.events.length === 1 && res.events[0].event === 'wake' && res.events[0].detail.via === 'schedule')
	eq('旧表首次醒来 firstToday=true', res.events[0].detail.firstToday, true)
	nowMs = AT('2026-12-26T07:01:00+08:00')
	eq('旧表同一醒来不重复', hub.tick(nowMs).events.length, 0)
	nowMs = AT('2026-12-26T23:00:05+08:00')
	res = hub.tick(nowMs)
	check('旧表睡下发 sleep via=schedule', res.events.length === 1 && res.events[0].event === 'sleep' && res.events[0].detail.via === 'schedule')
	eq('旧表不产生休息段', hub.restState().resting, false)
	check('旧表不产生 rest-start / rest-end', !events.some((e) => e.event === 'rest-start' || e.event === 'rest-end'))
	check('旧表 next 指向下一棒 wake（次日 07:00）', hub.restState().next.kind === 'wake' && hub.restState().next.date === '2026-12-27')
	hub.dispose()
}

console.log('\n7. 主桌口径：只认明确锁定的前台桌')
{
	const w = makeWorld()
	let nowMs = AT('2026-12-26T10:00:00+08:00')
	const frontDesk = {
		current: null,
		readState() {
			return { current: this.current }
		},
		isCurrentMainAgent(agent) {
			return Boolean(this.current && agent && agent.id === this.current.sessionId)
		},
	}
	const hub = makeHub(w, { nowRef: () => nowMs, frontDesk, config: { mainSessionId: 'configured-desk' } })
	let desk = hub.mainDesk()
	check('无锁定前台桌时只退回配置，不赋主桌权限', desk.sessionId === 'configured-desk' && desk.locked === false && desk.source === 'config')
	eq('配置兜底不算当前主桌', hub.isCurrentMain({ id: 'configured-desk' }), false)
	eq('restState.mainSessionId 只认锁定主桌', hub.restState().mainSessionId, null)
	const seen = []
	hub.on('main-desk-change', (detail) => seen.push(detail))
	frontDesk.current = { sessionId: 'desk-a', title: 'A 桌', source: 'front-desk' }
	nowMs += 30000
	let res = hub.tick(nowMs)
	check('主桌切换发出 main-desk-change', res.events.some((e) => e.event === 'main-desk-change' && e.detail.sessionId === 'desk-a' && e.detail.previous === 'configured-desk'))
	desk = hub.mainDesk()
	check('锁定前台桌 locked=true / source=front-desk', desk.sessionId === 'desk-a' && desk.locked === true && desk.source === 'front-desk' && desk.title === 'A 桌')
	eq('isCurrentMain 认锁定主桌', hub.isCurrentMain({ id: 'desk-a' }), true)
	eq('isCurrentMain 不认别的桌', hub.isCurrentMain({ id: 'desk-b' }), false)
	eq('restState.mainSessionId 跟锁定主桌', hub.restState().mainSessionId, 'desk-a')
	eq('再次 tick 不重复发主桌事件', hub.tick(nowMs + 1000).events.filter((e) => e.event === 'main-desk-change').length, 0)
	frontDesk.current = null
	nowMs += 30000
	res = hub.tick(nowMs)
	check('主桌清空也发出 main-desk-change', res.events.some((e) => e.event === 'main-desk-change' && e.detail.sessionId === 'configured-desk' && e.detail.locked === false))
	hub.dispose()
}

console.log('\n8. 醒来页器官段落：只读、可预览、截断、异常不拦')
{
	const w = makeWorld()
	let nowMs = AT('2026-12-27T08:00:00+08:00')
	const hub = makeHub(w, { nowRef: () => nowMs })
	const calls = []
	hub.registerModule({
		slot: 'ear-mouth',
		id: 'ru-shi-wo-wen',
		name: '如是我闻',
		wakeContent(info) {
			calls.push(info)
			return {
				sections: [
					{ title: '耳朵与口', lines: ['昨天听见 3 句话。', 'x'.repeat(900)] },
					{ title: '', lines: ['没有标题也可以。'] },
					{ title: '空段', lines: ['   '] },
				],
			}
		},
	})
	hub.registerModule({
		slot: 'eyes',
		id: 'broken-eyes',
		name: '坏眼睛',
		wakeContent() {
			throw new Error('eyes boom')
		},
	})
	const collected = hub.collectWakeContent({ day: '2026-12-27', now: new Date(nowMs).toISOString(), timeZone: TZ, preview: true })
	eq('采集到 2 个有效段落', collected.sections.length, 2)
	eq('空段被丢弃', collected.sections[1].title, undefined)
	eq('超长行截到 600 字', collected.sections[0].lines[1].length, 600)
	check('模块异常进 moduleErrors，不抛出', collected.moduleErrors.length === 1 && collected.moduleErrors[0].module === 'broken-eyes')
	check('器官段落带 module id', collected.sections[0].module === 'ru-shi-wo-wen')
	eq('preview=true 原样传给器官', calls[0].preview, true)
	eq('day 原样传给器官', calls[0].day, '2026-12-27')

	const page = buildReturningPage({
		paths: w.paths,
		config: { timeZone: TZ },
		now: nowMs,
		hub,
		preview: true,
	})
	check('醒来页包含器官段标题与正文', page.text.includes('【耳朵与口】') && page.text.includes('昨天听见 3 句话。') && page.text.includes('没有标题也可以。'))
	check('醒来页不把 module 错误文本塞进正文', !page.text.includes('eyes boom'))
	check('醒来页返回 organModules 与 moduleErrors', page.organModules.includes('ru-shi-wo-wen') && page.moduleErrors.length === 1)
	const callCount = calls.length
	const noHub = buildReturningPage({ paths: w.paths, config: { timeZone: TZ }, now: nowMs })
	check('不传 hub 时醒来页不调用器官，也没有器官段落', calls.length === callCount && !noHub.text.includes('耳朵与口'))
	const previewCall = buildReturningPage({ paths: w.paths, config: { timeZone: TZ }, now: nowMs, hub })
	eq('普通 buildReturningPage 默认 preview=false', calls.at(-1).preview, false)
	// 40 行总上限（每段最多 8 行、最多 8 段）
	hub.registerModule({
		slot: 'blank-1',
		id: 'many-lines',
		wakeContent() {
			return { sections: [{ title: '很多行', lines: Array.from({ length: 20 }, (_, i) => `第 ${i + 1} 行`) }] }
		},
	})
	const clipped = hub.collectWakeContent({ preview: false })
	const handSection = clipped.sections.find((s) => s.module === 'many-lines')
	eq('单段最多 8 行', handSection.lines.length, 8)
	eq('总行数不超过 40 行', clipped.sections.reduce((n, s) => n + s.lines.length, 0) <= 40, true)
	hub.dispose()
}

console.log('\n9. Typert remote 契约与宿主接口边界')
{
	const w = makeWorld()
	setRelay(w.paths, [{ id: 's1', kind: 'sleep', date: '2026-12-26', time: '23:00' }, { id: 'w1', kind: 'wake', date: '2026-12-27', time: '07:00' }])
	const hub = makeHub(w, { nowRef: () => AT('2026-12-26T23:05:00+08:00') })
	const provided = []
	const ctx = { reflect: { provide(name, instance) { provided.push([name, instance]); return () => {} } } }
	const mount = installHubRemote(ctx, hub)
	check('挂载时 provide(shengWuZhong)', mount.mounted === true && provided.length === 1 && provided[0][0] === 'shengWuZhong')
	const inst = mount.instance
	check('实例即宿主拿到的对象', provided[0][1] === inst)
	check('typertRemote 绑定 service / serviceKey / namespace', inst.typertRemote.service === inst && inst.typertRemote.serviceKey === 'shengWuZhong' && inst.typertRemote.namespace === 'shengWuZhong')
	check('remote 契约自检 0 问题', remoteContractIssues(inst).length === 0, remoteContractIssues(inst).join('；'))
	check('remote 只暴露 3 个无参方法', REMOTE_METHODS.map((m) => m.name).join(',') === 'meta,hubStatus,restState' && REMOTE_METHODS.every((m) => m.params === null))
	const protoTable = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(inst), '@deepseek-ai/dsh-typert-protocol/remote-methods')
	check('远端方法描述符 version=1 / direct 调用', protoTable?.value?.version === 1 && protoTable.value.methods.every((m) => m.invocation.kind === 'direct' && m.method))
	check('宿主接口含登记、状态、主桌、事件订阅', ['registerModule', 'slots', 'restState', 'mainDesk', 'state', 'on', 'off'].every((key) => typeof inst[key] === 'function'))
	check('宿主接口不暴露 emit / tick / refresh / dispose', ['emit', 'tick', 'refresh', 'dispose'].every((key) => inst[key] === undefined))
	check('宿主接口属性一致', inst.slotIds.length === 7 && inst.serviceKey === 'shengWuZhong' && inst.events.includes('wake'))
	const meta = await inst.meta()
	eq('remote.meta() 返回基座中枢元信息', meta.role, 'base-hub')
	const rest = await inst.restState()
	check('remote.restState() 返回当前休息段且无留言正文', rest.resting === true && rest.phase === 'rest' && !('letters' in rest))
	eq('remote.restState() 的下一棒是 wake 07:00', rest.next.kind + ' ' + rest.next.time, 'wake 07:00')
	const status = await inst.hubStatus()
	check('remote.hubStatus() 返回槽位与状态', Array.isArray(status.slots) && status.slots.length === 7 && status.state.resting === true)
	eq('宿主通过同一实例登记槽位', inst.registerModule({ slot: 'ear-mouth', id: 'ru-shi-wen', name: '如是我闻' }).slot, 'ear-mouth')
	eq('登记后 remote.hubStatus() 可见', (await inst.hubStatus()).slots.find((s) => s.slot === 'ear-mouth').module.id, 'ru-shi-wen')
	const heard = []
	const off = inst.on('sleep', (d) => heard.push(d.event))
	hub.emit('sleep', { via: 'test' })
	off()
	hub.emit('sleep', { via: 'test' })
	eq('宿主可用 on / off 听事件', heard.length, 1)

	const noReflect = installHubRemote({}, hub)
	check('没有 reflect.provide 时仍返回可用的本地实例', noReflect.mounted === false && noReflect.instance.registerModule && (await noReflect.instance.restState()).resting === true)
	let boom = ''
	try {
		installHubRemote({ reflect: { provide() { throw new Error('occupied') } } }, hub)
	} catch (e) {
		boom = e.message
	}
	eq('provide 失败会抛出（由基座 apply 兜底记日志）', boom, 'occupied')
	hub.dispose()
}

console.log('\n10. 内部边界：没有把基座数据带进中枢')
{
	const w = makeWorld()
	writeFileSync(join(w.paths.personaDir, '我是谁.md'), '秘密人格')
	mkdirSync(w.paths.sharedDir, { recursive: true })
	writeFileSync(join(w.paths.sharedDir, '2026年12月26日.md'), '秘密日记')
	writeJson(join(w.paths.runDir, '休息时留言.json'), { version: 1, items: [{ id: 'l1', text: '秘密留言', createdAt: new Date().toISOString(), preview: false }] })
	const hub = makeHub(w)
	const all = JSON.stringify({ meta: hub.meta(), status: hub.status(), state: hub.state(), rest: hub.restState() })
	check('meta / status / state / restState 均不含人格、日记、留言正文', !all.includes('秘密人格') && !all.includes('秘密日记') && !all.includes('秘密留言'))
	check('restState 键集合固定', JSON.stringify(Object.keys(hub.restState()).sort()) === JSON.stringify(['day', 'mainSessionId', 'next', 'now', 'phase', 'relayActive', 'resting', 'since', 'time', 'timeZone', 'until', 'window'].sort()))
	check('HOST_HUB_METHODS 不含写入基座的方法', !HOST_HUB_METHODS.some((key) => /persona|memory|diary|schedule|letter/i.test(key)))
	hub.dispose()
}

console.log('\n11. 管理员视图与槽位分发开关')
{
	const w = makeWorld()
	const hub = makeHub(w)
	const received = []
	hub.registerModule({
		slot: 'ear-mouth',
		id: 'managed-ear',
		name: '可暂停的耳口',
		version: '0.1.0',
		capabilities: ['listen'],
		onEvent(event) {
			received.push(event)
		},
		wakeContent() {
			return { sections: [{ title: '器官段落', lines: ['醒来页内容'] }] }
		},
	})

	check('0.9.2 不再定义手动槽位事件', !HUB_EVENTS.includes('slot-enabled') && !HUB_EVENTS.includes('slot-disabled'))
	const before = hub.adminView()
	check('adminView 给出槽位、状态、持久连接记录和管理说明', before.available === true && Array.isArray(before.slots) && Array.isArray(before.connections) && typeof before.management.note === 'string')
	check('初始作息通道开启', before.slots.find((s) => s.slot === 'ear-mouth').scheduleEnabled === true)

	hub.emit('wake', { via: 'test', secretText: '不能进连接账本' })
	check('启用时器官收到作息事件', received.includes('wake'), received.join(','))
	const receivedBeforeDisable = received.length
	check('作息断传不影响醒来页主动采集', hub.collectWakeContent({}).sections.length === 1)

	const disabled = hub.setSlotEnabled('ear-mouth', false, '管理员停止作息传递')
	eq('断传操作返回 changed=true', disabled.changed, true)
	eq('槽位状态变为 scheduleEnabled=false', disabled.slot.scheduleEnabled, false)
	eq('旧 eventEnabled 兼容字段同步为 false', disabled.slot.eventEnabled, false)
	check('作息设置已落盘', existsSync(join(w.paths.runDir, HUB_SETTINGS_FILE)))
	hub.emit('sleep', { via: 'test' })
	eq('断传后不再向器官传递作息事件', received.length, receivedBeforeDisable)
	check('断传后仍可采集该槽位醒来页段落', hub.collectWakeContent({}).sections.length === 1)

	const admin = hub.adminView()
	check('adminView 标记作息断传槽位', admin.scheduleOffSlots.includes('ear-mouth') && admin.slots.find((s) => s.slot === 'ear-mouth').scheduleEnabled === false)
	eq('deliveryState=schedule-off', admin.slots.find((s) => s.slot === 'ear-mouth').deliveryState, 'schedule-off')
	check('手动断传不写真实上下线账本', admin.connections.every((e) => e.kind === 'connected' && e.moduleId === 'managed-ear'))
	check('连接账本不复制作息 payload 未知字段', JSON.stringify(admin.connections).includes('不能进连接账本') === false)

	const restarted = makeHub(w)
	check('重启后仍读回作息断传设置', restarted.adminView().scheduleOffSlots.includes('ear-mouth'))
	restarted.registerModule({
		slot: 'ear-mouth',
		id: 'managed-ear',
		name: '可断传的耳口',
		onEvent(event) {
			received.push('restart:' + event)
		},
	})
	restarted.emit('wake', { via: 'restart-test' })
	check('重启后断传策略仍阻止作息事件', !received.includes('restart:wake'))
	restarted.setSlotEnabled('ear-mouth', true)
	restarted.emit('wake', { via: 'restart-test' })
	check('恢复后器官重新收到作息事件', received.includes('restart:wake'))
	eq('重复启用返回 changed=false', restarted.setSlotEnabled('ear-mouth', true).changed, false)

	let invalidSlot = ''
	try {
		restarted.setSlotEnabled('not-a-slot', true)
	} catch (e) {
		invalidSlot = e.message
	}
	check('未知槽位开关被拒绝', invalidSlot.includes('没有槽位'))
	let invalidFlag = ''
	try {
		restarted.setSlotEnabled('eyes', 'yes')
	} catch (e) {
		invalidFlag = e.message
	}
	check('非布尔开关被拒绝', invalidFlag.includes('布尔值'))
	restarted.dispose()
	hub.dispose()
}

console.log('\n12. 作息门控：休息时保留边界事件，暂停普通器官事件')
{
	const w = makeWorld()
	let nowMs = AT('2026-12-26T22:59:00+08:00')
	setRelay(w.paths, [
		{ id: 'sleep-1', kind: 'sleep', date: '2026-12-26', time: '23:00' },
		{ id: 'wake-1', kind: 'wake', date: '2026-12-27', time: '07:00' },
	])
	const hub = makeHub(w, { nowRef: () => nowMs })
	const earEvents = []
	const blankEvents = []
	const disabledEvents = []
	const internalEvents = []
	hub.on('reminder', () => internalEvents.push('reminder'))
	hub.registerModule({ slot: 'ear-mouth', id: 'ear', onEvent: (event) => earEvents.push(event) })
	hub.registerModule({ slot: 'blank-1', id: 'blank-organ', onEvent: (event) => blankEvents.push(event) })
	hub.registerModule({ slot: 'eyes', id: 'manually-off', onEvent: (event) => disabledEvents.push(event) })
	hub.setSlotEnabled('eyes', false, '测试停止作息传递')
	earEvents.length = 0
	blankEvents.length = 0
	disabledEvents.length = 0

	nowMs = AT('2026-12-26T23:00:00+08:00')
	const sleepRes = hub.tick(nowMs)
	check('到睡点发出 sleep + rest-start', sleepRes.events.map((e) => e.event).join(',') === 'sleep,rest-start')
	check('耳口收到睡眠边界事件', ['sleep', 'rest-start'].every((event) => earEvents.includes(event)), earEvents.join(','))
	check('通用槽也收到睡眠边界事件', ['sleep', 'rest-start'].every((event) => blankEvents.includes(event)), blankEvents.join(','))
	check('手动断传槽不收到边界事件', disabledEvents.length === 0, disabledEvents.join(','))

	const restingSlot = hub.adminView().slots.find((s) => s.slot === 'ear-mouth')
	eq('管理视图标记作息暂停', restingSlot.schedulePaused, true)
	eq('已接入槽 deliveryState=schedule-paused', restingSlot.deliveryState, 'schedule-paused')
	check('管理视图声明保留的边界事件', JSON.stringify(hub.adminView().management.scheduleBoundaryEvents) === JSON.stringify(['sleep', 'rest-start', 'rest-end', 'wake']))

	hub.emit('reminder', { via: 'test' })
	hub.emit('main-desk-change', { via: 'test' })
	hub.emit('state-change', { via: 'test' })
	check('休息中普通作息提醒不发给耳口', !earEvents.includes('reminder'), earEvents.join(','))
	check('休息中普通作息提醒不发给通用槽', !blankEvents.includes('reminder'), blankEvents.join(','))
	check('器官作息通道不接收主桌 / 状态等基座内部事件', !earEvents.includes('main-desk-change') && !earEvents.includes('state-change'), earEvents.join(','))
	eq('中枢内部订阅者仍收到完整内部事件', internalEvents.length, 1)

	nowMs = AT('2026-12-27T07:00:00+08:00')
	const wakeRes = hub.tick(nowMs)
	check('醒来发出 rest-end + wake', wakeRes.events.map((e) => e.event).join(',') === 'rest-end,wake')
	check('耳口收到醒来边界事件', ['rest-end', 'wake'].every((event) => earEvents.includes(event)), earEvents.join(','))
	check('通用槽收到醒来边界事件', ['rest-end', 'wake'].every((event) => blankEvents.includes(event)), blankEvents.join(','))
	hub.emit('reminder', { via: 'after-wake' })
	check('醒来后普通事件恢复分发', earEvents.filter((e) => e === 'reminder').length === 1 && blankEvents.filter((e) => e === 'reminder').length === 1)
	const activeSlot = hub.adminView().slots.find((s) => s.slot === 'blank-1')
	eq('醒来后 schedulePaused=false', activeSlot.schedulePaused, false)
	eq('醒来后 deliveryState=active', activeSlot.deliveryState, 'active')
	hub.dispose()
}

console.log('\n13. 真实上下线 JSONL 账本与 rofm 日终信号')
{
	const w = makeWorld()
	const hub = makeHub(w)
	const handle1 = hub.registerModule({ slot: 'ear-mouth', id: 'life-ear', name: '耳口', version: '0.1.0' })
	hub.registerModule({ slot: 'ear-mouth', id: 'life-ear', name: '耳口', version: '0.1.1' })
	let conflict = ''
	try {
		hub.registerModule({ slot: 'ear-mouth', id: 'other-ear', name: '别的耳口' })
	} catch (e) {
		conflict = e.message
	}
	check('跨槽同 id 冲突仍被拒绝', conflict.includes('冲突'))
	handle1.dispose()
	eq('旧句柄释放不删除替换后的模块', hub.module('ear-mouth')?.id, 'life-ear')
	hub.dispose()

	const lines = readFileSync(join(w.paths.runDir, HUB_LIFECYCLE_FILE), 'utf8').trim().split(/\r?\n/).map(JSON.parse)
	const kinds = lines.map((row) => `${row.kind}:${row.reason}`)
	check('账本记录首次接入、替换断开、重登记和中枢关闭', kinds.includes('connected:registered') && kinds.includes('disconnected:replaced') && kinds.includes('connected:re-registered') && kinds.includes('disconnected:hub-disposed'), kinds.join('|'))
	check('账本不含作息 payload 或器官业务正文', lines.every((row) => !('secretText' in row) && !('text' in row)))

	const restarted = makeHub(w)
	const connections = restarted.adminView().connections
	check('重启后连接记录从 JSONL 读回且最新在前', Array.isArray(connections) && connections[0].kind === 'disconnected' && connections.some((row) => row.kind === 'connected'))

	let closeCalls = 0
	let receivedDetail = null
	restarted.registerModule({
		slot: 'blank-1',
		id: 'close-ok',
		name: '日终收尾器官',
		async onEvent(event, detail) {
			if (event !== 'daily-close') return
			closeCalls += 1
			receivedDetail = detail
			return { flushedRecords: 12, keptRecords: 34, internalText: '不应被基座汇总' }
		},
	})
	restarted.registerModule({
		slot: 'blank-2',
		id: 'close-boom',
		name: '日终失败器官',
		async onEvent(event) {
			if (event === 'daily-close') throw new Error('organ close boom')
		},
	})
	restarted.registerModule({ slot: 'blank-3', id: 'no-event', name: '无事件处理器' })
	restarted.setSlotEnabled('blank-1', false, '测试停止作息传递不应拦日终信号')
	const closePayload = {
		day: '2026-12-26',
		runId: '20261226-night',
		trigger: 'daily',
		window: { start: '2026-12-25T20:00:00.000Z', end: '2026-12-26T16:00:00.000Z' },
		dates: ['2026-12-25', '2026-12-26'],
	}
	const report = await restarted.runDailyClose(closePayload)
	eq('每个有 onEvent 的在线器官都收到日终信号', closeCalls, 1)
	eq('信号携带 rofm 区间', receivedDetail.window.start, closePayload.window.start)
	eq('信号携带 runId / trigger', `${receivedDetail.runId}:${receivedDetail.trigger}`, '20261226-night:daily')
	const okRow = report.results.find((row) => row.moduleId === 'close-ok')
	const badRow = report.results.find((row) => row.moduleId === 'close-boom')
	const noneRow = report.results.find((row) => row.moduleId === 'no-event')
	check('成功器官只回传白名单计数', okRow.ok === true && okRow.flushedRecords === 12 && okRow.keptRecords === 34 && !('internalText' in okRow))
	check('失败器官被隔离且带错误摘要', badRow.ok === false && badRow.error.includes('organ close boom'))
	check('无 onEvent 标记 unsupported 且不报错', noneRow.supported === false && noneRow.ok === true)
	const dry = await restarted.runDailyClose({ ...closePayload, dryRun: true })
	check('dry-run 不发送日终信号', dry.dryRun === true && closeCalls === 1)

	let closePayloadFromRofm = null
	const fakeHub = {
		async runDailyClose(payload) {
			closePayloadFromRofm = payload
			return { ok: true, results: [] }
		},
	}
	const successRofm = attachOrganCloseToRofm({
		async run() {
			return {
				runId: 'run-1', trigger: 'daily', window: { start: 's', end: 'e' },
				dates: [{ date: '2026-12-26' }], finishedAt: 'f',
			}
		},
	}, fakeHub)
	const successReport = await successRofm.run({})
	check('rofm 成功后经包装器触发日终信号', successReport.organClose?.ok === true && closePayloadFromRofm?.runId === 'run-1')
	check('包装器映射 rofm 区间和日期', closePayloadFromRofm.window.start === 's' && closePayloadFromRofm.dates.join(',') === '2026-12-26')
	let skippedCalls = 0
	const skippedRofm = attachOrganCloseToRofm({ async run() { return { skipped: 'already-running' } } }, { async runDailyClose() { skippedCalls += 1 } })
	await skippedRofm.run({})
	const dryRofm = attachOrganCloseToRofm({ async run() { return { dryRun: true } } }, { async runDailyClose() { skippedCalls += 1 } })
	await dryRofm.run({ dryRun: true })
	check('skipped 与 dry-run rofm 不触发器官信号', skippedCalls === 0)
	const brokenRofm = attachOrganCloseToRofm({ async run() { return { runId: 'run-2' } } }, { async runDailyClose() { throw new Error('close orchestration boom') } })
	let brokenReport = null
	let wrapperThrew = false
	try {
		brokenReport = await brokenRofm.run({})
	} catch {
		wrapperThrew = true
	}
	check('器官编排异常不改变 rofm 成功结果', !wrapperThrew && brokenReport.runId === 'run-2' && !('organClose' in brokenReport))
	restarted.dispose()
}

console.log('\n14. 0.9.4 查错回归：异步回调隔离、日终超时 / 快照、rofm 致命失败')
{
	const w = makeWorld()
	const warnLogs = []
	const logger = { info() {}, warn: (m) => warnLogs.push(String(m)), error() {} }
	const nowMs = AT('2026-12-26T22:00:00+08:00')
	const hub = createHub({ paths: w.paths, config: { timeZone: TZ }, logger, now: () => nowMs })
	eq('单个器官日终默认超时 5000ms', HUB_DAILY_CLOSE_TIMEOUT_MS, 5000)

	const unhandled = []
	const onUnhandled = (reason) => unhandled.push(reason)
	process.on('unhandledRejection', onUnhandled)
	try {
		const badHandle = hub.registerModule({ slot: 'blank-1', id: 'async-boom', name: '异步失败器官', async onEvent(event) { if (event === 'wake') throw new Error('async organ boom') } })
		const okHandle = hub.registerModule({ slot: 'blank-2', id: 'wake-receiver', name: '醒来接收者', onEvent(event) { if (event === 'wake') warnLogs.push('receiver-got-wake') } })
		const off = hub.on('wake', async () => { throw new Error('async listener boom') })
		hub.emit('wake', { at: '2026-12-26T22:00:00+08:00' })
		await new Promise((resolve) => setTimeout(resolve, 30))
		off()
		badHandle.dispose()
		okHandle.dispose()
	} finally {
		process.off('unhandledRejection', onUnhandled)
	}
	eq('异步 onEvent / 异步订阅者抛错不产生 unhandledRejection', unhandled.length, 0)
	check('异步 onEvent 失败记入告警且不拦后续器官', warnLogs.some((m) => m.includes('器官模块 async-boom 处理 wake 失败') && m.includes('async organ boom')) && warnLogs.includes('receiver-got-wake'), warnLogs.join('|'))
	check('异步订阅者失败记入告警', warnLogs.some((m) => m.includes('中枢订阅者处理 wake 失败') && m.includes('async listener boom')), warnLogs.join('|'))
	hub.dispose()

	const w2 = makeWorld()
	const warn2 = []
	const hub2 = createHub({ paths: w2.paths, config: { timeZone: TZ }, logger: { info() {}, warn: (m) => warn2.push(String(m)), error() {} }, now: () => nowMs })
	const signals = []
	let lateCalls = 0
	let neighborHandle = null
	hub2.registerModule({
		slot: 'blank-1', id: 'hang-organ', name: '卡死器官',
		onEvent(event, detail) {
			signals.push(`hang:${detail.window?.start}`)
			return new Promise(() => {}) // 永不 resolve
		},
	})
	hub2.registerModule({
		slot: 'blank-2', id: 'mutator-organ', name: '改坏 detail 的器官',
		async onEvent(event, detail) {
			signals.push('mutator')
			detail.window.start = 'tampered'
			detail.dates.push('2030-01-01')
			return { flushedRecords: 1 }
		},
	})
	neighborHandle = hub2.registerModule({
		slot: 'blank-3', id: 'neighbor-organ', name: '被邻居断开的器官',
		async onEvent() { signals.push('neighbor'); return { keptRecords: 0 } },
	})
	let lateCallsDuringClose = -1
	hub2.registerModule({
		slot: 'blank-4', id: 'dispose-neighbor-organ', name: '收尾时断开邻居的器官',
		async onEvent() {
			signals.push('dispose-neighbor')
			neighborHandle.dispose()
			hub2.registerModule({ slot: 'blank-3', id: 'late-organ', name: '收尾期间新接入器官', onEvent() { lateCalls += 1 } })
			return { clearedCaches: 0 }
		},
	})
	hub2.registerModule({
		slot: 'eyes', id: 'good-organ', name: '正常器官',
		async onEvent(event, detail) {
			signals.push(`good:${detail.window?.start}:${detail.dates.length}`)
			await new Promise((resolve) => setTimeout(resolve, 25))
			return { flushedRecords: 2, keptRecords: 4, archivedFiles: 3, freedBytes: Infinity, removedRecords: -1, secretText: '不应被汇总' }
		},
	})
	const closePayload2 = {
		day: '2026-12-26',
		runId: '20261226-stress',
		trigger: 'daily',
		window: { start: '2026-12-25T20:00:00.000Z', end: '2026-12-26T16:00:00.000Z' },
		dates: ['2026-12-25', '2026-12-26'],
	}
	const startedAt = Date.now()
	const report2 = await hub2.runDailyClose({ ...closePayload2, timeoutMs: 60 })
	const elapsed = Date.now() - startedAt
	lateCallsDuringClose = lateCalls
	const rowOf = (id) => report2.results.find((row) => row.moduleId === id)
	const hangRow = rowOf('hang-organ')
	const goodRow = rowOf('good-organ')
	check('卡死器官按超时记失败，不拖住日终返回', hangRow?.ok === false && hangRow?.supported === true && String(hangRow?.error).includes('超时'), show(hangRow))
	check('并行收尾：总耗时只受单个超时约束（不按器官数累加）', elapsed >= 55 && elapsed < 500, `elapsed=${elapsed}ms`)
	check('卡死器官之后的其他器官仍收到信号并完成', signals.includes('good:2026-12-25T20:00:00.000Z:2') && goodRow?.ok === true, signals.join('|'))
	check('每个器官拿到独立 detail，改坏不影响后面的器官', goodRow?.ok === true && report2.window.start === '2026-12-25T20:00:00.000Z' && report2.dates.length === 2)
	check('负数和 Infinity 计数不进汇总，合法白名单计数保留', goodRow?.flushedRecords === 2 && goodRow?.keptRecords === 4 && goodRow?.archivedFiles === 3 && !('freedBytes' in goodRow) && !('removedRecords' in goodRow) && !('secretText' in goodRow), show(goodRow))
	eq('本轮结果按登记顺序包含全部 5 个器官', report2.results.map((row) => row.moduleId).join(','), 'hang-organ,mutator-organ,neighbor-organ,dispose-neighbor-organ,good-organ')
	check('收尾期间被邻居断开的器官本轮仍收到信号', signals.includes('neighbor'))
	eq('收尾期间新接入的器官不混进本轮名单', lateCallsDuringClose, 0)
	check('卡死超时记入告警', warn2.some((m) => m.includes('hang-organ') && m.includes('超时')), warn2.join('|'))
	eq('收尾结束后迟到的 Promise 不产生未处理拒绝，也不再影响名单', hub2.module('blank-3')?.id, 'late-organ')

	let fatalCalls = 0
	const fatalRofm = attachOrganCloseToRofm({
		async run() {
			return { runId: 'run-fatal', trigger: 'daily', window: null, dates: [], errors: [{ stage: 'run', error: 'disk full' }], finishedAt: 'f' }
		},
	}, { async runDailyClose() { fatalCalls += 1 } })
	const fatalReport = await fatalRofm.run({})
	check('rofm 致命失败（stage=run）不发日终信号', fatalCalls === 0 && fatalReport.errors[0].stage === 'run' && !('organClose' in fatalReport))

	let softCalls = 0
	const softRofm = attachOrganCloseToRofm({
		async run() {
			return { runId: 'run-soft', trigger: 'daily', window: { start: 's', end: 'e' }, dates: [], errors: [{ stage: 'sessionQuery', error: 'no sessionQuery' }], finishedAt: 'f' }
		},
	}, { async runDailyClose() { softCalls += 1; return { ok: true, results: [] } } })
	const softReport = await softRofm.run({})
	check('rofm 仅有非致命告警时仍发日终信号', softCalls === 1 && softReport.organClose?.ok === true)

	// 无 onEvent 的器官与正常返回对象的器官在并行收尾下结果稳定
	const w3 = makeWorld()
	const hub3 = createHub({ paths: w3.paths, config: { timeZone: TZ }, logger: silent, now: () => nowMs })
	hub3.registerModule({ slot: 'blank-1', id: 'no-handler', name: '无事件处理器' })
	hub3.registerModule({ slot: 'blank-2', id: 'sync-good', name: '同步返回', onEvent(event, detail) { return { flushedRecords: 1, runIdSeen: detail.runId } } })
	const report3 = await hub3.runDailyClose({ ...closePayload2, runId: 'sync-1', timeoutMs: 80 })
	const syncRow = report3.results.find((row) => row.moduleId === 'sync-good')
	check('同步返回的器官在超时包装下仍正常汇总', syncRow?.ok === true && syncRow?.flushedRecords === 1 && report3.results.find((row) => row.moduleId === 'no-handler')?.supported === false)
	hub3.dispose()
}

for (const root of roots) {
	try {
		rmSync(root, { recursive: true, force: true })
	} catch {
		// 忽略清理失败
	}
}
console.log(`\n${passed} 项 ok / ${failed} 项 fail`)
console.log(failed === 0 ? '\n全部通过' : '\n未通过')
process.exit(failed === 0 ? 0 : 1)