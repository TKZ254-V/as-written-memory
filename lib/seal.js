/**
 * 封存原屋：把旧屋在插件侧锁成只读。
 *
 * 两种封存：
 *   - 可逆封存（手动「封存原屋」）：`运行/seal.json` 里 sealed=true、retired=false；随时可解除。
 *   - 退房交付后的永久封存（retired / irreversible）：确认行李包交付后由 checkout 写入；
 *     不可解除，unseal 直接拒绝并说明原因。
 *
 * 状态只存在 `<root>/运行/seal.json`，不随整屋包 / 退房包搬去新家。
 * 这是插件层的逻辑只读：界面写入方法、智能体的写类工具、后台定时器与 rofm
 * 都以这里为唯一开关；不修改宿主文件夹权限，也不阻止用户在系统里手动改文件。
 * @module
 */
import { rmSync } from 'node:fs'
import { withRootLock } from './lock.js'
import { readJson, writeJson } from './util.js'

export const SEAL_VERSION = 2
export const SEAL_NOTE_MAX = 200

/** 封存状态文件的路径（兼容未带 seal 字段的旧 paths）。 */
export function sealFile(paths) {
	return paths.seal ?? `${paths.runDir}/seal.json`
}

function emptySeal() {
	return {
		sealed: false,
		at: null,
		note: '',
		sealedBy: null,
		retired: false,
		irreversible: false,
		retiredAt: null,
		retiredBy: null,
		retiredReason: '',
		checkoutId: null,
	}
}

function normalize(raw) {
	if (!raw || typeof raw !== 'object' || raw.sealed !== true) return emptySeal()
	const at = typeof raw.sealedAt === 'string' && raw.sealedAt !== '' ? raw.sealedAt : null
	const note = typeof raw.note === 'string' ? raw.note : ''
	const retired = raw.retired === true || raw.irreversible === true
	return {
		sealed: true,
		at,
		note,
		sealedBy: typeof raw.sealedBy === 'string' ? raw.sealedBy : null,
		retired,
		irreversible: retired,
		retiredAt: retired ? (typeof raw.retiredAt === 'string' && raw.retiredAt !== '' ? raw.retiredAt : at) : null,
		retiredBy: retired && typeof raw.retiredBy === 'string' ? raw.retiredBy : null,
		retiredReason: retired && typeof raw.retiredReason === 'string' ? raw.retiredReason : '',
		checkoutId: retired && typeof raw.checkoutId === 'string' ? raw.checkoutId : null,
	}
}

/** 读取当前封存状态；没有封存过或文件损坏都按未封存处理。 */
export function loadSeal(paths) {
	return normalize(readJson(sealFile(paths), undefined))
}

export function isSealed(paths) {
	return loadSeal(paths).sealed
}

/** 是不是退房交付后的永久封存（不可逆）。 */
export function isRetired(paths) {
	return loadSeal(paths).retired
}

/** 封存这一条对外展示的错误文案。 */
export function sealError(action = '这个操作') {
	return `这个家封存着（只读），${action}暂时不可用。想恢复的话，请先到「运行 → 搬家 → 封存原屋」解除封存。`
}

/** 永久封存（retired）的拒绝文案：不是「去解除封存」，而是明确不可逆。 */
export function retiredError(action = '这个操作') {
	return `这个家已经随退房永久封存（不可逆），${action}不可用。行李包已交付，旧屋保持只读；如需继续使用这个家，请把行李包入住到新家。`
}

/** 已封存就抛错；写入口统一调用。retired 与可逆封存用不同文案。 */
export function assertNotSealed(paths, action = '这个操作') {
	const seal = loadSeal(paths)
	if (!seal.sealed) return
	if (seal.retired) throw new Error(retiredError(action))
	throw new Error(sealError(action))
}

/**
 * 封存这个家（可逆）。重复调用是幂等的；返回最新状态与是否发生了变化。
 * 已经永久封存（retired）时不会被降级成可逆封存。
 */
export function sealHome(paths, { note, now = Date.now(), by = 'admin' } = {}) {
	return withRootLock(paths.root, () => {
		const current = loadSeal(paths)
		if (current.sealed) return { ...current, changed: false }
		const at = new Date(now).toISOString()
		const cleanNote = typeof note === 'string' ? note.trim().slice(0, SEAL_NOTE_MAX) : ''
		writeJson(sealFile(paths), {
			version: SEAL_VERSION,
			sealed: true,
			sealedAt: at,
			sealedBy: by === 'ai' ? 'ai' : 'admin',
			note: cleanNote,
			retired: false,
			irreversible: false,
		})
		return { ...loadSeal(paths), changed: true }
	})
}

/**
 * 退房确认交付后的永久封存：sealed=true、retired=true、irreversible=true。
 * 不可逆，不会覆盖已有的 retired 记录；重复调用幂等。
 * @param {any} paths
 * @param {{ now?: number, requestId?: string, note?: string }} [options]
 */
export function retireHome(paths, { now = Date.now(), requestId = '', note = '' } = {}) {
	return withRootLock(paths.root, () => {
		const current = loadSeal(paths)
		if (current.retired) return { ...current, changed: false }
		const at = new Date(now).toISOString()
		const cleanNote = (typeof note === 'string' && note.trim() !== '' ? note.trim() : current.note || '退房确认交付，原屋永久封存').slice(0, SEAL_NOTE_MAX)
		writeJson(sealFile(paths), {
			version: SEAL_VERSION,
			sealed: true,
			sealedAt: current.at ?? at,
			sealedBy: current.sealedBy ?? 'admin',
			note: cleanNote,
			retired: true,
			irreversible: true,
			retiredAt: at,
			retiredBy: 'house-checkout',
			retiredReason: '退房行李包已确认交付',
			checkoutId: typeof requestId === 'string' && requestId !== '' ? requestId : null,
		})
		return { ...loadSeal(paths), changed: true }
	})
}

/**
 * 解除封存。本来就没封存也返回成功（changed=false）。
 * 永久封存（retired）拒绝解除，并明确说明不可逆。
 */
export function unsealHome(paths, { now = Date.now() } = {}) {
	return withRootLock(paths.root, () => {
		const current = loadSeal(paths)
		if (!current.sealed) return { ...emptySeal(), changed: false }
		if (current.retired) {
			throw new Error('这个家已经随退房永久封存（不可逆），不能解除封存；原屋保持只读，行李包已交付。')
		}
		try {
			rmSync(sealFile(paths), { force: true })
		} catch (e) {
			throw new Error(`解除封存失败：${String(e?.message ?? e)}`)
		}
		return { ...emptySeal(), unsealedAt: new Date(now).toISOString(), changed: true }
	})
}
