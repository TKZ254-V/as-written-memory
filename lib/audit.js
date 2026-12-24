/**
 * 审计日志（JSONL，只追加）与运行状态。
 *
 * 审计按「按月分片 + 8 MB 滚动」：
 *   - 当前文件固定是 审计/audit.jsonl；
 *   - 跨月或超过 8 MB 时改名成 审计/audit-YYYY-MM(-N).jsonl，新记录继续写当前文件；
 *   - 读取时把当前文件、月分片和 审计/归档/ 下的 .gz 归档按时间倒序合并；
 *   - 超过 6 个月的分片压成 审计/归档/audit-YYYY-MM(-N).jsonl.gz，原文件删除；
 *   - 轮转失败不阻塞业务写入（审计失败静默）。
 * @module
 */
import {
	appendFileSync,
	closeSync,
	existsSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	readSync,
	renameSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { dateKey, ensureDir, pad2, readJson, writeJson } from './util.js'

/** 当前审计文件超过这么大就滚动成月分片。 */
export const AUDIT_ROTATE_BYTES = 8 * 1024 * 1024
/** 月分片保留几个月，更老的压缩进 审计/归档/。 */
export const AUDIT_ARCHIVE_MONTHS = 6

const SHARD_RE = /^audit-(\d{4})-(\d{2})(?:-(\d+))?\.jsonl$/
const ARCHIVE_RE = /^audit-(\d{4})-(\d{2})(?:-(\d+))?\.jsonl\.gz$/

function localMonthOf(ms, timeZone = 'UTC') {
	try {
		return dateKey(ms, timeZone).slice(0, 7)
	} catch {
		return new Date(ms).toISOString().slice(0, 7)
	}
}

function shiftMonth(ym, delta) {
	const m = /^(\d{4})-(\d{2})$/.exec(String(ym ?? ''))
	if (!m) return ym
	const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + delta
	const year = Math.floor(total / 12)
	const month = ((total % 12) + 12) % 12 + 1
	return `${String(year).padStart(4, '0')}-${pad2(month)}`
}

function archiveDirOf(paths) {
	return join(paths.auditDir, '归档')
}

function statSafe(file) {
	try {
		return statSync(file)
	} catch {
		return undefined
	}
}

/** 读当前审计文件最后一条能解析的记录，按配置时区取月份；读不到就退回文件 mtime。 */
function lastRecordMonth(paths, timeZone = 'UTC', file = paths.audit) {
	let st
	try {
		st = statSync(file)
	} catch {
		return undefined
	}
	if (st.size <= 0) return undefined
	try {
		const want = Math.min(st.size, 64 * 1024)
		const buf = Buffer.alloc(want)
		const fd = openSync(file, 'r')
		let read = 0
		try {
			read = readSync(fd, buf, 0, want, st.size - want)
		} finally {
			closeSync(fd)
		}
		const lines = buf.subarray(0, read).toString('utf8').split('\n')
		for (let i = lines.length - 1; i >= 0; i -= 1) {
			const line = lines[i].trim()
			if (!line) continue
			try {
				const item = JSON.parse(line)
				const at = Date.parse(item?.time)
				if (Number.isFinite(at)) return localMonthOf(at, timeZone)
			} catch {
				// 半行/坏行继续往前找
			}
		}
	} catch {
		// 读不到内容时按 mtime
	}
	return localMonthOf(st.mtimeMs, timeZone)
}

function shardMonthFromName(name, re) {
	const m = re.exec(name)
	return m ? `${m[1]}-${m[2]}` : undefined
}

function nextShardName(paths, month) {
	const archiveDir = archiveDirOf(paths)
	for (let i = 1; i <= 9999; i += 1) {
		const name = i === 1 ? `audit-${month}.jsonl` : `audit-${month}-${i}.jsonl`
		if (!existsSync(join(paths.auditDir, name)) && !existsSync(join(archiveDir, `${name}.gz`))) return name
	}
	return `audit-${month}-${Date.now()}.jsonl`
}

/** 把当前审计文件改名成月分片；空文件、不存在或改名失败返回 null（不阻塞业务）。 */
export function rotateActiveAudit(paths, { month, timeZone = 'UTC' } = {}) {
	try {
		const st = statSafe(paths.audit)
		if (!st || st.size <= 0) return null
		const m = month ?? lastRecordMonth(paths, timeZone) ?? localMonthOf(Date.now(), timeZone)
		const name = nextShardName(paths, m)
		ensureDir(paths.auditDir)
		const to = join(paths.auditDir, name)
		renameSync(paths.audit, to)
		return { from: '审计/audit.jsonl', to: `审计/${name}`, month: m, bytes: st.size, name }
	} catch {
		return null
	}
}

/**
 * 达到条件时滚动当前审计文件：超过阈值，或当前文件的月份和 now 的月份不同。
 * @returns {{from:string,to:string,month:string,bytes:number,reason:'size'|'month'}|null}
 */
export function rotateAuditIfNeeded(paths, { now = Date.now(), timeZone = 'UTC', maxBytes = AUDIT_ROTATE_BYTES } = {}) {
	const st = statSafe(paths.audit)
	if (!st || st.size <= 0) return null
	const activeMonth = lastRecordMonth(paths, timeZone)
	const currentMonth = localMonthOf(now, timeZone)
	let reason
	if (st.size > maxBytes) reason = 'size'
	else if (activeMonth && activeMonth !== currentMonth) reason = 'month'
	if (!reason) return null
	const info = rotateActiveAudit(paths, { month: activeMonth ?? currentMonth, timeZone })
	return info ? { ...info, reason } : null
}

/** 列出所有月分片与归档分片（不含当前 audit.jsonl）。 */
export function listAuditShards(paths) {
	const out = []
	const pushDir = (dir, re, archived) => {
		let names
		try {
			names = readdirSync(dir)
		} catch {
			return
		}
		for (const name of names) {
			const month = shardMonthFromName(name, re)
			if (!month) continue
			const m = re.exec(name)
			out.push({
				file: join(dir, name),
				name,
				month,
				part: Number(m?.[3] ?? 1),
				archived,
			})
		}
	}
	pushDir(paths.auditDir, SHARD_RE, false)
	pushDir(archiveDirOf(paths), ARCHIVE_RE, true)
	return out
}

function auditSources(paths, timeZone = 'UTC') {
	const sources = []
	if (existsSync(paths.audit)) {
		const month = lastRecordMonth(paths, timeZone)
		sources.push({ file: paths.audit, name: 'audit.jsonl', month, archived: false, active: true })
	}
	const live = listAuditShards(paths).filter((s) => !s.archived)
	const archived = listAuditShards(paths).filter((s) => s.archived)
	const cmp = (a, b) => (a.month === b.month ? b.part - a.part : a.month < b.month ? 1 : -1)
	live.sort(cmp)
	archived.sort(cmp)
	sources.push(...live, ...archived)
	return sources
}

function parseAuditText(text, { since, kinds }) {
	const kindSet = kinds && kinds.length > 0 ? new Set(kinds) : undefined
	const out = []
	for (const line of text.split('\n')) {
		if (line.trim() === '') continue
		let item
		try {
			item = JSON.parse(line)
		} catch {
			continue
		}
		if (!item || typeof item !== 'object') continue
		if (kindSet && !kindSet.has(item.kind)) continue
		if (since && typeof item.time === 'string' && item.time < since) continue
		out.push(item)
	}
	return out
}

/**
 * 跨当前文件、月分片、压缩归档合并读最近审计（时间倒序）。
 * @param {object} paths
 * @param {{limit?:number, since?:string, kinds?:string[], timeZone?:string}} [options]
 */
export function readAuditRecent(paths, { limit = 200, since, kinds, timeZone = 'UTC' } = {}) {
	const max = Math.max(1, Math.min(Number(limit) || 200, 1000))
	const sinceMonth = typeof since === 'string' && /^\d{4}-\d{2}/.test(since) ? since.slice(0, 7) : undefined
	const out = []
	for (const source of auditSources(paths, timeZone)) {
		if (out.length >= max) break
		// 月分片/归档的月份比 since 更早时，整片都不可能包含 since 之后的记录
		if (sinceMonth && source.month && source.month < sinceMonth) continue
		let text
		try {
			if (source.archived) text = gunzipSync(readFileSync(source.file)).toString('utf8')
			else text = readFileSync(source.file, 'utf8')
		} catch {
			continue
		}
		const items = parseAuditText(text, { since, kinds })
		for (let i = items.length - 1; i >= 0 && out.length < max; i -= 1) out.push(items[i])
	}
	return out
}

/**
 * 审计维护：当前文件满足条件就滚动；超过保留月数的月分片压缩进 审计/归档/。
 * 只处理审计目录，不碰任何记忆文件或 备份/。
 */
export function maintainAudit(paths, { now = Date.now(), timeZone = 'UTC', maxBytes = AUDIT_ROTATE_BYTES, archiveMonths = AUDIT_ARCHIVE_MONTHS, audit } = {}) {
	const emit = audit ?? createAudit(paths, { timeZone })
	const rotated = rotateAuditIfNeeded(paths, { now, timeZone, maxBytes })
	if (rotated) {
		const mb = (rotated.bytes / 1024 / 1024).toFixed(2)
		emit.append({
			kind: 'audit-rotated',
			from: rotated.from,
			to: rotated.to,
			month: rotated.month,
			reason: rotated.reason,
			bytes: rotated.bytes,
			detail: `记事簿轮转：${rotated.from} → ${rotated.to}（${rotated.reason === 'size' ? `超过 ${(maxBytes / 1024 / 1024).toFixed(0)} MB` : '跨月'}，${mb} MB）`,
		})
	}
	const cutoff = shiftMonth(localMonthOf(now, timeZone), -Math.max(1, Number(archiveMonths) || AUDIT_ARCHIVE_MONTHS))
	const archived = []
	const archiveDir = archiveDirOf(paths)
	for (const shard of listAuditShards(paths)) {
		if (shard.archived) continue
		if (shard.month > cutoff) continue
		try {
			const raw = readFileSync(shard.file)
			ensureDir(archiveDir)
			const target = join(archiveDir, `${shard.name}.gz`)
			const tmp = `${target}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 8)}`
			const gz = gzipSync(raw)
			writeFileSync(tmp, gz, { mode: 0o600 })
			renameSync(tmp, target)
			unlinkSync(shard.file)
			archived.push({ from: `审计/${shard.name}`, to: `审计/归档/${shard.name}.gz`, bytes: raw.length, gzBytes: gz.length, month: shard.month })
		} catch {
			// 单个分片压缩失败就留着，下次再试
		}
	}
	if (archived.length > 0) {
		emit.append({
			kind: 'audit-archived',
			count: archived.length,
			months: archived.map((a) => a.month),
			files: archived.map((a) => a.to),
			detail: `记事簿归档：${archived.length} 个月分片压缩进 审计/归档/（保留最近 ${archiveMonths} 个月）`,
		})
	}
	return { rotated, archived, cutoff }
}

/**
 * 创建审计写入器与状态读写器。
 * @param {object} paths 路径表
 * @param {{timeZone?: string, maxBytes?: number, now?: () => number}} [options]
 */
export function createAudit(paths, options = {}) {
	const timeZone = options.timeZone ?? 'UTC'
	const maxBytes = Number.isFinite(options.maxBytes) ? options.maxBytes : AUDIT_ROTATE_BYTES
	const nowFn = typeof options.now === 'function' ? options.now : () => Date.now()

	function writeLine(line) {
		ensureDir(paths.auditDir)
		appendFileSync(paths.audit, `${line}\n`, 'utf8')
	}

	function writeRotationNotice(info, reason, atMs) {
		try {
			writeLine(
				JSON.stringify({
					time: new Date(atMs).toISOString(),
					kind: 'audit-rotated',
					from: info.from,
					to: info.to,
					month: info.month,
					reason,
					bytes: info.bytes,
					detail: `记事簿轮转：${info.from} → ${info.to}（${reason === 'size' ? `超过 ${(maxBytes / 1024 / 1024).toFixed(0)} MB` : '跨月'}）`,
				}),
			)
		} catch {
			// 轮转提示写不进去不影响业务
		}
	}

	return {
		/**
		 * 追加一条审计记录。写失败不抛（审计不能挡住主流程）。
		 * @param {Record<string, unknown>} entry
		 */
		append(entry) {
			try {
				const nowMs = nowFn()
				const record = { time: new Date(nowMs).toISOString(), ...entry }
				const at = Date.parse(record.time)
				const entryMonth = localMonthOf(Number.isFinite(at) ? at : nowMs, timeZone)

				// 跨月：先把上个月的文件改名成月分片，新记录写进干净的 audit.jsonl
				const before = statSafe(paths.audit)
				if (before && before.size > 0) {
					const activeMonth = lastRecordMonth(paths, timeZone)
					if (activeMonth && activeMonth !== entryMonth) {
						const info = rotateActiveAudit(paths, { month: activeMonth, timeZone })
						if (info) writeRotationNotice(info, 'month', nowMs)
					}
				}

				writeLine(JSON.stringify(record))

				// 超过 8 MB：把刚写满的文件滚动成月分片，新记录继续写当前文件
				const after = statSafe(paths.audit)
				if (after && after.size > maxBytes) {
					const info = rotateActiveAudit(paths, { month: entryMonth, timeZone })
					if (info) writeRotationNotice(info, 'size', nowMs)
				}
			} catch {
				// 审计落盘失败时静默；调用方仍会通过返回值/日志看到结果
			}
		},
	}
}

const EMPTY_STATE = Object.freeze({ version: 1, lastRunAt: null, lastRunId: null, dates: {} })

export function createState(paths) {
	return {
		load() {
			const data = readJson(paths.state, undefined)
			if (!data || typeof data !== 'object') return { ...EMPTY_STATE, dates: {} }
			return {
				version: 1,
				lastRunAt: typeof data.lastRunAt === 'string' ? data.lastRunAt : null,
				lastRunId: typeof data.lastRunId === 'string' ? data.lastRunId : null,
				dates: data.dates && typeof data.dates === 'object' ? { ...data.dates } : {},
			}
		},
		save(state) {
			writeJson(paths.state, state)
		},
	}
}
