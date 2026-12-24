/**
 * 休息段留言（原型）：管理员在智能体休息的时候，先把话留在 `运行/休息时留言.json`。
 *
 * - 只留话，不叫醒：留话只写这个文件，不走 notify / session.prompt；
 * - 只在醒睡接力真的处于休息段（最近一棒是到点的 sleep，之后还没有到点的 wake）时收；
 * - 醒来时只说「有 N 条、几点留的」，原话留在文件里，由主会话自己想看再翻；
 * - 主会话下一次进入步骤时领取（mark delivered），并进醒来页或单独合成一条小纸条；
 * - 领取后原话仍留在文件里（保留 7 天），管理员只能撤回还没被领取的留言。
 *
 * 这里不碰醒睡接力、不改作息表，也不唤起任何会话。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { relayEvents } from './schedule-relay.js'
import { clockTime, dateKey, ensureDir, isRecord, randomId, readJson, writeJson } from './util.js'

export const REST_LETTERS_FILE = '休息时留言.json'
export const MAX_REST_LETTER_CHARS = 500
export const MAX_PENDING_REST_LETTERS = 10
export const REST_LETTERS_KEEP_DAYS = 7
export const REST_LETTERS_SUMMARY = '休息时留言'

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const HINT_MARK = '现在是你的休息段'

/** 休息段留言文件：`运行/休息时留言.json`。 */
export function restLettersFile(paths) {
	return paths.restLetters ?? join(paths.runDir, REST_LETTERS_FILE)
}

function stampOf(event) {
	return `${event.date} ${event.time}`
}

function validStamp(value) {
	if (typeof value !== 'string' || value.length !== 16) return null
	const [day, time] = value.split(' ')
	if (!DAY_RE.test(day) || !TIME_RE.test(time)) return null
	return value
}

/** 本地时间 HH:mm（用于给留言标时间）。 */
export function restLetterClock(at, timeZone = 'UTC') {
	const ms = Date.parse(at)
	if (!Number.isFinite(ms)) return ''
	try {
		return clockTime(ms, timeZone).slice(0, 5)
	} catch {
		return ''
	}
}

/** 一串留言的时间：按时间先后去重后的「HH:mm、HH:mm」。 */
export function restLettersTimes(items, timeZone = 'UTC') {
	if (!Array.isArray(items)) return ''
	const clocks = []
	for (const item of items) {
		const clock = restLetterClock(item?.createdAt, timeZone)
		if (clock && !clocks.includes(clock)) clocks.push(clock)
	}
	return clocks.join('、')
}

/**
 * 此刻是不是接力里的休息段。
 *
 * 只看醒睡接力：最近一棒是已到点的 sleep，且中间没有已到点的 wake。
 * 还没定下一次醒来时 `until` 为 null，仍然是休息段（只是还不能预告几点醒）。
 * 旧作息表 / 没有接力时永远算「不在休息」。
 *
 * @param {{ now?: number, timeZone?: string }} [options]
 * @returns {{ resting: boolean, since: { date: string, time: string } | null, until: { date: string, time: string } | null, at: string }}
 */
export function restNow(paths, { now = Date.now(), timeZone = 'UTC' } = {}) {
	const today = dateKey(now, timeZone)
	const current = `${today} ${clockTime(now, timeZone).slice(0, 5)}`
	const events = relayEvents(paths)
	const past = events.filter((event) => stampOf(event) <= current)
	const last = past.at(-1) ?? null
	if (!last || last.kind !== 'sleep') {
		return { resting: false, since: null, until: null, at: new Date(now).toISOString() }
	}
	const next = events.find((event) => stampOf(event) > current) ?? null
	const until = next && next.kind === 'wake' ? { date: next.date, time: next.time } : null
	return {
		resting: true,
		since: { date: last.date, time: last.time },
		until,
		at: new Date(now).toISOString(),
	}
}

/** 休息段窗口的文字，如「23:30–08:00」/「从 23:30 起」。 */
export function restWindowText(rest) {
	if (!rest || !rest.resting || !rest.since) return ''
	return rest.until ? `${rest.since.time}–${rest.until.time}` : `从 ${rest.since.time} 起`
}

function emptyDoc() {
	return { version: 1, updatedAt: null, items: [] }
}

function normalizeItem(raw) {
	if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.text !== 'string') return null
	const createdAt = typeof raw.createdAt === 'string' && Number.isFinite(Date.parse(raw.createdAt)) ? raw.createdAt : null
	if (!createdAt) return null
	return {
		id: raw.id,
		text: raw.text,
		createdAt,
		restSince: validStamp(raw.restSince),
		restUntil: validStamp(raw.restUntil),
		deliveredAt: typeof raw.deliveredAt === 'string' && Number.isFinite(Date.parse(raw.deliveredAt)) ? raw.deliveredAt : null,
		/** 界面预览里留的话：真实不在休息段，先攒着等到下一次醒来页，不在普通步骤里补送。 */
		preview: raw.preview === true,
	}
}

function load(paths) {
	const raw = readJson(restLettersFile(paths), undefined)
	if (!isRecord(raw) || !Array.isArray(raw.items)) return emptyDoc()
	const items = raw.items.map(normalizeItem).filter(Boolean)
	return { version: 1, updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null, items }
}

function prune(doc, now) {
	const cutoff = now - REST_LETTERS_KEEP_DAYS * 86400000
	return {
		...doc,
		items: doc.items.filter((item) => {
			if (!item.deliveredAt) return true
			const t = Date.parse(item.deliveredAt)
			return !Number.isFinite(t) || t >= cutoff
		}),
	}
}

function save(paths, doc, now) {
	const next = prune({ ...doc, version: 1, updatedAt: new Date(now).toISOString() }, now)
	writeJson(restLettersFile(paths), next)
	return next
}

/** 待领取（还没带到醒来页）的留言。 */
export function pendingRestLetters(paths) {
	return load(paths).items.filter((item) => !item.deliveredAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
}

/**
 * 管理员在休息段留一句话。只写文件，不叫醒、不通知。
 * @param {{ text: string, now?: number, timeZone?: string, allowOutsideRest?: boolean }} input
 */
export function leaveRestLetter(paths, { text, now = Date.now(), timeZone = 'UTC', allowOutsideRest = false } = {}) {
	const body = typeof text === 'string' ? text.trim() : ''
	if (body === '') throw new Error('留言不能为空')
	const chars = Array.from(body).length
	if (chars > MAX_REST_LETTER_CHARS) {
		throw new Error(`留给醒来的话最多 ${MAX_REST_LETTER_CHARS} 字（现在 ${chars} 字），说重点就好。`)
	}
	return withRootLock(paths.root, () => {
		const rest = restNow(paths, { now, timeZone })
		if (!rest.resting && !allowOutsideRest) throw new Error('现在不在休息段，这句话没有收下（直接发消息就好）。')
		const doc = load(paths)
		const pending = doc.items.filter((item) => !item.deliveredAt)
		if (pending.length >= MAX_PENDING_REST_LETTERS) {
			throw new Error(`留给醒来的话已经攒了 ${MAX_PENDING_REST_LETTERS} 条；先等它醒来，或者撤回几条。`)
		}
		const item = {
			id: `rest-${randomId().slice(0, 12)}`,
			text: body,
			createdAt: new Date(now).toISOString(),
			restSince: rest.resting && rest.since ? `${rest.since.date} ${rest.since.time}` : null,
			restUntil: rest.resting && rest.until ? `${rest.until.date} ${rest.until.time}` : null,
			deliveredAt: null,
			preview: !rest.resting && allowOutsideRest,
		}
		doc.items.push(item)
		save(paths, doc, now)
		return { item, pendingCount: pending.length + 1 }
	})
}

/** 管理员撤回一条还没被领取的留言。已经带到醒来页的撤不回来。 */
export function deleteRestLetter(paths, { id, now = Date.now() } = {}) {
	if (typeof id !== 'string' || id.trim() === '') throw new Error('要撤回哪一条留言？')
	return withRootLock(paths.root, () => {
		const doc = load(paths)
		const index = doc.items.findIndex((item) => item.id === id)
		if (index < 0) throw new Error('没有找到这条留言，可能已经撤回了。')
		if (doc.items[index].deliveredAt) throw new Error('这条已经带到醒来页了，撤不回来了。')
		doc.items.splice(index, 1)
		save(paths, doc, now)
		return { id, pendingCount: doc.items.filter((item) => !item.deliveredAt).length }
	})
}

/**
 * 主会话进入步骤时领取待领取的留言；原话保留，只记 deliveredAt。
 * includePreview=false 时跳过界面预览里留的话（它们只在醒来页出现，不在普通步骤里补送）。
 */
export function takeRestLetters(paths, now = Date.now(), { includePreview = true } = {}) {
	return withRootLock(paths.root, () => {
		const doc = load(paths)
		const at = new Date(now).toISOString()
		const taken = []
		for (const item of doc.items) {
			if (item.deliveredAt) continue
			if (!includePreview && item.preview) continue
			item.deliveredAt = at
			taken.push({ ...item })
		}
		if (taken.length > 0) save(paths, doc, now)
		taken.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
		return taken
	})
}

/** 投递失败时把刚领取的留言放回待领取（按 id 去重）。 */
export function restoreRestLetters(paths, items, now = Date.now()) {
	if (!Array.isArray(items) || items.length === 0) return
	withRootLock(paths.root, () => {
		const doc = load(paths)
		const byId = new Map(doc.items.map((item) => [item.id, item]))
		for (const raw of items) {
			const item = normalizeItem(raw)
			if (!item) continue
			const current = byId.get(item.id)
			if (current) current.deliveredAt = null
			else {
				doc.items.push({ ...item, deliveredAt: null })
				byId.set(item.id, item)
			}
		}
		save(paths, doc, now)
	})
}

/** 管理员界面看的形状（待领取列表 + 最近已带到醒来页的条数）。 */
export function restLettersView(paths, { timeZone = 'UTC' } = {}) {
	const doc = load(paths)
	const pending = doc.items
		.filter((item) => !item.deliveredAt)
		.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
		.map((item) => ({
			id: item.id,
			text: item.text,
			createdAt: item.createdAt,
			time: restLetterClock(item.createdAt, timeZone),
			delivered: false,
		}))
	const delivered = doc.items
		.filter((item) => item.deliveredAt)
		.sort((a, b) => a.deliveredAt.localeCompare(b.deliveredAt) || a.id.localeCompare(b.id))
		.map((item) => ({
			id: item.id,
			text: item.text,
			createdAt: item.createdAt,
			time: restLetterClock(item.createdAt, timeZone),
			delivered: true,
			deliveredAt: item.deliveredAt,
		}))
	return { pending, delivered }
}

/** 醒来页里的一行：只说几条、几点留的；不摘正文，不催回。 */
export function returningRestLettersSection({ items, timeZone = 'UTC' }) {
	if (!Array.isArray(items) || items.length === 0) return ''
	const times = restLettersTimes(items, timeZone)
	const when = times ? `（${times} 留的）` : ''
	return `休息时有 ${items.length} 条管理员留的话${when}，放在 运行/休息时留言.json 里；只是留言，不是任务，想看自己翻，不急着回。`
}

/** 回到主桌时单独合成的一条小纸条（不含唤醒）。 */
export function buildRestLettersMessage({ items, timeZone = 'UTC' }) {
	if (!Array.isArray(items) || items.length === 0) return null
	const times = restLettersTimes(items, timeZone)
	const when = times ? `（${times} 留的）` : ''
	const text = [
		`〔如我所书·${REST_LETTERS_SUMMARY}〕`,
		`你在休息的时候，管理员留了 ${items.length} 句话${when}。`,
		'只是留言，不是任务；想看自己翻开 运行/休息时留言.json，不急着回。',
	].join('\n')
	return { summary: REST_LETTERS_SUMMARY, text, count: items.length }
}

/**
 * 休息段里从其他入口直接发来的消息：在管理员原话前面加一句休息段标注。
 * 只标一次；不改原话，也不代表「违规」。
 */
export function annotateRestUserMessage(text, rest) {
	if (typeof text !== 'string' || text === '') return text
	if (text.includes(HINT_MARK)) return text
	const window = restWindowText(rest)
	const when = window ? `（${window}）` : ''
	return `（${HINT_MARK}${when}；这条消息是管理员在休息时直接发来的，不用马上回，想继续睡就继续睡。）\n\n${text}`
}

/** 确保目录存在（测试 / 首次保存时方便）。 */
export function ensureRestLettersDir(paths) {
	ensureDir(paths.runDir)
}

export { stampOf }
