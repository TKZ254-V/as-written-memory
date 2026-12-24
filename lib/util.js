/**
 * 通用工具：时间、文件、文本。不依赖任何 DSH 包。
 * @module
 */
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

/** 新建一个消息/记录用的随机 ID。 */
export function randomId() {
	return randomUUID()
}

/** 文本的 SHA-256（十六进制）。 */
export function sha256(text) {
	return createHash('sha256').update(String(text), 'utf8').digest('hex')
}

export function ensureDir(dir) {
	mkdirSync(dir, { recursive: true })
}

/** 原子写：先写临时文件再改名，避免半截文件。options 可传 { mode }（如 0o600 写敏感文件）。 */
export function writeFileAtomic(file, content, options = undefined) {
	ensureDir(dirname(file))
	const tmp = `${file}.tmp-${process.pid}-${randomUUID().slice(0, 8)}`
	try {
		writeFileSync(tmp, content, options?.mode !== undefined ? { encoding: 'utf8', mode: options.mode } : 'utf8')
		if (options?.mode !== undefined) {
			// 临时文件可能是新建（mode 已生效）也可能是覆盖旧文件：统一再 chmod 一次，确保旧权限被收紧
			try { chmodSync(tmp, options.mode) } catch { /* 平台不支持时忽略 */ }
		}
		renameSync(tmp, file)
	} catch (e) {
		try { unlinkSync(tmp) } catch { /* 已清理 */ }
		throw e
	}
}

/**
 * 真实路径：把符号链接解析成它指向的地方。
 *
 * 目标还不存在时退回「父目录的真实路径 + 文件名」，这样即将新建的文件
 * 也会落在真实目录里（档案楼根目录本身可能是符号链接）。
 *
 * @param {string} target 绝对路径。
 * @returns {string} 解析后的绝对路径；解析不了就原样返回。
 */
export function realPathOf(target) {
	if (typeof target !== 'string' || target === '') return target
	try {
		return realpathSync(target)
	} catch {
		// 目标不存在：解析父目录
	}
	try {
		return join(realpathSync(dirname(target)), basename(target))
	} catch {
		return target
	}
}

/**
 * 只读文件开头的一部分（最多 maxChars 个字符）。
 *
 * 大文件不会被整份读进内存：先按字节读最多 maxChars×4+4 字节，
 * 再按 UTF-8 解码（截断点落在多字节字符中间时用 stream 模式挂起残字节，
 * 不输出 U+FFFD），最后按字符数截到 maxChars —— 不会超，也不会劈开代理对。
 *
 * @param {string} file 文件路径。
 * @param {number} maxChars 最多给多少字符。
 * @returns {{ text: string, truncated: boolean, bytes: number } | undefined}
 */
export function readTextCapped(file, maxChars) {
	const cap = Number(maxChars) === 0 ? 0 : Math.max(1, Math.min(Number(maxChars) || 200000, 2000000))
	let fd
	try {
		fd = openSync(file, 'r')
		const size = fstatSync(fd).size
		if (cap === 0) return { text: '', truncated: size > 0, bytes: size }
		const want = Math.min(size, cap * 4 + 4)
		const buf = Buffer.alloc(want)
		const read = readSync(fd, buf, 0, want, 0)
		const incompleteTail = read < size
		const decoded = new TextDecoder('utf-8', { fatal: false }).decode(buf.subarray(0, read), { stream: incompleteTail })
		let text = decoded
		let cut = false
		if (text.length > cap) {
			cut = true
			let end = cap
			// 不要把代理对劈成孤立代理
			const last = text.charCodeAt(end - 1)
			if (last >= 0xd800 && last <= 0xdbff) end -= 1
			text = text.slice(0, end)
		}
		return { text, truncated: incompleteTail || cut, bytes: size }
	} catch {
		return undefined
	} finally {
		if (fd !== undefined) {
			try {
				closeSync(fd)
			} catch {
				// 已经关了
			}
		}
	}
}

/** 读文本；不存在或读失败返回 undefined。 */
export function readTextIfExists(file) {
	try {
		return readFileSync(file, 'utf8')
	} catch {
		return undefined
	}
}

export function readJson(file, fallback) {
	const raw = readTextIfExists(file)
	if (raw === undefined) return fallback
	try {
		return JSON.parse(raw)
	} catch {
		return fallback
	}
}

export function writeJson(file, value) {
	writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`)
}

export function isRecord(value) {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function pad2(n) {
	return String(n).padStart(2, '0')
}

// ---------------------------------------------------------------- 时间

const formatterCache = new Map()

function getFormatter(timeZone) {
	let f = formatterCache.get(timeZone)
	if (!f) {
		f = new Intl.DateTimeFormat('en-CA', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
		})
		formatterCache.set(timeZone, f)
	}
	return f
}

/** 某一瞬间在指定时区的本地日历分量。 */
export function localParts(ms, timeZone) {
	const out = {}
	for (const part of getFormatter(timeZone).formatToParts(new Date(ms))) {
		if (part.type !== 'literal') out[part.type] = Number(part.value)
	}
	if (out.hour === 24) out.hour = 0
	return {
		year: out.year,
		month: out.month,
		day: out.day,
		hour: out.hour,
		minute: out.minute,
		second: out.second,
	}
}

/** 本地日期键 YYYY-MM-DD。 */
export function dateKey(ms, timeZone) {
	const p = localParts(ms, timeZone)
	return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`
}

/** 本地时间 HH:mm:ss。 */
export function clockTime(ms, timeZone) {
	const p = localParts(ms, timeZone)
	return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`
}

/** YYYY-MM-DD → YYYY年MM月DD日 */
export function cnDate(key) {
	const [y, m, d] = key.split('-')
	return `${y}年${m}月${d}日`
}

/** YYYY-MM-DD → YYYY年—MM月（一层里的月份目录名） */
export function cnMonthDir(key) {
	const [y, m] = key.split('-')
	return `${y}年—${m}月`
}

export function parseDateKey(key) {
	if (typeof key !== 'string') return undefined
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
	if (!m) return undefined
	const year = Number(m[1])
	const month = Number(m[2])
	const day = Number(m[3])
	if (month < 1 || month > 12 || day < 1 || day > 31) return undefined
	const probe = new Date(Date.UTC(year, month - 1, day))
	if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
		return undefined
	}
	return { year, month, day }
}

/** 日期键加减天数（纯日历运算）。 */
export function addDays(key, delta) {
	const p = parseDateKey(key)
	if (!p) throw new Error(`非法日期：${key}`)
	const d = new Date(Date.UTC(p.year, p.month - 1, p.day + delta))
	return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

/** 指定时区在该瞬间的偏移（毫秒）：本地墙上时间 − UTC。 */
export function tzOffsetMs(ms, timeZone) {
	const p = localParts(ms, timeZone)
	const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
	return asUtc - Math.floor(ms / 1000) * 1000
}

/** 本地墙上时间 → 纪元毫秒（两遍修正，跨夏令时边界也稳定）。 */
export function localTimeToMs({ year, month, day, hour = 0, minute = 0, second = 0 }, timeZone) {
	const guess = Date.UTC(year, month - 1, day, hour, minute, second)
	let ms = guess - tzOffsetMs(guess, timeZone)
	ms = guess - tzOffsetMs(ms, timeZone)
	return ms
}

/** 某个本地日期键对应的归档日区间 [start, end)。 */
export function localDayRange(key, timeZone, dayStartHour = 0) {
	const p = parseDateKey(key)
	if (!p) throw new Error(`非法日期：${key}`)
	const start = localTimeToMs({ ...p, hour: dayStartHour }, timeZone)
	const next = parseDateKey(addDays(key, 1))
	const end = localTimeToMs({ ...next, hour: dayStartHour }, timeZone)
	return { start, end }
}

/** 本周周一（ISO 周）的日期键。 */
export function mondayOfWeek(key) {
	const p = parseDateKey(key)
	if (!p) throw new Error(`非法日期：${key}`)
	const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() // 0=周日
	const delta = dow === 0 ? -6 : 1 - dow
	return addDays(key, delta)
}

export function isoTime(ms) {
	return new Date(ms).toISOString()
}

// ---------------------------------------------------------------- 文本

/** 取内容块里所有 text 块拼接。 */
export function blocksToText(content) {
	if (!Array.isArray(content)) return ''
	return content
		.filter((b) => isRecord(b) && b.type === 'text' && typeof b.text === 'string')
		.map((b) => b.text)
		.join('')
}

/** 第一个 text 块的下标；没有则 -1。 */
export function firstTextIndex(content) {
	if (!Array.isArray(content)) return -1
	return content.findIndex((b) => isRecord(b) && b.type === 'text' && typeof b.text === 'string')
}

export function truncate(text, max) {
	if (typeof text !== 'string') return ''
	if (!Number.isFinite(max) || max <= 0 || text.length <= max) return text
	return `${Array.from(text).slice(0, max).join('')}…`
}

/** 按字符（不按 UTF-16 码元）截取前 max 个字符，不会把 emoji 劈成孤立代理。 */
export function sliceChars(text, max) {
	if (typeof text !== 'string') return ''
	if (!Number.isFinite(max) || max <= 0) return ''
	if (text.length <= max) return text
	const chars = Array.from(text)
	return chars.length > max ? chars.slice(0, max).join('') : text
}

/** 去掉 NUL 与 DEL（N9）：NUL 会让空间文件被误判为二进制、也不该进索引。
 * 其余 C0 控制字符按既有契约保留（回环桥请求体上限回归用例依赖 \u0001 的 JSON 转义膨胀）。 */
export function stripControls(text) {
	return String(text ?? '').replace(/[\x00\x7F]/g, '')
}

/** 导入文件名的安全形式：去掉路径与控制字符、替换文件系统保留字符、限长并保留后缀。 */
export function safeFileName(fileName, max = 120) {
	const cleaned = basename(String(fileName ?? '').trim()).replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, '_')
	const chars = Array.from(cleaned)
	if (chars.length <= max) return cleaned
	const m = /\.(txt|md)$/i.exec(cleaned)
	const ext = m ? m[0] : ''
	const keep = Math.max(1, max - Array.from(ext).length)
	return chars.slice(0, keep).join('') + ext
}

export function clampInt(value, min, max, fallback) {
	const n = typeof value === 'number' ? value : Number(value)
	if (!Number.isFinite(n)) return fallback
	return Math.min(max, Math.max(min, Math.trunc(n)))
}

/** 深冻结（消息对象交给运行时前调用）。 */
export function deepFreeze(value) {
	if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value
	Object.freeze(value)
	for (const key of Object.keys(value)) deepFreeze(value[key])
	return value
}

/** 递归收集对象里的字符串值（深度与数量受限），用于路径嗅探。 */
export function collectStrings(value, depth = 3, max = 200, out = []) {
	if (out.length >= max) return out
	if (typeof value === 'string') {
		out.push(value)
		return out
	}
	if (depth <= 0 || value === null || typeof value !== 'object') return out
	if (Array.isArray(value)) {
		for (const item of value) collectStrings(item, depth - 1, max, out)
		return out
	}
	for (const key of Object.keys(value)) collectStrings(value[key], depth - 1, max, out)
	return out
}

export function escapeRegExp(text) {
	return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
