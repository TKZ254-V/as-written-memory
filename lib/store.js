/**
 * 钥匙扣（正式关键词）与索引的存取。
 *
 * - 钥匙扣的源是 钥匙扣/钥匙扣.json；钥匙扣.md 只是人读视图。
 * - 索引的源是 索引/索引.json；索引.md 只是人读视图。
 * 两者都可由 rofm 幂等重建。
 * @module
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { relOf } from './paths.js'
import { ensureDir, isoTime, readJson, readTextIfExists, sliceChars, writeFileAtomic, writeJson } from './util.js'

// ---------------------------------------------------------------- 钥匙扣

export const TIERS = Object.freeze(['hot', 'warm', 'cold', 'sunk'])
export const TIER_LABEL = Object.freeze({ hot: '热', warm: '温', cold: '冷', sunk: '沉' })
/** 热 5–10 条，温 15–25 条，冷/沉不设上限。 */
export const TIER_LIMITS = Object.freeze({ hot: Object.freeze([5, 10]), warm: Object.freeze([15, 25]) })

function validEntry(e) {
	return (
		e &&
		typeof e === 'object' &&
		typeof e.keyword === 'string' &&
		e.keyword.trim() !== '' &&
		TIERS.includes(e.tier)
	)
}

export function normalizeKeyword(raw) {
	if (typeof raw !== 'string') return ''
	return raw.replace(/\s+/g, ' ').trim()
}

export function loadKeyring(paths) {
	const data = readJson(paths.keyring, undefined)
	const entries = data && Array.isArray(data.entries) ? data.entries.filter(validEntry) : []
	return { version: 1, entries }
}

export function tierCounts(keyring) {
	const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 }
	for (const e of keyring.entries) counts[e.tier] += 1
	return counts
}

/** 档位建议：只给建议，不自动改档（改档由智能体决定）。 */
export function tierSuggestions(keyring) {
	const counts = tierCounts(keyring)
	const out = []
	if (counts.hot > TIER_LIMITS.hot[1]) out.push(`热档 ${counts.hot} 条，超过上限 ${TIER_LIMITS.hot[1]}，建议把长期不用的降到温/冷`)
	if (counts.hot < TIER_LIMITS.hot[0]) out.push(`热档 ${counts.hot} 条，少于建议下限 ${TIER_LIMITS.hot[0]}，可把常用关键词升到热`)
	if (counts.warm > TIER_LIMITS.warm[1]) out.push(`温档 ${counts.warm} 条，超过上限 ${TIER_LIMITS.warm[1]}，建议把低频的降到冷`)
	const stale = keyring.entries.filter((e) => e.tier === 'hot' && (e.hits ?? 0) === 0)
	if (stale.length) out.push(`热档中有 ${stale.length} 条从未命中：${stale.slice(0, 8).map((e) => e.keyword).join('、')}`)
	return out
}

export function saveKeyring(paths, keyring) {
	ensureDir(paths.keyringDir)
	writeJson(paths.keyring, keyring)
	renderKeyringView(paths, keyring)
}

export function renderKeyringView(paths, keyring) {
	const lines = [
		'# 钥匙扣（如我所书）',
		'',
		'> 正式关键词由主会话登记；rofm 只提候选，不改正式条目。',
		'',
		'| 关键词 | 档 | 备注 | 命中 | 最近命中 |',
		'| --- | --- | --- | --- | --- |',
	]
	const sorted = [...keyring.entries].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || a.keyword.localeCompare(b.keyword))
	for (const e of sorted) {
		lines.push(
			`| ${e.keyword} | ${TIER_LABEL[e.tier]} | ${(e.note ?? '').replace(/\|/g, '\\|')} | ${e.hits ?? 0} | ${e.lastHitAt ?? ''} |`,
		)
	}
	if (sorted.length === 0) lines.push('| （空） |  |  |  |  |')
	lines.push('')
	writeFileAtomic(paths.keyringView, lines.join('\n'))
}

/**
 * 登记正式关键词。已存在则更新备注/档位。
 * @param {ReturnType<import('./paths.js').createPaths>} paths
 */
export function registerKeyword(paths, { keyword, tier, note, now = Date.now(), tiersEnabled = true }) {
	const k = normalizeKeyword(keyword)
	if (k === '') throw new Error('keyword 不能为空')
	if (tier !== undefined && !TIERS.includes(tier)) throw new Error(`tier 必须是 ${TIERS.join(' / ')} 之一`)
	// N3 修复：钥匙扣是整文件读改写，必须持写锁，否则多进程并发登记会互相覆盖丢条目。
	return withRootLock(paths.root, () => {
		const keyring = loadKeyring(paths)
		const stamp = isoTime(now)
		let entry = keyring.entries.find((e) => e.keyword === k)
		let created = false
		if (!entry) {
			created = true
			const counts = tierCounts(keyring)
			const auto = !tiersEnabled
				? 'warm'
				: counts.hot < TIER_LIMITS.hot[1]
					? 'hot'
					: counts.warm < TIER_LIMITS.warm[1]
						? 'warm'
						: 'cold'
			entry = {
				keyword: k,
				tier: tier ?? auto,
				note: typeof note === 'string' ? note : '',
				registeredAt: stamp,
				updatedAt: stamp,
				hits: 0,
				lastHitAt: null,
			}
			keyring.entries.push(entry)
		} else {
			if (tier !== undefined) entry.tier = tier
			if (typeof note === 'string') entry.note = note
			entry.updatedAt = stamp
		}
		saveKeyring(paths, keyring)
		return { entry, counts: tierCounts(keyring), created }
	})
}

export function setKeywordTier(paths, { keyword, tier, now = Date.now() }) {
	const k = normalizeKeyword(keyword)
	if (!TIERS.includes(tier)) throw new Error(`tier 必须是 ${TIERS.join(' / ')} 之一`)
	// N3 修复：持写锁，避免与并发登记/命中计数互相覆盖。
	return withRootLock(paths.root, () => {
		const keyring = loadKeyring(paths)
		const entry = keyring.entries.find((e) => e.keyword === k)
		if (!entry) throw new Error(`钥匙扣里没有「${k}」，请先登记`)
		const from = entry.tier
		entry.tier = tier
		entry.updatedAt = isoTime(now)
		saveKeyring(paths, keyring)
		return { entry, from, counts: tierCounts(keyring) }
	})
}

/** 命中计数（recall 命中钥匙扣时调用）。 */
export function bumpHits(paths, keywords, now = Date.now()) {
	if (!keywords.length) return
	// N3 修复：持写锁，避免并发命中计数丢更新。
	return withRootLock(paths.root, () => {
		const keyring = loadKeyring(paths)
		const set = new Set(keywords)
		let changed = false
		for (const e of keyring.entries) {
			if (set.has(e.keyword)) {
				e.hits = (e.hits ?? 0) + 1
				e.lastHitAt = isoTime(now)
				changed = true
			}
		}
		if (changed) saveKeyring(paths, keyring)
	})
}

// ---------------------------------------------------------------- 索引

const SEGMENT_RE = /^(\d{4})年(\d{2})月(\d{2})日-(\d{2,})\.md$/
const ORIGINAL_RE = /^(\d{4})年(\d{2})月(\d{2})日—(表|导入)\.md$/

const EMPTY_INDEX = Object.freeze({ version: 1, generatedAt: null, segments: [], originals: [] })

export function loadIndex(paths) {
	const data = readJson(paths.indexJson, undefined)
	if (!data || typeof data !== 'object') return { ...EMPTY_INDEX, segments: [], originals: [] }
	return {
		version: 1,
		generatedAt: typeof data.generatedAt === 'string' ? data.generatedAt : null,
		segments: Array.isArray(data.segments) ? data.segments.filter((s) => s && typeof s.path === 'string') : [],
		originals: Array.isArray(data.originals) ? data.originals.filter((o) => o && typeof o.date === 'string') : [],
	}
}

export function saveIndex(paths, index) {
	ensureDir(paths.indexDir)
	writeJson(paths.indexJson, index)
	renderIndexMd(paths, index)
}

export function summaryOf(body) {
	const flat = body.replace(/\s+/g, ' ').trim()
	return Array.from(flat).length > 120 ? `${sliceChars(flat, 120)}…` : flat
}

/** 解析记忆段文件头与正文。文件名是权威来源，头部字段缺失时回退到文件名。 */
export function parseSegment(text, fileName) {
	const fm = SEGMENT_RE.exec(fileName)
	let date
	let seq
	let id
	if (fm) {
		date = `${fm[1]}-${fm[2]}-${fm[3]}`
		seq = Number(fm[4])
		id = `${fm[1]}${fm[2]}${fm[3]}-${fm[4]}`
	}
	let keywords = []
	let bodyStart = -1
	const lines = String(text).split('\n')
	for (let i = 0; i < Math.min(lines.length, 30); i++) {
		const line = lines[i]
		let m
		if ((m = /^- 编号：(.+)$/.exec(line))) id = m[1].trim()
		else if ((m = /^- 日期：(.+)$/.exec(line))) date = m[1].trim()
		else if ((m = /^- 关键词：(.*)$/.exec(line))) {
			keywords = m[1]
				.split(/[、,，\s]+/)
				.map((s) => s.trim())
				.filter(Boolean)
		} else if (line.trim() === '---') {
			bodyStart = i + 1
			break
		}
	}
	const body = (bodyStart >= 0 ? lines.slice(bodyStart).join('\n') : String(text)).trim()
	return { id, date, seq, keywords, body, summary: summaryOf(body) }
}

/** 记忆段文件的规范头。 */
export function renderSegmentFile({ id, date, keywords, writtenAt, body }) {
	return [
		`# 记忆段 ${id}`,
		'',
		`- 编号：${id}`,
		`- 日期：${date}`,
		`- 关键词：${keywords.join('、')}`,
		`- 写入：${writtenAt}`,
		'',
		'---',
		'',
		body,
		'',
	].join('\n')
}

function sortSegments(segments) {
	return segments.sort((a, b) => (a.date === b.date ? (a.seq ?? 0) - (b.seq ?? 0) : a.date < b.date ? 1 : -1))
}

/** 某个日期下一个记忆段序号（从 1 起）。阁楼里已搬走的同日期记忆段也占号，避免补记撞号。 */
export function nextSegmentSeq(paths, date) {
	ensureDir(paths.segmentsDir)
	const [y, m, d] = date.split('-')
	const prefix = `${y}年${m}月${d}日-`
	let max = 0
	for (const dir of [paths.segmentsDir, paths.atticSegmentsDir]) {
		if (!dir) continue
		let names = []
		try {
			names = readdirSync(dir)
		} catch {
			continue
		}
		for (const name of names) {
			if (!name.startsWith(prefix) || !name.endsWith('.md')) continue
			const mm = SEGMENT_RE.exec(name)
			if (mm) max = Math.max(max, Number(mm[4]))
		}
	}
	return max + 1
}

/** 写入一条记忆段索引项（当天即可被 recall 命中，不必等 rofm 重建）。 */
export function upsertSegment(paths, entry, now = Date.now()) {
	return withRootLock(paths.root, () => {
		const index = loadIndex(paths)
		index.segments = sortSegments(index.segments.filter((s) => s.id !== entry.id).concat([entry]))
		// 与 rebuildIndex 的口径一致：同一天原文索引项的关键词跟着新段更新。
		const keywords = new Set()
		for (const s of index.segments) {
			if (s.date !== entry.date) continue
			for (const k of s.keywords ?? []) keywords.add(k)
		}
		for (const o of index.originals) {
			if (o.date === entry.date) o.keywords = [...keywords]
		}
		index.generatedAt = isoTime(now)
		saveIndex(paths, index)
		return index
	})
}

/**
 * 只刷新某一天的一层原文索引项，不重扫整个档案楼。
 *
 * 界面导入一层原文时用：导入只是给当天加了「表 / 里」文件，
 * 没必要把全部记忆段重读一遍（存量越大越慢，批量导入会变成二次方）。
 */
export function upsertOriginalForDate(paths, date, now = Date.now()) {
	return withRootLock(paths.root, () => {
		ensureDir(paths.originalsDir)
		let index = loadIndex(paths)
		// 索引还没建过（或为空）而档案楼里已有记忆段：先全量建一次，之后就不再重扫
		if (index.segments.length === 0 && existsSync(paths.segmentsDir)) {
			const hasSegments = readdirSync(paths.segmentsDir).some((n) => SEGMENT_RE.test(n))
			if (hasSegments) index = rebuildIndexInner(paths, { now })
		}
		const tableAbs = paths.originalTable(date)
		const innerAbs = paths.originalInner(date)
		const hasTable = existsSync(tableAbs)
		const hasInner = existsSync(innerAbs)
		// 旧版本可能留下「—导入.md」单独成项（imported:true）；只替换当天由「表」生成的项，保留它们
		const legacyImported = index.originals.filter((o) => o.date === date && o.imported === true)
		index.originals = index.originals.filter((o) => o.date !== date || o.imported === true)
		// 与 rebuildIndex 的口径一致：只有「表」文件存在时才算一天原文；里层单独存在不成项
		if (hasTable) {
			const keywords = new Set()
			for (const s of index.segments) {
				if (s.date === date) for (const k of s.keywords ?? []) keywords.add(k)
			}
			index.originals.push({
				date,
				table: relOf(paths, tableAbs),
				inner: hasInner ? relOf(paths, innerAbs) : undefined,
				imported: false,
				keywords: [...keywords],
			})
		}
		for (const legacy of legacyImported) {
			if (!index.originals.some((o) => o.table === legacy.table && o.date === legacy.date)) index.originals.push(legacy)
		}
		index.originals.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
		index.generatedAt = isoTime(now)
		saveIndex(paths, index)
		return index
	})
}

/** 全量重建索引（rofm 调用；幂等）。持写锁，避免与导入的增量索引更新互相覆盖。 */
export function rebuildIndex(paths, options = {}) {
	return withRootLock(paths.root, () => rebuildIndexInner(paths, options))
}

function rebuildIndexInner(paths, { now = Date.now() } = {}) {
	ensureDir(paths.segmentsDir)
	ensureDir(paths.originalsDir)

	const segments = []
	for (const name of readdirSync(paths.segmentsDir).sort()) {
		if (!SEGMENT_RE.test(name)) continue
		const file = join(paths.segmentsDir, name)
		const parsed = parseSegment(readTextIfExists(file) ?? '', name)
		segments.push({
			id: parsed.id,
			date: parsed.date,
			seq: parsed.seq,
			path: relOf(paths, file),
			keywords: parsed.keywords,
			summary: parsed.summary,
		})
	}
	sortSegments(segments)

	const keywordsByDate = new Map()
	for (const s of segments) {
		if (!s.date) continue
		const set = keywordsByDate.get(s.date) ?? new Set()
		for (const k of s.keywords) set.add(k)
		keywordsByDate.set(s.date, set)
	}

	const originals = []
	for (const month of readdirSync(paths.originalsDir).sort()) {
		const dir = join(paths.originalsDir, month)
		let isDir = false
		try {
			isDir = statSync(dir).isDirectory()
		} catch {
			isDir = false
		}
		if (!isDir) continue
		for (const name of readdirSync(dir).sort()) {
			const mm = ORIGINAL_RE.exec(name)
			if (!mm) continue
			const date = `${mm[1]}-${mm[2]}-${mm[3]}`
			const imported = mm[4] === '导入'
			const table = join(dir, name)
			// 导入的原文没有对应的里层文件
			const inner = imported ? undefined : join(dir, name.replace(/—表\.md$/, '—里.md'))
			originals.push({
				date,
				table: relOf(paths, table),
				inner: inner && existsSync(inner) ? relOf(paths, inner) : undefined,
				imported,
				keywords: [...(keywordsByDate.get(date) ?? [])],
			})
		}
	}
	originals.sort((a, b) => (a.date < b.date ? 1 : -1))

	const index = { version: 1, generatedAt: isoTime(now), segments, originals }
	saveIndex(paths, index)
	return index
}

/** 索引 Markdown 的纯文本；自检用它和磁盘上的 索引.md 对账。 */
export function renderIndexMdText(index) {
	const lines = [
		'# 索引（如我所书）',
		'',
		`> 由 rofm 重建于 ${index.generatedAt ?? '未知时间'}。时间 + 关键词 → 记忆段 → 原文。`,
		'',
		'## 记忆段（二层）',
		'',
		'| 编号 | 日期 | 关键词 | 摘要 | 文件 |',
		'| --- | --- | --- | --- | --- |',
	]
	for (const s of index.segments) {
		lines.push(
			`| ${s.id ?? ''} | ${s.date ?? ''} | ${(s.keywords ?? []).join('、')} | ${(s.summary ?? '').replace(/\|/g, '\\|')} | ${s.path} |`,
		)
	}
	if (index.segments.length === 0) lines.push('| （空） |  |  |  |  |')
	lines.push('', '## 原文（一层）', '', '| 日期 | 关键词 | 表层 | 里层 |', '| --- | --- | --- | --- |')
	for (const o of index.originals) {
		lines.push(`| ${o.date} | ${(o.keywords ?? []).join('、')} | ${o.table} | ${o.inner ?? ''} |`)
	}
	if (index.originals.length === 0) lines.push('| （空） |  |  |  |')
	lines.push('')
	return lines.join('\n')
}

export function renderIndexMd(paths, index) {
	writeFileAtomic(paths.indexMd, renderIndexMdText(index))
}
