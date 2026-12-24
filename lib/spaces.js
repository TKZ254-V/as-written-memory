/**
 * 三个私人空间：百宝箱 / 住处 / 黑盒。
 *
 *   - 百宝箱：智能体的私人文件（写的书、画的画、草稿纸）；
 *   - 住处：智能体的家，可以自己命名、布置摆放喜欢的文件/图片；
 *   - 黑盒：只有智能体能看，管理员日常的界面与接口不开放查看；
 *     唯一例外是双方同意的退房行李包，三间私人空间随包原样转运、不拆看。
 *
 * 这里只做存储与元数据：目录、文件列表、读写、住处的名字。
 * 谁能看、谁要同意，在 lib/diary-guard.js（声明与同意）与 lib/hooks.js（智能体侧审计）里。
 * @module
 */
import { existsSync, lstatSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { withRootLock } from './lock.js'
import { isUnder, spaceDirs } from './paths.js'
import { ensureDir, readJson, readTextCapped, readTextIfExists, realPathOf, sha256, writeFileAtomic, writeJson } from './util.js'

/** 空间表：id → 中文名与说明。 */
export const SPACES = Object.freeze([
	{ id: 'treasure', title: '百宝箱', hint: '智能体的私人文件：写的书、画的画、草稿纸。看之前先跟它说一声，它同意才放行。' },
	{ id: 'home', title: '住处', hint: '智能体的家：可以自己命名、布置摆放喜欢的文件/图片。进去之前先跟它说一声，它同意才放行。' },
	{ id: 'blackbox', title: '黑盒', hint: '只有智能体能看：日常界面与接口永不向管理员开放；退房行李包原样转运是唯一例外。文件明文存在本机磁盘上，靠设备加密与彼此约定保密。' },
])

export const SPACE_IDS = Object.freeze(SPACES.map((s) => s.id))

/** id 的中文名；未知 id 抛错。 */
export function spaceTitle(id) {
	const hit = SPACES.find((s) => s.id === id)
	if (!hit) throw new Error(`未知空间：${String(id)}（只能是 ${SPACE_IDS.join(' / ')}）`)
	return hit.title
}

function requireId(id) {
	if (!SPACE_IDS.includes(id)) throw new Error(`未知空间：${String(id)}（只能是 ${SPACE_IDS.join(' / ')}）`)
	return id
}

/** 某个空间的目录。 */
export function spaceDir(paths, id) {
	return spaceDirs(paths)[requireId(id)]
}

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.ico', '.avif'])

/** 图片预览上限（字节）：超过就只给元数据，不把整张图塞进 JSON。 */
const PREVIEW_LIMIT = 1536 * 1024

const MIME_BY_EXT = {
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.gif': 'image/gif',
	'.webp': 'image/webp',
	'.bmp': 'image/bmp',
	'.svg': 'image/svg+xml',
	'.ico': 'image/x-icon',
	'.avif': 'image/avif',
}

function kindOfName(name) {
	const ext = extname(name).toLowerCase()
	if (IMAGE_EXTS.has(ext)) return 'image'
	return 'file'
}

function isBinary(text) {
	return typeof text !== 'string' || text.includes('\u0000')
}

/** 系统自己的隐藏文件：不出现在列表里。 */
const SYSTEM_HIDDEN = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini'])

/**
 * 列出一个目录里的文件（最多三层，按路径排序）。私人空间与公共房间共用这一份逻辑。
 * `ignoreTopLevel` 只忽略指定给系统用的顶层文件（例如门牌），不会藏用户自己的点文件。
 *
 * @param {string} dir 要列出的目录。
 * @param {{ ignoreTopLevel?: Iterable<string> }} [options]
 * @returns {{ name: string, rel: string, bytes: number, mtime: string, kind: string }[]}
 */
export function listFilesInDir(dir, { ignoreTopLevel = [] } = {}) {
	const out = []
	if (!existsSync(dir)) return out
	const ignored = new Set(ignoreTopLevel)
	const walk = (current, depth) => {
		let names
		try {
			names = readdirSync(current)
		} catch {
			return
		}
		for (const name of names.sort()) {
			if (depth === 0 && ignored.has(name)) continue
			// 只跳过系统隐藏文件；智能体自己写的点文件（.草稿.md 之类）要看得见
			if (name.startsWith('.')) {
				if (SYSTEM_HIDDEN.has(name) || name === '.git' || name === '.svn' || name === '.hg') continue
			}
			const full = join(current, name)
			let st
			try {
				st = lstatSync(full)
			} catch {
				continue
			}
			// 符号链接：只有真实路径仍在本空间目录内才列出来（否则外面目录里的文件会被列出名字/大小）
			if (st.isSymbolicLink()) {
				const real = realPathOf(full)
				const realDir = realPathOf(dir)
				if (real === realDir || !isUnder(realDir, real)) continue
				try {
					st = statSync(real)
				} catch {
					continue
				}
				if (st.isDirectory()) {
					if (depth < 3) walk(full, depth + 1)
					continue
				}
				if (!st.isFile()) continue
				out.push({
					name,
					rel: full.slice(dir.length + 1).split('\\').join('/'),
					bytes: st.size,
					mtime: new Date(st.mtimeMs).toISOString(),
					kind: kindOfName(name),
				})
				continue
			}
			if (st.isDirectory()) {
				if (depth < 3) walk(full, depth + 1)
				continue
			}
			if (!st.isFile()) continue
			out.push({
				name,
				rel: full.slice(dir.length + 1).split('\\').join('/'),
				bytes: st.size,
				mtime: new Date(st.mtimeMs).toISOString(),
				kind: kindOfName(name),
			})
		}
	}
	walk(dir, 0)
	return out.sort((a, b) => a.rel.localeCompare(b.rel))
}

/**
 * 列出一个空间里的文件（最多三层，按路径排序）。
 *
 * @param {object} paths 路径表。
 * @param {string} id 空间 id。
 * @returns {{ name: string, rel: string, bytes: number, mtime: string, kind: string }[]}
 */
export function listSpaceFiles(paths, id) {
	return listFilesInDir(spaceDir(paths, id))
}

/** 把一个文件定位到某空间内；越界或不存在返回 undefined。 */
export function locateFileInDir(dir, rel) {
	if (typeof rel !== 'string' || rel.trim() === '') return undefined
	const clean = rel.trim().replace(/\\/g, '/').replace(/^\/+/, '')
	if (clean.includes('..')) return undefined
	const abs = join(dir, clean)
	if (!isUnder(dir, abs)) return undefined
	if (!existsSync(abs)) return undefined
	// 符号链接不能把读取带出这个空间：真实路径必须还在空间目录里。
	const real = realPathOf(abs)
	const realDir = realPathOf(dir)
	if (real !== realDir && !isUnder(realDir, real)) return undefined
	let st
	try {
		st = statSync(real)
	} catch {
		return undefined
	}
	if (!st.isFile()) return undefined
	return { abs: real, rel: clean, bytes: st.size, mtime: new Date(st.mtimeMs).toISOString(), kind: kindOfName(basename(real)) }
}

/** 把一个文件定位到某空间内；越界或不存在返回 undefined。 */
export function locateSpaceFile(paths, id, rel) {
	return locateFileInDir(spaceDir(paths, id), rel)
}

/**
 * 读目录里的一个文件。二进制（含 NUL 或图片）不给正文，只给元数据。
 *
 * @returns {{ rel: string, bytes: number, mtime: string, kind: string, binary: boolean, content?: string, truncated?: boolean, dataUrl?: string }}
 */
export function readFileInDir(dir, rel, { maxChars = 200000 } = {}) {
	const hit = locateFileInDir(dir, rel)
	if (!hit) throw new Error('文件不存在或不在此空间里')
	const meta = { rel: hit.rel, bytes: hit.bytes, mtime: hit.mtime, kind: hit.kind }
	if (hit.kind === 'image') {
		// 图片给一张预览（data URL），方便住处 / 百宝箱里摆放的画直接显示；太大就只给元数据。
		const mime = MIME_BY_EXT[extname(hit.abs).toLowerCase()] ?? 'application/octet-stream'
		if (hit.bytes <= PREVIEW_LIMIT) {
			try {
				const dataUrl = `data:${mime};base64,${readFileSync(hit.abs).toString('base64')}`
				return { ...meta, binary: true, mime, dataUrl }
			} catch {
				return { ...meta, binary: true }
			}
		}
		return { ...meta, binary: true, mime, tooLarge: true }
	}
	// N7 修复：只读开头 cap 个字符（readTextCapped 按字节限量读），不再整份读进内存后再截断，
	// 避免大文件让界面读请求内存飙升，也不会劈开代理对。
	const cap = Math.max(1, Math.min(Number(maxChars) || 200000, 2000000))
	const capped = readTextCapped(hit.abs, cap)
	if (capped === undefined || isBinary(capped.text)) return { ...meta, binary: true }
	return { ...meta, binary: false, truncated: capped.truncated, content: capped.truncated ? `${capped.text}\n〔已截断，原长 ${capped.bytes} 字节〕` : capped.text }
}

/** 读空间里的一个文件。二进制（含 NUL 或图片）不给正文，只给元数据。 */
export function readSpaceFile(paths, id, rel, options = {}) {
	return readFileInDir(spaceDir(paths, id), rel, options)
}

/**
 * 往目录里写一个文件（只能写文件，不能带目录；名字不许越界）。
 *
 * @returns {{ rel: string, bytes: number, hash: string }}
 */
export function writeFileInDir(dir, name, content, { encoding = 'text' } = {}) {
	const raw = typeof name === 'string' ? name.trim().normalize('NFC') : ''
	if (raw === '') throw new Error('name 不能为空')
	if (raw.includes('/') || raw.includes('\\')) throw new Error('name 只能是文件名，不能带目录')
	const base = basename(raw)
	if (base === '' || base === '.' || base === '..') throw new Error('name 只能是文件名')
	// Windows 的临时文件后缀会把超长名提前挤到 MAX_PATH 之外，报成 ENOENT 而不是 ENAMETOOLONG；
	// 先按跨平台通用的单文件名 255 字节上限拦下来，给一句明确的中文提示。
	if (Buffer.byteLength(base, 'utf8') > 255) throw new Error('名字太长（文件系统上限 255 字节）')
	ensureDir(dir)
	const abs = join(dir, base)
	if (!isUnder(dir, abs)) throw new Error('名字越界了')
	// 目标已存在而且是个符号链接：不能往里写（否则会写到别处）
	let isLink = false
	try {
		isLink = lstatSync(abs).isSymbolicLink()
	} catch {
		isLink = false
	}
	if (isLink) throw new Error('这个名字是一个符号链接，不能往里写')
	const text = String(content ?? '')
	if (encoding === 'base64') {
		const cleaned = text.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')
		if (cleaned === '') throw new Error('base64 内容是空的')
		if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 !== 0) {
			throw new Error('base64 内容不合法')
		}
		const buf = Buffer.from(cleaned, 'base64')
		if (buf.length === 0) throw new Error('base64 内容是空的')
		const tmp = `${abs}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
		try {
			writeFileSync(tmp, buf)
			renameSync(tmp, abs)
		} catch (err) {
			try {
				unlinkSync(tmp)
			} catch {
				// 临时文件可能还没落盘
			}
			throw friendlyFsError(err)
		}
		// 归属指纹必须与扫描侧同一口径（都按文件文本算），否则二进制文件会被误判成「管理员侧修改」
		const hash = sha256(readTextIfExists(abs) ?? '')
		return { rel: base, abs, bytes: buf.length, hash }
	}
	try {
		writeFileAtomic(abs, text)
	} catch (err) {
		throw friendlyFsError(err)
	}
	return { rel: base, abs, bytes: Buffer.byteLength(text, 'utf8'), hash: sha256(text) }
}

/** 往空间里写一个文件（只能写文件，不能带目录；名字不许越界）。 */
export function writeSpaceFile(paths, id, name, content, options = {}) {
	return writeFileInDir(spaceDir(paths, id), name, content, options)
}

/** 删掉目录里的一个文件；仍然走同一套越界 / 符号链接检查，只删真实路径落在目录内的文件。 */
export function deleteFileInDir(dir, rel) {
	const hit = locateFileInDir(dir, rel)
	if (!hit) throw new Error('文件不存在或不在此空间里')
	try {
		unlinkSync(hit.abs)
	} catch (err) {
		throw friendlyFsError(err)
	}
	return { rel: hit.rel, bytes: hit.bytes }
}

/** 文件系统报错翻译成中文提示。 */
function friendlyFsError(err) {
	if (err?.code === 'ENAMETOOLONG') return new Error('名字太长（文件系统上限 255 字节）')
	if (err?.code === 'EINVAL' || err?.code === 'ERR_INVALID_ARG_VALUE') return new Error('名字里有非法字符')
	if (err?.code === 'EEXIST') return new Error('这个名字已经是一个目录')
	return err
}

/** 住处的名字（存在 运行/spaces.json 里）；没取过名就返回空串。 */
export function readHomeName(paths) {
	const data = readJson(paths.spacesState, undefined)
	return typeof data?.homeName === 'string' ? data.homeName : ''
}

/** 给住处取名：只能改名字，别的字段保留。 */
export function setHomeName(paths, name) {
	const raw = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : ''
	if (raw === '') throw new Error('住处的名字不能为空')
	if (raw.length > 40) throw new Error('住处的名字太长（最多 40 个字）')
	return withRootLock(paths.root, () => {
		const prev = readJson(paths.spacesState, undefined)
		writeJson(paths.spacesState, { ...(prev && typeof prev === 'object' ? prev : {}), version: 1, homeName: raw, updatedAt: new Date().toISOString() })
		return { homeName: raw }
	})
}
