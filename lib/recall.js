/**
 * recall：关键词 → 钥匙扣 → 索引 → 记忆段 →（可选）原文。
 *
 * 控制权在主会话：查到哪一层由调用方用 depth 决定。
 * @module
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { markSegmentsUsed } from './attic.js'
import { restingIdSet } from './memory-rest.js'
import { bumpHits, loadIndex, loadKeyring, rebuildIndex } from './store.js'
import { dateKey, localDayRange, pad2, parseDateKey, readTextIfExists } from './util.js'

const TIER_WEIGHT = Object.freeze({ hot: 4, warm: 3, cold: 2, sunk: 1 })
const SPLIT_RE = /[\s,，。、；;：:！？!?.…·\-—_/\\|'"“”‘’()（）【】[\]{}<>《》]+/u

export function tokenize(query) {
	return String(query ?? '')
		.toLowerCase()
		.split(SPLIT_RE)
		.map((s) => s.trim())
		.filter((s) => s.length > 0)
}

/** 钥匙扣命中：查询包含关键词，或关键词包含查询里的词（长度 ≥ 2）。 */
export function matchKeyring(keyring, query) {
	const q = String(query ?? '').toLowerCase()
	const tokens = tokenize(query)
	const matched = []
	for (const entry of keyring.entries) {
		const k = entry.keyword.toLowerCase()
		let hit = q.includes(k)
		if (!hit) hit = tokens.some((t) => t.length >= 2 && k.includes(t))
		if (hit) matched.push(entry)
	}
	return matched
}

/** 从查询里认出日期：2026-12-15、2026年12月15日、12月15日（补当前年）。 */
export function datesInQuery(query, now, timeZone) {
	const text = String(query ?? '')
	const out = new Set()
	const add = (y, m, d) => {
		const key = `${y}-${pad2(m)}-${pad2(d)}`
		if (parseDateKey(key)) out.add(key) // 2026-13-45 这类非法日期不认
	}
	for (const m of text.matchAll(/(\d{4})[-年/.](\d{1,2})[-月/.](\d{1,2})日?/g)) {
		add(m[1], Number(m[2]), Number(m[3]))
	}
	// 「当前年」按配置时区取（跨年边界时 UTC 年可能还是去年）
	const year = timeZone ? Number(dateKey(now, timeZone).slice(0, 4)) : new Date(now).getUTCFullYear()
	for (const m of text.matchAll(/(?<!\d)(\d{1,2})月(\d{1,2})日/g)) {
		add(year, Number(m[1]), Number(m[2]))
	}
	return [...out]
}

/** 截断点落在代理对中间时退一格：不把 emoji 劈成孤立代理。 */
function clipEnd(text, end) {
	if (end <= 0) return 0
	if (end >= text.length) return text.length
	const code = text.charCodeAt(end - 1)
	if (code >= 0xd800 && code <= 0xdbff) return end - 1
	return end
}

function clipStart(text, start) {
	if (start <= 0 || start >= text.length) return start
	const code = text.charCodeAt(start)
	if (code >= 0xdc00 && code <= 0xdfff) return start + 1
	return start
}

function matchSegment(entry, { matchedKeywords, tokens, dates, now, timeZone }) {
	let match = 0
	const keywordSet = new Set(entry.keywords ?? [])
	for (const kw of matchedKeywords) {
		if (keywordSet.has(kw.keyword)) match += TIER_WEIGHT[kw.tier] ?? 1
	}
	for (const k of keywordSet) {
		const lower = k.toLowerCase()
		if (tokens.some((t) => t.length >= 2 && (lower.includes(t) || t.includes(lower)))) match += 1
	}
	const summary = String(entry.summary ?? '').toLowerCase()
	let summaryHits = 0
	for (const t of tokens) {
		if (t.length >= 2 && summary.includes(t)) summaryHits += 1
	}
	match += Math.min(3, summaryHits)
	if (entry.date && dates.includes(entry.date)) match += 6
	if (match === 0) return 0 // 只有时间相近不算命中：时间只做同分排序的加分
	if (entry.date && timeZone) {
		try {
			const { start } = localDayRange(entry.date, timeZone)
			const days = (now - start) / 86400000
			if (days <= 1) match += 2
			else if (days <= 7) match += 1.5
			else if (days <= 30) match += 1
			else if (days <= 365) match += 0.5
		} catch {
			// 日期异常不加时间分
		}
	}
	return match
}

function excerptAround(text, needles, maxChars) {
	if (text.length <= maxChars) return { excerpt: text, truncated: false }
	const lower = text.toLowerCase()
	let pos = -1
	for (const n of needles) {
		const i = lower.indexOf(n.toLowerCase())
		if (i >= 0 && (pos < 0 || i < pos)) pos = i
	}
	const lead = Math.floor(maxChars / 3)
	const rawStart = pos < 0 ? 0 : Math.max(0, pos - lead)
	const start = clipStart(text, rawStart)
	const end = Math.max(start, clipEnd(text, Math.min(text.length, rawStart + maxChars)))
	return {
		excerpt: `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
		truncated: true,
	}
}

/**
 * @param {ReturnType<import('./paths.js').createPaths>} paths
 * @param {{ query: string, depth?: 'keyring'|'index'|'segments'|'originals', limit?: number, maxChars?: number, now?: number, timeZone: string, countHits?: boolean, includeRest?: boolean }} options
 */
export function recall(paths, { query, depth = 'segments', limit = 5, maxChars = 6000, now = Date.now(), timeZone, countHits = true, includeRest = false }) {
	const keyring = loadKeyring(paths)
	const matched = matchKeyring(keyring, query)
	// 界面里的检索是「预览」：默认不改命中次数，只有真正的 recall 工具调用才计。
	if (matched.length && countHits !== false) bumpHits(paths, matched.map((e) => e.keyword), now)

	const dates = datesInQuery(query, now, timeZone)
	const result = {
		query,
		depth,
		matchedKeywords: matched.map((e) => ({ keyword: e.keyword, tier: e.tier })),
		dates,
		segments: [],
		originals: [],
		notes: [],
	}

	if (depth === 'keyring') {
		result.notes.push('只查了钥匙扣；要拿记忆段请用 depth=segments。')
		return result
	}

	let index = loadIndex(paths)
	if (index.segments.length === 0 && existsSync(paths.segmentsDir)) {
		// 索引缺失或为空时现场重建一次（幂等）
		index = rebuildIndex(paths, { now })
	}

	const resting = includeRest ? new Set() : restingIdSet(paths)
	const skippedRest = resting.size > 0 ? index.segments.filter((entry) => resting.has(entry.id)).length : 0
	if (skippedRest > 0) result.restSkipped = skippedRest
	const tokens = tokenize(query)
	const scored = index.segments
		.filter((entry) => !resting.has(entry.id))
		.map((entry) => ({ entry, match: matchSegment(entry, { matchedKeywords: result.matchedKeywords, tokens, dates, now, timeZone }) }))
		.filter((x) => x.match > 0)
		.sort((a, b) => b.match - a.match || (a.entry.date < b.entry.date ? 1 : -1))
		.slice(0, limit)

	// 「太久没用」的判定依据：真正被 recall 翻到的记忆段记下最近使用时间（界面预览 countHits=false 不计）。
	if (countHits !== false && scored.length > 0) {
		try {
			markSegmentsUsed(paths, scored.map((x) => x.entry.id), now)
		} catch {
			// 使用记录写不进去不影响本次检索结果
		}
	}

	if (matched.length === 0) result.notes.push('没有命中钥匙扣关键词，已退回索引按词匹配。')
	if (skippedRest > 0) {
		result.notes.push(`有 ${skippedRest} 段标了「不想提起」的记忆段，默认没有翻；确实需要时可以显式 includeRest 翻出来。`)
	}
	if (scored.length === 0) result.notes.push('索引里没有匹配的记忆段。')

	for (const { entry, match } of scored) {
		const item = {
			id: entry.id,
			date: entry.date,
			path: entry.path,
			keywords: entry.keywords ?? [],
			summary: entry.summary ?? '',
			match,
		}
		if (depth === 'segments' || depth === 'originals') {
			const text = readTextIfExists(join(paths.root, entry.path)) ?? ''
			const truncated = text.length > maxChars
			item.content = truncated ? `${text.slice(0, clipEnd(text, maxChars))}\n〔已截断，原长 ${text.length} 字符〕` : text
			item.truncated = truncated
		}
		result.segments.push(item)
	}

	if (depth === 'originals') {
		const needles = [...result.matchedKeywords.map((k) => k.keyword), ...tokens.filter((t) => t.length >= 2)]
		const wantedDates = [...new Set([...result.segments.map((s) => s.date), ...dates].filter(Boolean))]
		for (const date of wantedDates) {
			const original = index.originals.find((o) => o.date === date)
			if (!original) {
				result.notes.push(`日期 ${date} 还没有归档原文（rofm 尚未跑过或当天无会话）。`)
				continue
			}
			const text = readTextIfExists(join(paths.root, original.table)) ?? ''
			const { excerpt, truncated } = excerptAround(text, needles, maxChars)
			result.originals.push({ date, path: original.table, innerPath: original.inner, excerpt, truncated })
		}
		if (result.originals.length === 0 && wantedDates.length === 0) {
			result.notes.push('没有可对照的原文日期。')
		}
	}

	return result
}
