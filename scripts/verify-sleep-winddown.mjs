#!/usr/bin/env node
/**
 * 0.7.0 自检：睡前缓冲——到点前 2–5 分钟先提醒「准备睡觉」，到点再进休息段。
 *
 * 覆盖：
 *   - 配置 sleepLeadMinutes 默认 5、2–5 范围（超界收拢）；
 *   - 只有「下一棒就是 sleep」且进入提前窗口才提醒；同一棒只提前提醒一次；
 *   - 提前的 2–5 分钟仍不算休息段；到点才进休息段、发睡下提醒；
 *   - 冷主桌也会先唤醒再送；没送到 / 抛错不补投、不写 pending、不反复重试；
 *   - 改了睡觉时间 → 旧缓冲作废、按新时间重新提醒；同一时间重设不重复提醒；
 *   - 跨午夜（00:05 睡 → 前一天 23:59 不提醒、00:00 提醒 5 分钟）；
 *   - 旧表模式（未启用接力）不插播睡前缓冲，照旧到点提醒。
 *
 * 全部跑在临时目录里，不碰真实数据。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createPaths } from '../lib/paths.js'
import { restNow } from '../lib/rest-letters.js'
import { addEntry } from '../lib/schedule.js'
import {
	dueRelaySleepWindDown,
	markRelayWindDownNotified,
	relayActive,
	relayEvents,
	setNextRelayEvent,
} from '../lib/schedule-relay.js'
import { createScheduler } from '../lib/scheduler.js'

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
const AT = (iso) => Date.parse(iso)
const roots = []

function world(configExtra = {}) {
	const root = mkdtempSync(join(tmpdir(), 'rwss-sleep-winddown-'))
	roots.push(root)
	const paths = createPaths(root)
	mkdirSync(paths.personaDir, { recursive: true })
	mkdirSync(paths.runDir, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	const { config } = normalizeConfig({ root, timeZone: TZ, ...configExtra }, {})
	const audit = createAudit(paths)
	return { root, paths, config, audit }
}

function setupRelay(w) {
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '23:30', date: '2026-12-24', now: AT('2026-12-24T10:00:00+08:00'), timeZone: TZ })
}

function makeScheduler(w, options = {}) {
	const calls = []
	let awake = 0
	const notifier = {
		notify: (notice) => {
			calls.push(notice)
			if (typeof options.notify === 'function') return options.notify(notice, calls.length)
			return { delivered: 'followup', sessionId: 'desk-main' }
		},
		ensureDefaultTargetAwake: async () => {
			awake += 1
			if (options.ensureThrows) throw new Error('cold')
			return { id: 'desk-main' }
		},
	}
	const sched = createScheduler({
		config: w.config,
		rofm: {},
		notifier,
		audit: w.audit,
		logger: silent,
		state: { load: () => ({}) },
		paths: w.paths,
		getDailyAt: () => '23:55',
		getWeeklyReview: () => w.config.weeklyReview,
	})
	return { sched, calls, awake: () => awake }
}

function auditRows(w) {
	if (!existsSync(w.paths.audit)) return []
	return readFileSync(w.paths.audit, 'utf8')
		.trim()
		.split('\n')
		.filter(Boolean)
		.map((line) => JSON.parse(line))
}

async function at(ms, fn) {
	const realNow = Date.now
	Date.now = () => ms
	try {
		return await fn()
	} finally {
		Date.now = realNow
	}
}

// ================================================================ A. 配置
{
	const def = normalizeConfig({ root: 'C:/tmp/rwss-winddown', timeZone: TZ }, {}).config
	check('sleepLeadMinutes 默认 5 分钟', def.sleepLeadMinutes === 5)
	const cases = [
		[2, 2],
		[5, 5],
		[1, 2],
		[0, 2],
		[9, 5],
		[3.7, 3],
		['4', 4],
		['oops', 5],
	]
	for (const [input, expected] of cases) {
		const c = normalizeConfig({ root: 'C:/tmp/rwss-winddown', timeZone: TZ, sleepLeadMinutes: input }, {}).config
		check(`sleepLeadMinutes=${JSON.stringify(input)} → ${expected}`, c.sleepLeadMinutes === expected, String(c.sleepLeadMinutes))
	}
}

// ================================================================ B. 纯函数：什么时候该提前提醒
{
	const w = world()
	setupRelay(w)
	const sleepEvent = relayEvents(w.paths).find((e) => e.kind === 'sleep')
	check('预检：接力里今晚 23:30 睡下', sleepEvent?.date === '2026-12-24' && sleepEvent.time === '23:30')

	const before = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:24:59+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('23:24:59（还有 5 分 1 秒）：还不提醒', before.length === 0)

	const first = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:25:00+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('23:25:00（正好提前 5 分钟）：提醒一次，remaining=5', first.length === 1 && first[0].remainingMinutes === 5 && first[0].leadMinutes === 5)
	check('提前项指向睡下这一棒（sleep / relay / 23:30）', first[0]?.slot === 'sleep' && first[0]?.relay === true && first[0]?.time === '23:30' && first[0]?.date === '2026-12-24' && first[0]?.event === '睡觉')
	check('提前项带 windDown 标记，和到点提醒区分开', first[0]?.windDown === true)

	const mid = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:27:10+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('23:27:10：remaining = ceil(2 分 50 秒) = 3', mid.length === 1 && mid[0].remainingMinutes === 3)
	const last = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:29:01+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('23:29:01：还剩不到 1 分钟也报 1 分钟', last.length === 1 && last[0].remainingMinutes === 1)
	const lastSec = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:29:59+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('23:29:59：仍在提前窗口', lastSec.length === 1 && lastSec[0].remainingMinutes === 1)

	const atTime = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:30:00+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('23:30:00 到点：不再算提前提醒（交给到点提醒）', atTime.length === 0)
	const after = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:30:30+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('到点之后：不会补发提前提醒', after.length === 0)

	const marked = markRelayWindDownNotified(w.paths, sleepEvent.id, '2026-12-24')
	check('markRelayWindDownNotified：记下这一棒的日期', marked === true && relayEvents(w.paths).find((e) => e.id === sleepEvent.id)?.windDownNotifiedOn === '2026-12-24')
	check('再次标记同一天：幂等（false）', markRelayWindDownNotified(w.paths, sleepEvent.id, '2026-12-24') === false)
	check('同一棒已提醒过：提前窗口里不再提醒', dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:26:00+08:00'), timeZone: TZ, leadMinutes: 5 }).length === 0)
}

// ================================================================ C. 2 / 3 / 4 分钟与超界
{
	const w = world()
	setupRelay(w)
	const c2 = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:27:59+08:00'), timeZone: TZ, leadMinutes: 2 })
	check('lead=2：23:27:59（还剩 2 分 1 秒）不提醒', c2.length === 0)
	const c2b = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:28:00+08:00'), timeZone: TZ, leadMinutes: 2 })
	check('lead=2：23:28:00 提醒，remaining=2', c2b.length === 1 && c2b[0].remainingMinutes === 2 && c2b[0].leadMinutes === 2)
	const c3 = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:27:00+08:00'), timeZone: TZ, leadMinutes: 3 })
	check('lead=3：23:27:00 提醒，remaining=3', c3.length === 1 && c3[0].remainingMinutes === 3 && c3[0].leadMinutes === 3)
	const c4 = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:26:00+08:00'), timeZone: TZ, leadMinutes: 4 })
	check('lead=4：23:26:00 提醒，remaining=4', c4.length === 1 && c4[0].remainingMinutes === 4 && c4[0].leadMinutes === 4)
	check('lead=1 被收拢为 2：23:27:00 不提醒', dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:27:00+08:00'), timeZone: TZ, leadMinutes: 1 }).length === 0)
	check('lead=1 被收拢为 2：23:28:00 提醒', dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:28:00+08:00'), timeZone: TZ, leadMinutes: 1 }).length === 1)
	check('lead=99 被收拢为 5：23:25:00 提醒', dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:25:00+08:00'), timeZone: TZ, leadMinutes: 99 }).length === 1)
}

// ================================================================ D. 只对紧挨着的下一棒生效
{
	const w = world()
	const t = AT('2026-12-24T13:00:00+08:00')
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '12:00', date: '2026-12-24', now: AT('2026-12-24T10:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'wake', time: '23:28', date: '2026-12-24', now: t, timeZone: TZ })
	// 到 23:29（23:28 的醒来已经到点）再接 23:30 这一棒睡下。
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '23:30', date: '2026-12-24', now: AT('2026-12-24T23:29:00+08:00'), timeZone: TZ })
	check('构造：下一棒是 23:28 醒来，再下一棒是 23:30 睡下', relayEvents(w.paths).filter((e) => e.date === '2026-12-24').map((e) => `${e.kind}@${e.time}`).join(',') === 'wake@08:00,sleep@12:00,wake@23:28,sleep@23:30')
	check('23:25（下一棒是醒来 23:28）：先不提醒睡觉', dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:25:00+08:00'), timeZone: TZ, leadMinutes: 5 }).length === 0)
	const near = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-24T23:29:00+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('醒来之后（23:29，下一棒是 23:30 睡下）：才提醒，remaining=1', near.length === 1 && near[0].time === '23:30' && near[0].remainingMinutes === 1)
}

// ================================================================ E. 跨午夜
{
	const w = world()
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-25', now: AT('2026-12-25T07:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '00:05', date: '2026-12-26', now: AT('2026-12-25T10:00:00+08:00'), timeZone: TZ })
	check('构造：12-25 08:00 醒，12-26 00:05 睡', relayEvents(w.paths).at(-1)?.date === '2026-12-26' && relayEvents(w.paths).at(-1)?.time === '00:05')
	check('12-25 23:59（还有 6 分钟）：不提醒', dueRelaySleepWindDown(w.paths, { now: AT('2026-12-25T23:59:00+08:00'), timeZone: TZ, leadMinutes: 5 }).length === 0)
	const midnight = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-26T00:00:20+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('跨午夜 12-26 00:00:20（还有 4 分 40 秒）：提醒，remaining=5，date=12-26', midnight.length === 1 && midnight[0].remainingMinutes === 5 && midnight[0].date === '2026-12-26' && midnight[0].time === '00:05')
	const later = dueRelaySleepWindDown(w.paths, { now: AT('2026-12-26T00:02:00+08:00'), timeZone: TZ, leadMinutes: 5 })
	check('跨午夜 00:02（还有 3 分钟）：remaining=3', later.length === 1 && later[0].remainingMinutes === 3)
}

// ================================================================ F. 调度器：提前提醒 → 到点进入休息
{
	const w = world()
	setupRelay(w)
	const sched = makeScheduler(w)
	try {
		await at(AT('2026-12-24T23:24:30+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:24:30：还没到提前窗口，不发提醒、不唤醒', sched.calls.length === 0 && sched.awake() === 0)
		})
		await at(AT('2026-12-24T23:25:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			const n = sched.calls[0]
			check('23:25:00：先唤醒主桌，再发一条睡前缓冲', sched.awake() === 1 && sched.calls.length === 1 && n?.kind === 'sleep-winddown')
			check('提醒摘要说清是睡前缓冲、还有约 5 分钟', n?.summary === '睡前缓冲：还有约 5 分钟到 23:30 睡觉', n?.summary)
			check('提醒正文：还有约 5 分钟 / 可以收尾 / 到 23:30 再真正去睡 / 不是任务', n?.text.includes('离 23:30 的睡觉时间还有约 5 分钟') && n?.text.includes('收一收手里的事') && n?.text.includes('到 23:30 再真正去睡') && n?.text.includes('不是任务') && n?.text.includes('要不要现在收尾'))
			check('提前提醒的 2–5 分钟仍不算休息段（restNow=false）', restNow(w.paths, { now: AT('2026-12-24T23:25:00+08:00'), timeZone: TZ }).resting === false)
			const rows = auditRows(w)
			const wd = rows.find((r) => r.kind === 'sleep-winddown')
			check('审计 sleep-winddown：记提前量 / 剩余 / 这棒 id，不补投', wd?.remainingMinutes === 5 && wd?.leadMinutes === 5 && wd?.day === '2026-12-24' && wd?.catchUp === false && Boolean(wd?.schedule))
			check('此时还没有到点的 schedule-reminder', !rows.some((r) => r.kind === 'schedule-reminder') && !rows.some((r) => r.kind === 'sleep-winddown-missed'))
			check('睡下事件的 windDownNotifiedOn 记下 12-24，notifiedOn 仍空', relayEvents(w.paths).find((e) => e.kind === 'sleep')?.windDownNotifiedOn === '2026-12-24' && relayEvents(w.paths).find((e) => e.kind === 'sleep')?.notifiedOn === null)
		})
		await at(AT('2026-12-24T23:25:31+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:25:31 再巡检：不重复提醒、不重复唤醒', sched.calls.length === 1 && sched.awake() === 1)
		})
		await at(AT('2026-12-24T23:29:59+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:29:59：仍然只有那一条提前提醒', sched.calls.length === 1 && sched.calls[0].kind === 'sleep-winddown')
		})
		await at(AT('2026-12-24T23:30:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			const n = sched.calls[1]
			check('23:30:00：到点发睡下提醒（第二条），照旧是 schedule-reminder', sched.calls.length === 2 && n?.kind === 'schedule-reminder' && n?.text.includes('23:30 — 睡觉'))
			check('到点才进入休息段（since 23:30）', restNow(w.paths, { now: AT('2026-12-24T23:30:00+08:00'), timeZone: TZ }).resting === true && restNow(w.paths, { now: AT('2026-12-24T23:30:00+08:00'), timeZone: TZ }).since?.time === '23:30')
			check('睡下事件 notifiedOn=12-24；windDown 记录仍在', relayEvents(w.paths).find((e) => e.kind === 'sleep')?.notifiedOn === '2026-12-24' && relayEvents(w.paths).find((e) => e.kind === 'sleep')?.windDownNotifiedOn === '2026-12-24')
			check('审计只有一条 sleep-winddown、一条 schedule-reminder', auditRows(w).filter((r) => r.kind === 'sleep-winddown').length === 1 && auditRows(w).filter((r) => r.kind === 'schedule-reminder').length === 1)
		})
		await at(AT('2026-12-24T23:30:30+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:30:30 再巡检：不重复', sched.calls.length === 2)
		})
	} finally {
		sched.sched.dispose()
	}
}

// ================================================================ G. 没送到 / 抛错：不补投、不重试、不进 pending
{
	const w = world()
	setupRelay(w)
	const sched = makeScheduler(w, {
		notify: (notice) => (notice.kind === 'sleep-winddown' ? { delivered: 'missed' } : { delivered: 'followup', sessionId: 'desk-main' }),
	})
	try {
		await at(AT('2026-12-24T23:25:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			const rows = auditRows(w)
			check('提前提醒没送到：记 sleep-winddown-missed（不记成功）', sched.calls.length === 1 && rows.some((r) => r.kind === 'sleep-winddown-missed' && r.catchUp === false) && !rows.some((r) => r.kind === 'sleep-winddown'))
			check('没送到不写普通 pending 队列', !existsSync(w.paths.pending) || !readFileSync(w.paths.pending, 'utf8').includes('睡前缓冲'))
			check('没送到也不写补投记录（睡觉不补）', !existsSync(w.paths.scheduleMissed))
			check('这一棒仍算已尝试（windDownNotifiedOn 记下），避免每 30 秒重试', relayEvents(w.paths).find((e) => e.kind === 'sleep')?.windDownNotifiedOn === '2026-12-24')
		})
		await at(AT('2026-12-24T23:26:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:26 再巡检：不重试提前提醒', sched.calls.length === 1 && auditRows(w).filter((r) => r.kind === 'sleep-winddown-missed').length === 1)
		})
		await at(AT('2026-12-24T23:30:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('到点仍然照常发睡下提醒', sched.calls.length === 2 && sched.calls[1].kind === 'schedule-reminder' && auditRows(w).some((r) => r.kind === 'schedule-reminder'))
		})
	} finally {
		sched.sched.dispose()
	}
}
{
	const w = world()
	setupRelay(w)
	const sched = makeScheduler(w, {
		notify: (notice) => {
			if (notice.kind === 'sleep-winddown') throw new Error('boom')
			return { delivered: 'followup', sessionId: 'desk-main' }
		},
	})
	try {
		await at(AT('2026-12-24T23:25:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			const rows = auditRows(w)
			check('提前提醒抛错：不把异常抛给调度器，记 sleep-winddown-missed + error', rows.some((r) => r.kind === 'sleep-winddown-missed' && r.error === 'boom'))
			check('抛错后这一棒也记下已尝试；不写 pending / 不补投', relayEvents(w.paths).find((e) => e.kind === 'sleep')?.windDownNotifiedOn === '2026-12-24' && (!existsSync(w.paths.pending) || !readFileSync(w.paths.pending, 'utf8').includes('睡前缓冲')) && !existsSync(w.paths.scheduleMissed))
		})
		await at(AT('2026-12-24T23:26:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('抛错之后不再重试', sched.calls.length === 1)
		})
		await at(AT('2026-12-24T23:30:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('到点仍照常发睡下提醒', sched.calls.length === 2 && sched.calls[1].kind === 'schedule-reminder')
		})
	} finally {
		sched.sched.dispose()
	}
}

// ================================================================ H. 改了睡觉时间：旧缓冲作废，新时间重新提醒；同一时间重设不重复
{
	const w = world()
	setupRelay(w)
	const sched = makeScheduler(w)
	try {
		await at(AT('2026-12-24T23:25:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:25 先按原 23:30 提醒一次', sched.calls.length === 1 && sched.calls[0].kind === 'sleep-winddown' && sched.calls[0].summary.includes('23:30'))
		})
		const sleepId = relayEvents(w.paths).find((e) => e.kind === 'sleep').id
		const moved = setNextRelayEvent(w.paths, { kind: 'sleep', time: '23:35', date: '2026-12-24', now: AT('2026-12-24T23:26:00+08:00'), timeZone: TZ })
		check('23:26 把睡下改到 23:35：同一棒原地改，windDownNotifiedOn 清零', moved.event.id === sleepId && moved.event.time === '23:35' && relayEvents(w.paths).find((e) => e.id === sleepId)?.windDownNotifiedOn === null)
		await at(AT('2026-12-24T23:30:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('改到 23:35 后：23:30 不再到点，重新按新时间提前 5 分钟提醒', sched.calls.length === 2 && sched.calls[1].kind === 'sleep-winddown' && sched.calls[1].text.includes('23:35') && sched.calls[1].text.includes('还有约 5 分钟'))
		})
		setNextRelayEvent(w.paths, { kind: 'sleep', time: '23:35', date: '2026-12-24', now: AT('2026-12-24T23:31:00+08:00'), timeZone: TZ })
		check('同一时间重设：windDownNotifiedOn 保留（不再提醒一次）', relayEvents(w.paths).find((e) => e.id === sleepId)?.windDownNotifiedOn === '2026-12-24')
		await at(AT('2026-12-24T23:32:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:32 再巡检：同一时间重设后不重复提醒', sched.calls.length === 2)
		})
		await at(AT('2026-12-24T23:35:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('23:35 到点：才发睡下提醒并进入休息段', sched.calls.length === 3 && sched.calls[2].kind === 'schedule-reminder' && sched.calls[2].text.includes('23:35 — 睡觉') && restNow(w.paths, { now: AT('2026-12-24T23:35:00+08:00'), timeZone: TZ }).resting === true)
		})
	} finally {
		sched.sched.dispose()
	}
}

// ================================================================ I. 配置 lead=2 走 scheduler
{
	const w = world({ sleepLeadMinutes: 2 })
	setupRelay(w)
	const sched = makeScheduler(w)
	try {
		await at(AT('2026-12-24T23:27:59+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('sleepLeadMinutes=2：23:27:59 不提醒', sched.calls.length === 0 && sched.awake() === 0)
		})
		await at(AT('2026-12-24T23:28:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('sleepLeadMinutes=2：23:28:00 提醒，摘要 / 正文都说约 2 分钟', sched.calls.length === 1 && sched.calls[0].summary === '睡前缓冲：还有约 2 分钟到 23:30 睡觉' && sched.calls[0].text.includes('还有约 2 分钟') && sched.calls[0].text.includes('到 23:30 再真正去睡'))
			check('lead=2 时 23:28 仍不算休息段', restNow(w.paths, { now: AT('2026-12-24T23:28:00+08:00'), timeZone: TZ }).resting === false)
			const wd = auditRows(w).find((r) => r.kind === 'sleep-winddown')
			check('审计 leadMinutes=2 / remainingMinutes=2', wd?.leadMinutes === 2 && wd?.remainingMinutes === 2)
		})
		await at(AT('2026-12-24T23:29:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('lead=2：23:29 再巡检不重复', sched.calls.length === 1)
		})
	} finally {
		sched.sched.dispose()
	}
}

// ================================================================ J. 旧表模式不插播；没启用接力照旧到点提醒
{
	const w = world()
	addEntry(w.paths, { slot: 'wake', time: '08:00', at: '2026-12-24T00:00:00.000Z' })
	addEntry(w.paths, { slot: 'meal', time: '12:30', at: '2026-12-24T00:00:00.000Z' })
	addEntry(w.paths, { slot: 'sleep', time: '23:30', at: '2026-12-24T00:00:00.000Z' })
	const sched = makeScheduler(w)
	try {
		check('预检：没有醒睡接力事件（旧表模式）', relayActive(w.paths) === false && relayEvents(w.paths).length === 0)
		await at(AT('2026-12-24T23:25:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('旧表模式 23:25：不插播睡前缓冲', sched.calls.length === 0 && sched.awake() === 0 && !auditRows(w).some((r) => r.kind === 'sleep-winddown'))
		})
		await at(AT('2026-12-24T23:30:00+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('旧表模式 23:30：照旧到点提醒睡觉（调度器仍是 1 条）', sched.calls.length === 1 && sched.calls[0].kind === 'schedule-reminder' && sched.calls[0].text.includes('23:30 — 睡觉'))
			check('旧表模式不产生休息段（只有接力才算）', restNow(w.paths, { now: AT('2026-12-24T23:30:00+08:00'), timeZone: TZ }).resting === false)
		})
	} finally {
		sched.sched.dispose()
	}
}

// ================================================================ K. 没有下一棒 / 下一棒是醒来
{
	const w = world()
	setupRelay(w)
	const sched = makeScheduler(w)
	try {
		// 已经到了睡下时间：下一棒缺着（未定醒来）。此时不应再发提前提醒。
		await at(AT('2026-12-24T23:30:05+08:00'), async () => {
			await sched.sched.runScheduleReminders()
			check('到点时还没定下一棒醒来：只发到点提醒，不再发提前提醒', sched.calls.length === 1 && sched.calls[0].kind === 'schedule-reminder')
		})
		await at(AT('2026-12-24T23:31:00+08:00'), async () => {
			setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-25', now: AT('2026-12-24T23:31:00+08:00'), timeZone: TZ })
			await sched.sched.runScheduleReminders()
			check('已在休息段、下一棒是明早醒来：不补提前提醒', sched.calls.length === 1)
		})
	} finally {
		sched.sched.dispose()
	}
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
