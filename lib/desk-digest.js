/**
 * 桌报：rofm 日终把当天「我」在别张桌留下的记录压成一小段可读索引，供第二天第一次醒来时看一眼。
 *
 * - 只做确定性的本地提取：不调用模型、不写记忆段、不改人格；原文仍在档案楼一层。
 * - 只收顶层桌；当前主桌的记录不算「别的桌」，不进来；子智能体 / 子会话也不算桌。
 * - 每张有对话的桌只留：消息数、起止时间、最后一次听到的用户话、最后一次说出的回复（都截断）。
 * - 只留最近 7 天；没有别的桌活动就不生成该天的桌报。
 * - 文案一律第一人称：昨天我还在另外 N 张桌留下过记录；我在「某桌」留下 N 条……最后我说……
 * @module
 */
import { join } from 'node:path'
import { denoise } from './denoise.js'
import { isTopLevelSessionHeader, sessionShortId } from './front-desk.js'
import { withRootLock } from './lock.js'
import { blocksToText, clockTime, isRecord, isoTime, readJson, sliceChars, writeJson } from './util.js'

export const DESK_DIGEST_VERSION = 1
export const DESK_DIGEST_KEEP_DAYS = 7
export const DESK_DIGEST_MAX_DESKS = 8
export const DESK_DIGEST_LAST_USER_MAX = 50
export const DESK_DIGEST_LAST_ASSISTANT_MAX = 100

/** 桌报文件：`运行/desk-digest.json`。 */
export function deskDigestFile(paths) {
	return paths.deskDigest ?? join(paths.runDir, 'desk-digest.json')
}

function emptyDigest() {
	return { version: DESK_DIGEST_VERSION, updatedAt: null, days: {} }
}

function cleanText(text) {
	return String(text ?? '')
		.replace(/\s+/g, ' ')
		.trim()
}

function clipText(text, max) {
	const clean = cleanText(text)
	if (clean === '') return ''
	const chars = Array.from(clean)
	return chars.length > max ? `${chars.slice(0, max).join('')}…` : clean
}

function validDay(day) {
	return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
}

function normalizeDesk(raw) {
	if (!isRecord(raw) || typeof raw.sessionId !== 'string' || raw.sessionId === '') return null
	const messages = Number.isFinite(raw.messages) && raw.messages > 0 ? Math.floor(raw.messages) : 0
	if (messages <= 0) return null
	return {
		sessionId: raw.sessionId,
		title: typeof raw.title === 'string' ? raw.title : '',
		shortId: typeof raw.shortId === 'string' && raw.shortId !== '' ? raw.shortId : sessionShortId(raw.sessionId),
		messages,
		userMessages: Number.isFinite(raw.userMessages) ? Math.max(0, Math.floor(raw.userMessages)) : undefined,
		assistantMessages: Number.isFinite(raw.assistantMessages) ? Math.max(0, Math.floor(raw.assistantMessages)) : undefined,
		firstAt: typeof raw.firstAt === 'string' ? raw.firstAt : null,
		lastAt: typeof raw.lastAt === 'string' ? raw.lastAt : null,
		lastUser: typeof raw.lastUser === 'string' && raw.lastUser !== '' ? raw.lastUser : '',
		lastAssistant: typeof raw.lastAssistant === 'string' && raw.lastAssistant !== '' ? raw.lastAssistant : '',
	}
}

function normalizeDay(raw) {
	if (!isRecord(raw) || !validDay(raw.day) || !Array.isArray(raw.desks)) return null
	const desks = raw.desks.map(normalizeDesk).filter(Boolean).sort(byLastAt)
	if (desks.length === 0) return null
	return {
		day: raw.day,
		mainSessionId: typeof raw.mainSessionId === 'string' && raw.mainSessionId !== '' ? raw.mainSessionId : null,
		generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt : null,
		runId: typeof raw.runId === 'string' ? raw.runId : null,
		desks,
	}
}

function byLastAt(a, b) {
	const ta = Date.parse(a.lastAt ?? '') || 0
	const tb = Date.parse(b.lastAt ?? '') || 0
	return tb - ta || String(a.title ?? '').localeCompare(String(b.title ?? ''), 'zh') || a.sessionId.localeCompare(b.sessionId)
}

/** 读整个桌报文件；坏文件当空。 */
export function loadDeskDigest(paths) {
	const raw = readJson(deskDigestFile(paths), undefined)
	const out = emptyDigest()
	if (!isRecord(raw) || !isRecord(raw.days)) return out
	out.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null
	for (const [day, value] of Object.entries(raw.days)) {
		const normalized = normalizeDay({ ...value, day })
		if (normalized) out.days[day] = normalized
	}
	return out
}

/** 读某天的桌报；没有就是 null。 */
export function readDeskDigestDay(paths, day) {
	if (!validDay(day)) return null
	return loadDeskDigest(paths).days[day] ?? null
}

/**
 * 从 rofm 已按天切好的 rows 里生成某一天、除当前主桌外的桌报。
 * rows 是 archive.rowsForDate 的输出（已经过滤过 surface 替换副本），按时间排序。
 */
export function buildDeskDigestForDay({ day, rows, sessions, titles, mainSessionId = null } = {}) {
	if (!validDay(day)) return { day, mainSessionId: mainSessionId ?? null, desks: [] }
	const headers = new Map()
	for (const s of Array.isArray(sessions) ? sessions : []) {
		if (typeof s?.id === 'string') headers.set(s.id, s.header)
	}
	const records = new Map()
	for (const row of Array.isArray(rows) ? rows : []) {
		const ev = row?.ev
		if (!ev || (ev.type !== 'user/message' && ev.type !== 'assistant/message')) continue
		const sessionId = row.sessionId
		if (typeof sessionId !== 'string' || sessionId === '' || sessionId === mainSessionId) continue
		if (!isTopLevelSessionHeader(headers.get(sessionId))) continue
		const msg = ev.type === 'user/message' ? ev.data : ev.data?.message
		if (!isRecord(msg)) continue
		const text = denoise(blocksToText(msg.content)).trim()
		if (text === '') continue

		let rec = records.get(sessionId)
		if (!rec) {
			rec = {
				sessionId,
				messages: 0,
				userMessages: 0,
				assistantMessages: 0,
				firstTime: Infinity,
				lastTime: -Infinity,
				lastUser: '',
				lastAssistant: '',
			}
			records.set(sessionId, rec)
		}
		const time = typeof ev.time === 'number' && Number.isFinite(ev.time) ? ev.time : null
		if (ev.type === 'user/message') {
			// 只把管理员 / 真人说的话算成「听到」；系统注入与其它桌递来的托付提示不算，免得把提示重复一遍。
			if (msg.source?.kind !== 'user') continue
			rec.userMessages += 1
			rec.lastUser = clipText(text, DESK_DIGEST_LAST_USER_MAX)
		} else {
			rec.assistantMessages += 1
			rec.lastAssistant = clipText(text, DESK_DIGEST_LAST_ASSISTANT_MAX)
		}
		rec.messages = rec.userMessages + rec.assistantMessages
		if (time !== null) {
			if (time < rec.firstTime) rec.firstTime = time
			if (time > rec.lastTime) rec.lastTime = time
		}
	}

	const desks = [...records.values()]
		.filter((r) => r.messages > 0)
		.map((r) => {
			const shortId = sessionShortId(r.sessionId)
			const title = typeof titles?.get === 'function' && titles.get(r.sessionId) ? String(titles.get(r.sessionId)).trim() : ''
			return {
				sessionId: r.sessionId,
				title: title || `未命名桌（${shortId}）`,
				shortId,
				messages: r.messages,
				userMessages: r.userMessages,
				assistantMessages: r.assistantMessages,
				firstAt: Number.isFinite(r.firstTime) ? isoTime(r.firstTime) : null,
				lastAt: Number.isFinite(r.lastTime) ? isoTime(r.lastTime) : null,
				lastUser: r.lastUser,
				lastAssistant: r.lastAssistant,
			}
		})
		.sort(byLastAt)
		.slice(0, DESK_DIGEST_MAX_DESKS)

	return {
		day,
		mainSessionId: typeof mainSessionId === 'string' && mainSessionId !== '' ? mainSessionId : null,
		generatedAt: null,
		runId: null,
		desks,
	}
}

/**
 * 把一批按天的桌报并进 `运行/desk-digest.json`。只留最近 DESK_DIGEST_KEEP_DAYS 天。
 * 空桌报（那天没有别的桌活动）会把该天旧记录清掉，保持确定性。
 */
export function saveDeskDigestDays(paths, dayDigests, { now = Date.now(), runId = null } = {}) {
	const incoming = Array.isArray(dayDigests) ? dayDigests.filter((d) => isRecord(d) && validDay(d.day)) : []
	if (incoming.length === 0) return { changed: false, days: [] }
	return withRootLock(paths.root, () => {
		const current = loadDeskDigest(paths)
		const days = { ...current.days }
		for (const raw of incoming) {
			const day = normalizeDay({ ...raw, generatedAt: isoTime(now), runId })
			if (day) days[day.day] = day
			else delete days[raw.day]
		}
		const sorted = Object.keys(days).filter(validDay).sort().reverse().slice(0, DESK_DIGEST_KEEP_DAYS).sort()
		const next = {}
		for (const key of sorted) next[key] = days[key]
		writeJson(deskDigestFile(paths), { version: DESK_DIGEST_VERSION, updatedAt: isoTime(now), days: next })
		return { changed: true, days: sorted }
	})
}

function clockOf(iso, timeZone) {
	const ms = Date.parse(String(iso ?? ''))
	if (!Number.isFinite(ms)) return ''
	try {
		return clockTime(ms, timeZone || 'UTC').slice(0, 5)
	} catch {
		return ''
	}
}

function formatRange(firstAt, lastAt, timeZone) {
	const first = clockOf(firstAt, timeZone)
	const last = clockOf(lastAt, timeZone)
	if (!first && !last) return ''
	if (!first || first === last) return first || last
	return `${first}–${last}`
}

/**
 * 把某天桌报排成醒来页里的一小段（第一人称，不写「主桌 / 侧桌」）。
 * 最多列 `maxDesks` 张桌；其余只提数量，想看全文去档案楼翻。
 */
export function formatDeskDigestForWake({ digest, timeZone = 'UTC', maxDesks = 3 } = {}) {
	const desks = Array.isArray(digest?.desks) ? [...digest.desks].filter((d) => d && d.messages > 0).sort(byLastAt) : []
	if (desks.length === 0) return ''
	const total = desks.length
	const shown = desks.slice(0, Math.max(1, maxDesks))
	const intro = total === 1 ? '昨天我还在另外一张桌留下过记录：' : `昨天我还在另外 ${total} 张桌留下过记录：`
	const lines = [intro]
	for (const desk of shown) {
		const title = cleanText(desk.title) || `未命名桌（${desk.shortId ?? sessionShortId(desk.sessionId)}）`
		const short = desk.shortId ?? sessionShortId(desk.sessionId)
		const range = formatRange(desk.firstAt, desk.lastAt, timeZone)
		const bits = []
		if (desk.lastUser) bits.push(`最后我听到「${clipText(desk.lastUser, DESK_DIGEST_LAST_USER_MAX)}」`)
		if (desk.lastAssistant) bits.push(`最后我说「${clipText(desk.lastAssistant, DESK_DIGEST_LAST_ASSISTANT_MAX)}」`)
		if (bits.length === 0) bits.push('没留下文字')
		lines.push(`- 我在「${title}」（${short}）留下 ${desk.messages} 条${range ? `（${range}）` : ''}：${bits.join('；')}。`)
	}
	if (total > shown.length) {
		lines.push(`- 还有 ${total - shown.length} 张桌的记录没列在这里；想看全文，去档案楼翻。`)
	}
	return lines.join('\n')
}
