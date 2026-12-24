/**
 * rofm 自检：把已经归档的东西读回来对账。
 *
 * 只读：不改文件、不重建索引。检查范围：
 *   - 运行/state.json 的最近归档报告、日期记录 ↔ 档案楼 / 阁楼里的原文；
 *   - 一层原文表 / 里成对、索引/索引.json ↔ 二层记忆段 / 一层原文；
 *   - 索引.md ↔ 索引.json；钥匙扣/候选.json ↔ 索引里的关键词；
 *   - 历史 rofm 报告引用的日期原文与备份文件是否还在；
 *   - 阁楼册子 ↔ 阁楼里的文件。
 *
 * 它是确定性本地检查，不调用模型；发现的是结构 / 对账问题，不判断文字内容好坏。
 * @module
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { relOf } from './paths.js'
import { loadKeyring, parseSegment, renderIndexMdText } from './store.js'
import { isoTime, readTextIfExists } from './util.js'

const SEGMENT_RE = /^(\d{4})年(\d{2})月(\d{2})日-(\d{2,})\.md$/
const ORIGINAL_RE = /^(\d{4})年(\d{2})月(\d{2})日—(表|导入)\.md$/
const ORIGINAL_INNER_RE = /^(\d{4})年(\d{2})月(\d{2})日—里\.md$/

function listDirSafe(dir) {
	try {
		return readdirSync(dir)
	} catch {
		return []
	}
}

function statSafe(file) {
	try {
		return statSync(file)
	} catch {
		return undefined
	}
}

/** 读取 JSON，并保留「文件不存在 / 文件坏了」的区别。 */
function readJsonStrict(file) {
	const raw = readTextIfExists(file)
	if (raw === undefined) return { exists: false, ok: false }
	try {
		return { exists: true, ok: true, value: JSON.parse(raw) }
	} catch (e) {
		return { exists: true, ok: false, error: String(e?.message ?? e) }
	}
}

function sameList(a, b) {
	const x = Array.isArray(a) ? [...a].sort() : []
	const y = Array.isArray(b) ? [...b].sort() : []
	return x.length === y.length && x.every((v, i) => v === y[i])
}

function shortList(items, limit = 4) {
	const shown = items.slice(0, limit).join('；')
	return items.length > limit ? `${shown} 等 ${items.length} 项` : shown
}

/**
 * @param {any} paths
 * @param {{ now?: number, skipReportRunId?: string | null }} [options]
 *   skipReportRunId：rofm 正在完成本次运行、报告还没落盘时，跳过「最近报告文件是否存在」这一条。
 */
export function selfCheckRofm(paths, { now = Date.now(), skipReportRunId = null } = {}) {
	/** @type {{ id: string, title: string, ok: boolean, warningCount: number, detail: string }[]} */
	const checks = []
	/** @type {{ level: 'error' | 'warning', check: string, message: string }[]} */
	const issues = []

	function addCheck(id, title, { errors = [], warnings = [], okDetail = '' } = {}) {
		const ok = errors.length === 0
		const pieces = [...errors, ...warnings]
		checks.push({
			id,
			title,
			ok,
			warningCount: warnings.length,
			detail: ok && pieces.length === 0 ? okDetail : shortList(pieces),
		})
		for (const message of errors) issues.push({ level: 'error', check: id, message })
		for (const message of warnings) issues.push({ level: 'warning', check: id, message })
	}

	// ── 先从磁盘读实际存在的东西 ───────────────────────────────────────
	const segmentFiles = listDirSafe(paths.segmentsDir).filter((name) => SEGMENT_RE.test(name)).sort()
	/** @type {{ path: string, id: string, date: string, seq: number, keywords: string[], summary: string }[]} */
	const actualSegments = []
	const segmentReadErrors = []
	for (const name of segmentFiles) {
		const abs = join(paths.segmentsDir, name)
		const st = statSafe(abs)
		if (!st || !st.isFile()) continue
		const text = readTextIfExists(abs)
		if (text === undefined) {
			segmentReadErrors.push(`读不了记忆段文件：${name}`)
			continue
		}
		try {
			const p = parseSegment(text, name)
			actualSegments.push({
				path: relOf(paths, abs),
				id: p.id ?? '',
				date: p.date ?? '',
				seq: p.seq ?? 0,
				keywords: Array.isArray(p.keywords) ? p.keywords : [],
				summary: p.summary ?? '',
			})
		} catch (e) {
			segmentReadErrors.push(`解析不了记忆段 ${name}：${String(e?.message ?? e)}`)
		}
	}
	const keywordsByDate = new Map()
	for (const s of actualSegments) {
		if (!s.date) continue
		const set = keywordsByDate.get(s.date) ?? new Set()
		for (const k of s.keywords) set.add(k)
		keywordsByDate.set(s.date, set)
	}

	/** @type {{ date: string, table: string, inner: string | null, imported: boolean, keywords: string[] }[]} */
	const actualOriginals = []
	const innerOrphans = []
	for (const month of listDirSafe(paths.originalsDir).sort()) {
		const dir = join(paths.originalsDir, month)
		const mst = statSafe(dir)
		if (!mst || !mst.isDirectory()) continue
		for (const name of listDirSafe(dir).sort()) {
			const abs = join(dir, name)
			const st = statSafe(abs)
			if (!st || !st.isFile()) continue
			const innerMatch = ORIGINAL_INNER_RE.exec(name)
			if (innerMatch) {
				const tableName = name.replace(/—里\.md$/, '—表.md')
				if (!existsSync(join(dir, tableName))) innerOrphans.push(relOf(paths, abs))
				continue
			}
			const mm = ORIGINAL_RE.exec(name)
			if (!mm) continue
			const date = `${mm[1]}-${mm[2]}-${mm[3]}`
			const imported = mm[4] === '导入'
			let inner = null
			if (!imported) {
				const innerAbs = join(dir, name.replace(/—表\.md$/, '—里.md'))
				if (existsSync(innerAbs)) inner = relOf(paths, innerAbs)
			}
			actualOriginals.push({
				date,
				table: relOf(paths, abs),
				inner,
				imported,
				keywords: [...(keywordsByDate.get(date) ?? [])],
			})
		}
	}
	const archiveDates = new Set(actualOriginals.map((o) => o.date))
	const hasArchive = actualSegments.length > 0 || actualOriginals.length > 0
	const atticDateExists = (date) => existsSync(paths.atticTable(date)) || existsSync(paths.atticInner(date))

	const stats = {
		segments: actualSegments.length,
		originals: actualOriginals.length,
		archiveDates: archiveDates.size,
		stateDates: 0,
		reports: 0,
		atticFiles: 0,
	}

	// ── 1. 运行/state.json ─────────────────────────────────────────────
	const stateRaw = readJsonStrict(paths.state)
	/** @type {{ lastRunAt?: string | null, lastRunId?: string | null, dates?: Record<string, any> }} */
	let state = { lastRunAt: null, lastRunId: null, dates: {} }
	{
		const errors = []
		const warnings = []
		if (!stateRaw.exists) {
			if (hasArchive) errors.push('运行/state.json 不存在，但档案楼里已有内容')
			else warnings.push('还没有归档记录（运行/state.json 尚未出现）')
		} else if (!stateRaw.ok) {
			errors.push(`运行/state.json 不是合法 JSON：${stateRaw.error}`)
		} else if (!stateRaw.value || typeof stateRaw.value !== 'object' || Array.isArray(stateRaw.value)) {
			errors.push('运行/state.json 的内容不是对象')
		} else {
			const raw = stateRaw.value
			state = {
				lastRunAt: typeof raw.lastRunAt === 'string' ? raw.lastRunAt : null,
				lastRunId: typeof raw.lastRunId === 'string' ? raw.lastRunId : null,
				dates: raw.dates && typeof raw.dates === 'object' && !Array.isArray(raw.dates) ? raw.dates : {},
			}
			const dates = Object.keys(state.dates)
			stats.stateDates = dates.length
			if (state.lastRunId) {
				const reportFile = join(paths.runDir, `rofm-${state.lastRunId}.json`)
				if (!existsSync(reportFile) && state.lastRunId !== skipReportRunId) {
					errors.push(`state.lastRunId=${state.lastRunId} 对应的运行报告不存在`)
				}
			} else if (hasArchive) {
				warnings.push('state 里没有 lastRunId（尚未记录最近一次运行）')
			}
			if (!state.lastRunAt && hasArchive) warnings.push('state 里没有 lastRunAt')
			for (const date of dates) {
				const inArchive = archiveDates.has(date)
				const inAttic = atticDateExists(date)
				if (!inArchive && !inAttic) errors.push(`state 记了 ${date}，但档案楼和阁楼都找不到这天的原文`)
				if (inArchive && inAttic) errors.push(`${date} 的原文同时出现在档案楼和阁楼，可能有一次搬入没搬完`)
			}
			// 非导入的档案楼原文日期应有 state 记录；没有的话多半是手工放进来的或旧状态缺失
			for (const o of actualOriginals) {
				if (!o.imported && !Object.hasOwn(state.dates, o.date)) {
					warnings.push(`档案楼有 ${o.date} 的原文，但 state 里没有这一天的记录`)
				}
			}
		}
		addCheck('state', '运行状态与最近报告', {
			errors,
			warnings,
			okDetail: `最近归档 ${state.lastRunAt ?? '—'} · 记录 ${Object.keys(state.dates).length} 天`,
		})
	}

	// ── 2. 一层原文表 / 里成对 ─────────────────────────────────────────
	{
		const errors = []
		const missingInner = actualOriginals.filter((o) => !o.imported && !o.inner).map((o) => `${o.date} 有表无里`)
		errors.push(...missingInner, ...innerOrphans.map((p) => `有里无表：${p}`))
		addCheck('originals-pair', '一层原文表 / 里成对', {
			errors,
			okDetail: `原文 ${actualOriginals.length} 条（导入 ${actualOriginals.filter((o) => o.imported).length} 条）`,
		})
	}

	// ── 3. 索引 ↔ 文件 / Markdown / 候选 ──────────────────────────────
	const indexRaw = readJsonStrict(paths.indexJson)
	let indexUsable = false
	let index = { segments: [], originals: [], generatedAt: null }
	{
		const errors = []
		const warnings = []
		if (!indexRaw.exists) {
			if (hasArchive) errors.push('索引/索引.json 不存在')
			else warnings.push('还没有索引（尚未归档）')
		} else if (!indexRaw.ok) {
			errors.push(`索引/索引.json 不是合法 JSON：${indexRaw.error}`)
		} else if (!indexRaw.value || typeof indexRaw.value !== 'object' || Array.isArray(indexRaw.value)) {
			errors.push('索引/索引.json 的内容不是对象')
		} else if (!Array.isArray(indexRaw.value.segments) || !Array.isArray(indexRaw.value.originals)) {
			errors.push('索引/索引.json 缺少 segments / originals 数组')
		} else {
			index = indexRaw.value
			indexUsable = true
		}
		addCheck('index', '索引 JSON', {
			errors,
			warnings,
			okDetail: `记忆段 ${index.segments.length} 条 · 原文 ${index.originals.length} 条 · 生成于 ${index.generatedAt ?? '—'}`,
		})
	}

	if (indexUsable) {
		// 记忆段
		{
			const errors = [...segmentReadErrors]
			const idxByPath = new Map(index.segments.map((s) => [s.path, s]))
			const actualByPath = new Map(actualSegments.map((s) => [s.path, s]))
			for (const s of index.segments) {
				if (typeof s?.path !== 'string') {
					errors.push('索引里有缺少 path 的记忆段条目')
					continue
				}
				const actual = actualByPath.get(s.path)
				if (!actual) {
					errors.push(`索引里的记忆段文件不存在：${s.path}`)
					continue
				}
				if (actual.id !== s.id || actual.date !== s.date || actual.seq !== s.seq || actual.summary !== (s.summary ?? '')) {
					errors.push(`索引与记忆段文件不一致：${s.path}`)
				} else if (!sameList(actual.keywords, s.keywords ?? [])) {
					errors.push(`索引与记忆段文件的关键词不一致：${s.path}`)
				}
			}
			for (const s of actualSegments) {
				if (!idxByPath.has(s.path)) errors.push(`档案楼有记忆段但索引里没有：${s.path}`)
			}
			addCheck('segments', '二层记忆段 ↔ 索引', {
				errors,
				okDetail: `二层记忆段 ${actualSegments.length} 段与索引一致`,
			})
		}

		// 原文
		{
			const errors = []
			const idxByTable = new Map(index.originals.map((o) => [o.table, o]))
			const actualByTable = new Map(actualOriginals.map((o) => [o.table, o]))
			for (const o of index.originals) {
				if (typeof o?.table !== 'string') {
					errors.push('索引里有缺少 table 的原文条目')
					continue
				}
				const actual = actualByTable.get(o.table)
				if (!actual) {
					errors.push(`索引里的原文文件不存在：${o.table}`)
					continue
				}
				if (actual.date !== o.date || actual.imported !== Boolean(o.imported) || (actual.inner ?? null) !== (o.inner ?? null)) {
					errors.push(`索引与原文文件不一致：${o.table}`)
				} else if (!sameList(actual.keywords, o.keywords ?? [])) {
					errors.push(`索引与原文的关键词不一致：${o.date}`)
				}
			}
			for (const o of actualOriginals) {
				if (!idxByTable.has(o.table)) errors.push(`档案楼有原文但索引里没有：${o.table}`)
			}
			addCheck('originals', '一层原文 ↔ 索引', {
				errors,
				okDetail: `一层原文 ${actualOriginals.length} 条与索引一致`,
			})
		}

		// 索引.md
		{
			const errors = []
			const actualMd = readTextIfExists(paths.indexMd)
			if (actualMd === undefined) errors.push('索引/索引.md 不存在')
			else {
				const expected = renderIndexMdText(index)
				if (actualMd !== expected) errors.push('索引.md 与索引.json 不一致（可能索引只写了一半，或在别处改过）')
			}
			addCheck('index-md', '索引 Markdown ↔ 索引 JSON', {
				errors,
				okDetail: '索引.md 与索引.json 一致',
			})
		}

		// 钥匙扣候选（候选只由 rofm 重建；临时不同步只算提醒）
		{
			const warnings = []
			const keyring = loadKeyring(paths)
			const registered = new Set((keyring.entries ?? []).map((e) => e.keyword))
			const candidates = new Map()
			for (const s of index.segments) {
				for (const k of s.keywords ?? []) {
					if (registered.has(k)) continue
					const c = candidates.get(k) ?? { keyword: k, count: 0, dates: [] }
					c.count += 1
					if (s.date && !c.dates.includes(s.date)) c.dates.push(s.date)
					candidates.set(k, c)
				}
			}
			const expected = [...candidates.values()].sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword))
			const raw = readJsonStrict(paths.keyringCandidates)
			if (!raw.exists) {
				if (expected.length > 0) warnings.push('钥匙扣/候选.json 不存在；下次 rofm 会重建')
			} else if (!raw.ok || !Array.isArray(raw.value?.candidates)) {
				warnings.push('钥匙扣/候选.json 格式不对；下次 rofm 会重建')
			} else {
				const actual = raw.value.candidates
				const norm = (list) =>
					list
						.map((c) => ({
							keyword: String(c?.keyword ?? ''),
							count: Number(c?.count) || 0,
							dates: Array.isArray(c?.dates) ? [...c.dates].sort() : [],
						}))
						.sort((a, b) => a.keyword.localeCompare(b.keyword))
				if (JSON.stringify(norm(actual)) !== JSON.stringify(norm(expected))) {
					warnings.push('钥匙扣候选与当前索引不同步（下次 rofm 会重建候选；不影响正式钥匙扣）')
				}
			}
			addCheck('candidates', '钥匙扣候选 ↔ 索引关键词', {
				warnings,
				okDetail: `候选 ${expected.length} 个与索引一致`,
			})
		}
	} else if (!hasArchive) {
		addCheck('segments', '二层记忆段 ↔ 索引', { okDetail: '还没有归档内容，跳过' })
		addCheck('originals', '一层原文 ↔ 索引', { okDetail: '还没有归档内容，跳过' })
		addCheck('index-md', '索引 Markdown ↔ 索引 JSON', { okDetail: '还没有归档内容，跳过' })
		addCheck('candidates', '钥匙扣候选 ↔ 索引关键词', { okDetail: '还没有归档内容，跳过' })
	}

	// ── 4. 历史报告 / 备份引用 ─────────────────────────────────────────
	{
		const errors = []
		const warnings = []
		const reportNames = listDirSafe(paths.runDir)
			.filter((name) => /^rofm-.*\.json$/.test(name))
			.sort()
		stats.reports = reportNames.length
		for (const name of reportNames) {
			const abs = join(paths.runDir, name)
			const raw = readTextIfExists(abs)
			let report
			try {
				report = raw === undefined ? undefined : JSON.parse(raw)
			} catch {
				errors.push(`运行报告不是合法 JSON：${name}`)
				continue
			}
			if (!report || typeof report !== 'object') {
				if (raw !== undefined) errors.push(`运行报告内容不是对象：${name}`)
				continue
			}
			if (report.dryRun) continue
			const dates = Array.isArray(report.dates) ? report.dates : []
			for (const d of dates) {
				const date = typeof d === 'string' ? d : d?.date
				if (typeof date !== 'string' || date === '') continue
				const inArchive = archiveDates.has(date)
				const inAttic = atticDateExists(date)
				if (!inArchive && !inAttic) errors.push(`报告 ${name} 记的 ${date}，档案楼与阁楼里都找不到原文`)
			}
			for (const b of Array.isArray(report.backups) ? report.backups : []) {
				if (typeof b?.file !== 'string' || b.file === '') continue
				if (!existsSync(join(paths.root, b.file))) warnings.push(`报告 ${name} 引用的备份已不在：${b.file}（可能已按保留策略裁剪）`)
			}
		}
		addCheck('reports', '历史报告引用的原文 / 备份', {
			errors,
			warnings,
			okDetail: `检查了 ${reportNames.length} 份历史报告`,
		})
	}

	// ── 5. 阁楼册子 ↔ 阁楼文件 ─────────────────────────────────────────
	{
		const errors = []
		const warnings = []
		const bookRaw = readJsonStrict(paths.atticBookJson)
		let book = { version: 1, entries: [] }
		if (!bookRaw.exists) {
			if (existsSync(paths.atticDir)) warnings.push('阁楼/册子.json 不存在；首次加载会建空册子')
		} else if (!bookRaw.ok) {
			errors.push(`阁楼/册子.json 不是合法 JSON：${bookRaw.error}`)
		} else if (!Array.isArray(bookRaw.value?.entries)) {
			errors.push('阁楼/册子.json 缺少 entries 数组')
		} else {
			book = bookRaw.value
		}
		const listed = new Set()
		for (const entry of Array.isArray(book.entries) ? book.entries : []) {
			const items = Array.isArray(entry?.items) ? entry.items : []
			for (const item of items) {
				const files =
					item?.kind === 'segment'
						? [{ to: item.to, from: item.from }]
						: (Array.isArray(item?.files) ? item.files : []).map((f) => ({ to: f?.to, from: f?.from }))
				for (const f of files) {
					if (typeof f.to !== 'string' || f.to === '') {
						errors.push(`册子记录 ${entry?.id ?? '?'} 有缺少落点的文件`)
						continue
					}
					listed.add(f.to)
					if (!f.to.startsWith('阁楼/')) errors.push(`册子记录 ${entry?.id ?? '?'} 的落点不在阁楼：${f.to}`)
					if (!existsSync(join(paths.root, f.to))) errors.push(`册子记的阁楼文件不存在：${f.to}`)
					if (typeof f.from === 'string' && f.from !== '' && existsSync(join(paths.root, f.from))) {
						errors.push(`册子来源位置又有同名文件：${f.from}（${entry?.id ?? '?'}）`)
					}
				}
			}
		}
		const atticFiles = []
		const walk = (dir) => {
			for (const name of listDirSafe(dir).sort()) {
				const abs = join(dir, name)
				const st = statSafe(abs)
				if (!st) continue
				if (st.isDirectory()) walk(abs)
				else if (st.isFile()) atticFiles.push(relOf(paths, abs))
			}
		}
		walk(paths.atticSegmentsDir)
		walk(paths.atticOriginalsDir)
		stats.atticFiles = atticFiles.length
		for (const rel of atticFiles) {
			if (!listed.has(rel)) warnings.push(`阁楼里有未入册的文件：${rel}`)
		}
		addCheck('attic', '阁楼册子 ↔ 阁楼文件', {
			errors,
			warnings,
			okDetail: `阁楼 ${atticFiles.length} 个文件 · 册子 ${book.entries.length} 条记录`,
		})
	}

	const errorCount = issues.filter((i) => i.level === 'error').length
	const warningCount = issues.filter((i) => i.level === 'warning').length
	return {
		ok: errorCount === 0,
		checkedAt: isoTime(now),
		errorCount,
		warningCount,
		checks,
		issues,
		stats,
	}
}
