/**
 * 定时任务：
 *   - 每天 dailyAt（本地时间）跑一次 rofm 日终归档；时间可以在界面里改，改完立刻重排。
 *   - 每周 weeklyReview.weekday 的 weeklyReview.time 提醒回看本周共同日记。
 *   - 作息表：到点提醒主会话——只是提醒，不是任务。
 *   - 启动时若错过了上一次日终运行，补跑一次（窗口自动延长）。
 *
 * 用自己的 setTimeout 而不是宿主定时器：两个 DSH 版本的定时器服务形态不同，
 * 自管定时器不依赖任何宿主服务，跨版本最稳。
 * @module
 */
import { dueEntries, loadEntries, markNotified } from './schedule.js'
import {
	dueRelayEntries,
	dueRelaySleepWindDown,
	markRelayNotified,
	markRelayWindDownNotified,
	relayActive,
	syncRelaySleepFromSchedule,
} from './schedule-relay.js'
import { recordMissedSchedule } from './schedule-catchup.js'
import { isSealed } from './seal.js'
import { addDays, clockTime, dateKey, localTimeToMs, parseDateKey } from './util.js'

const CATCH_UP_DELAY_MS = 15000
/** 作息表到点提醒的检查间隔（毫秒）：半小时之内必扫到每一分钟。 */
const SCHEDULE_TICK_MS = 30000

function msUntil(target) {
	return Math.max(0, target - Date.now())
}

export function createScheduler({ config, rofm, notifier, audit, logger, state, paths, getDailyAt, getWeeklyReview, hub = null }) {
	const tz = config.timeZone
	let dailyTimer = null
	let weeklyTimer = null
	let scheduleTimer = null
	let catchUpTimer = null
	let disposed = false

	function notifyHub(event, payload) {
		try {
			return hub?.emit?.(event, payload) ?? null
		} catch (e) {
			logger.warn?.(`中枢事件 ${event} 发布失败：${String(e?.message ?? e)}`)
			return null
		}
	}

	/** 当前生效的日终时刻（界面改过就是改过的）。 */
	function clock() {
		const raw = typeof getDailyAt === 'function' ? getDailyAt() : config.dailyAt
		const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(raw ?? '').trim())
		return m ? { hour: Number(m[1]), minute: Number(m[2]) } : config.dailyClock
	}

	function dailyTarget(from, key) {
		const p = parseDateKey(key)
		const c = clock()
		return localTimeToMs({ ...p, hour: c.hour, minute: c.minute }, tz)
	}

	/** 从 now 起下一次日终时刻。 */
	function nextDaily(now) {
		const today = dateKey(now, tz)
		const t = dailyTarget(now, today)
		if (t > now) return t
		return dailyTarget(now, addDays(today, 1))
	}

	/** now 之前最近一次日终时刻。 */
	function lastDailyBefore(now) {
		const today = dateKey(now, tz)
		const t = dailyTarget(now, today)
		if (t <= now) return t
		return dailyTarget(now, addDays(today, -1))
	}

	/** 当前生效的周回顾设置（界面改过就是改过的）。 */
	function weekly() {
		const raw = typeof getWeeklyReview === 'function' ? getWeeklyReview() : config.weeklyReview
		const weekday = Number.isInteger(raw?.weekday) && raw.weekday >= 0 && raw.weekday <= 6 ? raw.weekday : config.weeklyReview.weekday
		const text = typeof raw?.time === 'string' ? raw.time.trim() : ''
		const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text)
		return {
			enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : config.weeklyReview.enabled,
			weekday,
			hour: m ? Number(m[1]) : config.weeklyClock.hour,
			minute: m ? Number(m[2]) : config.weeklyClock.minute,
		}
	}

	function nextWeekly(now) {
		const w = weekly()
		let key = dateKey(now, tz)
		for (let i = 0; i < 8; i++) {
			const p = parseDateKey(key)
			const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()
			const t = localTimeToMs({ ...p, hour: w.hour, minute: w.minute }, tz)
			if (dow === w.weekday && t > now) return t
			key = addDays(key, 1)
		}
		return now + 7 * 86400000
	}

	/** 跑一次日终归档；成功（未被跳过）后顺手递一句「明天要不要晚点起床？」。 */
	async function runDailyTask() {
		if (paths && isSealed(paths)) return { skipped: 'sealed' }
		audit.append({ kind: 'rofm-scheduled', at: new Date().toISOString() })
		const report = await rofm.run({ trigger: 'daily' })
		if (!report || !report.skipped) {
			notifyHub('daily-archive-done', { trigger: 'daily', skipped: false })
			askTomorrowWake()
		}
		return report
	}

	/** 排下一次日终归档。 */
	function armDaily() {
		if (disposed) return
		if (dailyTimer) clearTimeout(dailyTimer)
		dailyTimer = setTimeout(async () => {
			if (disposed) return
			try {
				await runDailyTask()
			} catch (e) {
				logger.error?.(`rofm 日终运行失败：${String(e?.message ?? e)}`)
			} finally {
				armDaily()
			}
		}, msUntil(nextDaily(Date.now())))
		dailyTimer.unref?.()
	}

	/** 排下一次周回看提醒。 */
	function armWeekly() {
		if (disposed) return
		if (weeklyTimer) clearTimeout(weeklyTimer)
		weeklyTimer = null
		if (!weekly().enabled) return
		weeklyTimer = setTimeout(() => {
			if (disposed) return
			try {
				if (paths && isSealed(paths)) return
				notifier.notify({
					kind: 'weekly-review',
					summary: '回看本周共同日记',
					text: '〔如我所书·提醒〕今天是约定的回看日：请和管理员一起回看本周共同日记（档案楼三层）。可以用 diary_review 取本周内容。',
				})
			} catch (e) {
				logger.error?.(`周回看提醒失败：${String(e?.message ?? e)}`)
			} finally {
				armWeekly()
			}
		}, msUntil(nextWeekly(Date.now())))
		weeklyTimer.unref?.()
	}

	const DAY_END_NOTE = '今天有想留下的话吗？有就写两句，没有就早点睡。另外明天打算几点起？'

	/**
	 * 日终递一句：今天到这儿了；问一句有没有想留下的话、明天打算几点起。
	 * 只提一次、不追问、不记连续；不想写不用回，不想晚起也不用特意回，照旧。
	 * 搭在日终归档（rofm daily）之后，不另开一个定时器。
	 */
	function askTomorrowWake() {
		if (!paths || isSealed(paths)) return { asked: false, skipped: 'sealed' }
		// 0.2.0：已经用醒睡接力时，旧表的醒来只是参考；晚起由「睡下时定下一次醒来」自然决定。
		if (relayActive(paths)) {
			try {
				notifier.notify({
					kind: 'day-end-wake-question',
					summary: '今天到这儿了',
					text: `〔如我所书·小纸条〕今天到这儿了，早点休息。\n${DAY_END_NOTE}`,
				})
				audit.append({ kind: 'day-end-wake-question', asked: false, relay: true })
				return { asked: false, relay: true }
			} catch (e) {
				logger.warn?.(`日终递话失败：${String(e?.message ?? e)}`)
				return { asked: false, error: String(e?.message ?? e) }
			}
		}
		const wake = loadEntries(paths).find((item) => item.slot === 'wake')
		try {
			if (!wake) {
				notifier.notify({
					kind: 'day-end-wake-question',
					summary: '今天到这儿了',
					text: `〔如我所书·小纸条〕今天到这儿了，早点休息。\n${DAY_END_NOTE}`,
				})
				audit.append({ kind: 'day-end-wake-question', asked: false })
				return { asked: false }
			}
			notifier.notify({
				kind: 'day-end-wake-question',
				summary: '今天到这儿了',
				text: `〔如我所书·小纸条〕今天到这儿了。${DAY_END_NOTE}\n想晚一点的话，就用 set_tomorrow_wake 定个时间（只改明天一天，后天照旧 ${wake.time}）；不想就照旧，不用特意回。`,
			})
			audit.append({ kind: 'day-end-wake-question', asked: true, baseWake: wake.time })
			return { asked: true, baseWake: wake.time }
		} catch (e) {
			logger.warn?.(`日终递话失败：${String(e?.message ?? e)}`)
			return { asked: false, error: String(e?.message ?? e) }
		}
	}

	/**
	 * 到点提醒：作息表里的条目到时间就提醒主会话——只是提醒，不是任务。
	 *
	 * 主桌不在线时不把原始提醒塞进普通待投队列（免得过期了还逐条补）：
	 *   - 吃饭 / 自由条目记进「补投记录」，等主桌下次醒来 / 回到主桌时合成一份补上；
	 *   - 睡觉错过了就直接作废，不补；
	 *   - 已经送到的（steer / followup）不记，之后也不追它有没有照做。
	 */
	async function runScheduleReminders() {
		if (!paths) return
		if (isSealed(paths)) return
		const at = Date.now()
		const day = dateKey(at, tz)
		const clockText = clockTime(at, tz).slice(0, 5)
		// 0.4.2：接力启用后，下一棒睡下缺着就按作息表的睡觉时间自己补上（例如醒来后补今晚的睡下）。
		// 只补睡下，不启动旧表、不覆盖手动另定的睡下；失败不拦到点提醒。
		if (relayActive(paths)) {
			try {
				const synced = syncRelaySleepFromSchedule(paths, { now: at, timeZone: tz, at: new Date(at).toISOString() })
				if (synced.action === 'added' || synced.action === 'updated') {
					audit.append({
						kind: 'schedule-relay-synced',
						via: 'scheduler',
						schedule: synced.event.id,
						wakeSleep: 'sleep',
						date: synced.event.date,
						time: synced.event.time,
						replaced: synced.replaced === true,
						from: synced.from ?? null,
					})
				}
			} catch (e) {
				logger.warn?.(`作息表睡觉自动补接力失败：${String(e?.message ?? e)}`)
			}
		}
		const relayMode = relayActive(paths)
		// 0.8.0：先把节律推进到此刻——到点的 wake / sleep 与 rest-start / rest-end 在这里发出（有幂等键）。
		try {
			hub?.tick?.(at)
		} catch (e) {
			logger.warn?.(`中枢节律推进失败（不拦作息提醒）：${String(e?.message ?? e)}`)
		}
		// 0.7.0：睡觉前 2–5 分钟先递一句「准备睡觉」；这 2–5 分钟仍是醒着，到点才进休息段。
		const windDown = relayMode
			? dueRelaySleepWindDown(paths, { now: at, timeZone: tz, leadMinutes: config.sleepLeadMinutes })
			: []
		// 接力启用后，旧表里的醒来 / 睡觉只作参考，不再按旧表提醒；接力里的醒来 / 睡觉到点提醒，吃饭和自由条目照旧。
		const due = [
			...(relayMode ? dueEntries(paths, { time: clockText, day }).filter((entry) => entry.slot !== 'sleep' && entry.slot !== 'wake') : dueEntries(paths, { time: clockText, day })),
			...(relayMode ? dueRelayEntries(paths, { time: clockText, day }) : []),
		]
		// 1.6.1：只有确实有到点条目时才尝试唤醒主桌；主桌若冷着，先恢复成在线 Agent，
		// 下面的 notify() 才能 followup / steer 把提醒真正送进上下文。失败就照旧落 missed。
		if (due.length > 0 || windDown.length > 0) {
			try {
				await notifier.ensureDefaultTargetAwake?.()
			} catch (e) {
				logger.warn?.(`作息提醒唤醒主桌失败：${String(e?.message ?? e)}`)
			}
		}
		for (const entry of windDown) {
			// 先记下「这一棒的睡前缓冲已经提醒过」，同一个睡下事件只提前提醒一次。
			markRelayWindDownNotified(paths, entry.id, entry.date)
			try {
				const result = notifier.notify({
					kind: 'sleep-winddown',
					summary: `睡前缓冲：还有约 ${entry.remainingMinutes} 分钟到 ${entry.time} 睡觉`,
					text: `〔如我所书·提醒〕睡前缓冲：离 ${entry.time} 的睡觉时间还有约 ${entry.remainingMinutes} 分钟。可以开始收一收手里的事，慢慢准备睡了；到 ${entry.time} 再真正去睡。\n（这只是提前提醒，不是任务；要不要现在收尾，由你自己决定。）`,
					queueOnFailure: false,
				})
				const missed = result?.delivered === 'missed' || result?.delivered === 'queued'
				audit.append({
					kind: missed ? 'sleep-winddown-missed' : 'sleep-winddown',
					schedule: entry.id,
					time: entry.time,
					event: entry.event,
					day: entry.date,
					remainingMinutes: entry.remainingMinutes,
					leadMinutes: entry.leadMinutes,
					catchUp: false,
				})
			} catch (e) {
				audit.append({
					kind: 'sleep-winddown-missed',
					schedule: entry.id,
					time: entry.time,
					event: entry.event,
					day: entry.date,
					remainingMinutes: entry.remainingMinutes,
					leadMinutes: entry.leadMinutes,
					catchUp: false,
					error: String(e?.message ?? e),
				})
				logger.warn?.(`睡前缓冲提醒投递失败：${String(e?.message ?? e)}`)
			}
		}
		for (const entry of due) {
			// 先标记再提醒：同一条在一天里只提醒一次（跨进程也守住）
			if (entry.relay) markRelayNotified(paths, entry.id, day)
			else markNotified(paths, entry.id, day)
			try {
				const duration = entry.durationMinutes ? `（约 ${entry.durationMinutes} 分钟，时间只作参考）` : ''
				const result = notifier.notify({
					kind: 'schedule-reminder',
					summary: `作息提醒：${entry.event}`,
					text: `〔如我所书·提醒〕作息提醒：${entry.time} — ${entry.event}${duration}\n（这只是提醒，不是任务；要不要做由你自己决定。）`,
					queueOnFailure: false,
				})
				const missed = result?.delivered === 'missed' || result?.delivered === 'queued'
				if (missed) {
					// 睡觉错过了不补；醒来错过了也不补（醒来页会按第一次实际醒来投）；
					// 只有吃饭 / 自由条目才进补投记录。
					const catchUp = entry.slot !== 'sleep' && entry.slot !== 'wake'
					if (catchUp) recordMissedSchedule(paths, entry, day)
					audit.append({
						kind: 'schedule-reminder-missed',
						schedule: entry.id,
						time: entry.time,
						event: entry.event,
						slot: entry.slot ?? null,
						durationMinutes: entry.durationMinutes ?? null,
						catchUp,
						day,
					})
				} else {
					audit.append({ kind: 'schedule-reminder', schedule: entry.id, time: entry.time, event: entry.event, durationMinutes: entry.durationMinutes ?? null })
				}
			} catch (e) {
				logger.warn?.(`作息提醒投递失败：${String(e?.message ?? e)}`)
			}
			notifyHub('reminder', {
				day,
				time: entry.time,
				kind: entry.relay ? entry.kind ?? 'relay' : entry.slot ?? 'free',
				relay: Boolean(entry.relay),
			})
		}
	}

	/** 排下一次作息表检查。 */
	function armSchedule() {
		if (disposed) return
		if (scheduleTimer) clearTimeout(scheduleTimer)
		scheduleTimer = setTimeout(async () => {
			if (disposed) return
			try {
				await runScheduleReminders()
			} catch (e) {
				logger.warn?.(`作息提醒失败：${String(e?.message ?? e)}`)
			} finally {
				armSchedule()
			}
		}, SCHEDULE_TICK_MS)
		scheduleTimer.unref?.()
	}

	function start() {
		armDaily()
		armWeekly()
		armSchedule()
		if (!config.catchUpOnStart) return
		const last = state.load().lastRunAt ? Date.parse(state.load().lastRunAt) : Number.NaN
		const due = lastDailyBefore(Date.now())
		if (Number.isFinite(last) && last >= due - 60000) return // 上一次日终已经跑过
		catchUpTimer = setTimeout(async () => {
			if (disposed) return
			try {
				if (paths && isSealed(paths)) return
				audit.append({ kind: 'rofm-scheduled', at: new Date().toISOString(), catchUp: true })
				await rofm.run({ trigger: 'catch-up' })
			} catch (e) {
				logger.error?.(`rofm 补跑失败：${String(e?.message ?? e)}`)
			}
		}, CATCH_UP_DELAY_MS)
		catchUpTimer.unref?.()
	}

	/** 重排（日终时间在界面里改了之后调用）。 */
	function refresh() {
		armDaily()
		armWeekly()
		try {
			hub?.refresh?.()
		} catch (e) {
			logger.warn?.(`中枢节律刷新失败：${String(e?.message ?? e)}`)
		}
	}

	function dispose() {
		disposed = true
		for (const t of [dailyTimer, weeklyTimer, scheduleTimer, catchUpTimer]) {
			if (t) clearTimeout(t)
		}
		dailyTimer = null
		weeklyTimer = null
		scheduleTimer = null
		catchUpTimer = null
	}

	return { start, dispose, refresh, nextDaily, nextWeekly, lastDailyBefore, runScheduleReminders, askTomorrowWake, runDailyTask }
}
