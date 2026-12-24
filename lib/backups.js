/**
 * 备份份数统计、裁剪，以及「最新 N 份原始日志」的单次压缩归档。
 *
 * 0.3.0 约定：
 *   - 备份份数 = rofm 完成的 run 目录（`备份/<runId>/`，runId 形如 2026-12-22T12-42-56-336），
 *     不按天。默认保留最近 15 份（`config.backupKeepRuns`，0 = 不限制）。
 *   - 平时 rofm 不再自动删旧备份；只在「打包成功并校验后」由 createHousePackage 调用
 *     pruneBackupRuns 把旧备份裁到最近 N 份；打包失败一份不删。
 *   - 打包时把最新 N 份备份打成一个 **tar.gz**（gzip 只压一次），外层 zip 对这一项用
 *     store（不再二次压缩）。归档内有逐文件清单/大小/sha256、还原脚本与说明；还原脚本
 *     只依赖 Node 内置模块，可以独立校验并复制回 `备份/<runId>/...`。
 *
 * 为什么不用 createZip 直接装原始日志：旧实现把每个文件读进内存再逐个 deflate，总量
 * 还有 256 MB 上限；真实最新 15 份原始日志常在 2 GB 以上。这里 tar 边读边写进 gzip
 * 落盘，外层 zip 也流式写、流式校验，内存里只留缓冲区与清单，不把原始日志整份读进来。
 * @module
 */
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import {
	closeSync,
	createReadStream,
	existsSync,
	lstatSync,
	openSync,
	readdirSync,
	readSync,
	renameSync,
	rmSync,
	statSync,
	writeSync,
} from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { constants as zlibConstants, createGunzip, deflateRawSync } from 'node:zlib'
import { ensureDir, isoTime } from './util.js'

/** rofm run 目录名形状（带毫秒，按名字排序即按时间排序）。 */
export const BACKUP_RUN_ID_RE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}$/
/** 最新备份默认保留份数。 */
export const DEFAULT_BACKUP_KEEP = 15
/** 归档格式标识。 */
export const BACKUPS_ARCHIVE_FORMAT = 'ru-wo-su-shu/backups'
export const BACKUPS_ARCHIVE_VERSION = 1
/** 归档内三个控制文件的固定名字。 */
export const BACKUPS_MANIFEST_NAME = '备份清单.json'
export const BACKUPS_README_NAME = '还原说明.md'
export const BACKUPS_SCRIPT_NAME = 'restore-backups.mjs'
/** 外层 zip 里的归档目录。 */
export const BACKUPS_ARCHIVE_DIR = '备份'
const CHUNK = 1024 * 1024
const MAX_MANIFEST_BYTES = 64 * 1024 * 1024

const CRC_TABLE = (() => {
	const table = new Uint32Array(256)
	for (let n = 0; n < 256; n += 1) {
		let c = n
		for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
		table[n] = c >>> 0
	}
	return table
})()

function writeAllSync(fd, buffer) {
	let offset = 0
	while (offset < buffer.length) {
		const n = writeSync(fd, buffer, offset, buffer.length - offset)
		if (n <= 0) throw new Error('写入备份归档失败（磁盘已满？）')
		offset += n
	}
}

function sha256Buffer(buf) {
	return createHash('sha256').update(buf).digest('hex')
}

/** 流式计算文件 sha256（不把整份文件读进内存）。 */
export function sha256File(file) {
	return new Promise((resolvePromise, reject) => {
		const hash = createHash('sha256')
		const stream = createReadStream(file)
		stream.on('error', reject)
		stream.on('data', (chunk) => hash.update(chunk))
		stream.on('end', () => resolvePromise(hash.digest('hex')))
	})
}

function sha256FileSync(file) {
	const hash = createHash('sha256')
	const fd = openSync(file, 'r')
	try {
		const buf = Buffer.allocUnsafe(CHUNK)
		for (;;) {
			const n = readSync(fd, buf, 0, CHUNK, null)
			if (n <= 0) break
			hash.update(buf.subarray(0, n))
		}
	} finally {
		closeSync(fd)
	}
	return hash.digest('hex')
}

function toPosix(path) {
	return path.split(sep).join('/')
}

function walkFilesNoSymlink(root) {
	const out = []
	const visit = (dir) => {
		let entries
		try {
			entries = readdirSync(dir, { withFileTypes: true })
		} catch {
			return
		}
		for (const entry of entries) {
			const abs = join(dir, entry.name)
			if (entry.isSymbolicLink()) continue
			if (entry.isDirectory()) visit(abs)
			else if (entry.isFile()) out.push(abs)
		}
	}
	visit(root)
	return out
}

/**
 * 列出 `备份/` 里 rofm 完成的 run 目录（只认 runId 形状的普通目录，不跟随符号链接）。
 * 返回按 runId 从新到旧排列。
 * @param {any} paths
 * @returns {{ runId: string, dir: string, files: number, bytes: number }[]}
 */
export function listBackupRuns(paths) {
	let entries
	try {
		entries = readdirSync(paths.backupDir, { withFileTypes: true })
	} catch {
		return []
	}
	const runs = []
	for (const entry of entries) {
		if (!entry.isDirectory() || entry.isSymbolicLink() || !BACKUP_RUN_ID_RE.test(entry.name)) continue
		const dir = join(paths.backupDir, entry.name)
		const files = walkFilesNoSymlink(dir)
		let bytes = 0
		for (const file of files) {
			try {
				bytes += statSync(file).size
			} catch {
				// 读不到大小的文件不计入
			}
		}
		runs.push({ runId: entry.name, dir, files: files.length, bytes })
	}
	runs.sort((a, b) => (a.runId < b.runId ? 1 : a.runId > b.runId ? -1 : 0))
	return runs
}

/**
 * 备份统计：给管理员界面标红用（> 保留份数时只提示，不催主会话）。
 * `keep` 传 0 或非法值 = 不限制（旧语义：0 = 不清理）。
 * @param {any} paths
 * @param {{ keep?: number }} [options]
 */
export function backupStats(paths, { keep = DEFAULT_BACKUP_KEEP } = {}) {
	const runs = listBackupRuns(paths)
	const unlimited = !(Number.isInteger(keep) && keep > 0)
	const limit = unlimited ? 0 : keep
	const kept = unlimited ? runs : runs.slice(0, limit)
	const excess = unlimited ? [] : runs.slice(limit)
	const sum = (list) => list.reduce((acc, run) => ({ files: acc.files + run.files, bytes: acc.bytes + run.bytes }), { files: 0, bytes: 0 })
	const total = sum(runs)
	const keptSum = sum(kept)
	const excessSum = sum(excess)
	return {
		/** 实际生效的保留份数；0 = 不限制 */
		limit,
		unlimited,
		/** 默认提示线（配置值；不限制时仍给默认 15 供界面说明） */
		defaultKeep: DEFAULT_BACKUP_KEEP,
		totalRuns: runs.length,
		keptRuns: kept.length,
		excessRuns: excess.length,
		totalFiles: total.files,
		totalBytes: total.bytes,
		keptFiles: keptSum.files,
		keptBytes: keptSum.bytes,
		excessFiles: excessSum.files,
		excessBytes: excessSum.bytes,
		overLimit: excess.length > 0,
		latestRunId: runs[0]?.runId ?? null,
		oldestRunId: runs[runs.length - 1]?.runId ?? null,
		runs: runs.map((r) => ({ runId: r.runId, files: r.files, bytes: r.bytes })),
	}
}

/**
 * 只保留最新 `keep` 份 rofm 备份（0 = 不限制，不删）。只删 runId 形状的普通目录；
 * 不碰 `备份/` 里的其它文件（如 入住前-*.zip）与符号链接。
 * @param {any} paths
 * @param {{ keep?: number, protect?: string[], now?: number }} [options]
 */
export function pruneBackupRuns(paths, { keep = DEFAULT_BACKUP_KEEP, protect = [], now = Date.now() } = {}) {
	const runs = listBackupRuns(paths)
	if (!Number.isInteger(keep) || keep < 1) {
		return { keep: 0, unlimited: true, removed: [], removedRunIds: [], removedCount: 0, removedFiles: 0, removedBytes: 0, keptRunIds: runs.map((r) => r.runId), at: isoTime(now) }
	}
	const kept = new Set(runs.slice(0, keep).map((r) => r.runId))
	for (const id of protect) if (typeof id === 'string' && id) kept.add(id)
	const removed = []
	for (const run of runs) {
		if (kept.has(run.runId)) continue
		try {
			const base = resolve(paths.backupDir)
			const target = resolve(run.dir)
			if (!target.startsWith(base + sep) || target === base) continue
			const st = lstatSync(target)
			if (st.isSymbolicLink() || !st.isDirectory()) continue
			rmSync(target, { recursive: true, force: true })
			removed.push({ runId: run.runId, files: run.files, bytes: run.bytes })
		} catch {
			// 单份旧备份删不掉不阻塞打包
		}
	}
	return {
		keep,
		unlimited: false,
		removed,
		removedRunIds: removed.map((r) => r.runId),
		removedCount: removed.length,
		removedFiles: removed.reduce((n, r) => n + r.files, 0),
		removedBytes: removed.reduce((n, r) => n + r.bytes, 0),
		keptRunIds: runs.filter((r) => !removed.some((x) => x.runId === r.runId)).map((r) => r.runId),
		at: isoTime(now),
	}
}

// ── 归档格式（纯 Node 的 ustar 写/读 + gzip 流） ─────────────────────────────

function tarHeader(name, size, mtimeMs) {
	const header = Buffer.alloc(512)
	const byteLen = (s) => Buffer.byteLength(s, 'utf8')
	let nameStr = name
	let prefixStr = ''
	if (byteLen(nameStr) > 100) {
		let split = -1
		for (let i = nameStr.length - 1; i > 0; i -= 1) {
			if (nameStr[i] !== '/') continue
			const left = nameStr.slice(0, i)
			const right = nameStr.slice(i + 1)
			if (byteLen(right) <= 100 && byteLen(left) <= 155) {
				split = i
				break
			}
		}
		if (split < 0) throw new Error(`备份里的文件路径太长，无法写入 tar 归档（超过 255 字节）：${name}`)
		prefixStr = nameStr.slice(0, split)
		nameStr = nameStr.slice(split + 1)
	}
	Buffer.from(nameStr, 'utf8').copy(header, 0, 0, Math.min(byteLen(nameStr), 100))
	if (prefixStr) Buffer.from(prefixStr, 'utf8').copy(header, 345, 0, Math.min(byteLen(prefixStr), 155))
	header.write('0000644\0', 100, 'ascii')
	header.write('0000000\0', 108, 'ascii')
	header.write('0000000\0', 116, 'ascii')
	if (!Number.isSafeInteger(size) || size < 0 || size > 0x1ffffffff) throw new Error(`备份文件太大，无法写入 tar 归档：${name}`)
	header.write(`${size.toString(8).padStart(11, '0')}\0`, 124, 'ascii')
	const mtime = Math.max(0, Math.floor((Number(mtimeMs) || Date.now()) / 1000))
	header.write(`${mtime.toString(8).padStart(11, '0')}\0`, 136, 'ascii')
	header.fill(0x20, 148, 156)
	header[156] = 0x30 // '0' 普通文件
	header.write('ustar\0', 257, 'ascii')
	header.write('00', 263, 'ascii')
	let sum = 0
	for (let i = 0; i < 512; i += 1) sum += header[i]
	header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii')
	return header
}

function parseTarOctal(buf, offset, length) {
	const raw = buf.subarray(offset, offset + length).toString('ascii').replace(/\0.*$/, '').trim()
	if (raw === '') return 0
	if (!/^[0-7]+$/.test(raw)) throw new Error('tar 头部数字字段损坏')
	return parseInt(raw, 8)
}

function safeArchivePath(name) {
	if (typeof name !== 'string' || name.trim() === '') throw new Error('tar 归档里有空路径')
	const text = name.replace(/\\/g, '/')
	if (text.startsWith('/') || /^[a-zA-Z]:/.test(text) || isAbsolute(text)) throw new Error(`tar 归档里有绝对路径：${name}`)
	const parts = text.split('/').filter((p) => p !== '' && p !== '.')
	if (parts.length === 0) throw new Error(`tar 归档里有无效路径：${name}`)
	if (parts.includes('..')) throw new Error(`tar 归档里有越界路径：${name}`)
	const rel = parts.join('/')
	if (rel === BACKUPS_MANIFEST_NAME || rel === BACKUPS_README_NAME || rel === BACKUPS_SCRIPT_NAME) return rel
	if (!rel.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) throw new Error(`tar 归档里有不允许的路径：${rel}`)
	return rel
}

const BACKUPS_README = [
	'# 备份归档 · 还原说明',
	'',
	'这个 tar.gz 里是打包时最新的若干份 rofm 原始会话日志备份（`备份/<runId>/...`），',
	'以及逐文件清单与 sha256（`备份清单.json`）。压缩只做了一次（gzip），外层 zip 对它使用 store。',
	'',
	'## 还原',
	'',
	'1. 把本归档解到一个临时目录（Windows 10+ 自带 tar，或 7-Zip）：',
	'   `tar -xzf 原始日志备份-*.tar.gz -C <临时目录>`',
	'2. 校验并复制进新家的 `备份/`（只依赖 Node 内置模块）：',
	'   `node restore-backups.mjs --dest <新家根目录>`',
	'   只校验不复制：`node restore-backups.mjs --verify-only`',
	'3. 校验通过后，每个文件会复制到 `<新家根目录>/备份/<runId>/<相对路径>`；',
	'   任意一份大小或 sha256 对不上，脚本都会报错退出，不会悄悄写入坏文件。',
	'',
	'## 说明',
	'',
	'- 归档只包含打包时最新的备份（默认 15 份）。更旧的备份没有进包。',
	'- take 只是把备份复制进归档，旧屋那份仍在；destroy 选择要到确认交付后才删旧屋那一份（旧备份仍按最近 15 份裁剪）。',
	'- 手动解压外层 zip 后，如果只用 checkin 界面入住（包 ≤9 MB），入住流程会自动校验并还原归档；',
	'  大包请按上面步骤手动解压 + 运行本脚本。',
	'',
].join('\n')

const BACKUPS_SCRIPT = `#!/usr/bin/env node
// 《如我所书》备份归档还原脚本：只依赖 Node 内置模块。
// 用法：node restore-backups.mjs --dest <新家根目录> [--verify-only]
// 本脚本与 备份清单.json、备份/ 在同一目录（即归档解压后的目录）。
import { createHash } from 'node:crypto'
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const only = argv.includes('--verify-only')
const at = argv.indexOf('--dest')
const destArg = at >= 0 ? String(argv[at + 1] ?? '').trim() : ''
if (!only && destArg === '') {
	console.error('用法：node restore-backups.mjs --dest <新家根目录> [--verify-only]')
	process.exit(2)
}
const dest = destArg === '' ? '' : resolve(destArg)

function sha256File(file) {
	return new Promise((resolvePromise, reject) => {
		const hash = createHash('sha256')
		const stream = createReadStream(file)
		stream.on('error', reject)
		stream.on('data', (chunk) => hash.update(chunk))
		stream.on('end', () => resolvePromise(hash.digest('hex')))
	})
}

function walk(dir, root, out = []) {
	let entries
	try {
		entries = readdirSync(dir, { withFileTypes: true })
	} catch {
		return out
	}
	for (const entry of entries) {
		const abs = join(dir, entry.name)
		if (entry.isSymbolicLink()) continue
		if (entry.isDirectory()) walk(abs, root, out)
		else if (entry.isFile()) out.push(relative(root, abs).split(sep).join('/'))
	}
	return out
}

const manifestPath = join(here, '备份清单.json')
if (!existsSync(manifestPath)) {
	console.error('找不到 备份清单.json：请把归档完整解压后再运行本脚本')
	process.exit(1)
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const files = Array.isArray(manifest.files) ? manifest.files : []
const expected = new Map(files.map((f) => [String(f.path), f]))
const staged = walk(join(here, '备份'), join(here, '备份'))
const stagedSet = new Set(staged.map((rel) => '备份/' + rel))
let bad = 0
for (const file of files) {
	const rel = String(file.path ?? '')
	if (!rel.startsWith('备份/') || rel.split('/').includes('..')) {
		console.error('清单里有非法路径：' + rel)
		bad += 1
		continue
	}
	const stage = join(here, ...rel.split('/'))
	if (!existsSync(stage) || !statSync(stage).isFile()) {
		console.error('缺少文件：' + rel)
		bad += 1
		continue
	}
	const size = statSync(stage).size
	if (size !== Number(file.bytes)) {
		console.error('大小不符：' + rel + '（' + size + ' ≠ ' + file.bytes + '）')
		bad += 1
		continue
	}
	const hash = await sha256File(stage)
	if (hash !== file.sha256) {
		console.error('sha256 不符：' + rel)
		bad += 1
		continue
	}
}
for (const rel of stagedSet) {
	if (!expected.has(rel)) {
		console.error('归档里有清单之外的文件：' + rel)
		bad += 1
	}
}
if (bad > 0) {
	console.error('校验失败：' + bad + ' 处问题；没有复制任何文件。')
	process.exit(1)
}
let copied = 0
if (!only) {
	for (const file of files) {
		const rel = String(file.path)
		const parts = rel.split('/')
		const target = resolve(dest, ...parts)
		const back = relative(dest, target)
		if (back === '' || back.startsWith('..') || isAbsolute(back)) {
			console.error('目标路径越界：' + rel)
			process.exit(1)
		}
		mkdirSync(dirname(target), { recursive: true })
		copyFileSync(join(here, ...parts), target)
		const hash = await sha256File(target)
		if (hash !== file.sha256) {
			console.error('复制后校验失败：' + rel)
			process.exit(1)
		}
		copied += 1
	}
}
const runs = Array.isArray(manifest.runs) ? manifest.runs : []
console.log(
	(only ? '校验通过' : '还原完成') +
		'：' + runs.length + ' 份备份、' + files.length + ' 个文件、' +
		files.reduce((n, f) => n + Number(f.bytes || 0), 0) + ' 字节' +
		(only ? '' : '；已复制到 ' + dest + '（' + copied + ' 个文件）'),
)
`

function archiveStamp(now) {
	return new Date(now).toISOString().replace(/[-:T]/g, '').slice(0, 14)
}

/** 归档在 `备份/` 里的文件名（带时间戳，避免与旧的归档重名）。 */
export function backupsArchiveName(now = Date.now()) {
	return `原始日志备份-${archiveStamp(now)}.tar.gz`
}

/**
 * 把选定的备份 runs 写成单次 gzip 压缩的 tar（落盘、同步、不把原始日志整份读进内存）。
 *
 * 说明：gzip 的 deflate 流由若干「同步 flush」的块拼成（每块 4 MB 原文，独立
 * deflateRawSync 后首尾相接；块边界用 Z_SYNC_FLUSH，最后以 Z_FINISH 的空块收尾），
 * 标准 gzip 解压器（zlib.createGunzip / gunzip / gzip / 7-Zip）都能还原，内存峰值
 * 只有一个 4 MB 块 + 压缩输出。这样 createHousePackage 可以保持同步（旧调用方与
 * move-export 不用改成异步），同时摆脱旧 createZip 的 256 MB 总上限与整份读入。
 *
 * @param {{ paths: any, runs: { runId: string, dir: string }[], file: string, now?: number, keepRuns?: number }} input
 */
export function createBackupsArchiveFile({ paths, runs, file, now = Date.now(), keepRuns = DEFAULT_BACKUP_KEEP }) {
	ensureDir(dirname(file))
	const runIds = runs.map((r) => r.runId)
	const files = []
	for (const run of runs) {
		const absFiles = walkFilesNoSymlink(run.dir).map((abs) => ({ abs, rel: toPosix(relative(run.dir, abs)) }))
		absFiles.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
		for (const f of absFiles) {
			let size = 0
			let mtimeMs = now
			try {
				const st = statSync(f.abs)
				size = st.size
				mtimeMs = st.mtimeMs
			} catch {
				continue
			}
			files.push({
				abs: f.abs,
				path: `${BACKUPS_ARCHIVE_DIR}/${run.runId}/${f.rel}`,
				runId: run.runId,
				bytes: size,
				mtimeMs,
				sha256: sha256FileSync(f.abs),
			})
		}
	}
	const rawBytes = files.reduce((n, f) => n + f.bytes, 0)
	const manifest = {
		format: BACKUPS_ARCHIVE_FORMAT,
		version: BACKUPS_ARCHIVE_VERSION,
		createdAt: isoTime(now),
		keepRuns,
		runs: runIds,
		runCount: runIds.length,
		fileCount: files.length,
		bytes: rawBytes,
		files: files.map((f) => ({ path: f.path, runId: f.runId, bytes: f.bytes, sha256: f.sha256 })),
	}
	const manifestBuf = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
	const readmeBuf = Buffer.from(BACKUPS_README, 'utf8')
	const scriptBuf = Buffer.from(BACKUPS_SCRIPT, 'utf8')
	const entries = [
		{ name: BACKUPS_MANIFEST_NAME, data: manifestBuf, mtimeMs: now },
		{ name: BACKUPS_README_NAME, data: readmeBuf, mtimeMs: now },
		{ name: BACKUPS_SCRIPT_NAME, data: scriptBuf, mtimeMs: now },
		...files.map((f) => ({ name: f.path, file: f.abs, bytes: f.bytes, mtimeMs: f.mtimeMs })),
	]
	const fd = openSync(file, 'w', 0o600)
	let crc = 0xffffffff
	let total = 0
	let pending = Buffer.alloc(0)
	const FLUSH_SIZE = 4 * CHUNK
	const deflateOut = (raw, final) => {
		const compressed = deflateRawSync(raw, { level: 6, finishFlush: final ? zlibConstants.Z_FINISH : zlibConstants.Z_SYNC_FLUSH })
		writeAllSync(fd, compressed)
	}
	const emit = (raw) => {
		for (let i = 0; i < raw.length; i += 1) crc = CRC_TABLE[(crc ^ raw[i]) & 0xff] ^ (crc >>> 8)
		total += raw.length
		pending = pending.length === 0 ? raw : Buffer.concat([pending, raw])
		while (pending.length >= FLUSH_SIZE) {
			deflateOut(pending.subarray(0, FLUSH_SIZE), false)
			pending = Buffer.from(pending.subarray(FLUSH_SIZE))
		}
	}
	try {
		// gzip 头：无文件名、无注释、mtime=0，OS=Unix。
		writeAllSync(fd, Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0, 0, 0, 0, 0x00, 0x03]))
		for (const entry of entries) {
			if (entry.data) {
				emit(tarHeader(entry.name, entry.data.length, entry.mtimeMs))
				emit(entry.data)
				const pad = (512 - (entry.data.length % 512)) % 512
				if (pad > 0) emit(Buffer.alloc(pad))
				continue
			}
			const size = entry.bytes
			emit(tarHeader(entry.name, size, entry.mtimeMs))
			const src = openSync(entry.file, 'r')
			try {
				const buf = Buffer.allocUnsafe(Math.min(4 * CHUNK, Math.max(1, size)))
				let left = size
				while (left > 0) {
					const max = Math.min(buf.length, left)
					const n = readSync(src, buf, 0, max, null)
					if (n <= 0) throw new Error(`读取备份文件失败（提前结束）：${entry.name}`)
					emit(buf.subarray(0, n))
					left -= n
				}
			} finally {
				closeSync(src)
			}
			const pad = (512 - (size % 512)) % 512
			if (pad > 0) emit(Buffer.alloc(pad))
		}
		emit(Buffer.alloc(1024))
		// 独立的 deflate 流按 Z_SYNC_FLUSH 收尾后可以首尾相接；最后一块用 Z_FINISH。
		deflateOut(pending, true)
		pending = Buffer.alloc(0)
		const trailer = Buffer.alloc(8)
		trailer.writeUInt32LE((crc ^ 0xffffffff) >>> 0, 0)
		trailer.writeUInt32LE(total >>> 0, 4)
		writeAllSync(fd, trailer)
	} finally {
		closeSync(fd)
	}
	const st = statSync(file)
	const sha256 = sha256FileSync(file)
	return { file, bytes: st.size, sha256, manifest, runCount: runIds.length, fileCount: files.length, rawBytes }
}

class ByteReader {
	constructor(stream) {
		this.iterator = stream[Symbol.asyncIterator]()
		this.buffer = Buffer.alloc(0)
		this.done = false
	}

	async ensure(n) {
		while (this.buffer.length < n && !this.done) {
			const next = await this.iterator.next()
			if (next.done) {
				this.done = true
				break
			}
			const chunk = Buffer.isBuffer(next.value) ? next.value : Buffer.from(next.value)
			if (chunk.length === 0) continue
			this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk])
		}
		return this.buffer.length >= n
	}

	async read(n) {
		if (n === 0) return Buffer.alloc(0)
		if (!(await this.ensure(n))) return null
		const out = this.buffer.subarray(0, n)
		this.buffer = this.buffer.subarray(n)
		return out
	}
}

function archiveSource(source) {
	if (Buffer.isBuffer(source)) {
		const gunzip = createGunzip()
		Readable.from([source]).pipe(gunzip)
		return gunzip
	}
	if (typeof source === 'string' && source !== '') {
		const gunzip = createGunzip()
		const src = createReadStream(source)
		src.on('error', (e) => gunzip.destroy(e))
		src.pipe(gunzip)
		return gunzip
	}
	throw new Error('没有提供备份归档')
}

function assertNoSymlinkPath(root, rel) {
	const parts = rel.split('/')
	let current = root
	for (const part of parts) {
		current = join(current, part)
		if (!existsSync(current)) continue
		let st
		try {
			st = lstatSync(current)
		} catch {
			continue
		}
		if (st.isSymbolicLink()) throw new Error(`还原路径上有符号链接，拒绝写入：${rel}`)
	}
}

/**
 * 扫描归档：校验 tar 结构与 gzip 流，按条目流式算 sha256；可选把条目写到目录（只用于测试/手动解压）。
 * 不把大文件读进内存；只缓存 备份清单.json。
 * @param {string | Buffer} source
 * @param {{ writeRoot?: string | null, onlyBackups?: boolean }} [options]
 */
export async function scanBackupsArchive(source, { writeRoot = null, onlyBackups = false } = {}) {
	const stream = archiveSource(source)
	const reader = new ByteReader(stream)
	const entries = []
	let manifestData = null
	let sawEnd = false
	for (;;) {
		const header = await reader.read(512)
		if (header === null) {
			if (entries.length === 0) throw new Error('备份归档是空的或不是合法的 tar.gz')
			throw new Error('备份归档不完整（缺少 tar 结束块）')
		}
		if (header.every((b) => b === 0)) {
			sawEnd = true
			break
		}
		let sum = 0
		for (let i = 0; i < 512; i += 1) sum += i >= 148 && i < 156 ? 0x20 : header[i]
		const stored = parseTarOctal(header, 148, 8)
		if (sum !== stored) throw new Error('备份归档的 tar 头部校验失败')
		const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '')
		const rawPrefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '')
		const name = safeArchivePath(rawPrefix ? `${rawPrefix}/${rawName}` : rawName)
		const size = parseTarOctal(header, 124, 12)
		const typeFlag = header[156]
		if (typeFlag !== 0 && typeFlag !== 0x30) throw new Error(`备份归档里有不支持的条目类型：${name}`)
		if (size > 0x1ffffffff) throw new Error(`备份归档条目太大：${name}`)
		if (entries.some((e) => e.name === name)) throw new Error(`备份归档里有重复路径：${name}`)
		const hash = createHash('sha256')
		let remaining = size
		let written = null
		let writeTmp = null
		const shouldWrite = Boolean(writeRoot) && (!onlyBackups || name.startsWith(`${BACKUPS_ARCHIVE_DIR}/`))
		if (shouldWrite) {
			const abs = join(writeRoot, ...name.split('/'))
			if (!abs.startsWith(resolve(writeRoot) + sep)) throw new Error(`备份归档路径越界：${name}`)
			assertNoSymlinkPath(writeRoot, name)
			ensureDir(dirname(abs))
			writeTmp = `${abs}.tmp-restore-${process.pid}-${Math.random().toString(16).slice(2, 8)}`
			written = openSync(writeTmp, 'wx', 0o600)
		}
		try {
			while (remaining > 0) {
				const want = Math.min(CHUNK, remaining)
				const chunk = await reader.read(want)
				if (chunk === null) throw new Error(`备份归档条目提前结束：${name}`)
				hash.update(chunk)
				if (written !== null) {
					let off = 0
					while (off < chunk.length) {
						const n = writeSync(written, chunk, off, chunk.length - off)
						if (n <= 0) throw new Error(`写入还原文件失败：${name}`)
						off += n
					}
				}
				if (name === BACKUPS_MANIFEST_NAME) {
					if ((manifestData?.length ?? 0) + chunk.length > MAX_MANIFEST_BYTES) throw new Error('备份清单.json 太大')
					manifestData = manifestData ? Buffer.concat([manifestData, chunk]) : Buffer.from(chunk)
				}
				remaining -= chunk.length
			}
			const pad = (512 - (size % 512)) % 512
			if (pad > 0) {
				const padding = await reader.read(pad)
				if (padding === null) throw new Error(`备份归档条目不完整：${name}`)
			}
		} finally {
			if (written !== null) {
				closeSync(written)
				if (writeTmp) {
					const abs = join(writeRoot, ...name.split('/'))
					try {
						renameSync(writeTmp, abs)
					} catch {
						try {
							rmSync(writeTmp, { force: true })
						} catch {
							// 忽略
						}
						throw new Error(`写入还原文件失败：${name}`)
					}
				}
			}
		}
		entries.push({ name, size, sha256: hash.digest('hex') })
	}
	if (!sawEnd) throw new Error('备份归档不完整（缺少 tar 结束块）')
	if (manifestData === null) throw new Error('备份归档里没有 备份清单.json')
	let manifest
	try {
		manifest = JSON.parse(manifestData.toString('utf8'))
	} catch {
		throw new Error('备份清单.json 不是合法 JSON')
	}
	return { entries, manifest }
}

/** 校验归档里的所有文件（数量、大小、sha256、无清单外文件）。失败抛错。 */
export async function verifyBackupsArchive(source) {
	const { entries, manifest } = await scanBackupsArchive(source)
	if (manifest?.format !== BACKUPS_ARCHIVE_FORMAT) throw new Error('备份归档格式不对')
	if (manifest.version !== BACKUPS_ARCHIVE_VERSION) throw new Error(`备份归档版本不支持：${String(manifest.version)}`)
	if (!Array.isArray(manifest.files)) throw new Error('备份清单里没有文件列表')
	const listed = new Map()
	for (const f of manifest.files) {
		const rel = safeArchivePath(f?.path)
		if (!rel.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) throw new Error(`备份清单里有不允许的路径：${rel}`)
		if (listed.has(rel)) throw new Error(`备份清单里有重复路径：${rel}`)
		listed.set(rel, f)
	}
	const control = new Set([BACKUPS_MANIFEST_NAME, BACKUPS_README_NAME, BACKUPS_SCRIPT_NAME])
	const files = new Map()
	for (const e of entries) {
		if (control.has(e.name)) continue
		if (!e.name.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) throw new Error(`备份归档里有不允许的路径：${e.name}`)
		files.set(e.name, e)
	}
	for (const [rel, f] of listed) {
		const e = files.get(rel)
		if (!e) throw new Error(`备份归档缺少文件：${rel}`)
		if (e.size !== Number(f.bytes)) throw new Error(`备份归档文件大小不符：${rel}`)
		if (e.sha256 !== f.sha256) throw new Error(`备份归档文件校验失败：${rel}`)
	}
	for (const name of files.keys()) {
		if (!listed.has(name)) throw new Error(`备份归档里有清单之外的文件：${name}`)
	}
	const runs = [...new Set([...listed.keys()].map((p) => p.split('/')[1]))]
	const declaredRuns = Array.isArray(manifest.runs) ? manifest.runs : runs
	if (declaredRuns.length !== manifest.runCount || [...declaredRuns].sort().join('\u0000') !== [...runs].sort().join('\u0000')) {
		throw new Error('备份归档的 run 列表与清单不一致')
	}
	if (entries.length !== listed.size + control.size) throw new Error('备份归档的控制文件不完整')
	const rawBytes = [...listed.values()].reduce((n, f) => n + Number(f.bytes || 0), 0)
	if (manifest.bytes !== undefined && Number(manifest.bytes) !== rawBytes) throw new Error('备份归档的字节总数与清单不一致')
	let archiveBytes = 0
	let archiveSha256 = ''
	if (typeof source === 'string') {
		archiveBytes = statSync(source).size
		archiveSha256 = await sha256File(source)
	} else if (Buffer.isBuffer(source)) {
		archiveBytes = source.length
		archiveSha256 = sha256Buffer(source)
	}
	return {
		ok: true,
		manifest,
		runs: declaredRuns,
		runCount: declaredRuns.length,
		fileCount: listed.size,
		rawBytes,
		archiveBytes,
		archiveSha256,
	}
}

/**
 * 校验归档并还原到 `<destRoot>/备份/<runId>/...`；只写 `备份/` 下的文件（控制文件不落进新家）。
 * 先完整校验一遍，再解压并在写入时再次逐文件核对 sha256。
 */
export async function restoreBackupsArchive(source, destRoot) {
	const verified = await verifyBackupsArchive(source)
	const base = resolve(destRoot)
	ensureDir(join(base, BACKUPS_ARCHIVE_DIR))
	const scanned = await scanBackupsArchive(source, { writeRoot: base, onlyBackups: true })
	const map = new Map(scanned.entries.map((e) => [e.name, e]))
	for (const f of verified.manifest.files) {
		const e = map.get(f.path)
		if (!e || e.sha256 !== f.sha256) throw new Error(`还原后校验失败：${f.path}`)
	}
	return {
		...verified,
		destRoot: base,
		restoredAt: isoTime(Date.now()),
	}
}

/**
 * 把整个归档（含控制文件）解到指定目录：用于测试独立还原脚本，或管理员手动解压后校验。
 */
export async function extractBackupsArchive(source, destDir) {
	ensureDir(destDir)
	await scanBackupsArchive(source, { writeRoot: destDir })
	return { destDir: resolve(destDir) }
}

/**
 * 读取归档里的还原脚本/说明/清单（给测试或界面展示用）。
 */
export async function readBackupsArchiveControl(source) {
	const { entries, manifest } = await scanBackupsArchive(source)
	const control = new Map(entries.filter((e) => !e.name.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)).map((e) => [e.name, e]))
	return { manifest, entries, control }
}
