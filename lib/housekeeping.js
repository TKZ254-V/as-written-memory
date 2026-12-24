/**
 * 运行状态卫生：保留策略、清道夫、目录占用。
 *
 * 清理范围严格限定在 `<root>/运行/` 内的派生报告、旧包、超过时限的 `.tmp-*`
 * 与遗留锁文件；**绝不**触碰 `备份/`、档案楼历史记忆，也不删除
 * `state.json` / `last.json` / `checkout.json` / `terms.json` / `seal.json` 等状态文件。
 * @module
 */
import { lstatSync, readdirSync, readFileSync, rmSync, unlinkSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'
import { addDays, dateKey, ensureDir, isoTime, readJson, writeJson } from './util.js'
import { createAudit } from './audit.js'

/** rofm 报告保留份数。 */
export const KEEP_ROFM_REPORTS = 50
/** 压缩报告保留份数。 */
export const KEEP_COMPACTION_REPORTS = 50
/** 报告保留天数（与份数取并集：最近 50 份或 90 天内的都保留）。 */
export const KEEP_REPORT_DAYS = 90
/** 搬家包保留个数。 */
export const KEEP_MOVE_PACKAGES = 3
/** 退房包保留个数。 */
export const KEEP_CHECKOUT_PACKAGES = 5
/** 临时文件 / 遗留锁文件的超龄阈值。 */
export const STALE_AGE_MS = 24 * 60 * 60 * 1000
/** 预览返回给界面的明细上限；执行清理仍使用完整内部计划。 */
export const CLEANUP_PREVIEW_ITEM_LIMIT = 200

const DAY_MS = 24 * 60 * 60 * 1000
const REPORT_ROFM_RE = /^rofm-.*\.json$/
const REPORT_COMPACTION_RE = /^compaction-.*\.json$/
const LOCK_NAMES = new Set(['.write.lock', '.rofm.lock'])
const RECLAIM_DIR = '.write.lock.reclaim'

export const CLEANUP_CATEGORIES = Object.freeze({
	'rofm-report': 'rofm 报告',
	'compaction-report': '压缩报告',
	'move-package': '旧搬家包',
	'checkout-package': '旧退房包',
	tmp: '临时文件',
	'stale-lock': '遗留锁文件',
})

export function formatBytes(bytes) {
	const n = Number(bytes)
	if (!Number.isFinite(n) || n <= 0) return '0 B'
	if (n < 1024) return `${Math.round(n)} B`
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
	if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
	return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}

/** 递归统计一个目录的占用（不跟随符号链接）。 */
export function dirUsage(dir) {
	let bytes = 0
	let files = 0
	const walk = (current) => {
		let entries
		try {
			entries = readdirSync(current, { withFileTypes: true })
		} catch {
			return
		}
		for (const entry of entries) {
			const abs = join(current, entry.name)
			let st
			try {
				st = lstatSync(abs)
			} catch {
				continue
			}
			if (st.isSymbolicLink()) continue
			if (st.isDirectory()) walk(abs)
			else if (st.isFile()) {
				bytes += st.size
				files += 1
			}
		}
	}
	walk(dir)
	return { bytes, files }
}

/** 总览用：整个家的目录占用（档案楼 / 备份 / 审计 / 运行 / 其它）。 */
export function storageUsage(paths) {
	const buckets = [
		{ id: 'building', label: '档案楼', bytes: 0, files: 0 },
		{ id: 'attic', label: '阁楼', bytes: 0, files: 0 },
		{ id: 'public', label: '公共区域', bytes: 0, files: 0 },
		{ id: 'backup', label: '备份', bytes: 0, files: 0 },
		{ id: 'audit', label: '记事簿', bytes: 0, files: 0 },
		{ id: 'run', label: '运行', bytes: 0, files: 0 },
		{ id: 'other', label: '其它', bytes: 0, files: 0 },
	]
	const firstSegmentMap = {
		档案楼: 'building',
		阁楼: 'attic',
		公共区域: 'public',
		备份: 'backup',
		审计: 'audit',
		运行: 'run',
	}
	let totalBytes = 0
	let totalFiles = 0
	const walk = (dir, topId) => {
		let entries
		try {
			entries = readdirSync(dir, { withFileTypes: true })
		} catch {
			return
		}
		for (const entry of entries) {
			const abs = join(dir, entry.name)
			let st
			try {
				st = lstatSync(abs)
			} catch {
				continue
			}
			if (st.isSymbolicLink()) continue
			const id = topId ?? firstSegmentMap[entry.name] ?? 'other'
			if (st.isDirectory()) {
				walk(abs, id)
			} else if (st.isFile()) {
				totalBytes += st.size
				totalFiles += 1
				const bucket = buckets.find((b) => b.id === id) ?? buckets[buckets.length - 1]
				bucket.bytes += st.size
				bucket.files += 1
			}
		}
	}
	walk(paths.root, undefined)
	let lastCleanupAt = null
	let lastCleanupFreedBytes = null
	let lastCleanupMode = null
	const last = readJson(join(paths.runDir, '.last-cleanup.json'), undefined)
	if (last && typeof last === 'object') {
		if (typeof last.at === 'string') lastCleanupAt = last.at
		if (Number.isFinite(last.freedBytes)) lastCleanupFreedBytes = last.freedBytes
		if (typeof last.mode === 'string') lastCleanupMode = last.mode
	}
	return {
		totalBytes,
		totalFiles,
		dirs: buckets,
		lastCleanupAt,
		lastCleanupFreedBytes,
		lastCleanupMode,
	}
}

function safeLstat(abs) {
	try {
		return lstatSync(abs)
	} catch {
		return undefined
	}
}

function isUnderRun(paths, abs) {
	const rel = relative(paths.runDir, abs)
	return rel !== '' && !rel.startsWith('..') && rel !== '..' && !rel.startsWith(sep)
}

function walkRun(paths) {
	const files = []
	const dirs = []
	const walk = (dir) => {
		let entries
		try {
			entries = readdirSync(dir, { withFileTypes: true })
		} catch {
			return
		}
		for (const entry of entries) {
			const abs = join(dir, entry.name)
			let st
			try {
				st = lstatSync(abs)
			} catch {
				continue
			}
			if (st.isSymbolicLink()) continue
			if (st.isDirectory()) {
				dirs.push({ abs, name: entry.name, st })
				if (entry.name !== RECLAIM_DIR) walk(abs)
			} else if (st.isFile()) {
				files.push({ abs, name: entry.name, st })
			}
		}
	}
	walk(paths.runDir)
	return { files, dirs }
}

function pidAlive(pid) {
	if (!Number.isInteger(pid) || pid <= 0) return false
	try {
		process.kill(pid, 0)
	} catch (e) {
		if (e?.code !== 'EPERM') return false
	}
	try {
		const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
		const end = stat.lastIndexOf(')')
		if (end >= 0) {
			const state = stat.slice(end + 2, end + 3)
			if (state === 'Z' || state === 'X') return false
		}
	} catch {
		// 非 Linux：kill(pid,0) 成功即按存活处理
	}
	return true
}

function lockHeldByLiveProcess(abs) {
	try {
		const info = JSON.parse(readFileSync(abs, 'utf8'))
		const pid = Number(info?.pid)
		if (Number.isInteger(pid) && pid > 0) return pidAlive(pid)
	} catch {
		// 空/坏锁文件没有存活 pid
	}
	return false
}

function protectedNames(paths, folderName) {
	const names = new Set()
	const add = (value) => {
		if (typeof value !== 'string' || value === '') return
		names.add(basename(value.replace(/\\/g, '/')))
	}
	const last = readJson(join(paths.runDir, folderName, 'last.json'), undefined)
	if (last && typeof last === 'object') {
		add(last.file)
		add(last.fileName)
	}
	if (folderName === '退房') {
		const checkout = readJson(join(paths.runDir, 'checkout.json'), undefined)
		const pkg = checkout?.request?.package
		if (pkg && typeof pkg === 'object') {
			add(pkg.file)
			add(pkg.fileName)
		}
	}
	return names
}

function staleEnough(st, { now, mode, timeZone }) {
	const age = now - st.mtimeMs
	if (age <= STALE_AGE_MS) return false
	if (mode !== 'auto') return true
	// 每天 rofm 自动清理：只清「前天及以前」的，昨天与今天的临时文件留着
	try {
		const cutoffDay = addDays(dateKey(now, timeZone), -2)
		return dateKey(st.mtimeMs, timeZone) <= cutoffDay
	} catch {
		return age > STALE_AGE_MS
	}
}

function makeItem(paths, abs, st, category, reason, kind = 'file') {
	return {
		abs,
		rel: relative(paths.root, abs).split(sep).join('/'),
		name: basename(abs),
		bytes: kind === 'file' ? st.size : 0,
		category,
		label: CLEANUP_CATEGORIES[category] ?? category,
		reason,
		kind,
		mtime: isoTime(st.mtimeMs),
	}
}

function planReportPrune({ paths, category, pattern, keepCount, now, protectName }) {
	const items = []
	const kept = []
	const candidates = []
	let names = []
	try {
		names = readdirSync(paths.runDir)
	} catch {
		return { items, kept, keptCount: 0 }
	}
	for (const name of names) {
		if (!pattern.test(name) || name === protectName) continue
		const abs = join(paths.runDir, name)
		const st = safeLstat(abs)
		if (!st || !st.isFile()) continue
		candidates.push({ abs, name, st })
	}
	candidates.sort((a, b) => b.st.mtimeMs - a.st.mtimeMs || b.name.localeCompare(a.name))
	for (let i = 0; i < candidates.length; i += 1) {
		const c = candidates[i]
		const age = now - c.st.mtimeMs
		const withinCount = i < keepCount
		const withinDays = age <= KEEP_REPORT_DAYS * DAY_MS
		if (withinCount || withinDays) {
			kept.push(c.name)
			continue
		}
		items.push(
			makeItem(
				paths,
				c.abs,
				c.st,
				category,
				`超过最近 ${keepCount} 份且超过 ${KEEP_REPORT_DAYS} 天`,
			),
		)
	}
	return { items, kept, keptCount: kept.length }
}

function planPackages({ paths, category, folderName, keepCount }) {
	const items = []
	const kept = []
	const folder = join(paths.runDir, folderName)
	let names = []
	try {
		names = readdirSync(folder)
	} catch {
		return { items, kept, keptCount: 0 }
	}
	const protect = protectedNames(paths, folderName)
	const candidates = []
	for (const name of names) {
		if (!name.toLowerCase().endsWith('.zip')) continue
		const abs = join(folder, name)
		const st = safeLstat(abs)
		if (!st || !st.isFile()) continue
		candidates.push({ abs, name, st })
	}
	candidates.sort((a, b) => b.st.mtimeMs - a.st.mtimeMs || b.name.localeCompare(a.name))
	for (let i = 0; i < candidates.length; i += 1) {
		const c = candidates[i]
		if (i < keepCount || protect.has(c.name)) {
			kept.push(c.name)
			continue
		}
		items.push(
			makeItem(
				paths,
				c.abs,
				c.st,
				category,
				`超过最近 ${keepCount} 个（last.json 指向的包与状态文件永不删除）`,
			),
		)
	}
	return { items, kept, keptCount: kept.length }
}

/**
 * 计算清理计划（只读，不删除任何东西）。
 * @param {object} paths
 * @param {{now?:number, mode?:'manual'|'auto', timeZone?:string}} [options]
 */
export function previewRunCleanup(paths, { now = Date.now(), mode = 'manual', timeZone = 'UTC' } = {}) {
	const items = []
	const details = {}
	const push = (key, res) => {
		items.push(...res.items)
		details[key] = { deleted: res.items.length, kept: res.keptCount }
	}

	let lastRunId = null
	try {
		const st = readJson(paths.state, undefined)
		if (typeof st?.lastRunId === 'string') lastRunId = st.lastRunId
	} catch {
		// 状态文件损坏时不保护也不删它
	}
	push('rofm', planReportPrune({ paths, category: 'rofm-report', pattern: REPORT_ROFM_RE, keepCount: KEEP_ROFM_REPORTS, now, protectName: lastRunId ? `rofm-${lastRunId}.json` : undefined }))
	push('compaction', planReportPrune({ paths, category: 'compaction-report', pattern: REPORT_COMPACTION_RE, keepCount: KEEP_COMPACTION_REPORTS, now }))
	push('move', planPackages({ paths, category: 'move-package', folderName: '搬家', keepCount: KEEP_MOVE_PACKAGES }))
	push('checkout', planPackages({ paths, category: 'checkout-package', folderName: '退房', keepCount: KEEP_CHECKOUT_PACKAGES }))

	const { files, dirs } = walkRun(paths)
	for (const f of files) {
		if (!isUnderRun(paths, f.abs)) continue
		if (f.name.includes('.tmp-') || f.name.startsWith('.tmp-')) {
			if (staleEnough(f.st, { now, mode, timeZone })) {
				items.push(makeItem(paths, f.abs, f.st, 'tmp', '超过 24 小时的临时文件', 'file'))
			}
			continue
		}
		if (LOCK_NAMES.has(f.name)) {
			if (staleEnough(f.st, { now, mode, timeZone }) && !lockHeldByLiveProcess(f.abs)) {
				items.push(makeItem(paths, f.abs, f.st, 'stale-lock', '超过 24 小时且无存活进程的遗留锁', 'file'))
			}
		}
	}
	for (const d of dirs) {
		if (d.name !== RECLAIM_DIR || !isUnderRun(paths, d.abs)) continue
		if (staleEnough(d.st, { now, mode, timeZone })) {
			items.push(makeItem(paths, d.abs, d.st, 'stale-lock', '超过 24 小时的遗留锁目录', 'dir'))
		}
	}

	items.sort((a, b) => a.category.localeCompare(b.category) || a.rel.localeCompare(b.rel))
	const byCategory = {}
	for (const item of items) {
		const entry = (byCategory[item.category] ??= { count: 0, bytes: 0, label: item.label })
		entry.count += 1
		entry.bytes += item.bytes
	}
	const bytes = items.reduce((sum, item) => sum + item.bytes, 0)
	const displayItems = items.slice(0, CLEANUP_PREVIEW_ITEM_LIMIT)
	return {
		ok: true,
		dryRun: true,
		mode,
		generatedAt: isoTime(now),
		items: displayItems.map(({ abs: _abs, ...rest }) => rest),
		displayCount: displayItems.length,
		truncated: items.length > displayItems.length,
		itemLimit: CLEANUP_PREVIEW_ITEM_LIMIT,
		internal: items,
		summary: { count: items.length, bytes, byCategory, reports: details },
	}
}

function publicPreview(plan) {
	const { internal: _internal, ...pub } = plan
	return pub
}

/** 只读预览（对外返回，不含内部绝对路径）。 */
export function planRunCleanup(paths, options = {}) {
	return publicPreview(previewRunCleanup(paths, options))
}

/**
 * 执行清理并写 run-pruned 审计。只删除计划里的 运行/ 文件；每条删除前重新确认路径在 运行/ 内且不是符号链接。
 * @param {object} paths
 * @param {{now?:number, mode?:'manual'|'auto', timeZone?:string, audit?:object, trigger?:string}} [options]
 */
export function executeRunCleanup(paths, { now = Date.now(), mode = 'manual', timeZone = 'UTC', audit, trigger } = {}) {
	const plan = previewRunCleanup(paths, { now, mode, timeZone })
	const removed = []
	const failed = []
	for (const item of plan.internal) {
		try {
			if (!isUnderRun(paths, item.abs)) {
				failed.push({ rel: item.rel, error: '不在 运行/ 内' })
				continue
			}
			const st = safeLstat(item.abs)
			if (!st) continue
			if (st.isSymbolicLink()) {
				failed.push({ rel: item.rel, error: '符号链接不处理' })
				continue
			}
			if (item.kind === 'dir') {
				if (!st.isDirectory()) continue
				rmSync(item.abs, { recursive: true, force: true })
			} else {
				if (!st.isFile()) continue
				unlinkSync(item.abs)
			}
			removed.push({ rel: item.rel, bytes: item.bytes, category: item.category, label: item.label })
		} catch (e) {
			failed.push({ rel: item.rel, error: String(e?.message ?? e) })
		}
	}
	const freedBytes = removed.reduce((sum, r) => sum + r.bytes, 0)
	const at = isoTime(now)
	try {
		ensureDir(paths.runDir)
		writeJson(join(paths.runDir, '.last-cleanup.json'), {
			version: 1,
			at,
			mode,
			removedCount: removed.length,
			freedBytes,
			failedCount: failed.length,
		})
	} catch {
		// 清理记录写不进去不影响清理结果
	}
	const byCategory = {}
	for (const r of removed) {
		const entry = (byCategory[r.category] ??= { count: 0, bytes: 0, label: r.label })
		entry.count += 1
		entry.bytes += r.bytes
	}
	const result = {
		ok: failed.length === 0,
		dryRun: false,
		mode,
		trigger: trigger ?? (mode === 'auto' ? 'rofm' : 'manual'),
		completedAt: at,
		removed,
		removedCount: removed.length,
		freedBytes,
		byCategory,
		failed,
	}
	try {
		const writer = audit ?? createAudit(paths, { timeZone })
		writer.append({
			kind: 'run-pruned',
			trigger: result.trigger,
			mode,
			removedCount: removed.length,
			freedBytes,
			byCategory,
			removed: removed.map((r) => r.rel),
			failed: failed.length,
			detail: `运行状态清理（${mode === 'auto' ? '自动 / rofm' : '手动'}）：删除 ${removed.length} 项，释放 ${formatBytes(freedBytes)}`,
		})
	} catch {
		// 审计失败不阻塞清理
	}
	return result
}

/** 清理计划相关的保留项摘要（给测试/界面用）。 */
export function cleanupPolicy() {
	return {
		rofmReports: KEEP_ROFM_REPORTS,
		compactionReports: KEEP_COMPACTION_REPORTS,
		reportDays: KEEP_REPORT_DAYS,
		movePackages: KEEP_MOVE_PACKAGES,
		checkoutPackages: KEEP_CHECKOUT_PACKAGES,
		staleAgeHours: STALE_AGE_MS / 3600000,
	}
}
