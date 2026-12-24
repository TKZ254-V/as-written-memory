/**
 * 公共区域：最多三间房。管理员和智能体都能开房、改门牌、放/删东西；
 * 删掉整间房要两边都同意。
 *
 * 每间房就是 `公共区域/<门牌>/` 这一个文件夹；文件夹名就是门牌名。
 * 门牌里有一个隐藏的 `.门牌.json`，只放一段描述（以及双方还没答完的删房请求）。
 * **不写记事簿、不进档案楼 / 索引 / recall、不留版本，也不记是谁、什么时候改的。**
 * 它不是第四个私人空间：没有门、没有同意，两个人都能看，也都能改。
 * 整屋打包和退房行李包会把它一起带走（它仍是这个家的一部分）。
 *
 * 删房协议（只记这一件待办，不是历史）：
 *   - 一方先发起：`requestRoomDelete`，把自己这一方的同意写进 `.门牌.json` 的 deleteRequest；
 *   - 另一方同意：`decideRoomDelete(approve:true)` 立刻删掉文件夹；拒绝则清掉请求；
 *   - 发起的一方可以撤回；自己不能同意自己发起的删除。
 * @module
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { deleteFileInDir, listFilesInDir, readFileInDir, writeFileInDir } from './spaces.js'
import { ensureDir, isRecord, readJson, writeJson } from './util.js'

export const PUBLIC_AREA_NAME = '公共区域'
export const PUBLIC_DOOR_FILE = '.门牌.json'
export const PUBLIC_ROOM_LIMIT = 3
export const PUBLIC_ROOM_NAME_MAX = 24
export const PUBLIC_ROOM_DESC_MAX = 240
export const PUBLIC_FILE_BYTES_MAX = 8 * 1024 * 1024

export const PUBLIC_ACTORS = Object.freeze(['admin', 'agent'])

/** 公共区域根目录。 */
export function publicAreaDir(paths) {
	return paths.publicAreaDir
}

/** 把门牌名归一化并检查它能不能当文件夹名；不能则抛出一句中文原因。 */
export function normalizePublicRoomName(raw) {
	const s = String(raw ?? '')
		.normalize('NFC')
		.replace(/\s+/g, ' ')
		.trim()
	if (s === '') throw new Error('门牌名不能为空')
	if (Array.from(s).length > PUBLIC_ROOM_NAME_MAX) throw new Error(`门牌名太长（最多 ${PUBLIC_ROOM_NAME_MAX} 个字）`)
	if (/[\\/:*?"<>|\u0000-\u001f]/.test(s)) throw new Error('门牌名不能带 / \\ : * ? " < > | 这些字符')
	if (s === '.' || s === '..' || s.startsWith('.')) throw new Error('门牌名不能以句点开头')
	if (/[. ]$/.test(s)) throw new Error('门牌名不能以句点或空格结尾')
	if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(s)) throw new Error('这个门牌名是系统保留名，换一个吧')
	return s
}

/** 把房间描述归一化并检查长度；空串是允许的。 */
export function normalizePublicRoomDescription(raw) {
	const s = String(raw ?? '')
		.replace(/\r\n?/g, '\n')
		.trim()
	if (Array.from(s).length > PUBLIC_ROOM_DESC_MAX) throw new Error(`房间描述太长（最多 ${PUBLIC_ROOM_DESC_MAX} 个字）`)
	return s
}

function actorOf(by) {
	if (by !== 'admin' && by !== 'agent') throw new Error('只能由管理员或智能体发起 / 回应删房')
	return by
}

function readMeta(dir) {
	const raw = readJson(join(dir, PUBLIC_DOOR_FILE), undefined)
	const description = isRecord(raw) && typeof raw.description === 'string' ? raw.description : ''
	let deleteRequest = null
	if (isRecord(raw) && isRecord(raw.deleteRequest) && PUBLIC_ACTORS.includes(raw.deleteRequest.by)) {
		deleteRequest = {
			by: raw.deleteRequest.by,
			...(typeof raw.deleteRequest.reason === 'string' && raw.deleteRequest.reason.trim() !== ''
				? { reason: raw.deleteRequest.reason.trim().slice(0, 200) }
				: {}),
		}
	}
	return { description, deleteRequest }
}

function writeMeta(dir, meta) {
	const doc = {
		version: 1,
		description: typeof meta.description === 'string' ? meta.description : '',
		deleteRequest: meta.deleteRequest ?? null,
	}
	writeJson(join(dir, PUBLIC_DOOR_FILE), doc)
}

/** 扫描所有房间文件夹（名字、目录、门牌）。按中文排序，不依创建时间（这里不记创建时间）。 */
function scanRooms(paths) {
	const area = publicAreaDir(paths)
	if (!existsSync(area)) return []
	let entries
	try {
		entries = readdirSync(area, { withFileTypes: true })
	} catch {
		return []
	}
	const out = []
	for (const entry of entries) {
		if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name.startsWith('.')) continue
		const dir = join(area, entry.name)
		let st
		try {
			st = lstatSync(dir)
		} catch {
			continue
		}
		if (!st.isDirectory() || st.isSymbolicLink()) continue
		const meta = readMeta(dir)
		out.push({ name: entry.name, dir, description: meta.description, deleteRequest: meta.deleteRequest })
	}
	out.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
	return out
}

/** 找一间房；找不到就中文报错。只在 `scanRooms` 的结果里找，不拼接路径。 */
function findRoom(paths, room) {
	const wanted = String(room ?? '')
		.normalize('NFC')
		.trim()
	if (wanted === '') throw new Error('room 不能为空')
	const hit = scanRooms(paths).find((r) => r.name === wanted)
	if (!hit) throw new Error(`没有这间房：${wanted}`)
	return hit
}

/** 一间房对外的样子。items 不含隐藏门牌文件。 */
function roomView(room) {
	return {
		name: room.name,
		description: room.description,
		deleteRequest: room.deleteRequest,
		items: listFilesInDir(room.dir, { ignoreTopLevel: [PUBLIC_DOOR_FILE] }),
	}
}

/** 列出全部房间与上限。 */
export function publicAreaView(paths) {
	return {
		rooms: scanRooms(paths).map(roomView),
		limit: PUBLIC_ROOM_LIMIT,
		descriptionMax: PUBLIC_ROOM_DESC_MAX,
	}
}

/** 列出房间（给工具用的简版） */
export function listPublicRooms(paths) {
	return scanRooms(paths).map(roomView)
}

/** 读一间房（不含隐藏门牌）。 */
export function getPublicRoom(paths, room) {
	return roomView(findRoom(paths, room))
}

/**
 * 新开一间房：门牌名 = 新文件夹名，同时写一段描述。
 * 最多三间；空房可以留空，描述也可以留空（但门牌名要有）。
 */
export function createPublicRoom(paths, { name, description = '' } = {}) {
	const cleanName = normalizePublicRoomName(name)
	const cleanDescription = normalizePublicRoomDescription(description)
	return withRootLock(paths.root, () => {
		const rooms = scanRooms(paths)
		if (rooms.length >= PUBLIC_ROOM_LIMIT) {
			throw new Error(`最多三间房，现在已经三间了（${rooms.map((r) => '「' + r.name + '」').join('、')}）。先删掉一间，再添新的。`)
		}
		const lower = cleanName.toLocaleLowerCase()
		if (rooms.some((r) => r.name.toLocaleLowerCase() === lower)) throw new Error(`已经有一间叫「${cleanName}」的房了，换个门牌名吧`)
		ensureDir(publicAreaDir(paths))
		const dir = join(publicAreaDir(paths), cleanName)
		if (existsSync(dir)) throw new Error(`门牌「${cleanName}」已经被占用了`)
		mkdirSync(dir)
		writeMeta(dir, { description: cleanDescription, deleteRequest: null })
		return roomView({ name: cleanName, dir, description: cleanDescription, deleteRequest: null })
	})
}

/**
 * 改门牌（改名）/ 改描述；两个都可省，只改传了的那个。
 * 改名就是把文件夹改名；门牌里的东西一起跟着走，删房申请也不会丢。
 */
export function updatePublicRoom(paths, { room, name, description } = {}) {
	return withRootLock(paths.root, () => {
		const hit = findRoom(paths, room)
		let nextName = hit.name
		let nextDir = hit.dir
		let meta = readMeta(hit.dir)
		if (name !== undefined) {
			const cleanName = normalizePublicRoomName(name)
			if (cleanName !== hit.name) {
				const lower = cleanName.toLocaleLowerCase()
				const clash = scanRooms(paths).some((r) => r.name !== hit.name && r.name.toLocaleLowerCase() === lower)
				if (clash) throw new Error(`已经有一间叫「${cleanName}」的房了，换个门牌名吧`)
				const target = join(publicAreaDir(paths), cleanName)
				if (existsSync(target)) throw new Error(`门牌「${cleanName}」已经被占用了`)
				renameSync(hit.dir, target)
				nextName = cleanName
				nextDir = target
			}
		}
		if (description !== undefined) {
			meta = { ...meta, description: normalizePublicRoomDescription(description) }
			writeMeta(nextDir, meta)
		}
		return roomView({ name: nextName, dir: nextDir, description: meta.description, deleteRequest: meta.deleteRequest })
	})
}

/** 一方发起删房：把自己这一方的同意写进门牌；要等另一方同意才会真的删。 */
export function requestRoomDelete(paths, { room, by, reason = '' } = {}) {
	actorOf(by)
	return withRootLock(paths.root, () => {
		const hit = findRoom(paths, room)
		const meta = readMeta(hit.dir)
		if (meta.deleteRequest) {
			if (meta.deleteRequest.by === by) return { room: hit.name, requested: true, already: true, by }
			throw new Error('这间房已经有一份对方发起的删房申请在等回应：同意就回应同意，不同意就拒绝，不能重复申请。')
		}
		const req = { by, ...(String(reason ?? '').trim() !== '' ? { reason: String(reason).trim().slice(0, 200) } : {}) }
		writeMeta(hit.dir, { ...meta, deleteRequest: req })
		return { room: hit.name, requested: true, already: false, by, deleteRequest: req }
	})
}

/** 发起方撤回自己的删房申请。 */
export function cancelRoomDelete(paths, { room, by } = {}) {
	actorOf(by)
	return withRootLock(paths.root, () => {
		const hit = findRoom(paths, room)
		const meta = readMeta(hit.dir)
		if (!meta.deleteRequest) throw new Error('这间房现在没有待回应的删房申请')
		if (meta.deleteRequest.by !== by) throw new Error('只有提出删房的那一方可以撤回申请')
		writeMeta(hit.dir, { ...meta, deleteRequest: null })
		return { room: hit.name, cancelled: true }
	})
}

/**
 * 回应对方发起的删房申请：approve=true 才真的删掉这间房；false 是不同意，清掉申请。
 * 自己不能同意自己发起的删除（所以“双方同意”是真的两个人各点一次）。
 */
export function decideRoomDelete(paths, { room, by, approve = true } = {}) {
	actorOf(by)
	return withRootLock(paths.root, () => {
		const hit = findRoom(paths, room)
		const meta = readMeta(hit.dir)
		if (!meta.deleteRequest) throw new Error('现在没有待回应的删房申请')
		if (meta.deleteRequest.by === by) throw new Error('这间房是你这一方发起删的，要等对方同意；你也可以撤回申请。')
		if (approve !== true) {
			writeMeta(hit.dir, { ...meta, deleteRequest: null })
			return { room: hit.name, deleted: false, declined: true }
		}
		rmSync(hit.dir, { recursive: true, force: true })
		return { room: hit.name, deleted: true, declined: false }
	})
}

function assertNotDoorFile(name) {
	const clean = String(name ?? '')
		.trim()
		.normalize('NFC')
	if (clean === PUBLIC_DOOR_FILE) throw new Error('门牌文件不能当作房间里的东西来写 / 读 / 删')
	return clean
}

/** 往房间里放一个文件 / 图片（同名覆盖）。双方都可放、可改；不登记。 */
export function putRoomFile(paths, { room, name, content, encoding = 'text' } = {}) {
	const safeName = assertNotDoorFile(name)
	return withRootLock(paths.root, () => {
		const hit = findRoom(paths, room)
		const text = String(content ?? '')
		if (encoding === 'base64') {
			const cleaned = text.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')
			if (cleaned === '') throw new Error('base64 内容是空的')
			const bytes = Buffer.from(cleaned, 'base64').length
			if (bytes > PUBLIC_FILE_BYTES_MAX) throw new Error(`文件太大（上限 ${Math.round(PUBLIC_FILE_BYTES_MAX / 1024 / 1024)} MB）`)
		} else if (Buffer.byteLength(text, 'utf8') > PUBLIC_FILE_BYTES_MAX) {
			throw new Error(`文件太大（上限 ${Math.round(PUBLIC_FILE_BYTES_MAX / 1024 / 1024)} MB）`)
		}
		const result = writeFileInDir(hit.dir, safeName, text, { encoding })
		return { room: hit.name, ...result }
	})
}

/** 读房间里的一个文件；图片会给 dataUrl（过大只给元数据）。 */
export function readRoomFile(paths, { room, rel } = {}) {
	assertNotDoorFile(rel)
	const hit = findRoom(paths, room)
	if (String(rel ?? '').replace(/\\/g, '/').split('/').includes(PUBLIC_DOOR_FILE)) throw new Error('门牌文件不能当作房间里的东西来读')
	return { room: hit.name, ...readFileInDir(hit.dir, rel) }
}

/** 删掉房间里的一个文件；双方都能删，不登记。 */
export function deleteRoomFile(paths, { room, rel } = {}) {
	assertNotDoorFile(rel)
	return withRootLock(paths.root, () => {
		const hit = findRoom(paths, room)
		if (String(rel ?? '').replace(/\\/g, '/').split('/').includes(PUBLIC_DOOR_FILE)) throw new Error('门牌文件不能当作房间里的东西来删')
		const result = deleteFileInDir(hit.dir, rel)
		return { room: hit.name, ...result }
	})
}
