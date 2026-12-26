/**
 * 睡前留一句（给自己的话）：给下一次第一次醒来的自己留一句睡前的话。
 *
 * - 可写可不写：没写过就没有醒来页第一行，不提醒、不计数，也不显示空位；
 * - 写后出现在下一次醒来页（且只在那一天第一次醒来时投一次）的第一行：
 *   `你睡前留了一句：「……」`；看过这一眼就收起来；
 * - 默认对管理员隐藏：`运行/self-note.json` 不进档案楼 / 索引 / recall，也不进管理员醒来页预览；
 *   正文只进主会话的醒来页（会进入模型上下文与 DSH 会话日志，且磁盘上是明文）。
 * - 一次只留一句；再写会替换还没被看过的那句；`clear` 可收回还没看的那句。
 *
 * 目标日：`上一次醒来页已经投过今天` → 明天；还没投过 → 今天（也就是下一次第一次醒来）。
 * 投递时用 `targetDay <= 当天` 取，所以即使中间某天醒来页没投成，下一次第一次醒来仍会看到。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { addDays, isRecord, isoTime, readJson, writeJson } from './util.js'

export const SELF_NOTE_FILE = 'self-note.json'
export const MAX_SELF_NOTE_CHARS = 200
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 睡前留话状态文件：`运行/self-note.json`。 */
export function selfNoteFile(paths) {
	return paths.selfNote ?? join(paths.runDir, SELF_NOTE_FILE)
}

/**
 * 把要留的一句收成单行：换行 / 连续空白收成空格，去掉首尾空白；≤200 字（按码点算）。
 * 只留一行，醒来页第一行才不会被撑成多行。
 */
export function normalizeSelfNoteText(raw) {
	if (typeof raw !== 'string') throw new Error('content 必须是字符串')
	const text = raw.replace(/\s+/g, ' ').trim()
	if (text === '') throw new Error('content 不能为空；想收回还没看的那句，请传 clear: true')
	const chars = [...text].length
	if (chars > MAX_SELF_NOTE_CHARS) throw new Error(`content 太长：一句话最多 ${MAX_SELF_NOTE_CHARS} 字（现在是 ${chars} 字）`)
	return text
}

function emptyState() {
	return { version: 1, updatedAt: null, pending: null }
}

/** 读当前睡前留话状态（坏文件 / 坏条目当作没有）。 */
export function readSelfNoteState(paths) {
	const raw = readJson(selfNoteFile(paths), undefined)
	if (!isRecord(raw)) return emptyState()
	let pending = null
	if (isRecord(raw.pending) && typeof raw.pending.targetDay === 'string' && DAY_RE.test(raw.pending.targetDay)) {
		try {
			const text = normalizeSelfNoteText(raw.pending.text)
			pending = {
				targetDay: raw.pending.targetDay,
				text,
				writtenAt: typeof raw.pending.writtenAt === 'string' ? raw.pending.writtenAt : null,
			}
		} catch {
			pending = null
		}
	}
	return {
		version: 1,
		updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
		pending,
	}
}

function writeSelfNoteState(paths, pending, nowMs) {
	writeJson(selfNoteFile(paths), { version: 1, updatedAt: isoTime(nowMs), pending })
}

/**
 * 这一句给哪一天：今天若已经投过醒来页（`lastDay === today`），就给明天；否则给今天（下一次醒来）。
 * @param {{ today: string, lastDay?: string | null }} input
 */
export function nextWakeDayForSelfNote({ today, lastDay } = {}) {
	if (typeof today !== 'string' || !DAY_RE.test(today)) throw new Error('today 必须是 YYYY-MM-DD')
	return lastDay === today ? addDays(today, 1) : today
}

/**
 * 留一句（覆盖还没被看过的旧句）。返回新的 pending 与被替换标记。
 * @param {{ text: string, targetDay: string, now?: number, at?: string }} input
 */
export function leaveSelfNote(paths, { text, targetDay, now = Date.now(), at } = {}) {
	if (typeof targetDay !== 'string' || !DAY_RE.test(targetDay)) throw new Error('targetDay 必须是 YYYY-MM-DD')
	const clean = normalizeSelfNoteText(text)
	return withRootLock(paths.root, () => {
		const prev = readSelfNoteState(paths).pending
		const pending = { targetDay, text: clean, writtenAt: typeof at === 'string' ? at : isoTime(now) }
		writeSelfNoteState(paths, pending, now)
		return { pending: { ...pending }, replaced: Boolean(prev) }
	})
}

/** 收回还没被看过的那句；没有也不报错。 */
export function clearSelfNote(paths, { now = Date.now() } = {}) {
	return withRootLock(paths.root, () => {
		const prev = readSelfNoteState(paths).pending
		if (!prev) return { cleared: false }
		writeSelfNoteState(paths, null, now)
		return { cleared: true }
	})
}

/** 看一下某天有没有该递的句子（只读；预览 / 自检用）。不检查也不消耗。 */
export function pendingSelfNoteFor(paths, day) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) return null
	const pending = readSelfNoteState(paths).pending
	if (!pending || pending.targetDay > day) return null
	return { ...pending }
}

/**
 * 领取某天该递的句子：有就清空 pending 并返回它；下游投递失败时用 restoreSelfNote 放回去。
 * @param {{ now?: number }} [options]
 */
export function takeSelfNote(paths, day, { now = Date.now() } = {}) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) return null
	return withRootLock(paths.root, () => {
		const pending = readSelfNoteState(paths).pending
		if (!pending || pending.targetDay > day) return null
		writeSelfNoteState(paths, null, now)
		return { ...pending }
	})
}

/** 投递失败时把领取的句子放回去；期间若又留了新的一句，不覆盖新的。 */
export function restoreSelfNote(paths, note, { now = Date.now() } = {}) {
	if (!isRecord(note) || typeof note.text !== 'string' || typeof note.targetDay !== 'string' || !DAY_RE.test(note.targetDay)) return false
	let clean
	try {
		clean = normalizeSelfNoteText(note.text)
	} catch {
		return false
	}
	return withRootLock(paths.root, () => {
		const current = readSelfNoteState(paths).pending
		if (current) return false
		writeSelfNoteState(
			paths,
			{ targetDay: note.targetDay, text: clean, writtenAt: typeof note.writtenAt === 'string' ? note.writtenAt : null },
			now,
		)
		return true
	})
}
