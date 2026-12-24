/**
 * 纯 Node 的 ZIP 读写（不引第三方依赖）。
 *
 * 只支持本插件自己用的子集：deflate / store、UTF-8 文件名、无加密、无 ZIP64。
 * 读的时候先看中央目录里的尺寸再做解压，单条与总量都有上限，避免压缩炸弹。
 * @module
 */
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, openSync, readSync, renameSync, statSync, unlinkSync, writeSync } from 'node:fs'
import { deflateRawSync, inflateRawSync } from 'node:zlib'

const SIG_LOCAL = 0x04034b50
const SIG_CENTRAL = 0x02014b50
const SIG_EOCD = 0x06054b50

const MAX_ENTRIES = 20000
const MAX_ENTRY_BYTES = 64 * 1024 * 1024
const MAX_TOTAL_BYTES = 256 * 1024 * 1024
const MAX_CENTRAL_BYTES = 64 * 1024 * 1024

const CRC_TABLE = (() => {
	const table = new Uint32Array(256)
	for (let n = 0; n < 256; n++) {
		let c = n
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
		table[n] = c >>> 0
	}
	return table
})()

/** 算 CRC32（ZIP 的校验字段）。 */
export function crc32(buffer) {
	return (crc32Update(0xffffffff, buffer) ^ 0xffffffff) >>> 0
}

/** 增量 CRC32 更新（读文件块时用，不必整份读进内存）。`c` 初始为 0xffffffff。 */
function crc32Update(c, buffer) {
	for (let i = 0; i < buffer.length; i++) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
	return c
}

/** 把路径规范成 ZIP 里的正斜杠相对路径；越界、绝对路径、盘符一律拒绝。 */
export function safeZipPath(raw) {
	if (typeof raw !== 'string' || raw.trim() === '') throw new Error('压缩包里的路径不能为空')
	const text = raw.replace(/\\/g, '/')
	if (text.startsWith('/') || /^[a-zA-Z]:/.test(text)) throw new Error(`压缩包里的路径不能是绝对路径：${raw}`)
	const parts = text.split('/')
	const out = []
	for (const part of parts) {
		if (part === '' || part === '.') continue
		if (part === '..') throw new Error(`压缩包里的路径不能越界：${raw}`)
		if (part.includes('\0')) throw new Error('压缩包里的路径含非法字符')
		out.push(part)
	}
	if (out.length === 0) throw new Error(`压缩包里的路径无效：${raw}`)
	return out.join('/')
}

function dosDateTime(date = new Date()) {
	const year = Math.max(1980, date.getFullYear())
	const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
	const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
	return { dosTime: dosTime & 0xffff, dosDate: dosDate & 0xffff }
}

function u16(buf, value, offset) {
	buf.writeUInt16LE(value & 0xffff, offset)
}

function u32(buf, value, offset) {
	buf.writeUInt32LE(value >>> 0, offset)
}

/**
 * 生成 ZIP。
 * @param {{ path: string, data: Buffer | string }[]} entries
 * @returns {Buffer}
 */
export function createZip(entries) {
	if (!Array.isArray(entries) || entries.length === 0) throw new Error('压缩包是空的')
	if (entries.length > MAX_ENTRIES) throw new Error(`压缩包条目太多（上限 ${MAX_ENTRIES}）`)
	const seen = new Set()
	const localParts = []
	const centralParts = []
	let offset = 0
	let total = 0
	const { dosTime, dosDate } = dosDateTime()

	for (const entry of entries) {
		const name = safeZipPath(entry?.path)
		if (seen.has(name)) throw new Error(`压缩包里有重复路径：${name}`)
		seen.add(name)
		const data = Buffer.isBuffer(entry?.data) ? entry.data : Buffer.from(String(entry?.data ?? ''), 'utf8')
		if (data.length > MAX_ENTRY_BYTES) throw new Error(`单个文件太大（上限 ${MAX_ENTRY_BYTES / 1048576} MB）：${name}`)
		total += data.length
		if (total > MAX_TOTAL_BYTES) throw new Error(`压缩包解压后太大（上限 ${MAX_TOTAL_BYTES / 1048576} MB）`)
		const deflated = deflateRawSync(data, { level: 9 })
		const useDeflate = deflated.length < data.length
		const body = useDeflate ? deflated : data
		const method = useDeflate ? 8 : 0
		const nameBuf = Buffer.from(name, 'utf8')
		const crc = crc32(data)

		const local = Buffer.alloc(30)
		u32(local, SIG_LOCAL, 0)
		u16(local, 20, 4)
		u16(local, 0x0800, 6) // UTF-8 文件名
		u16(local, method, 8)
		u16(local, dosTime, 10)
		u16(local, dosDate, 12)
		u32(local, crc, 14)
		u32(local, body.length, 18)
		u32(local, data.length, 22)
		u16(local, nameBuf.length, 26)
		u16(local, 0, 28)

		localParts.push(local, nameBuf, body)

		const central = Buffer.alloc(46)
		u32(central, SIG_CENTRAL, 0)
		u16(central, 20, 4) // version made by
		u16(central, 20, 6)
		u16(central, 0x0800, 8)
		u16(central, method, 10)
		u16(central, dosTime, 12)
		u16(central, dosDate, 14)
		u32(central, crc, 16)
		u32(central, body.length, 20)
		u32(central, data.length, 24)
		u16(central, nameBuf.length, 28)
		u16(central, 0, 30)
		u16(central, 0, 32)
		u16(central, 0, 34)
		u16(central, 0, 36)
		u32(central, 0, 38)
		u32(central, offset, 42)
		centralParts.push(central, nameBuf)

		offset += local.length + nameBuf.length + body.length
	}

	const centralBuf = Buffer.concat(centralParts)
	const cdOffset = offset
	const eocd = Buffer.alloc(22)
	u32(eocd, SIG_EOCD, 0)
	u16(eocd, 0, 4)
	u16(eocd, 0, 6)
	u16(eocd, entries.length, 8)
	u16(eocd, entries.length, 10)
	u32(eocd, centralBuf.length, 12)
	u32(eocd, cdOffset, 16)
	u16(eocd, 0, 20)
	return Buffer.concat([...localParts, centralBuf, eocd])
}

function findEocd(buf) {
	const min = Math.max(0, buf.length - 65557)
	for (let i = buf.length - 22; i >= min; i--) {
		if (buf.readUInt32LE(i) === SIG_EOCD) {
			const commentLen = buf.readUInt16LE(i + 20)
			if (i + 22 + commentLen === buf.length) return i
		}
	}
	return -1
}

/**
 * 读取 ZIP。返回的 path 已规范成相对路径，仍然要由调用方决定哪些前缀允许写。
 * @param {Buffer} buffer
 * @returns {{ path: string, data: Buffer, size: number }[]}
 */
export function readZip(buffer, options = {}) {
	const maxEntries = options.maxEntries ?? MAX_ENTRIES
	const maxEntryBytes = options.maxEntryBytes ?? MAX_ENTRY_BYTES
	const maxTotalBytes = options.maxTotalBytes ?? MAX_TOTAL_BYTES
	if (!Buffer.isBuffer(buffer) || buffer.length < 22) throw new Error('不是有效的压缩包')
	const eocd = findEocd(buffer)
	if (eocd < 0) throw new Error('压缩包缺少中央目录（可能不完整）')
	const disk = buffer.readUInt16LE(eocd + 4)
	const cdDisk = buffer.readUInt16LE(eocd + 6)
	const count = buffer.readUInt16LE(eocd + 10)
	const cdSize = buffer.readUInt32LE(eocd + 12)
	const cdOffset = buffer.readUInt32LE(eocd + 16)
	if (disk !== 0 || cdDisk !== 0) throw new Error('不支持分卷压缩包')
	if (count > maxEntries) throw new Error(`压缩包条目太多（上限 ${maxEntries}）`)
	if (cdSize > MAX_CENTRAL_BYTES) throw new Error('压缩包中央目录过大')
	if (cdOffset + cdSize > buffer.length) throw new Error('压缩包中央目录越界')

	const entries = []
	const seen = new Set()
	let total = 0
	let p = cdOffset
	for (let i = 0; i < count; i++) {
		if (p + 46 > buffer.length || buffer.readUInt32LE(p) !== SIG_CENTRAL) throw new Error('压缩包中央目录损坏')
		const flags = buffer.readUInt16LE(p + 8)
		const method = buffer.readUInt16LE(p + 10)
		const crc = buffer.readUInt32LE(p + 16)
		const csize = buffer.readUInt32LE(p + 20)
		const usize = buffer.readUInt32LE(p + 24)
		const nameLen = buffer.readUInt16LE(p + 28)
		const extraLen = buffer.readUInt16LE(p + 30)
		const commentLen = buffer.readUInt16LE(p + 32)
		const localOffset = buffer.readUInt32LE(p + 42)
		if (flags & 0x1) throw new Error('不支持加密压缩包')
		if (csize === 0xffffffff || usize === 0xffffffff || localOffset === 0xffffffff) throw new Error('不支持 ZIP64')
		if (method !== 0 && method !== 8) throw new Error(`不支持的压缩方式：${method}`)
		if (usize > maxEntryBytes) throw new Error(`压缩包里有文件太大（上限 ${maxEntryBytes / 1048576} MB）`)
		if (p + 46 + nameLen + extraLen + commentLen > buffer.length) throw new Error('压缩包中央目录损坏')
		const rawName = buffer.subarray(p + 46, p + 46 + nameLen).toString('utf8')
		const name = safeZipPath(rawName)
		if (seen.has(name)) throw new Error(`压缩包里有重复路径：${name}`)
		seen.add(name)
		p += 46 + nameLen + extraLen + commentLen

		if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== SIG_LOCAL) throw new Error('压缩包条目损坏')
		const localNameLen = buffer.readUInt16LE(localOffset + 26)
		const localExtraLen = buffer.readUInt16LE(localOffset + 28)
		const dataStart = localOffset + 30 + localNameLen + localExtraLen
		if (dataStart + csize > buffer.length) throw new Error('压缩包条目越界')
		const body = buffer.subarray(dataStart, dataStart + csize)
		let data
		if (method === 0) {
			data = Buffer.from(body)
		} else {
			try {
				data = inflateRawSync(body, { maxOutputLength: Math.min(maxEntryBytes, usize + 1) })
			} catch {
				throw new Error(`压缩包解压失败：${name}`)
			}
		}
		if (data.length !== usize) throw new Error(`压缩包条目大小不符：${name}`)
		if (crc32(data) !== crc) throw new Error(`压缩包条目校验失败：${name}`)
		total += data.length
		if (total > maxTotalBytes) throw new Error(`压缩包解压后太大（上限 ${maxTotalBytes / 1048576} MB）`)
		entries.push({ path: name, data, size: data.length })
	}
	return entries
}

// ── 流式写 / 流式读：给「最新 15 份备份」的大归档用 ─────────────────────────────
//
// createZip 把每个文件装进内存；readZip 也有 64 MB 单条 / 256 MB 总量上限。
// 备份归档（.tar.gz，真实数据往往几百 MB 到 1 GB）不能这样塞。下面两个函数只把
// 单个条目（或 1 MB 块）留在内存里：createZipFile 边读边写，readZipFile 边读边算
// sha256 / CRC。ZIP 仍是经典格式（不支持 ZIP64）：条目数 < 65535、偏移 < 4 GB。

const ZIP32_MAX = 0xfffffffe
const STREAM_CHUNK = 1024 * 1024

function writeAll(fd, buffer) {
	let offset = 0
	while (offset < buffer.length) {
		const n = writeSync(fd, buffer, offset, buffer.length - offset)
		if (n <= 0) throw new Error('写入 ZIP 文件失败（磁盘已满？）')
		offset += n
	}
}

function readAllAt(fd, position, length) {
	const buffer = Buffer.allocUnsafe(length)
	let done = 0
	while (done < length) {
		const n = readSync(fd, buffer, done, length - done, position + done)
		if (n <= 0) throw new Error('读取 ZIP 文件失败（文件被截断？）')
		done += n
	}
	return buffer
}

/** 流式计算一个文件的 CRC32。 */
function crc32FileSync(file) {
	const fd = openSync(file, 'r')
	try {
		const size = fstatSync(fd).size
		const buf = Buffer.allocUnsafe(STREAM_CHUNK)
		let c = 0xffffffff
		let left = size
		while (left > 0) {
			const n = readSync(fd, buf, 0, Math.min(buf.length, left), null)
			if (n <= 0) break
			c = crc32Update(c, buf.subarray(0, n))
			left -= n
		}
		return (c ^ 0xffffffff) >>> 0
	} finally {
		closeSync(fd)
	}
}

function centralRecord({ nameBuf, method, dosTime, dosDate, crc, csize, usize, offset }) {
	const central = Buffer.alloc(46)
	u32(central, SIG_CENTRAL, 0)
	u16(central, 20, 4) // version made by
	u16(central, 20, 6)
	u16(central, 0x0800, 8)
	u16(central, method, 10)
	u16(central, dosTime, 12)
	u16(central, dosDate, 14)
	u32(central, crc, 16)
	u32(central, csize, 20)
	u32(central, usize, 24)
	u16(central, nameBuf.length, 28)
	u16(central, 0, 30)
	u16(central, 0, 32)
	u16(central, 0, 34)
	u16(central, 0, 36)
	u32(central, 0, 38)
	u32(central, offset, 42)
	return Buffer.concat([central, nameBuf])
}

function localRecord({ nameBuf, method, dosTime, dosDate, crc, csize, usize }) {
	const local = Buffer.alloc(30)
	u32(local, SIG_LOCAL, 0)
	u16(local, 20, 4)
	u16(local, 0x0800, 6) // UTF-8 文件名
	u16(local, method, 8)
	u16(local, dosTime, 10)
	u16(local, dosDate, 12)
	u32(local, crc, 14)
	u32(local, csize, 18)
	u32(local, usize, 22)
	u16(local, nameBuf.length, 26)
	u16(local, 0, 28)
	return Buffer.concat([local, nameBuf])
}

/**
 * 流式生成 ZIP 到文件（不把整体放进内存）。
 *
 * 条目要么给 `data`（同 createZip：deflate，压不小就 store），要么给 `file`（磁盘文件，
 * 直接 store，不再二次压缩——用于已经 gzip 过的备份归档）。`file` 条目会先流式算一次
 * CRC32，再边读边写；内存峰值是一个 1 MB 块。
 *
 * @param {string} destFile
 * @param {{ path: string, data?: Buffer | string, file?: string }[]} entries
 * @param {{ maxEntries?: number, maxEntryBytes?: number, maxTotalBytes?: number }} [options]
 */
export function createZipFile(destFile, entries, options = {}) {
	if (!Array.isArray(entries) || entries.length === 0) throw new Error('压缩包是空的')
	const maxEntries = options.maxEntries ?? MAX_ENTRIES
	const maxEntryBytes = options.maxEntryBytes ?? ZIP32_MAX
	const maxTotalBytes = options.maxTotalBytes ?? ZIP32_MAX
	if (entries.length > maxEntries) throw new Error(`压缩包条目太多（上限 ${maxEntries}）`)
	const seen = new Set()
	const centralParts = []
	let offset = 0
	let total = 0
	const { dosTime, dosDate } = dosDateTime()
	const fd = openSync(destFile, 'w', 0o600)
	let ok = false
	try {
		for (const entry of entries) {
			const name = safeZipPath(entry?.path)
			if (seen.has(name)) throw new Error(`压缩包里有重复路径：${name}`)
			seen.add(name)
			const nameBuf = Buffer.from(name, 'utf8')
			if (entry && typeof entry.file === 'string') {
				let st
				try {
					st = statSync(entry.file)
				} catch {
					throw new Error(`压缩包要写入的文件不存在：${name}`)
				}
				if (!st.isFile()) throw new Error(`压缩包要写入的不是普通文件：${name}`)
				const usize = st.size
				if (usize > maxEntryBytes) throw new Error(`单个文件太大：${name}`)
				total += usize
				if (total > maxTotalBytes) throw new Error('压缩包解压后太大')
				const crc = crc32FileSync(entry.file)
				if (offset > 0xfffffff0 - (30 + nameBuf.length + usize)) throw new Error('压缩包超过 4 GB（不支持 ZIP64）')
				writeAll(fd, localRecord({ nameBuf, method: 0, dosTime, dosDate, crc, csize: usize, usize }))
				const src = openSync(entry.file, 'r')
				try {
					const buf = Buffer.allocUnsafe(STREAM_CHUNK)
					let left = usize
					while (left > 0) {
						const n = readSync(src, buf, 0, Math.min(buf.length, left), null)
						if (n <= 0) throw new Error(`读取压缩包源文件失败：${name}`)
						writeAll(fd, buf.subarray(0, n))
						left -= n
					}
				} finally {
					closeSync(src)
				}
				centralParts.push(centralRecord({ nameBuf, method: 0, dosTime, dosDate, crc, csize: usize, usize, offset }))
				offset += 30 + nameBuf.length + usize
				continue
			}
			const data = Buffer.isBuffer(entry?.data) ? entry.data : Buffer.from(String(entry?.data ?? ''), 'utf8')
			if (data.length > maxEntryBytes) throw new Error(`单个文件太大：${name}`)
			total += data.length
			if (total > maxTotalBytes) throw new Error('压缩包解压后太大')
			const deflated = deflateRawSync(data, { level: 9 })
			const useDeflate = deflated.length < data.length
			const body = useDeflate ? deflated : data
			const method = useDeflate ? 8 : 0
			const crc = crc32(data)
			if (offset > 0xfffffff0 - (30 + nameBuf.length + body.length)) throw new Error('压缩包超过 4 GB（不支持 ZIP64）')
			writeAll(fd, localRecord({ nameBuf, method, dosTime, dosDate, crc, csize: body.length, usize: data.length }))
			writeAll(fd, body)
			centralParts.push(centralRecord({ nameBuf, method, dosTime, dosDate, crc, csize: body.length, usize: data.length, offset }))
			offset += 30 + nameBuf.length + body.length
		}
		if (entries.length > 0xfffe) throw new Error('压缩包条目太多（经典 ZIP 上限 65535）')
		const centralBuf = Buffer.concat(centralParts)
		if (offset > 0xfffffff0 - centralBuf.length - 22) throw new Error('压缩包超过 4 GB（不支持 ZIP64）')
		const eocd = Buffer.alloc(22)
		u32(eocd, SIG_EOCD, 0)
		u16(eocd, 0, 4)
		u16(eocd, 0, 6)
		u16(eocd, entries.length, 8)
		u16(eocd, entries.length, 10)
		u32(eocd, centralBuf.length, 12)
		u32(eocd, offset, 16)
		u16(eocd, 0, 20)
		writeAll(fd, centralBuf)
		writeAll(fd, eocd)
		ok = true
	} finally {
		closeSync(fd)
		if (!ok) {
			try {
				// 写失败时删掉半成品，别留下能骗过 last.json 的坏包
				unlinkSync(destFile)
			} catch {
				// 忽略
			}
		}
	}
	return { bytes: offset + centralParts.reduce((n, p) => n + p.length, 0) + 22, entries: entries.length }
}

/**
 * 流式读取并校验 ZIP 文件：逐条验 CRC 与大小、算 sha256；可把指定的小条目（如
 * manifest.json）留在内存里返回。大条目（store）按 1 MB 块读，不会整份进内存。
 *
 * @param {string} file
 * @param {{ maxEntries?: number, maxEntryBytes?: number, maxTotalBytes?: number, capture?: string[] }} [options]
 * @returns {{ entries: { path: string, size: number, sha256: string, data?: Buffer }[], totalBytes: number }}
 */
export function readZipFile(file, options = {}) {
	const maxEntries = options.maxEntries ?? MAX_ENTRIES
	const maxEntryBytes = options.maxEntryBytes ?? ZIP32_MAX
	const maxTotalBytes = options.maxTotalBytes ?? ZIP32_MAX
	const capture = new Set(Array.isArray(options.capture) ? options.capture : [])
	const fd = openSync(file, 'r')
	try {
		const fileSize = fstatSync(fd).size
		if (fileSize < 22) throw new Error('不是有效的压缩包')
		const tailLen = Math.min(fileSize, 65557)
		const tail = readAllAt(fd, fileSize - tailLen, tailLen)
		let eocd = -1
		for (let i = tail.length - 22; i >= 0; i--) {
			if (tail.readUInt32LE(i) === SIG_EOCD) {
				const commentLen = tail.readUInt16LE(i + 20)
				if (i + 22 + commentLen === tail.length) {
					eocd = i
					break
				}
			}
		}
		if (eocd < 0) throw new Error('压缩包缺少中央目录（可能不完整）')
		const disk = tail.readUInt16LE(eocd + 4)
		const cdDisk = tail.readUInt16LE(eocd + 6)
		const count = tail.readUInt16LE(eocd + 10)
		const cdSize = tail.readUInt32LE(eocd + 12)
		const cdOffset = tail.readUInt32LE(eocd + 16)
		if (disk !== 0 || cdDisk !== 0) throw new Error('不支持分卷压缩包')
		if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new Error('不支持 ZIP64')
		if (count > maxEntries) throw new Error(`压缩包条目太多（上限 ${maxEntries}）`)
		if (cdSize > MAX_CENTRAL_BYTES) throw new Error('压缩包中央目录过大')
		if (cdOffset + cdSize > fileSize) throw new Error('压缩包中央目录越界')
		const cd = readAllAt(fd, cdOffset, cdSize)
		const entries = []
		const seen = new Set()
		let total = 0
		let p = 0
		for (let i = 0; i < count; i++) {
			if (p + 46 > cd.length || cd.readUInt32LE(p) !== SIG_CENTRAL) throw new Error('压缩包中央目录损坏')
			const flags = cd.readUInt16LE(p + 8)
			const method = cd.readUInt16LE(p + 10)
			const crc = cd.readUInt32LE(p + 16)
			const csize = cd.readUInt32LE(p + 20)
			const usize = cd.readUInt32LE(p + 24)
			const nameLen = cd.readUInt16LE(p + 28)
			const extraLen = cd.readUInt16LE(p + 30)
			const commentLen = cd.readUInt16LE(p + 32)
			const localOffset = cd.readUInt32LE(p + 42)
			if (flags & 0x1) throw new Error('不支持加密压缩包')
			if (csize === 0xffffffff || usize === 0xffffffff || localOffset === 0xffffffff) throw new Error('不支持 ZIP64')
			if (method !== 0 && method !== 8) throw new Error(`不支持的压缩方式：${method}`)
			if (usize > maxEntryBytes) throw new Error('压缩包里有文件太大')
			if (p + 46 + nameLen + extraLen + commentLen > cd.length) throw new Error('压缩包中央目录损坏')
			const rawName = cd.subarray(p + 46, p + 46 + nameLen).toString('utf8')
			const name = safeZipPath(rawName)
			if (seen.has(name)) throw new Error(`压缩包里有重复路径：${name}`)
			seen.add(name)
			p += 46 + nameLen + extraLen + commentLen
			if (localOffset + 30 > fileSize) throw new Error('压缩包条目损坏')
			const local = readAllAt(fd, localOffset, 30)
			if (local.readUInt32LE(0) !== SIG_LOCAL) throw new Error('压缩包条目损坏')
			const localNameLen = local.readUInt16LE(26)
			const localExtraLen = local.readUInt16LE(28)
			const dataStart = localOffset + 30 + localNameLen + localExtraLen
			if (dataStart + csize > fileSize) throw new Error('压缩包条目越界')
			let data
			let sha256
			const wantCapture = capture.has(name)
			if (method === 0) {
				if (csize !== usize) throw new Error(`压缩包条目大小不符：${name}`)
				let c = 0xffffffff
				const hash = createHash('sha256')
				const chunks = wantCapture ? [] : null
				const buf = Buffer.allocUnsafe(Math.min(STREAM_CHUNK, Math.max(1, csize)))
				let left = csize
				let pos = dataStart
				while (left > 0) {
					const n = readSync(fd, buf, 0, Math.min(buf.length, left), pos)
					if (n <= 0) throw new Error(`压缩包条目损坏：${name}`)
					const piece = buf.subarray(0, n)
					c = crc32Update(c, piece)
					hash.update(piece)
					if (chunks) chunks.push(Buffer.from(piece))
					pos += n
					left -= n
				}
				if (((c ^ 0xffffffff) >>> 0) !== crc) throw new Error(`压缩包条目校验失败：${name}`)
				sha256 = hash.digest('hex')
				if (chunks) data = Buffer.concat(chunks)
			} else {
				if (csize > MAX_ENTRY_BYTES) throw new Error('压缩包条目压缩后过大')
				const body = readAllAt(fd, dataStart, csize)
				let out
				try {
					out = inflateRawSync(body, { maxOutputLength: Math.min(maxEntryBytes, usize + 1) })
				} catch {
					throw new Error(`压缩包解压失败：${name}`)
				}
				// inflateRawSync 的 maxOutputLength 是上限；超限会抛错，不会静默截断。
				if (out.length !== usize) throw new Error(`压缩包条目大小不符：${name}`)
				if (crc32(out) !== crc) throw new Error(`压缩包条目校验失败：${name}`)
				sha256 = createHash('sha256').update(out).digest('hex')
				if (wantCapture) data = Buffer.from(out)
			}
			total += usize
			if (total > maxTotalBytes) throw new Error('压缩包解压后太大')
			entries.push(wantCapture && data ? { path: name, size: usize, sha256, data } : { path: name, size: usize, sha256 })
		}
		return { entries, totalBytes: total }
	} finally {
		closeSync(fd)
	}
}

/**
 * 把 zip 里的某一个条目流式解到磁盘文件（只支持 store 条目；备份归档在外层 zip 里就是
 * store）。给「含大备份归档的包从磁盘入住」用：归档条目不进内存，解出来直接喂给
 * 备份归档校验/还原。校验 CRC32、大小与越界；先写临时文件再改名。
 *
 * @param {string} zipFile
 * @param {string} entryPath 条目路径（如 备份/原始日志备份-xxx.tar.gz）
 * @param {string} destFile
 * @returns {{ path: string, bytes: number }}
 */
export function extractZipEntryToFile(zipFile, entryPath, destFile) {
	const fd = openSync(zipFile, 'r')
	let outFd = null
	let tmp = null
	try {
		const fileSize = fstatSync(fd).size
		if (fileSize < 22) throw new Error('不是有效的压缩包')
		const tailLen = Math.min(fileSize, 65557)
		const tail = readAllAt(fd, fileSize - tailLen, tailLen)
		let eocd = -1
		for (let i = tail.length - 22; i >= 0; i--) {
			if (tail.readUInt32LE(i) === SIG_EOCD && i + 22 + tail.readUInt16LE(i + 20) === tail.length) {
				eocd = i
				break
			}
		}
		if (eocd < 0) throw new Error('压缩包缺少中央目录（可能不完整）')
		const count = tail.readUInt16LE(eocd + 10)
		const cdSize = tail.readUInt32LE(eocd + 12)
		const cdOffset = tail.readUInt32LE(eocd + 16)
		if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new Error('不支持 ZIP64')
		if (cdOffset + cdSize > fileSize) throw new Error('压缩包中央目录越界')
		const cd = readAllAt(fd, cdOffset, cdSize)
		const want = safeZipPath(entryPath)
		let p = 0
		let found = null
		for (let i = 0; i < count; i++) {
			if (p + 46 > cd.length || cd.readUInt32LE(p) !== SIG_CENTRAL) throw new Error('压缩包中央目录损坏')
			const method = cd.readUInt16LE(p + 10)
			const crc = cd.readUInt32LE(p + 16)
			const csize = cd.readUInt32LE(p + 20)
			const usize = cd.readUInt32LE(p + 24)
			const nameLen = cd.readUInt16LE(p + 28)
			const extraLen = cd.readUInt16LE(p + 30)
			const commentLen = cd.readUInt16LE(p + 32)
			const localOffset = cd.readUInt32LE(p + 42)
			if (p + 46 + nameLen + extraLen + commentLen > cd.length) throw new Error('压缩包中央目录损坏')
			const rawName = cd.subarray(p + 46, p + 46 + nameLen).toString('utf8')
			p += 46 + nameLen + extraLen + commentLen
			if (safeZipPath(rawName) !== want) continue
			found = { method, crc, csize, usize, localOffset, name: want }
			break
		}
		if (!found) throw new Error(`压缩包里找不到条目：${want}`)
		if (found.method !== 0) throw new Error('只支持从 zip 中流式取出 store（未二次压缩）的大条目')
		if (found.csize !== found.usize) throw new Error('压缩包条目大小不符')
		const local = readAllAt(fd, found.localOffset, 30)
		if (local.readUInt32LE(0) !== SIG_LOCAL) throw new Error('压缩包条目损坏')
		const dataStart = found.localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28)
		if (dataStart + found.csize > fileSize) throw new Error('压缩包条目越界')
		tmp = `${destFile}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 8)}`
		outFd = openSync(tmp, 'w', 0o600)
		const buf = Buffer.allocUnsafe(Math.min(STREAM_CHUNK, Math.max(1, found.csize)))
		let left = found.csize
		let pos = dataStart
		let c = 0xffffffff
		while (left > 0) {
			const n = readSync(fd, buf, 0, Math.min(buf.length, left), pos)
			if (n <= 0) throw new Error('压缩包条目损坏')
			const piece = buf.subarray(0, n)
			c = crc32Update(c, piece)
			let w = 0
			while (w < piece.length) {
				const k = writeSync(outFd, piece, w, piece.length - w)
				if (k <= 0) throw new Error('写入临时归档失败（磁盘已满？）')
				w += k
			}
			pos += n
			left -= n
		}
		if (((c ^ 0xffffffff) >>> 0) !== found.crc) throw new Error(`压缩包条目校验失败：${want}`)
		closeSync(outFd)
		outFd = null
		renameSync(tmp, destFile)
		tmp = null
		return { path: want, bytes: found.usize }
	} finally {
		if (outFd !== null) {
			try {
				closeSync(outFd)
			} catch {
				// 忽略
			}
		}
		if (tmp) {
			try {
				unlinkSync(tmp)
			} catch {
				// 忽略
			}
		}
		closeSync(fd)
	}
}
