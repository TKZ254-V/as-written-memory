#!/usr/bin/env node
/**
 * 0.4.2 自检：作息表睡觉自动补接力。
 *
 * 覆盖：
 *   - 设 / 改作息表的睡觉时间（add_schedule / update_schedule / plan_today）自动补上或对齐下一棒睡下；
 *   - 接力还没开始时，设睡觉也会从这一棒睡下开始；挂机巡检不会拿旧底表擅自启动接力；
 *   - 接力启用后，每一天醒来之后到睡觉前，调度器会按作息表把当晚的睡下补上；
 *   - 到了睡觉时间真的进入休息段、发出睡下提醒；
 *   - 手动另定的睡下（小睡）不覆盖；下一棒是还没到点的醒来、或已经在休息段里时不乱动；
 *   - 补过头（已经过了睡觉时间才补）按作息表那一棒补上，马上进入休息段。
 *
 * 全部跑在临时目录里，不碰真实数据。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createDiaryGuard } from '../lib/diary-guard.js'
import { createPaths } from '../lib/paths.js'
import { restNow } from '../lib/rest-letters.js'
import { addEntry, loadEntries } from '../lib/schedule.js'
import { relayActive, relayEvents, setNextRelayEvent } from '../lib/schedule-relay.js'
import { createScheduler } from '../lib/scheduler.js'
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
const AT = (iso) => Date.parse(iso)
const roots = []

function world() {
	const root = mkdtempSync(join(tmpdir(), 'rwss-sleep-sync-'))
	roots.push(root)
	const paths = createPaths(root)
	mkdirSync(paths.personaDir, { recursive: true })
	mkdirSync(paths.runDir, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const audit = createAudit(paths)
	const notifier = { notify: () => ({ delivered: 'followup' }), injectNotice: () => ({ delivered: 'queued' }) }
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

function setupSchedule(paths, { wake = '08:00', sleep = '23:30', meals = ['12:30', '18:30'] } = {}) {
	const at = '2026-12-23T00:00:00.000Z'
	addEntry(paths, { slot: 'wake', time: wake, at })
	for (const time of meals) addEntry(paths, { slot: 'meal', time, at })
	if (sleep) addEntry(paths, { slot: 'sleep', time: sleep, at })
}

function tool(w, name) {
	return w.tools.find((t) => t.name === name)
}
const exec = (name) => ({ name, agent: { id: 'desk-main' } })
const auditRows = (paths) => readFileSync(paths.audit, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))

/** 临时固定 Date.now（工具与调度器都用它），跑完恢复。 */
async function at(ms, fn) {
	const realNow = Date.now
	Date.now = () => ms
	try {
		return await fn()
	} finally {
		Date.now = realNow
	}
}

function makeScheduler(w, calls) {
	return createScheduler({
		config: w.config,
		rofm: {},
		notifier: { notify: (notice) => { calls.push(notice); return { delivered: 'followup', sessionId: 'desk-main' } } },
		audit: w.audit,
		logger: silent,
		state: { load: () => ({}) },
		paths: w.paths,
		getDailyAt: () => '23:55',
		getWeeklyReview: () => w.config.weeklyReview,
	})
}

// ================================================================ A. 设 / 改作息表睡觉 → 自动补 / 对齐
{
	const w = world()
	setupSchedule(w.paths, { sleep: null })
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T08:05:00+08:00'), timeZone: TZ })
	await at(AT('2026-12-24T09:00:00+08:00'), async () => {
		const add = tool(w, 'add_schedule')
		const r = await add.execute({ time: '23:30', slot: 'sleep', scope: 'base' }, exec('add_schedule'))
		const events = relayEvents(w.paths)
		check('add_schedule 加睡觉（底表，接力里下一棒是已到点的醒来）→ 自动补今晚睡下', r.ok === true && r.relaySync?.action === 'added' && r.relaySync?.reason === 'schedule-sleep' && events.length === 2 && events[1].kind === 'sleep' && events[1].date === '2026-12-24' && events[1].time === '23:30', JSON.stringify(r.relaySync))
		check('补上的睡下与作息表的睡觉时间一致，且带审计', events[1]?.id === r.relaySync?.event?.id && auditRows(w.paths).some((row) => row.kind === 'schedule-relay-synced' && row.via === 'schedule-add' && row.action == null && row.time === '23:30'))
		const sleepId = r.id

		await at(AT('2026-12-24T10:00:00+08:00'), async () => {
			const upd = tool(w, 'update_schedule')
			const u1 = await upd.execute({ id: sleepId, time: '23:00', scope: 'base' }, exec('update_schedule'))
			let ev = relayEvents(w.paths)
			check('update_schedule 改底表睡觉 23:30 → 23:00：下一棒睡下跟着改', u1.relaySync?.action === 'updated' && u1.relaySync?.from?.time === '23:30' && u1.relaySync?.event?.time === '23:00' && ev.length === 2 && ev[1].time === '23:00' && ev[1].date === '2026-12-24')
			check('更新走原地替换（睡下 id 不变，不新增一棒）', ev[1]?.id === r.relaySync?.event?.id && auditRows(w.paths).some((row) => row.kind === 'schedule-relay-synced' && row.via === 'schedule-update' && row.from?.time === '23:30' && row.time === '23:00'))

			const plan = tool(w, 'plan_today')
			const p1 = await plan.execute({ sleep: '22:45' }, exec('plan_today'))
			ev = relayEvents(w.paths)
			check('plan_today 把今天睡觉改成 22:45：下一棒睡下跟着改，底表仍是 23:00', p1.relaySync?.action === 'updated' && p1.relaySync?.from?.time === '23:00' && p1.relaySync?.event?.time === '22:45' && ev[1]?.time === '22:45' && w.paths && auditRows(w.paths).some((row) => row.kind === 'schedule-relay-synced' && row.via === 'schedule-plan'))

			const p2 = await plan.execute({ sleep: 'same' }, exec('plan_today'))
			ev = relayEvents(w.paths)
			check('plan_today 把睡觉切回「照旧」→ 睡下也回到当天生效的底表 23:00', p2.relaySync?.action === 'updated' && p2.relaySync?.from?.time === '22:45' && p2.relaySync?.event?.time === '23:00' && ev[1]?.time === '23:00')

			const wakeId = (await tool(w, 'list_schedule').execute({}, exec('list_schedule'))).entries.find((e) => e.slot === 'wake').id
			const beforeNonSleep = JSON.stringify(relayEvents(w.paths))
			const uWake = await upd.execute({ id: wakeId, time: '07:50', scope: 'base' }, exec('update_schedule'))
			check('改的不是睡觉：不碰接力、relaySync 为 null', uWake.relaySync === null && JSON.stringify(relayEvents(w.paths)) === beforeNonSleep)

			const u2 = await upd.execute({ id: sleepId, time: '23:15', scope: 'base' }, exec('update_schedule'))
			ev = relayEvents(w.paths)
			check('再改底表睡觉 23:00 → 23:15：下一棒睡下继续对齐', u2.relaySync?.action === 'updated' && u2.relaySync?.from?.time === '23:00' && u2.relaySync?.event?.time === '23:15' && ev[1]?.time === '23:15')
		})
	})
}

// ================================================================ B. 接力还没开始时，设睡觉从这一棒开始
{
	const w = world()
	setupSchedule(w.paths, { sleep: null })
	await at(AT('2026-12-24T10:00:00+08:00'), async () => {
		const r = await tool(w, 'add_schedule').execute({ time: '23:30', slot: 'sleep', scope: 'base' }, exec('add_schedule'))
		const events = relayEvents(w.paths)
		check('接力空时 add_schedule 设睡觉 → 自动从这一棒睡下开始（relayActive=true）', r.relaySync?.action === 'added' && relayActive(w.paths) === true && events.length === 1 && events[0].kind === 'sleep' && events[0].date === '2026-12-24' && events[0].time === '23:30')
		check('设置时还没到 23:30：此刻不算休息；到 23:31 算休息', restNow(w.paths, { now: AT('2026-12-24T23:29:00+08:00'), timeZone: TZ }).resting === false && restNow(w.paths, { now: AT('2026-12-24T23:31:00+08:00'), timeZone: TZ }).resting === true)
		check('补接力时记 via=schedule-add 的记事簿', auditRows(w.paths).some((row) => row.kind === 'schedule-relay-synced' && row.via === 'schedule-add' && row.time === '23:30'))
	})
}

// ================================================================ C. 挂机巡检：醒来后每天自动补当晚睡下；到点进休息 + 提醒
{
	const w = world()
	setupSchedule(w.paths)
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	const calls = []
	const sched = makeScheduler(w, calls)
	try {
		await at(AT('2026-12-24T08:01:00+08:00'), async () => {
			await sched.runScheduleReminders()
			let ev = relayEvents(w.paths)
			check('08:01 醒来已到点、今晚睡下还缺着：调度器按作息表自动补上 23:30 睡下', ev.length === 2 && ev[0].kind === 'wake' && ev[1].kind === 'sleep' && ev[1].date === '2026-12-24' && ev[1].time === '23:30')
			check('巡检补的睡下也记一笔（via=scheduler）', auditRows(w.paths).some((row) => row.kind === 'schedule-relay-synced' && row.via === 'scheduler' && row.time === '23:30'))
			check('早上补完后此刻不算休息', restNow(w.paths, { now: AT('2026-12-24T08:01:00+08:00'), timeZone: TZ }).resting === false)
		})
		await at(AT('2026-12-24T08:02:00+08:00'), async () => {
			await sched.runScheduleReminders()
			check('紧接着再巡检一次：不重复补', relayEvents(w.paths).filter((event) => event.kind === 'sleep').length === 1)
		})
		await at(AT('2026-12-24T23:30:05+08:00'), async () => {
			await sched.runScheduleReminders()
			const rest = restNow(w.paths, { now: AT('2026-12-24T23:30:05+08:00'), timeZone: TZ })
			const sleepCall = calls.find((n) => n.kind === 'schedule-reminder' && n.text.includes('23:30 — 睡觉'))
			check('到 23:30：真的进入休息段（since 23:30，直到下一次醒来）', rest.resting === true && rest.since?.date === '2026-12-24' && rest.since?.time === '23:30' && rest.until === null)
			check('到 23:30：接力里的睡下照常到点提醒', calls.length === 1 && sleepCall?.summary === '作息提醒：睡觉')
		})
		await at(AT('2026-12-24T23:31:00+08:00'), async () => {
			await sched.runScheduleReminders()
			check('同一晚只提醒一次、不重复补睡下', calls.length === 1 && relayEvents(w.paths).filter((event) => event.kind === 'sleep').length === 1)
		})
	} finally {
		sched.dispose()
	}
}

// ================================================================ D. 过了点才补：马上进休息段，不拖到明天
{
	const w = world()
	setupSchedule(w.paths)
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	const calls = []
	const sched = makeScheduler(w, calls)
	try {
		await at(AT('2026-12-24T23:40:00+08:00'), async () => {
			await sched.runScheduleReminders()
			const ev = relayEvents(w.paths)
			const rest = restNow(w.paths, { now: AT('2026-12-24T23:40:00+08:00'), timeZone: TZ })
			check('23:40 才发现今晚睡下没接上：按今天 23:30 这一棒补上，而不是排到明天', ev.length === 2 && ev[1].kind === 'sleep' && ev[1].date === '2026-12-24' && ev[1].time === '23:30')
			check('补上后此刻就在休息段（since 23:30）', rest.resting === true && rest.since?.time === '23:30')
			check('错过了 23:30 的提醒不补发（只有「睡觉不补」的老规则）', calls.length === 0)
		})
		await at(AT('2026-12-24T23:41:00+08:00'), async () => {
			await sched.runScheduleReminders()
			check('再巡检：不重复补', relayEvents(w.paths).filter((event) => event.kind === 'sleep').length === 1)
		})
	} finally {
		sched.dispose()
	}
}

// ================================================================ E. 手动另定的睡下（小睡）不被覆盖；小睡醒来后再接当晚
{
	const w = world()
	setupSchedule(w.paths)
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '14:00', date: '2026-12-24', now: AT('2026-12-24T09:00:00+08:00'), timeZone: TZ })
	const calls = []
	const sched = makeScheduler(w, calls)
	try {
		await at(AT('2026-12-24T09:01:00+08:00'), async () => {
			await sched.runScheduleReminders()
			const ev = relayEvents(w.paths)
			check('下一棒是手动定的小睡 14:00：巡检不拿作息表的 23:30 再补一棒', ev.length === 2 && ev[1].kind === 'sleep' && ev[1].time === '14:00')
		})
		const sleepId = loadEntries(w.paths).find((e) => e.slot === 'sleep').id
		await at(AT('2026-12-24T09:02:00+08:00'), async () => {
			const upd = await tool(w, 'update_schedule').execute({ id: sleepId, time: '23:00', scope: 'base' }, exec('update_schedule'))
			const ev = relayEvents(w.paths)
			check('改底表睡觉 23:30 → 23:00：下一棒是手动小睡，不覆盖它（跳过并说明）', upd.relaySync?.action === 'skipped' && upd.relaySync?.reason === 'future-sleep-other' && ev.length === 2 && ev[1].time === '14:00')
		})
		setNextRelayEvent(w.paths, { kind: 'wake', time: '14:30', date: '2026-12-24', now: AT('2026-12-24T14:31:00+08:00'), timeZone: TZ })
		await at(AT('2026-12-24T14:31:00+08:00'), async () => {
			await sched.runScheduleReminders()
			const ev = relayEvents(w.paths)
			check('小睡醒来（14:30 醒来已到点）后再巡检：按改过的底表 23:00 自动补当晚睡下', ev.length === 4 && ev[2].kind === 'wake' && ev[2].time === '14:30' && ev[3].kind === 'sleep' && ev[3].date === '2026-12-24' && ev[3].time === '23:00')
			check('小睡醒来后此刻不算休息', restNow(w.paths, { now: AT('2026-12-24T14:31:00+08:00'), timeZone: TZ }).resting === false)
		})
	} finally {
		sched.dispose()
	}
}

// ================================================================ F. 不乱动：下一棒是还没到点的醒来 / 已经在休息段里
{
	const w = world()
	setupSchedule(w.paths)
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '23:30', date: '2026-12-24', now: AT('2026-12-24T10:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-25', now: AT('2026-12-24T23:45:00+08:00'), timeZone: TZ })
	const sleepId = loadEntries(w.paths).find((e) => e.slot === 'sleep').id
	const calls = []
	const sched = makeScheduler(w, calls)
	try {
		await at(AT('2026-12-24T23:46:00+08:00'), async () => {
			await sched.runScheduleReminders()
			const upd = await tool(w, 'update_schedule').execute({ id: sleepId, time: '23:00', scope: 'base' }, exec('update_schedule'))
			const ev = relayEvents(w.paths)
			check('下一棒是还没到点的醒来（明早 08:00）：巡检不乱补睡下', ev.length === 3)
			check('此时改睡觉时间：不排到醒来前面，跳过并说明（next-wake-pending）', upd.relaySync?.action === 'skipped' && upd.relaySync?.reason === 'next-wake-pending' && ev.length === 3 && ev[2].kind === 'wake' && ev[2].date === '2026-12-25')
			check('此刻在休息段里：restNow=true（since 23:30，until 明早 08:00）', restNow(w.paths, { now: AT('2026-12-24T23:46:00+08:00'), timeZone: TZ }).until?.date === '2026-12-25')
		})
	} finally {
		sched.dispose()
	}
}
{
	const w = world()
	setupSchedule(w.paths)
	setNextRelayEvent(w.paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: AT('2026-12-24T07:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(w.paths, { kind: 'sleep', time: '23:30', date: '2026-12-24', now: AT('2026-12-24T10:00:00+08:00'), timeZone: TZ })
	const sleepId = loadEntries(w.paths).find((e) => e.slot === 'sleep').id
	const calls = []
	const sched = makeScheduler(w, calls)
	try {
		await at(AT('2026-12-24T23:40:00+08:00'), async () => {
			await sched.runScheduleReminders()
			const upd = await tool(w, 'update_schedule').execute({ id: sleepId, time: '23:00', scope: 'base' }, exec('update_schedule'))
			const ev = relayEvents(w.paths)
			check('已经在休息段里（最近一棒 sleep 23:30 已到点）：巡检不重复补', ev.length === 2)
			check('休息中改睡觉时间：不追加第二棒睡下、不改已经开始的休息（skipped resting）', upd.relaySync?.action === 'skipped' && upd.relaySync?.reason === 'resting' && ev.length === 2 && ev[1].time === '23:30')
		})
	} finally {
		sched.dispose()
	}
}

// ================================================================ G. 挂机巡检不拿旧底表擅自启动接力
{
	const w = world()
	setupSchedule(w.paths)
	const calls = []
	const sched = makeScheduler(w, calls)
	try {
		await at(AT('2026-12-24T23:30:05+08:00'), async () => {
			await sched.runScheduleReminders()
			check('接力还没开始：巡检不拿老作息表自动启动接力（仍按旧表睡觉提醒）', relayActive(w.paths) === false && relayEvents(w.paths).length === 0 && calls.length === 1 && calls[0].text.includes('23:30 — 睡觉'))
		})
	} finally {
		sched.dispose()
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
