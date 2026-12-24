/**
 * 阁楼：存放「太久没用的记忆段」和「旧的一层原文（表层 / 里层）」。
 *
 * 目录（顶层，和 档案楼 / 人格 一样随人搬走）：
 *   root/阁楼/
 *   ├── 册子.md                 人读的搬入记录：什么时候、把多久之前的多少东西搬了进来
 *   ├── 册子.json              同一份记录的机器版（界面按它列历史）
 *   ├── 使用.json              记忆段最近一次被 recall 用到的时间（id → ISO 时间）
 *   ├── 记忆段/…              从 档案楼/二层 搬来的记忆段（文件名不变）
 *   └── 原文/YYYY年—MM月/…     从 档案楼/一层 搬来的表层 / 里层原文（文件名不变）
 *
 * 规则：
 *   - 记忆段按「多久没用」算：最近一次 recall 用到的时间（使用.json）与文件 mtime 取较晚者；
 *     没有使用记录就看 mtime（写入时间）。超过 memoryDays 天（默认 6 个月 = 180 天）没动过的才搬。
 *     同时要求它的关键词至少有一个、且全部在钥匙扣里是「冷 / 沉」档；含热 / 温档、未收录或没有关键词的不搬。
 *     标了「不想提起」的记忆段不搬（仍留在档案楼，走原来的折叠 / 同意流程）。
 *   - 一层原文按日期算：日期早于（今天 − originalDays）天（默认 3 个月 = 90 天）的，当天的表层与里层成对一起搬。
 *     原文没有关键词，只按日期判断；上面的关键词冷/沉限制只约束记忆段。导入的「—导入.md」不算表/里，不搬。
 *   - 每次真正搬入都往册子追加一条（时间、两个阈值、数量、明细）；什么都没搬不写空条目。
 *   - 搬走后重建索引（阁楼里的东西不进 recall）；之后 rofm 重跑旧日期或界面再导入一层的，
 *     若那天的原文已经在阁楼，就写回阁楼里那一份，不再在档案楼复制一份。
 *   - 搬回按册子里的一笔整笔进行：所有文件都还在阁楼、档案楼原处没有同名文件时才动手；
 *     全部搬回后删掉这条册子记录并重建索引，中途失败会把已搬回的放回阁楼并恢复册子与索引。
 * @module
 */
import { existsSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { withRootLock } from './lock.js'
import { restingIdSet, segmentIdFromFileName } from './memory-rest.js'
import { relOf, resolveInRoot } from './paths.js'
import { loadKeyring, normalizeKeyword, parseSegment, rebuildIndex } from './store.js'
import {
	addDays,
	dateKey,
	ensureDir,
	isoTime,
	parseDateKey,
	readJson,
	readTextCapped,
	readTextIfExists,
	writeFileAtomic,
	writeJson,
} from './util.js'

export const ATTIC_DIR = '阁楼'
export const DEFAULT_MEMORY_DAYS = 180
export const DEFAULT_ORIGINAL_DAYS = 90
export const ATTIC_COLD_TIERS = Object.freeze(['cold', 'sunk'])
export const ATTIC_THRESHOLD_MAX_DAYS = 3650
const DAY_MS = 24 * 60 * 60 * 1000
const SEGMENT_RE = /^(\d{4})年(\d{2})月(\d{2})日-(\d{2,})\.md$/
const ORIGINAL_RE = /^(\d{4})年(\d{2})月(\d{2})日—(表|里)\.md$/

function emptyBook() {
	return { version: 1, entries: [] }
}

/** 默认保留期：记忆段 6 个月（180 天）、原文 3 个月（90 天）；取配置里的 attic.memoryDays / originalDays。 */
export function defaultThresholds(config) {
	const src = config?.attic
	return {
		memoryDays: Number.isInteger(src?.memoryDays) ? src.memoryDays : DEFAULT_MEMORY_DAYS,
		originalDays: Number.isInteger(src?.originalDays) ? src.originalDays : DEFAULT_ORIGINAL_DAYS,
	}
}

/** 阈值校验：省略用默认；给了必须是 0–3650 的整数。 */
export function resolveThreshold(value, fallback, field) {
	if (value === undefined || value === null || value === '') return fallback
	if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > ATTIC_THRESHOLD_MAX_DAYS) {
		throw new Error(`${field} 必须是 0–${ATTIC_THRESHOLD_MAX_DAYS} 的整数（天）`)
	}
	return value
}

export function loadAtticBook(paths) {
	const data = readJson(paths.atticBookJson, undefined)
	if (!data || typeof data !== 'object' || !Array.isArray(data.entries)) return emptyBook()
	const entries = data.entries.filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && Array.isArray(e.items))
	return { version: 1, entries }
}

export function loadAtticUsage(paths) {
	const data = readJson(paths.atticUsage, undefined)
	const segments = {}
	if (data && typeof data === 'object' && data.segments && typeof data.segments === 'object') {
		for (const [id, at] of Object.entries(data.segments)) {
			if (typeof at === 'string' && Number.isFinite(Date.parse(at))) segments[id] = at
		}
	}
	return { version: 1, segments }
}

/** recall 真正翻到某条记忆段时记一笔「最近用过」。只增改对应 id，不删旧记录。 */
export function markSegmentsUsed(paths, ids, now = Date.now()) {
	const list = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id !== ''))]
	if (list.length === 0) return 0
	return withRootLock(paths.root, () => {
		const usage = loadAtticUsage(paths)
		const at = isoTime(now)
		let changed = 0
		for (const id of list) {
			if (usage.segments[id] === at) continue
			usage.segments[id] = at
			changed += 1
		}
		if (changed > 0) {
			ensureDir(paths.atticDir)
			writeJson(paths.atticUsage, usage)
		}
		return changed
	})
}

function daysBetweenKeys(fromKey, toKey) {
	const a = parseDateKey(fromKey)
	const b = parseDateKey(toKey)
	if (!a || !b) return 0
	const am = Date.UTC(a.year, a.month - 1, a.day)
	const bm = Date.UTC(b.year, b.month - 1, b.day)
	return Math.round((bm - am) / DAY_MS)
}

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

/** 一层原文（表 / 里）是不是已经搬进了阁楼：rofm 重跑旧日期 / 界面再导入时用来决定写到哪。 */
export function originalInAttic(paths, date) {
	return existsSync(paths.atticTable(date)) || existsSync(paths.atticInner(date))
}

/** 某天原文的写入落点：在阁楼的写回阁楼，否则写档案楼。 */
export function originalWriteTarget(paths, date) {
	const inAttic = originalInAttic(paths, date)
	return inAttic
		? { inAttic, table: paths.atticTable(date), inner: paths.atticInner(date) }
		: { inAttic, table: paths.originalTable(date), inner: paths.originalInner(date) }
}

/** 扫描阁楼里现在存着的东西（界面展示用）。 */
export function scanAtticStored(paths) {
	const segments = []
	for (const name of listDirSafe(paths.atticSegmentsDir).sort()) {
		const m = SEGMENT_RE.exec(name)
		if (!m) continue
		const abs = join(paths.atticSegmentsDir, name)
		const st = statSafe(abs)
		if (!st || !st.isFile()) continue
		const date = `${m[1]}-${m[2]}-${m[3]}`
		segments.push({
			id: `${m[1]}${m[2]}${m[3]}-${m[4]}`,
			date,
			seq: Number(m[4]),
			fileName: name,
			rel: relOf(paths, abs),
			bytes: st.size,
		})
	}
	segments.sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? 1 : -1))
	const byDate = new Map()
	for (const month of listDirSafe(paths.atticOriginalsDir).sort()) {
		const dir = join(paths.atticOriginalsDir, month)
		const dirSt = statSafe(dir)
		if (!dirSt || !dirSt.isDirectory()) continue
		for (const name of listDirSafe(dir).sort()) {
			const m = ORIGINAL_RE.exec(name)
			if (!m) continue
			const abs = join(dir, name)
			const st = statSafe(abs)
			if (!st || !st.isFile()) continue
			const date = `${m[1]}-${m[2]}-${m[3]}`
			const group = byDate.get(date) ?? { date, files: [] }
			group.files.push({ kind: m[4] === '表' ? 'table' : 'inner', fileName: name, rel: relOf(paths, abs), bytes: st.size })
			byDate.set(date, group)
		}
	}
	const originals = [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
	let bytes = 0
	let tables = 0
	let inners = 0
	for (const s of segments) bytes += s.bytes
	for (const o of originals) {
		for (const f of o.files) {
			bytes += f.bytes
			if (f.kind === 'table') tables += 1
			else inners += 1
		}
	}
	return {
		segments,
		originals,
		counts: {
			segments: segments.length,
			originalDays: originals.length,
			tables,
			inners,
			files: segments.length + tables + inners,
			bytes,
		},
	}
}

/**
 * 盘一遍：按当前阈值，哪些记忆段、哪些原文够条件进阁楼（只读，不动文件）。
 * @param {any} paths
 * @param {{ memoryDays?: number, originalDays?: number, now?: number, timeZone?: string }} options
 */
export function planAttic(paths, { memoryDays, originalDays, now = Date.now(), timeZone = 'UTC' } = {}) {
	const memDays = resolveThreshold(memoryDays, DEFAULT_MEMORY_DAYS, 'memoryDays')
	const origDays = resolveThreshold(originalDays, DEFAULT_ORIGINAL_DAYS, 'originalDays')
	const usage = loadAtticUsage(paths).segments
	const resting = restingIdSet(paths)
	// 关键词档位：只有「所有关键词都是冷 / 沉」的记忆段才参与迁移。
	const keyTiers = new Map()
	for (const entry of loadKeyring(paths).entries) {
		keyTiers.set(normalizeKeyword(entry.keyword), entry.tier)
	}
	const segments = []
	for (const name of listDirSafe(paths.segmentsDir).sort()) {
		if (!SEGMENT_RE.test(name)) continue
		const id = segmentIdFromFileName(name)
		if (!id || resting.has(id)) continue
		const abs = join(paths.segmentsDir, name)
		const st = statSafe(abs)
		if (!st || !st.isFile()) continue
		const usedMs = usage[id] ? Date.parse(usage[id]) : undefined
		const baselineMs = Math.max(st.mtimeMs, Number.isFinite(usedMs) ? usedMs : 0)
		const ageMs = now - baselineMs
		if (ageMs < memDays * DAY_MS) continue
		const text = readTextIfExists(abs)
		if (text === undefined) continue
		const keywords = parseSegment(text, name).keywords
		// 没有关键词（空泛）不算；任一关键词不在冷 / 沉档（热、温或未收录）也不搬。
		if (keywords.length === 0) continue
		if (!keywords.every((kw) => ATTIC_COLD_TIERS.includes(keyTiers.get(normalizeKeyword(kw))))) continue
		const m = SEGMENT_RE.exec(name)
		segments.push({
			id,
			date: `${m[1]}-${m[2]}-${m[3]}`,
			seq: Number(m[4]),
			fileName: name,
			rel: relOf(paths, abs),
			bytes: st.size,
			keywords,
			lastUsedAt: usage[id] ?? null,
			ageDays: Math.floor(ageMs / DAY_MS),
		})
	}

	const todayKey = dateKey(now, timeZone)
	const cutoff = addDays(todayKey, -origDays)
	const byDate = new Map()
	for (const month of listDirSafe(paths.originalsDir).sort()) {
		const dir = join(paths.originalsDir, month)
		const dirSt = statSafe(dir)
		if (!dirSt || !dirSt.isDirectory()) continue
		for (const name of listDirSafe(dir).sort()) {
			const m = ORIGINAL_RE.exec(name)
			if (!m) continue
			const date = `${m[1]}-${m[2]}-${m[3]}`
			if (!parseDateKey(date) || date > cutoff) continue
			const abs = join(dir, name)
			const st = statSafe(abs)
			if (!st || !st.isFile()) continue
			const group = byDate.get(date) ?? { date, ageDays: daysBetweenKeys(date, todayKey), files: [] }
			group.files.push({
				kind: m[4] === '表' ? 'table' : 'inner',
				fileName: name,
				rel: relOf(paths, abs),
				bytes: st.size,
			})
			byDate.set(date, group)
		}
	}
	const originals = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
	let tables = 0
	let inners = 0
	let bytes = 0
	for (const s of segments) bytes += s.bytes
	for (const o of originals) {
		for (const f of o.files) {
			bytes += f.bytes
			if (f.kind === 'table') tables += 1
			else inners += 1
		}
	}
	return {
		memoryDays: memDays,
		originalDays: origDays,
		originalCutoff: cutoff,
		today: todayKey,
		now,
		timeZone,
		segments,
		originals,
		totals: {
			segments: segments.length,
			originalDays: originals.length,
			tables,
			inners,
			files: segments.length + tables + inners,
			bytes,
		},
	}
}

function fmtBytes(bytes) {
	const n = Number(bytes)
	if (!Number.isFinite(n) || n <= 0) return '0 B'
	if (n < 1024) return `${Math.round(n)} B`
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
	return `${(n / 1024 / 1024).toFixed(2)} MB`
}

function localStamp(iso, timeZone) {
	const ms = Date.parse(iso)
	if (!Number.isFinite(ms)) return String(iso)
	try {
		const parts = new Intl.DateTimeFormat('en-CA', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false,
		}).formatToParts(new Date(ms))
		const pick = (type) => parts.find((p) => p.type === type)?.value ?? ''
		let hour = pick('hour')
		if (hour === '24') hour = '00'
		return `${pick('year')}-${pick('month')}-${pick('day')} ${hour}:${pick('minute')}:${pick('second')}`
	} catch {
		return iso
	}
}

/** 渲染人读的册子：每条记什么时候、把多久之前的多少东西搬了进来。 */
export function renderAtticBook(paths, book = loadAtticBook(paths)) {
	const lines = [
		'# 阁楼册子',
		'',
		'> 阁楼存放太久没用的记忆段和旧的一层原文（表层 / 里层）。',
		'> 这里记着每次什么时候、把多久之前的多少东西搬了进来。',
		'',
	]
	const entries = [...book.entries].reverse()
	if (entries.length === 0) {
		lines.push('（阁楼还空着，没有搬入记录。）', '')
	} else {
		entries.forEach((entry, index) => {
			const counts = entry.counts ?? {}
			const atText = localStamp(entry.at, entry.timeZone || 'UTC')
			lines.push(`## 第 ${entries.length - index} 次 · ${atText}（${entry.timeZone || 'UTC'}）`, '')
			const segItems = (entry.items ?? []).filter((it) => it.kind === 'segment')
			const origItems = (entry.items ?? []).filter((it) => it.kind === 'original')
			if (segItems.length > 0) {
				const detail = segItems
					.slice(0, 8)
					.map((it) => `${it.id}（${it.date}，${it.ageDays} 天没用）`)
					.join('、')
				const more = segItems.length > 8 ? ` 等共 ${segItems.length} 段` : ''
				lines.push(`- 记忆段：把超过 ${entry.memoryDays} 天没用过、且关键词全为冷/沉档的 ${segItems.length} 段搬进了「阁楼/记忆段/」——${detail}${more}`)
			}
			if (origItems.length > 0) {
				const dates = origItems.map((it) => it.date)
				const more = dates.length > 8 ? ` 等共 ${dates.length} 天` : ''
				lines.push(
					`- 原文：把早于 ${entry.originalDays} 天前（日期不晚于 ${entry.originalCutoff}）的 ${origItems.length} 天成对搬进了「阁楼/原文/」（原文按日期，不看关键词）——表层 ${counts.tables ?? 0} 份、里层 ${counts.inners ?? 0} 份；${dates.slice(0, 8).join('、')}${more}`,
				)
			}
			lines.push(`- 合计：${counts.files ?? 0} 个文件，${fmtBytes(counts.bytes ?? 0)}`, '')
		})
	}
	writeFileAtomic(paths.atticBook, lines.join('\n'))
}

/** 首次加载时生成空册子（已有册子不覆盖）。 */
export function ensureAttic(paths) {
	for (const dir of [paths.atticDir, paths.atticSegmentsDir, paths.atticOriginalsDir]) ensureDir(dir)
	if (!existsSync(paths.atticBook)) renderAtticBook(paths, emptyBook())
	if (!existsSync(paths.atticBookJson)) writeJson(paths.atticBookJson, emptyBook())
}

function nextEntryId(entries, now) {
	const base = `attic-${new Date(now).toISOString().replace(/[-:T]/g, '').slice(0, 14)}`
	let id = base
	let n = 2
	while (entries.some((e) => e.id === id)) id = `${base}-${n++}`
	return id
}

/**
 * 把够条件的旧物搬进阁楼，并在册子上记一条。
 * 没有东西可搬时不写空条目；只返回 moved:false。
 * 中途任何一步失败都会把已搬走的文件按原路放回、恢复册子并重建索引（能恢复多少算多少，
 * 剩余未能搬回的会在错误信息与 err.atticRecovery 里列出）。
 * @param {any} paths
 * @param {{ memoryDays?: number, originalDays?: number, now?: number, timeZone?: string, config?: any }} options
 */
export function sweepAttic(paths, { memoryDays, originalDays, now = Date.now(), timeZone = 'UTC', config } = {}) {
	return withRootLock(paths.root, () => {
		const defaults = defaultThresholds(config)
		const memDays = resolveThreshold(memoryDays, defaults.memoryDays, 'memoryDays')
		const origDays = resolveThreshold(originalDays, defaults.originalDays, 'originalDays')
		const plan = planAttic(paths, { memoryDays: memDays, originalDays: origDays, now, timeZone })
		const oldBookMd = existsSync(paths.atticBook) ? readFileSync(paths.atticBook, 'utf8') : null
		const oldBookJson = existsSync(paths.atticBookJson) ? readFileSync(paths.atticBookJson, 'utf8') : null
		/** @type {{ src: string, dest: string, fromRel: string, toRel: string }[]} */
		const moved = []
		const items = []
		const skipped = []
		try {
			for (const seg of plan.segments) {
				const src = join(paths.root, seg.rel)
				const dest = join(paths.atticSegmentsDir, seg.fileName)
				const toRel = relOf(paths, dest)
				ensureDir(paths.atticSegmentsDir)
				if (existsSync(dest)) {
					skipped.push({ kind: 'segment', id: seg.id, reason: '阁楼里已有同名文件' })
					continue
				}
				renameSync(src, dest)
				moved.push({ src, dest, fromRel: seg.rel, toRel })
				items.push({
					kind: 'segment',
					id: seg.id,
					date: seg.date,
					seq: seg.seq,
					fileName: seg.fileName,
					from: seg.rel,
					to: toRel,
					bytes: seg.bytes,
					ageDays: seg.ageDays,
					lastUsedAt: seg.lastUsedAt,
				})
			}
			for (const orig of plan.originals) {
				const targets = orig.files.map((f) => {
					const dest = f.kind === 'table' ? paths.atticTable(orig.date) : paths.atticInner(orig.date)
					return { f, src: join(paths.root, f.rel), dest, toRel: relOf(paths, dest) }
				})
				// 按日期成组：这一天的表 / 里要么一起搬，要么整天留在档案楼（避免只搬走一半）。
				const conflicts = targets.filter((t) => existsSync(t.dest))
				if (conflicts.length > 0) {
					for (const t of conflicts) {
						skipped.push({ kind: 'original', date: orig.date, file: t.f.kind, reason: '阁楼里已有同名文件' })
					}
					continue
				}
				const movedFiles = []
				for (const t of targets) {
					ensureDir(dirname(t.dest))
					renameSync(t.src, t.dest)
					moved.push({ src: t.src, dest: t.dest, fromRel: t.f.rel, toRel: t.toRel })
					movedFiles.push({ kind: t.f.kind, fileName: t.f.fileName, from: t.f.rel, to: t.toRel, bytes: t.f.bytes })
				}
				if (movedFiles.length > 0) items.push({ kind: 'original', date: orig.date, ageDays: orig.ageDays, files: movedFiles })
			}
			if (items.length === 0) return { moved: false, entry: null, skipped, plan }

			let tables = 0
			let inners = 0
			let files = 0
			let bytes = 0
			const segCount = items.filter((it) => it.kind === 'segment').length
			const origItems = items.filter((it) => it.kind === 'original')
			for (const it of items) {
				if (it.kind === 'segment') {
					files += 1
					bytes += it.bytes ?? 0
				} else {
					for (const f of it.files) {
						files += 1
						bytes += f.bytes ?? 0
						if (f.kind === 'table') tables += 1
						else inners += 1
					}
				}
			}
			const book = loadAtticBook(paths)
			const entry = {
				id: nextEntryId(book.entries, now),
				at: isoTime(now),
				timeZone,
				memoryDays: plan.memoryDays,
				originalDays: plan.originalDays,
				originalCutoff: plan.originalCutoff,
				counts: {
					segments: segCount,
					originalDays: origItems.length,
					tables,
					inners,
					files,
					bytes,
				},
				items,
			}
			book.entries.push(entry)
			ensureDir(paths.atticDir)
			writeJson(paths.atticBookJson, book)
			renderAtticBook(paths, book)
			rebuildIndex(paths, { now })
			return { moved: true, entry, skipped, plan }
		} catch (e) {
			// 回滚：先把已搬走的文件按反序放回原处；再恢复册子两份文件；最后重建索引。
			let movedBack = 0
			const failures = []
			for (let i = moved.length - 1; i >= 0; i -= 1) {
				const m = moved[i]
				try {
					if (existsSync(m.dest) && !existsSync(m.src)) {
						ensureDir(dirname(m.src))
						renameSync(m.dest, m.src)
						movedBack += 1
					} else if (!existsSync(m.dest) && existsSync(m.src)) {
						movedBack += 1
					} else {
						failures.push({ from: m.toRel, to: m.fromRel, reason: existsSync(m.dest) ? '原位已有同名文件' : '阁楼里找不到已搬走的文件' })
					}
				} catch (rollbackErr) {
					failures.push({ from: m.toRel, to: m.fromRel, reason: rollbackErr?.message ?? String(rollbackErr) })
				}
			}
			try {
				if (oldBookMd === null) {
					if (existsSync(paths.atticBook)) unlinkSync(paths.atticBook)
				} else {
					writeFileAtomic(paths.atticBook, oldBookMd)
				}
				if (oldBookJson === null) {
					if (existsSync(paths.atticBookJson)) unlinkSync(paths.atticBookJson)
				} else {
					writeFileAtomic(paths.atticBookJson, oldBookJson)
				}
			} catch (restoreErr) {
				failures.push({ from: '阁楼/册子', to: '原位', reason: `册子恢复失败：${restoreErr?.message ?? restoreErr}` })
			}
			let restoredIndex = true
			if (moved.length > 0) {
				try {
					rebuildIndex(paths, { now })
				} catch (indexErr) {
					restoredIndex = false
					failures.push({ from: '索引', to: '原位', reason: `索引重建失败：${indexErr?.message ?? indexErr}` })
				}
			}
			const detail = failures.length === 0
				? `已自动搬回 ${movedBack} 个文件，册子与索引保持原样`
				: `已自动搬回 ${movedBack} 个文件，但有 ${failures.length} 处未能恢复：${failures.map((f) => `${f.from}（${f.reason}）`).join('、')}；请手动检查并移回原位`
			const wrapped = new Error(`整理阁楼失败：${e?.message ?? String(e)}；${detail}`)
			wrapped.cause = e
			wrapped.atticRecovery = { rolledBack: failures.length === 0, movedBack, failures, restoredIndex }
			throw wrapped
		}
	})
}

function listForMessage(list) {
	const shown = list.slice(0, 3).join('、')
	return list.length > 3 ? `${shown} 等 ${list.length} 个` : shown
}

/**
 * 从阁楼搬回：按册子里的一条搬入记录，把那一笔搬进阁楼的文件按原路放回档案楼，
 * 删掉这条册子记录并重建索引。
 *
 * 只做整笔搬回：先预检所有文件都还在阁楼、档案楼原处没有同名文件；有一项不满足就整笔不动。
 * 中途任何一步失败都会把已搬回的文件放回阁楼、恢复册子两份文件并重建索引
 * （剩余未能恢复的会在错误信息与 err.atticRecovery 里列出）。
 * @param {any} paths
 * @param {{ entryId?: string, now?: number }} options
 */
export function restoreAttic(paths, { entryId, now = Date.now() } = {}) {
	return withRootLock(paths.root, () => {
		if (typeof entryId !== 'string' || entryId.trim() === '') throw new Error('entryId 不能为空')
		const id = entryId.trim()
		const oldBookMd = existsSync(paths.atticBook) ? readFileSync(paths.atticBook, 'utf8') : null
		const oldBookJson = existsSync(paths.atticBookJson) ? readFileSync(paths.atticBookJson, 'utf8') : null
		const book = loadAtticBook(paths)
		const entry = book.entries.find((e) => e.id === id)
		if (!entry) throw new Error(`册子里没有这一条搬入记录：${id}`)

		/** @type {{ from: string, to: string, absFrom: string, absTo: string, bytes: number }[]} */
		const plan = []
		for (const item of entry.items) {
			const files =
				item.kind === 'segment'
					? [{ from: item.from, to: item.to, bytes: item.bytes ?? 0 }]
					: (Array.isArray(item.files) ? item.files : []).map((f) => ({ from: f.from, to: f.to, bytes: f.bytes ?? 0 }))
			for (const f of files) {
				if (typeof f.from !== 'string' || typeof f.to !== 'string') throw new Error(`册子记录 ${id} 的路径不完整`)
				const fromRes = resolveInRoot(paths, f.from)
				const toRes = resolveInRoot(paths, f.to)
				if (!fromRes?.inside || !toRes?.inside) throw new Error(`册子记录 ${id} 有越界路径`)
				if (!fromRes.rel.startsWith('档案楼/')) throw new Error(`册子记录 ${id} 的搬回落点不在档案楼：${f.from}`)
				if (!toRes.rel.startsWith('阁楼/')) throw new Error(`册子记录 ${id} 的来源不在阁楼：${f.to}`)
				if (plan.some((p) => p.absFrom === fromRes.abs || p.absTo === toRes.abs)) {
					throw new Error(`册子记录 ${id} 有重复路径`)
				}
				plan.push({ from: fromRes.rel, to: toRes.rel, absFrom: fromRes.abs, absTo: toRes.abs, bytes: f.bytes ?? 0 })
			}
		}
		if (plan.length === 0) throw new Error(`册子记录 ${id} 没有可搬回的文件`)

		const missing = plan.filter((f) => {
			const st = statSafe(f.absTo)
			return !st || !st.isFile()
		})
		const conflicts = plan.filter((f) => existsSync(f.absFrom))
		if (missing.length > 0 || conflicts.length > 0) {
			const parts = []
			if (missing.length > 0) parts.push(`${missing.length} 个文件已不在阁楼：${listForMessage(missing.map((f) => f.to))}`)
			if (conflicts.length > 0) parts.push(`档案楼原处已有同名文件：${listForMessage(conflicts.map((f) => f.from))}`)
			throw new Error(`这一笔不能整笔搬回（${parts.join('；')}）；没有移动任何文件，可先核对后再试`)
		}

		const moved = []
		try {
			for (const f of plan) {
				ensureDir(dirname(f.absFrom))
				renameSync(f.absTo, f.absFrom)
				moved.push(f)
			}
			const nextBook = { version: 1, entries: book.entries.filter((e) => e.id !== id) }
			writeJson(paths.atticBookJson, nextBook)
			renderAtticBook(paths, nextBook)
			rebuildIndex(paths, { now })
			return {
				restored: true,
				entry,
				files: plan.length,
				bytes: plan.reduce((n, f) => n + f.bytes, 0),
				remainingEntries: nextBook.entries.length,
			}
		} catch (e) {
			// 回滚：先把已搬回档案楼的按反序放回阁楼；再恢复册子两份文件；最后重建索引。
			let movedBack = 0
			const failures = []
			for (let i = moved.length - 1; i >= 0; i -= 1) {
				const m = moved[i]
				try {
					if (existsSync(m.absFrom) && !existsSync(m.absTo)) {
						ensureDir(dirname(m.absTo))
						renameSync(m.absFrom, m.absTo)
						movedBack += 1
					} else if (!existsSync(m.absFrom) && existsSync(m.absTo)) {
						movedBack += 1
					} else {
						failures.push({
							from: m.from,
							to: m.to,
							reason: existsSync(m.absFrom) ? '阁楼里已有同名文件' : '档案楼里找不到已搬回的文件',
						})
					}
				} catch (rollbackErr) {
					failures.push({ from: m.from, to: m.to, reason: rollbackErr?.message ?? String(rollbackErr) })
				}
			}
			try {
				if (oldBookMd === null) {
					if (existsSync(paths.atticBook)) unlinkSync(paths.atticBook)
				} else {
					writeFileAtomic(paths.atticBook, oldBookMd)
				}
				if (oldBookJson === null) {
					if (existsSync(paths.atticBookJson)) unlinkSync(paths.atticBookJson)
				} else {
					writeFileAtomic(paths.atticBookJson, oldBookJson)
				}
			} catch (restoreErr) {
				failures.push({ from: '阁楼/册子', to: '原位', reason: `册子恢复失败：${restoreErr?.message ?? restoreErr}` })
			}
			let restoredIndex = true
			if (moved.length > 0) {
				try {
					rebuildIndex(paths, { now })
				} catch (indexErr) {
					restoredIndex = false
					failures.push({ from: '索引', to: '原位', reason: `索引重建失败：${indexErr?.message ?? indexErr}` })
				}
			}
			const detail =
				failures.length === 0
					? `已自动把 ${movedBack} 个文件放回阁楼，册子与索引保持原样`
					: `已自动把 ${movedBack} 个文件放回阁楼，但有 ${failures.length} 处未能恢复：${failures.map((f) => `${f.from}（${f.reason}）`).join('、')}；请手动检查并放回原处`
			const wrapped = new Error(`搬回失败：${e?.message ?? String(e)}；${detail}`)
			wrapped.cause = e
			wrapped.atticRecovery = { rolledBack: failures.length === 0, movedBack, failures, restoredIndex }
			throw wrapped
		}
	})
}

/** 界面「阁楼」模块的只读视图：存了什么、册子记录、按当前阈值还能搬什么。 */
export function atticView(paths, { memoryDays, originalDays, now = Date.now(), timeZone = 'UTC', config } = {}) {
	const defaults = defaultThresholds(config)
	const memDays = resolveThreshold(memoryDays, defaults.memoryDays, 'memoryDays')
	const origDays = resolveThreshold(originalDays, defaults.originalDays, 'originalDays')
	const stored = scanAtticStored(paths)
	const book = loadAtticBook(paths)
	const plan = planAttic(paths, { memoryDays: memDays, originalDays: origDays, now, timeZone })
	const usage = loadAtticUsage(paths)
	const totals = { segments: 0, originalDays: 0, tables: 0, inners: 0, files: 0, bytes: 0 }
	for (const e of book.entries) {
		const c = e.counts ?? {}
		totals.segments += Number(c.segments) || 0
		totals.originalDays += Number(c.originalDays) || 0
		totals.tables += Number(c.tables) || 0
		totals.inners += Number(c.inners) || 0
		totals.files += Number(c.files) || 0
		totals.bytes += Number(c.bytes) || 0
	}
	return {
		dir: ATTIC_DIR,
		counts: stored.counts,
		stored,
		book: [...book.entries].reverse(),
		totalMoved: totals,
		defaults,
		candidates: {
			memoryDays: memDays,
			originalDays: origDays,
			originalCutoff: plan.originalCutoff,
			segments: plan.segments,
			originals: plan.originals,
			totals: plan.totals,
		},
		usageTracked: Object.keys(usage.segments).length,
	}
}

/** 读阁楼里的一个文件（只允许 阁楼/ 之下）。 */
export function atticRead(paths, { rel, maxChars = 200000 } = {}) {
	if (typeof rel !== 'string' || rel.trim() === '') throw new Error('rel 不能为空')
	const res = resolveInRoot(paths, rel)
	if (!res || !res.inside || !res.rel || !(res.rel === ATTIC_DIR || res.rel.startsWith(`${ATTIC_DIR}/`))) {
		throw new Error('只能读阁楼里的文件')
	}
	if (res.rel === ATTIC_DIR) throw new Error('rel 要指到阁楼里的一个文件')
	const st = statSafe(res.abs)
	if (!st || !st.isFile()) throw new Error('文件不存在')
	const cap = Math.max(200, Math.min(Number(maxChars) || 200000, 2000000))
	const out = readTextCapped(res.abs, cap)
	if (!out) throw new Error('文件不存在')
	return {
		rel: res.rel,
		bytes: out.bytes,
		mtime: isoTime(st.mtimeMs),
		content: out.text,
		truncated: out.truncated,
	}
}
