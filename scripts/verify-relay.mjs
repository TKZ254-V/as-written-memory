#!/usr/bin/env node
/**
 * 0.2.0–0.2.3 自检：醒睡接力（多次醒来 / 睡去）+ 只读日历 + 装好后提醒 + 醒来到点提醒。
 *
 * 例：07:00 醒 → 08:30 睡 → 12:00 醒 → 22:00 睡 → 次日 08:00 醒。
 * 用临时目录，不碰真实数据。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createDiaryGuard } from '../lib/diary-guard.js'
import { createNotifier } from '../lib/notify.js'
import { createPaths } from '../lib/paths.js'
import { maybeRemindRelayStart, readRelayOnboarding, relayOnboardingFile } from '../lib/relay-onboarding.js'
import { buildReturningPage } from '../lib/returning.js'
import { addEntry, loadEntries, scheduleFile } from '../lib/schedule.js'
import { createScheduler } from '../lib/scheduler.js'
import {
	dueRelayEntries,
	markRelayNotified,
	relayActive,
	relayCalendar,
	relayEvents,
	relayFirstWake,
	relayRestForDay,
	setNextRelayEvent,
} from '../lib/schedule-relay.js'
import { createTools } from '../lib/tools.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}
const silent = { info() {}, warn() {}, error() {} }
const TZ = 'Asia/Shanghai'
const roots = []
function world() {
	const root = mkdtempSync(join(tmpdir(), 'rwss-relay-'))
	roots.push(root)
	const paths = createPaths(root)
	mkdirSync(paths.personaDir, { recursive: true })
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const audit = createAudit(paths)
	const notifier = { notify: () => ({ delivered: 'queued' }), injectNotice: () => ({ delivered: 'queued' }) }
	const guard = createDiaryGuard({ paths, config, audit, logger: silent, notifier })
	const tools = createTools({
		paths,
		config,
		audit,
		logger: silent,
		rofm: { run: async () => ({}) },
		guard,
		notifier,
		frontDesk: { isCurrentMainAgent: (agent) => agent?.id === 'desk-main' },
		goToDesk: { goToDesk: async () => ({}) },
	})
	return { root, paths, config, audit, notifier, guard, tools }
}
function addRelay(paths, kind, time, date, now, extra = {}) {
	return setNextRelayEvent(paths, { kind, time, date, now, timeZone: TZ, ...extra })
}
const AT = (iso) => Date.parse(iso)

// ================================================================ A. 用户举的那一天
{
	const w = world()
	const now = AT('2026-12-23T00:00:00+08:00')
	const w1 = addRelay(w.paths, 'wake', '07:00', '2026-12-21', now)
	const s1 = addRelay(w.paths, 'sleep', '08:30', '2026-12-21', now)
	const w2 = addRelay(w.paths, 'wake', '12:00', '2026-12-21', now)
	const s2 = addRelay(w.paths, 'sleep', '22:00', '2026-12-21', now)
	const w3 = addRelay(w.paths, 'wake', '08:00', '2026-12-22', now)
	check('07:00 醒 → 08:30 睡 → 12:00 醒 → 22:00 睡 → 次日 08:00 醒：5 棒都收下', relayEvents(w.paths).length === 5 && w1.event.kind === 'wake' && s1.event.time === '08:30' && w2.event.time === '12:00' && s2.event.time === '22:00' && w3.event.time === '08:00')
	check('一天可以有两对醒睡（两段醒来→睡去）', w1.firstWakeOfDay === true && w2.firstWakeOfDay === false && w3.firstWakeOfDay === true)
	const d1 = relayRestForDay(w.paths, '2026-12-21')
	check('12-21：第一次醒是 07:00；前夜没有记录，5 小时算不了（不硬判）', d1.firstWake?.time === '07:00' && d1.minutes === null && d1.enough === null)
	const d2 = relayRestForDay(w.paths, '2026-12-22')
	check('12-22：前一天最后一次睡 22:00 → 今天第一次醒 08:00 = 10 小时，够 5 小时', d2.firstWake?.time === '08:00' && d2.sleep?.date === '2026-12-21' && d2.sleep?.time === '22:00' && d2.minutes === 600 && d2.enough === true)
	check('08:30→12:00 的 3.5 小时只是小睡，不拿来凑长休息', d1.sleep === null && !relayRestForDay(w.paths, '2026-12-21').enough)
	check('relayFirstWake：取当天第一次醒来，不取第二次', relayFirstWake(w.paths, '2026-12-21')?.time === '07:00' && relayFirstWake(w.paths, '2026-12-22')?.time === '08:00')

	const cal = relayCalendar(w.paths, { today: '2026-12-22', month: '2026-12' })
	const day21 = cal.days.find((x) => x.date === '2026-12-21')
	const day22 = cal.days.find((x) => x.date === '2026-12-22')
	check('日历（2026-12，只到今天）：从 12-01 到 12-22 共 22 天', cal.from === '2026-12-01' && cal.to === '2026-12-22' && cal.days.length === 22)
	check('日历 12-21：4 个醒睡节点，第一次醒是 07:00', day21?.items.filter((x) => x.source === 'relay').length === 4 && day21?.items.filter((x) => x.firstWake).map((x) => x.time).join(',') === '07:00')
	check('日历 12-22：第一次醒 08:00，长休息 10 小时（够）', day22?.firstWakeId === day22?.items.find((x) => x.firstWake)?.id && day22?.rest?.minutes === 600 && day22?.rest?.enough === true)
	const calOnly = relayCalendar(w.paths, { today: '2026-12-22', month: '2027-01' })
	check('日历不向未来排期：未来的月份没有日子', calOnly.days.length === 0)
	check('relayActive 开始用了', relayActive(w.paths) === true)
}

// ================================================================ B. 5 小时与短睡
{
	const w = world()
	const now = AT('2026-12-23T00:00:00+08:00')
	addRelay(w.paths, 'wake', '07:00', '2026-12-21', now)
	addRelay(w.paths, 'sleep', '22:00', '2026-12-21', now)
	let err = ''
	try {
		addRelay(w.paths, 'wake', '02:00', '2026-12-22', now)
	} catch (e) {
		err = e.message
	}
	check('第二天第一次醒在 02:00（只睡 4 小时）被拒，并说清不到 5 小时', err.includes('4 小时') && err.includes('不到 5 小时'))
	let err2 = ''
	try {
		addRelay(w.paths, 'wake', '03:00', '2026-12-22', now)
	} catch (e) {
		err2 = e.message
	}
	check('正好 5 小时（22:00 → 03:00）可以', err2 === '' && relayRestForDay(w.paths, '2026-12-22').minutes === 300 && relayRestForDay(w.paths, '2026-12-22').enough === true)
}
{
	const w = world()
	const now = AT('2026-12-23T00:00:00+08:00')
	addRelay(w.paths, 'wake', '07:00', '2026-12-21', now)
	addRelay(w.paths, 'sleep', '08:30', '2026-12-21', now)
	addRelay(w.paths, 'wake', '12:00', '2026-12-21', now)
	check('当天不是第一次醒的小睡可以短（08:30 → 12:00 的 3.5 小时也收下）', relayEvents(w.paths).length === 3 && relayFirstWake(w.paths, '2026-12-21').time === '07:00')
}

// ================================================================ C. 醒睡成对、一棒一棒
{
	const w = world()
	const now = AT('2026-12-21T17:00:00+08:00')
	addRelay(w.paths, 'wake', '07:00', '2026-12-21', now)
	let err = ''
	try {
		addRelay(w.paths, 'wake', '08:00', '2026-12-21', now)
	} catch (e) {
		err = e.message
	}
	check('醒来不能接醒来（要成对交替）', err.includes('下一棒该是') && err.includes('睡觉'))
	addRelay(w.paths, 'sleep', '22:00', '2026-12-21', now)
	let pendingErr = ''
	try {
		addRelay(w.paths, 'wake', '08:00', '2026-12-22', now)
	} catch (e) {
		pendingErr = e.message
	}
	check('一次只定一个还没到的节点：22:00 睡还没到，先不能定再下一次醒', pendingErr.includes('已经定在 2026-12-21 22:00'))
	const replaced = addRelay(w.paths, 'sleep', '23:00', '2026-12-21', now)
	check('上一棒还在未来时可以改它的时间（22:00 → 23:00）', replaced.replaced === true && relayEvents(w.paths).length === 2 && relayEvents(w.paths).at(-1).time === '23:00')
	let orderErr = ''
	try {
		addRelay(w.paths, 'wake', '08:00', '2026-12-21', AT('2026-12-22T01:00:00+08:00'))
	} catch (e) {
		orderErr = e.message
	}
	check('下一棒必须晚于上一棒', orderErr.includes('晚于上一棒'))
}

// ================================================================ D. 工具 / 封存 / 旧表不动
{
	const w = world()
	const relayTool = w.tools.find((t) => t.name === 'set_next_wake_sleep')
	check('工具 set_next_wake_sleep 已注册', Boolean(relayTool) && w.tools.length === 47)
	check('工具描述说明醒睡接力与「一次只定下一个节点」', relayTool?.description.includes('醒睡接力') && relayTool?.description.includes('一次只定下一个还没到的节点'))
	let nonMain = ''
	try {
		await relayTool.execute({ kind: 'wake', time: '07:00' }, { name: 'set_next_wake_sleep', agent: { id: 'desk-other' } })
	} catch (e) {
		nonMain = e.message
	}
	check('只有当前主桌能定下一棒', nonMain.includes('只有当前主桌'))
	addEntry(w.paths, { slot: 'wake', time: '07:30', at: '2026-12-21T00:00:00.000Z' })
	addEntry(w.paths, { slot: 'meal', time: '12:30', at: '2026-12-21T00:00:00.000Z' })
	addEntry(w.paths, { slot: 'sleep', time: '23:30', at: '2026-12-21T00:00:00.000Z' })
	const before = JSON.stringify(loadEntries(w.paths))
	addRelay(w.paths, 'wake', '08:00', '2026-12-21', AT('2026-12-23T00:00:00+08:00'))
	check('旧参考表的条目原样保留（不迁移、不覆盖）', JSON.stringify(loadEntries(w.paths)) === before && loadEntries(w.paths).length === 3)
	check('醒睡接力另存一个文件，不写进旧作息表', loadEntries(w.paths).every((e) => e.id !== relayEvents(w.paths)[0].id))
	check('relayActive 在有事件时为 true', relayActive(w.paths) === true)
}

// ================================================================ E. 醒来页 / 提醒
{
	const w = world()
	const now = AT('2026-12-23T00:00:00+08:00')
	addRelay(w.paths, 'wake', '07:00', '2026-12-21', now)
	addRelay(w.paths, 'sleep', '08:30', '2026-12-21', now)
	addRelay(w.paths, 'wake', '12:00', '2026-12-21', now)
	addRelay(w.paths, 'sleep', '22:00', '2026-12-21', now)
	addRelay(w.paths, 'wake', '08:00', '2026-12-22', now)
	const page = buildReturningPage({ paths: w.paths, config: w.config, now: AT('2026-12-22T10:00:00+08:00') })
	check('醒来页：接力生效时写醒睡接力、当天第一次醒 08:00，不再说「今天还没安排」', page.text.includes('醒睡接力') && page.text.includes('醒来 08:00') && page.wakeTime === '08:00' && !page.text.includes('今天还没安排'))
	check('醒来页仍按当天第一次醒来算超时（10:00 醒于 08:00：晚 2 小时）', page.wakeOverslept === 120 && page.text.includes('晚了 2 小时'))
	const page21 = buildReturningPage({ paths: w.paths, config: w.config, now: AT('2026-12-21T13:00:00+08:00') })
	check('12-21 第一次醒是 07:00（不是第二次 12:00）', page21.wakeTime === '07:00' && page21.text.includes('醒来 07:00') && page21.wakeOverslept === 360)
	const wakeDue = dueRelayEntries(w.paths, { time: '12:00', day: '2026-12-21' })
	check('12:00 的醒来会到点提醒（slot=wake / event=醒来 / relay）', wakeDue.length === 1 && wakeDue[0].slot === 'wake' && wakeDue[0].event === '醒来' && wakeDue[0].relay === true)
	const during = dueRelayEntries(w.paths, { time: '22:00', day: '2026-12-21' })
	check('22:00 的睡去照样到点提醒', during.length === 1 && during[0].slot === 'sleep' && during[0].event === '睡觉')
	markRelayNotified(w.paths, wakeDue[0].id, '2026-12-21')
	check('同一天同一个醒来只提醒一次', dueRelayEntries(w.paths, { time: '12:00', day: '2026-12-21' }).length === 0)
	markRelayNotified(w.paths, during[0].id, '2026-12-21')
	check('同一晚的睡觉只提醒一次', dueRelayEntries(w.paths, { time: '22:00', day: '2026-12-21' }).length === 0)
	check('旧表文件仍在，且旧表提醒不被弄坏', Array.isArray(loadEntries(w.paths)) && typeof scheduleFile(w.paths) === 'string')
}
{
	// 0.2.3：到点醒来走真正的 scheduler：先唤醒目标，再发一条「作息提醒：醒来」；
	// 同一分钟再扫不重发。临时目录 + 固定 Date.now，不碰真实数据。
	const w = world()
	mkdirSync(w.paths.auditDir, { recursive: true })
	addRelay(w.paths, 'wake', '12:00', '2026-12-21', AT('2026-12-21T08:00:00+08:00'))
	const calls = []
	let awake = 0
	const notifier = {
		notify: (notice) => {
			calls.push(notice)
			return { delivered: 'followup', sessionId: 'desk-main' }
		},
		ensureDefaultTargetAwake: async () => {
			awake += 1
			return { id: 'desk-main' }
		},
	}
	const scheduler = createScheduler({
		config: w.config,
		rofm: { run: async () => ({}) },
		notifier,
		audit: w.audit,
		logger: silent,
		state: { load: () => ({}), save: () => {} },
		paths: w.paths,
		getDailyAt: () => w.config.dailyAt,
		getWeeklyReview: () => ({ enabled: false, weekday: 0, time: '20:00' }),
	})
	const realNow = Date.now
	Date.now = () => AT('2026-12-21T12:00:05+08:00')
	try {
		await scheduler.runScheduleReminders()
		await scheduler.runScheduleReminders()
	} finally {
		Date.now = realNow
		scheduler.dispose()
	}
	const auditRows = readFileSync(w.paths.audit, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
	check('到点醒来走 scheduler：先唤醒目标，再发「作息提醒：醒来」', awake === 1 && calls.length === 1 && calls[0].summary === '作息提醒：醒来' && calls[0].text.includes('12:00 — 醒来') && calls[0].text.includes('不是任务'))
	check('醒来提醒记 schedule-reminder 审计，不是 missed / catch-up', auditRows.some((row) => row.kind === 'schedule-reminder' && row.event === '醒来' && row.time === '12:00') && !auditRows.some((row) => row.kind === 'schedule-reminder-missed'))
	check('同一天同一个醒来，scheduler 只发一次', calls.length === 1)
}

// ================================================================ F. 0.2.1：装好后提醒主桌开始接力
{
	const w = world()
	addEntry(w.paths, { slot: 'wake', time: '07:30', at: '2026-12-21T00:00:00.000Z' })
	addEntry(w.paths, { slot: 'meal', time: '12:30', at: '2026-12-21T00:00:00.000Z' })
	addEntry(w.paths, { slot: 'sleep', time: '23:30', at: '2026-12-21T00:00:00.000Z' })
	const calls = []
	const notifier = {
		notify: (notice) => {
			calls.push(notice)
			return { delivered: 'followup', sessionId: 'desk-main' }
		},
	}
	const at = '2026-12-21T17:40:00+08:00'
	const first = maybeRemindRelayStart({ paths: w.paths, notifier, at, now: Date.parse(at) })
	check('0.2.1 装好后接力还没开始：给主桌递一条提醒', first.reminded === true && calls.length === 1 && calls[0].kind === 'relay-onboarding' && calls[0].summary.includes('醒睡接力'))
	check('提醒说清：还没开始 / 怎么定第一棒 / 旧表照旧', calls[0].text.includes('还没有开始') && calls[0].text.includes('set_next_wake_sleep') && calls[0].text.includes('一次只定一棒') && calls[0].text.includes('旧表'))
	check('提醒只是提醒：不自动写接力、不改旧表', relayActive(w.paths) === false && relayEvents(w.paths).length === 0 && loadEntries(w.paths).length === 3)
	const state = readRelayOnboarding(w.paths)
	check('提醒状态落盘（运行/relay-onboarding.json）', state.remindedAt === at && state.delivery === 'followup' && state.sessionId === 'desk-main')
	const second = maybeRemindRelayStart({ paths: w.paths, notifier, at: '2026-12-21T17:41:00+08:00', now: Date.parse('2026-12-21T17:41:00+08:00') })
	check('重载 / 再次加载不重复提醒', second.reminded === false && second.reason === 'already-reminded' && calls.length === 1)
}
{
	const w = world()
	addRelay(w.paths, 'sleep', '23:30', '2026-12-21', AT('2026-12-21T17:00:00+08:00'))
	const calls = []
	const res = maybeRemindRelayStart({
		paths: w.paths,
		notifier: { notify: (notice) => { calls.push(notice); return { delivered: 'followup' } } },
		at: '2026-12-21T17:40:00+08:00',
		now: Date.parse('2026-12-21T17:40:00+08:00'),
	})
	check('已启用接力：装好后不再提醒开始', res.reminded === false && res.reason === 'relay-active' && calls.length === 0 && readRelayOnboarding(w.paths).remindedAt === null)
}
{
	const w = world()
	let fail = true
	const calls = []
	const notifier = {
		notify: (notice) => {
			calls.push(notice)
			if (fail) {
				fail = false
				throw new Error('主桌没在线')
			}
			return { delivered: 'queued' }
		},
	}
	const at1 = '2026-12-21T17:40:00+08:00'
	const first = maybeRemindRelayStart({ paths: w.paths, notifier, at: at1, now: Date.parse(at1) })
	const afterFail = readRelayOnboarding(w.paths)
	check('第一次投递失败：不留「已提醒」、释放占位', first.reminded === false && calls.length === 1 && afterFail.remindedAt === null && afterFail.claimedAt === null)
	const at2 = '2026-12-21T17:42:00+08:00'
	const second = maybeRemindRelayStart({ paths: w.paths, notifier, at: at2, now: Date.parse(at2) })
	check('下一次加载可以补上；排队也算递出', second.reminded === true && calls.length === 2 && readRelayOnboarding(w.paths).remindedAt === at2 && readRelayOnboarding(w.paths).delivery === 'queued')
	const third = maybeRemindRelayStart({ paths: w.paths, notifier, at: '2026-12-21T17:43:00+08:00', now: Date.parse('2026-12-21T17:43:00+08:00') })
	check('补上后不再重复', third.reminded === false && third.reason === 'already-reminded' && calls.length === 2)
}
{
	// 用真实 notifier 走一遍：前台桌指针指向 desk-main，提醒应该送到主桌的 followup。
	const w = world()
	mkdirSync(w.paths.runDir, { recursive: true })
	writeFileSync(w.paths.frontDesk, JSON.stringify({ version: 1, current: { sessionId: 'desk-main', source: 'front-desk', title: '主桌' }, request: null, outbox: [], history: [] }), 'utf8')
	const delivered = []
	const makeAgent = (id) => ({ id, status: 'idle', session: { header: {} }, followup: (m) => delivered.push({ id, m }), steer: (m) => delivered.push({ id, m }), inject: (m) => delivered.push({ id, m }) })
	const agents = [makeAgent('desk-main'), makeAgent('desk-other')]
	const ctx = { get: (name) => (name === 'agents' ? { get: (id) => agents.find((a) => a.id === id), roots: () => agents, list: () => agents } : undefined) }
	const realNotifier = createNotifier({ ctx, paths: w.paths, config: w.config, audit: w.audit, logger: silent, getTerms: () => undefined })
	const at = '2026-12-21T17:40:00+08:00'
	const result = maybeRemindRelayStart({ paths: w.paths, notifier: realNotifier, at, now: Date.parse(at) })
	check('真实 notifier：提醒送到当前主桌（followup），不落到别桌', result.reminded === true && result.delivery === 'followup' && delivered.length === 1 && delivered[0].id === 'desk-main' && delivered[0].m.role === 'user' && delivered[0].m.content?.[0]?.text?.includes('醒睡接力') && delivered[0].m.source?.kind === 'ru-wo-su-shu')
	const auditRows = readFileSync(w.paths.audit, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
	check('真实 notifier：审计记下 notice-delivered（relay-onboarding）', auditRows.some((row) => row.kind === 'notice-delivered' && row.notice === 'relay-onboarding' && row.sessionId === 'desk-main'))
}
{
	// 模拟领取后进程崩掉、没来得及发：超过 2 分钟的占位应视为过期，下一次加载重新领取。
	const w = world()
	mkdirSync(w.paths.runDir, { recursive: true })
	writeFileSync(relayOnboardingFile(w.paths), JSON.stringify({ version: 1, remindedAt: null, claimedAt: '2026-12-21T17:30:00+08:00', delivery: null, sessionId: null }), 'utf8')
	const calls = []
	const notifier = { notify: (notice) => { calls.push(notice); return { delivered: 'queued' } } }
	const at = '2026-12-21T17:40:00+08:00'
	const res = maybeRemindRelayStart({ paths: w.paths, notifier, at, now: Date.parse(at) })
	check('领取后崩溃超过 2 分钟：过期占位可重新领取并补上提醒', res.reminded === true && calls.length === 1 && readRelayOnboarding(w.paths).remindedAt === at)
}

for (const root of roots) {
	try {
		rmSync(root, { recursive: true, force: true })
	} catch {
		// 忽略清理失败
	}
}
console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
