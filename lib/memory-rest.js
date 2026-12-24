/**
 * 记忆段的「不想提起」状态：存在 运行/memory-rest.json，只记编号，不改记忆段正文。
 *
 * - 标了「不想提起」的记忆段仍留在档案楼里（不是删除、也不是加密）；
 * - recall 默认跳过，醒来页本来就只列地基与补投，不会提它；
 * - 管理员界面默认折叠，只留一个入口；想翻开要先取得主会话同意（短时窗口），窗口内才读得到正文。
 * @module
 */
import { basename } from 'node:path'
import { withRootLock } from './lock.js'
import { readJson, writeJson, isoTime } from './util.js'

const EMPTY = Object.freeze({ version: 1, updatedAt: null, items: [] })
const SEGMENT_NAME_RE = /^(\d{4})年(\d{2})月(\d{2})日-(\d{2,})\.md$/

export function normalizeMemoryId(raw) {
	if (typeof raw !== 'string') return ''
	const id = raw.trim()
	if (id === '') return ''
	return id
}

/** 从记忆段文件名认出编号（如 2026年12月20日-01.md -> 20261220-01）。 */
export function segmentIdFromFileName(name) {
	const m = SEGMENT_NAME_RE.exec(basename(String(name ?? '')))
	return m ? `${m[1]}${m[2]}${m[3]}-${m[4]}` : undefined
}

export function loadMemoryRest(paths) {
	const data = readJson(paths.memoryRest, undefined)
	if (!data || typeof data !== 'object' || !Array.isArray(data.items)) return { ...EMPTY, items: [] }
	const seen = new Set()
	const items = []
	for (const it of data.items) {
		const id = normalizeMemoryId(it?.id)
		if (!id || seen.has(id)) continue
		seen.add(id)
		items.push({ id, at: typeof it.at === 'string' ? it.at : null })
	}
	return { version: 1, updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null, items }
}

export function restingIdSet(paths) {
	return new Set(loadMemoryRest(paths).items.map((it) => it.id))
}

export function countResting(paths) {
	return loadMemoryRest(paths).items.length
}

/** 这条记忆段（按文件绝对/相对路径）是不是标了「不想提起」。 */
export function isRestingSegmentFile(paths, file, restingSet) {
	const id = segmentIdFromFileName(file)
	if (!id) return false
	const set = restingSet ?? restingIdSet(paths)
	return set.has(id)
}

/** 标记或取消「不想提起」。可重复调用：已标再标、未标再取消都不会出错。 */
export function setMemoryRest(paths, rawId, rest = true, now = Date.now()) {
	const id = normalizeMemoryId(rawId)
	if (id === '') throw new Error('id 不能为空：要写明是哪一条记忆段（编号，如 20261220-01）')
	return withRootLock(paths.root, () => {
		const current = loadMemoryRest(paths)
		const had = current.items.some((it) => it.id === id)
		let items
		if (rest) {
			items = had ? current.items : [...current.items, { id, at: isoTime(now) }]
		} else {
			items = current.items.filter((it) => it.id !== id)
		}
		const changed = rest ? !had : had
		if (changed) {
			writeJson(paths.memoryRest, { version: 1, updatedAt: isoTime(now), items })
		}
		return { id, rest: Boolean(rest), changed, count: items.length, items }
	})
}

/** 给管理员界面用：只返回编号和标记时间（默认折叠时不给标题、日期、摘要）。 */
export function listRestingIds(paths) {
	return loadMemoryRest(paths).items.map((it) => ({ id: it.id, at: it.at }))
}
