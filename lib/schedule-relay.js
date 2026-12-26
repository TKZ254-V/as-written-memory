/**
 * 醒睡接力（在旧「作息表」之外的一条活链）。
 *
 * 规则见 0.2.0 设计：
 *   - 醒来 → 睡去 是一对；睡去 → 下一次醒来 是休息段；按时间交替，可以多对。
 *   - 不预排整天：每次只定下一棒（醒后定下一次睡；睡下后定下一次醒）。
 *   - 每天第一次醒来之前的那一段（前一天最后一次睡 → 今天第一次醒）满 5 小时，才算今天有长休息。
 *   - 当天第一次醒来投醒来页；后面的醒来不重投。
 *   - 接力里的醒来和睡去到点都会提醒（只是提醒，不是任务）；醒来页仍只在当天第一次实际醒来时投。
 *   - 吃饭仍走旧作息表，只提醒，不自动挪；睡段盖住饭点也照常提醒。
 *   - 旧底表里的醒来 / 睡觉只作参考，不再当实际节点。
 *
 * 这个文件不碰旧作息表：旧 `人格/作息表.json` 原样保留；醒睡链另存
 * `<root>/人格/醒睡接力.json`，方便无损升级。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { DAY_RETENTION, MIN_SLEEP_MINUTES, effectiveEntries, isScheduleTime, loadEntries } from './schedule.js'
import { addDays, clampInt, clockTime, dateKey, isRecord, localTimeToMs, parseDateKey, randomId, readJson, writeJson } from './util.js'

export const RELAY_FILE = '醒睡接力.json'
export const RELAY_KINDS = Object.freeze({ wake: '醒来', sleep: '睡觉' })
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** 醒睡接力文件：和旧表同住在人格目录，单独一个文件。 */
export function relayFile(paths) {
	return join(paths.personaDir, RELAY_FILE)
}

function isDateKey(value) {
	return typeof value === 'string' && DAY_RE.test(value)
}

function stampOf(event) {
	return `${event.date} ${event.time}`
}

function minutesBetween(a, b) {
	const pa = a.date.split('-').map(Number)
	const pb = b.date.split('-').map(Number)
	const ta = a.time.split(':').map(Number)
	const tb = b.time.split(':').map(Number)
	return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2], tb[0], tb[1]) - Date.UTC(pa[0], pa[1] - 1, pa[2], ta[0], ta[1])) / 60000)
}

function normalizeEvent(raw) {
	if (!isRecord(raw) || typeof raw.id !== 'string' || !RELAY_KINDS[raw.kind]) return null
	if (!isDateKey(raw.date) || !isScheduleTime(raw.time)) return null
	return {
		id: raw.id,
		kind: raw.kind,
		date: raw.date,
		time: raw.time,
		createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
		notifiedOn: typeof raw.notifiedOn === 'string' ? raw.notifiedOn : null,
		windDownNotifiedOn: typeof raw.windDownNotifiedOn === 'string' ? raw.windDownNotifiedOn : null,
	}
}

function compareEvents(a, b) {
	return stampOf(a).localeCompare(stampOf(b)) || a.id.localeCompare(b.id)
}

function readRelayDoc(paths) {
	const raw = readJson(relayFile(paths), undefined)
	if (!isRecord(raw)) return { events: [], updatedAt: null }
	const events = Array.isArray(raw.events) ? raw.events.map(normalizeEvent).filter(Boolean).sort(compareEvents) : []
	return { events, updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null }
}

function writeRelayDoc(paths, doc, atIso) {
	// 留一点余量：日历只展示最近 31 天，但计算前夜和翻月时可能要看更早一天；这里留 62 天。
	const keepFrom = addDays(dateKey(Date.parse(atIso), 'UTC'), -62)
	const events = doc.events.filter((event) => event.date >= keepFrom).sort(compareEvents)
	writeJson(relayFile(paths), { version: 1, updatedAt: atIso, events })
	return events
}

function durationText(minutes) {
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	if (h > 0 && m > 0) return `${h} 小时 ${m} 分钟`
	if (h > 0) return `${h} 小时`
	return `${m} 分钟`
}

/** 全部醒睡事件，按时间升序。 */
export function relayEvents(paths) {
	return readRelayDoc(paths).events.map((event) => ({ ...event }))
}

/** 有没有开始用醒睡接力（一旦有事件，旧表的醒睡只作参考）。 */
export function relayActive(paths) {
	return readRelayDoc(paths).events.length > 0
}

/** 某天的醒睡事件（按时间升序）。 */
export function relayEventsOnDay(paths, day) {
	return relayEvents(paths).filter((event) => event.date === day)
}

/**
 * 某天的 5 小时检查：今天第一次醒来之前最后那一次睡 → 今天第一次醒。
 * 找不到第一次醒来 → null；找到但之前没有睡觉记录 → minutes=null / enough=null（记录不足，不硬判）。
 */
export function relayRestForDay(paths, day) {
	const events = relayEvents(paths)
	const firstWake = events.find((event) => event.kind === 'wake' && event.date === day)
	if (!firstWake) return { firstWake: null, sleep: null, minutes: null, enough: null }
	const before = events.filter((event) => stampOf(event) < stampOf(firstWake))
	const sleep = [...before].reverse().find((event) => event.kind === 'sleep') ?? null
	if (!sleep) return { firstWake, sleep: null, minutes: null, enough: null }
	const minutes = minutesBetween(sleep, firstWake)
	return { firstWake, sleep, minutes, enough: minutes >= MIN_SLEEP_MINUTES }
}

/** 当天第一次醒来的事件（没有就 null）。 */
export function relayFirstWake(paths, day) {
	return relayEvents(paths).find((event) => event.kind === 'wake' && event.date === day) ?? null
}

/** 某天作息表里实际生效的睡觉时间（没有就是 null）。 */
function effectiveSleepTime(paths, day) {
	const entry = effectiveEntries(paths, day).find((item) => item.slot === 'sleep')
	return entry && isScheduleTime(entry.time) ? entry.time : null
}

/**
 * 上一棒之后最早的一次「作息表睡觉」：
 *   - 从今天起找；若上一棒也是今天且睡觉时间不晚于它，就顺延到明天；
 *   - 上一棒在今天之前（比如昨天的醒来），今天这一棒就算「下一棒」——
 *     哪怕现在已经过了睡觉时间，也把今天这棒补上，让休息段马上开始；
 *   - 上一棒没有（接力空）时，同样从今天这一棒补起。
 */
function nextScheduleSleep(paths, previous, nowMs, timeZone) {
	const today = dateKey(nowMs, timeZone)
	let date = previous && previous.date > today ? previous.date : today
	let time = effectiveSleepTime(paths, date)
	if (!time) {
		date = addDays(date, 1)
		time = effectiveSleepTime(paths, date)
		if (!time) return null
	}
	if (previous && previous.date === date && time <= previous.time) {
		date = addDays(date, 1)
		time = effectiveSleepTime(paths, date)
		if (!time) return null
	}
	return { date, time }
}

/**
 * 作息表睡觉自动补接力（0.4.2）。
 *
 * 只碰「下一棒睡下」：
 *   - 接力里下一棒是已到点的醒来（或还没开始接力、调用方允许从睡下起）→ 按作息表的睡觉时间补一棒 sleep；
 *   - 下一棒是还没到点的 sleep，且这次是改作息表（传了 beforeSleep）→
 *     只有它正好是原来作息表那一棒时，才跟着新睡觉时间改；手动另定的睡下（如小睡）不覆盖；
 *   - 下一棒是还没到点的 wake、或已经在休息段里 → 不动。
 *
 * @param {{ now?: number, timeZone?: string, at?: string, beforeSleep?: Record<string, string|null>, startEmpty?: boolean }} [options]
 * @returns {{ action: 'added'|'updated'|'unchanged'|'skipped', reason: string, event?: {id:string,kind:'sleep',date:string,time:string}, replaced?: boolean, from?: {date:string,time:string} }}
 */
export function syncRelaySleepFromSchedule(paths, { now = Date.now(), timeZone = 'Asia/Shanghai', at, beforeSleep = null, startEmpty = false } = {}) {
	const nowMs = typeof now === 'number' ? now : now instanceof Date ? now.getTime() : Date.now()
	const atIso = at ?? new Date(nowMs).toISOString()
	const today = dateKey(nowMs, timeZone)
	const nowStamp = `${today} ${clockTime(nowMs, timeZone).slice(0, 5)}`

	return withRootLock(paths.root, () => {
		const events = relayEvents(paths)
		const last = events.at(-1) ?? null
		if (!last && !startEmpty) return { action: 'skipped', reason: 'relay-empty' }
		const lastFuture = Boolean(last && stampOf(last) > nowStamp)

		if (lastFuture) {
			if (last.kind !== 'sleep') return { action: 'skipped', reason: 'next-wake-pending' }
			const candidate = nextScheduleSleep(paths, events.at(-2) ?? null, nowMs, timeZone)
			if (!candidate) return { action: 'skipped', reason: 'no-schedule-sleep' }
			const current = { id: last.id, kind: 'sleep', date: last.date, time: last.time }
			if (last.date === candidate.date && last.time === candidate.time) return { action: 'unchanged', reason: 'already-synced', event: current }
			// 只有「按作息表改时间 / 加今天覆盖」时才对齐已有睡下；没带旧时间（定时器巡检）或对不上原作息表的不覆盖。
			const beforeTime = beforeSleep && Object.prototype.hasOwnProperty.call(beforeSleep, candidate.date) ? beforeSleep[candidate.date] : null
			if (!beforeTime || last.date !== candidate.date || last.time !== beforeTime) {
				return { action: 'skipped', reason: 'future-sleep-other', event: current }
			}
			const outcome = setNextRelayEvent(paths, { kind: 'sleep', time: candidate.time, date: candidate.date, now: nowMs, timeZone, at: atIso })
			return {
				action: 'updated',
				reason: 'schedule-sleep-changed',
				event: { id: outcome.event.id, kind: 'sleep', date: outcome.event.date, time: outcome.event.time },
				replaced: outcome.replaced === true,
				from: { date: last.date, time: last.time },
			}
		}

		if (last && last.kind === 'sleep') return { action: 'skipped', reason: 'resting' }
		const candidate = nextScheduleSleep(paths, last, nowMs, timeZone)
		if (!candidate) return { action: 'skipped', reason: 'no-schedule-sleep' }
		const outcome = setNextRelayEvent(paths, { kind: 'sleep', time: candidate.time, date: candidate.date, now: nowMs, timeZone, at: atIso })
		return {
			action: 'added',
			reason: 'schedule-sleep',
			event: { id: outcome.event.id, kind: 'sleep', date: outcome.event.date, time: outcome.event.time },
			replaced: outcome.replaced === true,
		}
	})
}

/** 某个 HH:mm 到点的醒睡提醒：接力里的「醒来」和「睡去」都会到点提醒。 */
export function dueRelayEntries(paths, { time, day }) {
	if (!isScheduleTime(time) || !isDateKey(day)) return []
	return relayEvents(paths)
		.filter((event) => event.date === day && event.time === time && event.notifiedOn !== day)
		.map((event) => ({
			id: event.id,
			time: event.time,
			event: RELAY_KINDS[event.kind],
			slot: event.kind,
			foundation: true,
			durationMinutes: null,
			relay: true,
			date: event.date,
		}))
}

function eventStartMs(event, timeZone) {
	const p = parseDateKey(event.date)
	if (!p) return Number.NaN
	const [hour, minute] = event.time.split(':').map(Number)
	return localTimeToMs({ ...p, hour, minute }, timeZone)
}

/**
 * 睡前缓冲（0.7.0）：下一棒是还没到点的 sleep、且距睡觉时间只剩 leadMinutes（2–5）分钟时，
 * 返回一条「准备睡觉」提醒；只对紧挨着的下一棒生效（下一棒是醒来 / 已在休息段里都不算）。
 *
 * 这 2–5 分钟仍算醒着：不算休息段、不锁输入，到点才真正进入休息。
 * 同一个睡下事件只提醒一次（windDownNotifiedOn 记下事件的日期）；到点后不再补发。
 *
 * @param {{ now?: number|Date, timeZone?: string, leadMinutes?: number }} [options]
 * @returns {{ id: string, time: string, event: string, slot: 'sleep', relay: true, date: string, remainingMinutes: number, leadMinutes: number, windDown: true }[]}
 */
export function dueRelaySleepWindDown(paths, { now = Date.now(), timeZone = 'UTC', leadMinutes = 5 } = {}) {
	const nowMs = typeof now === 'number' ? now : now instanceof Date ? now.getTime() : Date.now()
	const lead = clampInt(leadMinutes, 2, 5, 5)
	const events = relayEvents(paths)
	let next = null
	let start = Number.POSITIVE_INFINITY
	for (const event of events) {
		const t = eventStartMs(event, timeZone)
		if (!Number.isFinite(t) || t <= nowMs) continue
		next = event
		start = t
		break
	}
	if (!next || next.kind !== 'sleep') return []
	if (next.windDownNotifiedOn === next.date) return []
	const remainingMs = start - nowMs
	if (remainingMs > lead * 60000) return []
	const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000))
	return [
		{
			id: next.id,
			time: next.time,
			event: RELAY_KINDS.sleep,
			slot: 'sleep',
			relay: true,
			date: next.date,
			remainingMinutes,
			leadMinutes: lead,
			windDown: true,
		},
	]
}

/** 记下某条睡觉事件今天提醒过了。 */
export function markRelayNotified(paths, id, day) {
	return withRootLock(paths.root, () => {
		const doc = readRelayDoc(paths)
		const event = doc.events.find((item) => item.id === id)
		if (!event || event.notifiedOn === day) return false
		event.notifiedOn = day
		writeRelayDoc(paths, doc, new Date().toISOString())
		return true
	})
}

/** 记下某条睡觉事件的睡前缓冲已经提醒过（同一棒只提前提醒一次）。 */
export function markRelayWindDownNotified(paths, id, day) {
	return withRootLock(paths.root, () => {
		const doc = readRelayDoc(paths)
		const event = doc.events.find((item) => item.id === id)
		if (!event || event.windDownNotifiedOn === day) return false
		event.windDownNotifiedOn = day
		writeRelayDoc(paths, doc, new Date().toISOString())
		return true
	})
}

/**
 * 定下一棒的醒来 / 睡去。
 *
 * - 只能接在上一棒后面，醒睡交替：上一棒是醒来，这一棒只能是睡去；反之亦然。
 * - 一次只定下一个还没到的节点：如果上一棒还在未来，只能改它的时间，不能再排再下一棒。
 * - date 省略时自动落在上一棒之后最近的那个日期（比如今晚 22:00 睡，定 08:00 醒 → 明天 08:00）。
 * - 当天第一次醒来必须离前一次睡觉满 5 小时；当天的小睡（不是第一次醒）可以短。
 * - 没有前一次睡觉记录时允许先记下（5 小时暂时算不了，enough=null）。
 *
 * @param {{ kind: 'wake'|'sleep', time: string, date?: string, now?: number, timeZone?: string, at?: string }} input
 */
export function setNextRelayEvent(paths, { kind, time, date, now = Date.now(), timeZone = 'Asia/Shanghai', at } = {}) {
	if (!RELAY_KINDS[kind]) throw new Error('kind 只能是 wake（醒来）或 sleep（睡觉）')
	if (!isScheduleTime(time)) throw new Error('time 必须是 HH:mm（24 小时制，如 07:30）')
	if (date !== undefined && date !== null && !isDateKey(date)) throw new Error('date 必须是 YYYY-MM-DD')
	const nowMs = typeof now === 'number' ? now : now instanceof Date ? now.getTime() : Date.now()
	const today = dateKey(nowMs, timeZone)
	const nowStamp = `${today} ${clockTime(nowMs, timeZone).slice(0, 5)}`
	const atIso = at ?? new Date(nowMs).toISOString()

	return withRootLock(paths.root, () => {
		const doc = readRelayDoc(paths)
		const all = doc.events
		const last = all.at(-1) ?? null
		let base = all
		let replacing = null

		// 一次只定下一个节点：上一棒还在未来时，只能改它；不能继续往后排。
		if (last && stampOf(last) > nowStamp) {
			if (last.kind !== kind) {
				throw new Error(
					`下一次「${RELAY_KINDS[last.kind]}」已经定在 ${last.date} ${last.time}；等这一次到了，再定再下一次。`,
				)
			}
			replacing = last
			base = all.slice(0, -1)
		}

		const previous = base.at(-1) ?? null
		if (previous && previous.kind === kind) {
			throw new Error(`上一棒是「${RELAY_KINDS[previous.kind]}」，下一棒该是「${RELAY_KINDS[otherKind(kind)]}」；醒睡要成对交替。`)
		}

		let useDate = typeof date === 'string' ? date : null
		if (!useDate) {
			if (!previous) useDate = today
			else {
				useDate = previous.date
				if (time <= previous.time) useDate = addDays(useDate, 1)
			}
		}

		let stamp = `${useDate} ${time}`
		if (previous && stamp <= stampOf(previous)) {
			if (typeof date === 'string') {
				throw new Error(`下一棒要晚于上一棒（${stampOf(previous)}）；换一个更晚的时间或日期。`)
			}
			// 日期省略时上面已经推到明天；若还撞上（极端情况），就再推一天
			useDate = addDays(useDate, 1)
			stamp = `${useDate} ${time}`
		}

		const sameTiming = Boolean(replacing && replacing.date === useDate && replacing.time === time)
		const candidate = {
			id: replacing?.id ?? `r-${randomId().slice(0, 8)}`,
			kind,
			date: useDate,
			time,
			createdAt: replacing?.createdAt ?? atIso,
			notifiedOn: replacing?.notifiedOn ?? null,
			// 改了时间就是新的一棒：旧的睡前缓冲对应的是旧时刻，不能算数（0.7.0）。
			windDownNotifiedOn: sameTiming ? (replacing?.windDownNotifiedOn ?? null) : null,
		}

		// 5 小时：只查今天第一次醒来（前一天最后一次睡 → 今天第一次醒）。
		if (kind === 'wake') {
			const hadEarlierWakeSameDay = base.some((event) => event.kind === 'wake' && event.date === useDate)
			if (!hadEarlierWakeSameDay) {
				const sleep = [...base].reverse().find((event) => event.kind === 'sleep')
				if (sleep) {
					const rest = minutesBetween(sleep, candidate)
					if (rest < MIN_SLEEP_MINUTES) {
						throw new Error(
							`今天第一次醒来离前一次睡觉（${sleep.date} ${sleep.time}）只有 ${durationText(rest)}，不到 5 小时；至少要连续睡满 5 小时再定第一次醒来（小睡之后的醒来不在此列）。`,
						)
					}
				}
			}
		}

		const events = [...base, candidate].sort(compareEvents)
		writeRelayDoc(paths, { events }, atIso)
		const firstWake = events.find((event) => event.kind === 'wake' && event.date === useDate) ?? null
		let rest = null
		if (candidate.kind === 'wake' && firstWake && firstWake.id === candidate.id) {
			const sleep = [...events].filter((event) => stampOf(event) < stampOf(candidate)).reverse().find((event) => event.kind === 'sleep')
			rest = sleep
				? { sleep: { id: sleep.id, date: sleep.date, time: sleep.time }, minutes: minutesBetween(sleep, candidate), enough: minutesBetween(sleep, candidate) >= MIN_SLEEP_MINUTES }
				: { sleep: null, minutes: null, enough: null }
		}
		return { event: candidate, replaced: Boolean(replacing), firstWakeOfDay: Boolean(firstWake && firstWake.id === candidate.id), rest }
	})
}

function otherKind(kind) {
	return kind === 'wake' ? 'sleep' : 'wake'
}

function monthBounds(month) {
	const [y, m] = month.split('-').map(Number)
	const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
	return { first: `${month}-01`, last: `${month}-${String(lastDay).padStart(2, '0')}` }
}

/**
 * 日历（只读）：最近 31 天，或某个月在保留期内、且不超过今天的部分。
 * 每天返回：醒睡事件、旧表里的三餐 / 自由条目、旧表参考时间、第一次醒、5 小时结果。
 */
export function relayCalendar(paths, { today, month } = {}) {
	if (!isDateKey(today)) throw new Error('today 必须是 YYYY-MM-DD')
	const earliest = addDays(today, -(DAY_RETENTION - 1))
	let from = earliest
	let to = today
	if (month !== undefined && month !== null && month !== '') {
		if (typeof month !== 'string' || !MONTH_RE.test(month)) throw new Error('month 必须是 YYYY-MM')
		const { first, last } = monthBounds(month)
		from = first > earliest ? first : earliest
		to = last < today ? last : today
	} else {
		from = earliest
		to = today
	}
	const days = []
	if (from > to) return { from, to, today, retentionDays: DAY_RETENTION, days }
	const events = relayEvents(paths)
	const base = loadEntries(paths)
	const referenceWake = base.find((item) => item.slot === 'wake') ?? null
	const referenceSleep = base.find((item) => item.slot === 'sleep') ?? null
	for (let day = from; day <= to; day = addDays(day, 1)) {
		const dayEvents = events.filter((event) => event.date === day)
		const tableEntries = effectiveEntries(paths, day).filter((item) => item.slot !== 'wake' && item.slot !== 'sleep')
		const firstWake = dayEvents.find((event) => event.kind === 'wake') ?? null
		const firstWakeIndex = firstWake ? dayEvents.findIndex((event) => event.id === firstWake.id) : -1
		const items = []
		for (const event of dayEvents) {
			items.push({
				id: event.id,
				time: event.time,
				kind: event.kind,
				event: RELAY_KINDS[event.kind],
				source: 'relay',
				firstWake: event.id === firstWake?.id,
				notifiedOn: event.notifiedOn,
			})
		}
		for (const item of tableEntries) {
			items.push({
				id: item.id,
				time: item.time,
				kind: item.slot === 'meal' ? 'meal' : 'free',
				event: item.event,
				source: 'table',
				adminVisible: item.adminVisible,
				foundation: item.foundation,
				slot: item.slot,
				durationMinutes: item.durationMinutes ?? null,
				inherited: item.inherited === true,
				createdAt: item.createdAt ?? null,
				notifiedOn: item.notifiedOn ?? null,
			})
		}
		items.sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id))
		let rest = null
		if (firstWake) {
			const before = events.filter((event) => stampOf(event) < stampOf(firstWake))
			const sleep = [...before].reverse().find((event) => event.kind === 'sleep')
			if (sleep) {
				const minutes = minutesBetween(sleep, firstWake)
				rest = {
					sleep: { id: sleep.id, date: sleep.date, time: sleep.time },
					wake: { id: firstWake.id, date: firstWake.date, time: firstWake.time },
					minutes,
					enough: minutes >= MIN_SLEEP_MINUTES,
				}
			} else {
				rest = {
					sleep: null,
					wake: { id: firstWake.id, date: firstWake.date, time: firstWake.time },
					minutes: null,
					enough: null,
				}
			}
		}
		days.push({
			date: day,
			firstWakeId: firstWake?.id ?? null,
			rest,
			reference: {
				wake: referenceWake ? { id: referenceWake.id, time: referenceWake.time } : null,
				sleep: referenceSleep ? { id: referenceSleep.id, time: referenceSleep.time } : null,
			},
			items,
		})
	}
	return { from, to, today, retentionDays: DAY_RETENTION, days }
}
