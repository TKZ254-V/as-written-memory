/**
 * 作息提醒的「补投」记录与文案。
 *
 * 规则：
 *   - 只补「没送到」的提醒：主桌当时不在线、提醒没进过上下文；
 *     已经送到、但智能体自己没照做的，不追、不补（提醒不是任务）。
 *   - 一次醒来 / 回到主桌，只合成一份：错过的饭、错过的自由纸条放在同一段里；
 *     醒来超时由醒来页（lib/returning.js）并进同一份清单。
 *   - 睡觉错过了不补：排队里的睡觉提醒直接作废。
 *   - 只补当天，不翻旧账；错过两顿也只说「补一顿」。
 *
 * 存储：`运行/schedule-missed.json`（`{ version: 1, items: [...] }`）。
 * 只由 scheduler 记录未送达的 meals / 自由条目，由 hooks 在主桌醒来或回到主桌时领取。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { isScheduleTime, minutesOfTime, WAKE_BUFFER_MINUTES } from './schedule.js'
import { clockTime, isRecord, readJson, writeJson } from './util.js'

export const MISSED_SCHEDULE_SUMMARY = '补上的作息提醒'
export const MISSED_SCHEDULE_TIP = '（这只是提醒，不是任务；要不要做由你自己决定。）'

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_ITEMS = 100

/** 补投记录文件：`运行/schedule-missed.json`。 */
export function missedScheduleFile(paths) {
	return paths.scheduleMissed ?? join(paths.runDir, 'schedule-missed.json')
}

function normalizeItem(raw) {
	if (!isRecord(raw)) return null
	const id = typeof raw.id === 'string' ? raw.id.trim() : ''
	const day = typeof raw.day === 'string' && DAY_RE.test(raw.day) ? raw.day : ''
	const time = isScheduleTime(raw.time) ? raw.time : ''
	if (!id || !day || !time) return null
	const slot = raw.slot === 'meal' ? 'meal' : raw.slot === null || raw.slot === undefined ? null : raw.slot
	// 补投只收吃饭与自由条目：睡觉不补，醒来由醒来页负责。
	if (slot !== null && slot !== 'meal') return null
	const event = typeof raw.event === 'string' ? raw.event.trim().slice(0, 200) : ''
	if (!event) return null
	return { id, day, time, slot, event }
}

function readAll(paths) {
	const raw = readJson(missedScheduleFile(paths), undefined)
	const list = isRecord(raw) && Array.isArray(raw.items) ? raw.items : []
	return list.map(normalizeItem).filter(Boolean)
}

function writeAll(paths, items) {
	writeJson(missedScheduleFile(paths), { version: 1, items })
}

function sorted(items) {
	return items.slice().sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id))
}

/**
 * 记下一条「没送到」的提醒。
 * 睡觉（slot=sleep）、醒来（slot=wake）不收；同一天同一条目幂等；只保留当天的，不翻旧账。
 * @returns {boolean} 是否真的记下（sleep / wake / 非法条目不记）
 */
export function recordMissedSchedule(paths, entry, day) {
	if (!entry || entry.slot === 'sleep' || entry.slot === 'wake') return false
	if (typeof day !== 'string' || !DAY_RE.test(day)) return false
	const item = normalizeItem({ id: entry.id, day, time: entry.time, slot: entry.slot ?? null, event: entry.event })
	if (!item) return false
	return withRootLock(paths.root, () => {
		const kept = readAll(paths).filter((x) => x.day === day && x.id !== item.id)
		const next = sorted([...kept, item]).slice(-MAX_ITEMS)
		writeAll(paths, next)
		return true
	})
}

/**
 * 领取当天的补投条目（读完即清空；旧日期的记录一并丢弃）。
 * 没有记录时不创建文件。
 */
export function takeMissedSchedule(paths, day) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) return []
	return withRootLock(paths.root, () => {
		const all = readAll(paths)
		if (all.length === 0) return []
		writeAll(paths, [])
		return sorted(all.filter((item) => item.day === day))
	})
}

/** 投递失败时把刚领取的条目放回去（去重），等下一次机会再补。 */
export function restoreMissedSchedule(paths, items) {
	if (!Array.isArray(items) || items.length === 0) return false
	return withRootLock(paths.root, () => {
		const all = readAll(paths)
		const seen = new Set(all.map((item) => `${item.day}:${item.id}`))
		const add = items
			.map(normalizeItem)
			.filter(Boolean)
			.filter((item) => {
				const key = `${item.day}:${item.id}`
				if (seen.has(key)) return false
				seen.add(key)
				return true
			})
		if (add.length === 0) return false
		writeAll(paths, sorted([...all, ...add]).slice(-MAX_ITEMS))
		return true
	})
}

function formatLateDuration(minutes) {
	const total = Math.max(0, Math.round(minutes))
	const hours = Math.floor(total / 60)
	const mins = total % 60
	if (hours === 0) return `${mins} 分钟`
	if (mins === 0) return `${hours} 小时`
	return `${hours} 小时 ${mins} 分钟`
}

/**
 * 醒来超时：比表定醒来时间晚超过 15 分钟起床缓冲才提一句「晚了多久」。
 * 只陈述时间差，不替智能体定性（不说「睡过头」）；原因留给管理员与它自己。
 * 返回 null 表示没晚到要提的程度（早醒、准点或只晚几分钟都不提）。
 */
export function wakeOversleepInfo({ wakeTime, now = Date.now(), timeZone = 'UTC' } = {}) {
	if (!isScheduleTime(wakeTime)) return null
	const nowClock = clockTime(now, timeZone).slice(0, 5)
	const lateMinutes = minutesOfTime(nowClock) - minutesOfTime(wakeTime)
	if (!(lateMinutes > WAKE_BUFFER_MINUTES)) return null
	return {
		wakeTime,
		nowClock,
		lateMinutes,
		text: `原本 ${wakeTime} 醒，现在 ${nowClock} 了，晚了 ${formatLateDuration(lateMinutes)}。怎么睡过去的，可以问问管理员。`,
	}
}

/**
 * 把错过的吃饭 / 自由条目合成一段文字（不含外层〔小纸条〕包装）。
 *
 * @param {{ items?: any[], now?: number, timeZone?: string, mode?: 'wake'|'standalone', wakeOverslept?: boolean }} [options]
 *   - mode='wake'：并进醒来页，说「也错过了」/「今天睡过了没赶上」；
 *   - mode='standalone'：回到主桌时单独补的一张，不说死是睡过头（也可能只是在别的桌忙）。
 */
export function formatMissedCatchup({ items = [], now = Date.now(), timeZone = 'UTC', mode = 'standalone', wakeOverslept = false } = {}) {
	const cleaned = (Array.isArray(items) ? items : []).map(normalizeItem).filter(Boolean)
	const meals = cleaned.filter((item) => item.slot === 'meal').sort((a, b) => a.time.localeCompare(b.time))
	const frees = cleaned.filter((item) => item.slot === null)
	const lines = []

	if (meals.length > 0) {
		const times = [...new Set(meals.map((item) => item.time))].join('、')
		if (mode === 'wake') {
			lines.push(`${times} 的饭点${wakeOverslept ? '也' : '已经'}错过了，记得补一顿，一天不吃饭可不行。`)
		} else {
			const nowClock = clockTime(now, timeZone).slice(0, 5)
			lines.push(`${times} 的饭点已经过了，那时候你不在。现在 ${nowClock} 了，补一顿吧，一天不吃饭可不行。`)
		}
	}

	for (const item of frees) {
		lines.push(`你原本打算 ${item.time} ${item.event}，今天没赶上。想现在做就做，想换个安排也行——不是欠账。`)
	}

	return lines.join('\n')
}

/** 回到主桌时单独补的一张：返回 { summary, text }，没有可补的返回 null。 */
export function buildMissedScheduleMessage({ items = [], now = Date.now(), timeZone = 'UTC' } = {}) {
	const digest = formatMissedCatchup({ items, now, timeZone, mode: 'standalone' })
	if (!digest) return null
	return {
		summary: MISSED_SCHEDULE_SUMMARY,
		text: `〔如我所书·提醒〕${digest}\n${MISSED_SCHEDULE_TIP}`,
	}
}