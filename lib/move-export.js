/**
 * 整屋快照导出（kind = 'move'）的主桌同意门槛。
 *
 * 为什么有这道门槛：整屋快照按设计包含三间私人空间——百宝箱、住处，以及只有智能体能看的**黑盒**。
 * 退房行李包（kind = 'checkout'）本来就是双方同意的；整屋快照是第二个例外：
 * 它同样会原样打包黑盒（不列清单、不预览），所以导出前要知会并征得当前主会话的同意。
 *
 * 流程：
 *   - 黑盒为空：不需要同意，管理员在界面点导出直接生成（见 ui-service.exportMove）。
 *   - 黑盒里有东西：管理员点导出 → 在这里挂起一条申请（`运行/move-export.json`，30 分钟有效）
 *     并通知主会话；主会话调 `agree_house_move`（approve=true 同意 / false 不同意）；
 *     同意后立刻打包，界面轮询 `moving()` 就能看到结果并下载。
 *
 * 状态持久化在 `<root>/运行/move-export.json`，重启不丢。
 * @module
 */
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHousePackage } from './house-package.js'
import { withRootLock } from './lock.js'
import { isRecord, readJson, writeJson } from './util.js'

export const MOVE_EXPORT_WINDOW_MS = 30 * 60 * 1000
const FILE = 'move-export.json'

export function moveExportFile(paths) {
	return join(paths.runDir, FILE)
}

/** 黑盒里的文件情况：文件数与总字节数（不含清单、不读正文）。 */
export function blackboxStats(paths) {
	let files = 0
	let bytes = 0
	const walk = (dir) => {
		let entries
		try {
			entries = readdirSync(dir, { withFileTypes: true })
		} catch {
			return
		}
		for (const entry of entries) {
			const full = join(dir, entry.name)
			if (entry.isDirectory()) walk(full)
			else if (entry.isFile()) {
				files += 1
				try {
					bytes += statSync(full).size
				} catch {
					// 读不到大小就不计
				}
			}
		}
	}
	walk(paths.blackboxDir)
	return { files, bytes }
}

function emptyState() {
	return { version: 1, request: null }
}

function normalize(value) {
	if (!isRecord(value) || !isRecord(value.request)) return emptyState()
	const r = value.request
	const status = ['pending', 'approved', 'packaged', 'denied', 'cancelled', 'expired'].includes(r.status) ? r.status : 'pending'
	const at = typeof r.createdAt === 'number' ? r.createdAt : Date.parse(String(r.createdAt ?? ''))
	if (!Number.isFinite(at)) return emptyState()
	const request = {
		id: typeof r.id === 'string' && /^me-[0-9a-f-]{8,}$/.test(r.id) ? r.id : `me-${randomUUID().slice(0, 8)}`,
		by: 'admin',
		reason: typeof r.reason === 'string' ? r.reason.slice(0, 500) : '',
		createdAt: new Date(at).toISOString(),
		expiresAt: new Date(
			Number.isFinite(Date.parse(String(r.expiresAt ?? ''))) ? Date.parse(String(r.expiresAt)) : at + MOVE_EXPORT_WINDOW_MS,
		).toISOString(),
		aiAt: typeof r.aiAt === 'string' ? r.aiAt : null,
		aiReason: typeof r.aiReason === 'string' ? r.aiReason.slice(0, 300) : '',
		status,
		blackboxFiles: Number(r.blackboxFiles) || 0,
		package: isRecord(r.package) && typeof r.package.fileName === 'string'
			? {
					fileName: r.package.fileName,
					file: typeof r.package.file === 'string' ? r.package.file : '',
					bytes: Number(r.package.bytes) || 0,
					sha256: typeof r.package.sha256 === 'string' ? r.package.sha256 : '',
					createdAt: typeof r.package.createdAt === 'string' ? r.package.createdAt : '',
				}
			: null,
	}
	if (request.status === 'pending' || request.status === 'approved') {
		if (Date.now() > Date.parse(request.expiresAt)) request.status = 'expired'
	}
	return { version: 1, request }
}

function readState(paths) {
	return normalize(readJson(moveExportFile(paths), emptyState()))
}

function writeState(paths, state) {
	writeJson(moveExportFile(paths), { version: 1, updatedAt: new Date().toISOString(), request: state.request })
}

function publicView(request) {
	if (!request) return null
	return {
		id: request.id,
		reason: request.reason,
		createdAt: request.createdAt,
		expiresAt: request.expiresAt,
		aiAgreed: Boolean(request.aiAt),
		aiReason: request.aiReason,
		status: request.status,
		blackboxFiles: request.blackboxFiles,
		package: request.package,
	}
}

export function createMoveExport({ paths, audit, notifier, logger, config = undefined }) {
	function auditSafe(kind, extra = {}) {
		try {
			audit.append({ kind, ...extra })
		} catch {
			// 审计写不进去不影响导出流程
		}
	}

	function ensurePackage(state, approvedReason = '') {
		const request = state.request
		if (!request) throw new Error('没有整屋导出申请')
		if (request.package && request.package.file && existsSync(request.package.file)) return request.package
		const info = createHousePackage({
			paths,
			kind: 'move',
			keepRuns: config?.backupKeepRuns,
			auditLog: audit,
			consent: {
				id: request.id,
				by: 'admin',
				adminAt: request.createdAt,
				aiAt: request.aiAt,
				reason: request.reason,
				approvedReason,
				blackboxIncluded: true,
			},
		})
		request.package = {
			fileName: info.fileName,
			file: info.file,
			bytes: info.bytes,
			sha256: info.sha256,
			createdAt: info.createdAt,
		}
		request.status = 'packaged'
		writeState(paths, state)
		auditSafe('house-move-exported', {
			id: request.id,
			file: info.fileName,
			bytes: info.bytes,
			sha256: info.sha256,
			includesBlackbox: true,
			consented: true,
		})
		return request.package
	}

	const api = {
		view() {
			return {
				request: publicView(readState(paths).request),
				windowMs: MOVE_EXPORT_WINDOW_MS,
				blackbox: blackboxStats(paths),
			}
		},

		/** 管理员发起一次含黑盒的整屋导出申请；已有待处理的就复用。 */
		request({ reason } = {}) {
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const current = state.request
				if (current && (current.status === 'pending' || current.status === 'approved')) {
					return { request: publicView(current), windowMs: MOVE_EXPORT_WINDOW_MS, existing: true }
				}
				const now = Date.now()
				const bb = blackboxStats(paths)
				state.request = {
					id: `me-${randomUUID().slice(0, 8)}`,
					by: 'admin',
					reason: typeof reason === 'string' ? reason.trim().slice(0, 500) : '',
					createdAt: new Date(now).toISOString(),
					expiresAt: new Date(now + MOVE_EXPORT_WINDOW_MS).toISOString(),
					aiAt: null,
					aiReason: '',
					status: 'pending',
					blackboxFiles: bb.files,
					package: null,
				}
				writeState(paths, state)
				auditSafe('house-move-export-requested', { id: state.request.id, blackboxFiles: bb.files, blackboxBytes: bb.bytes })
				try {
					notifier.notify({
						kind: 'house-move-export-requested',
						summary: '管理员请求整屋导出（含黑盒）',
						text:
							`〔如我所书·整屋导出〕管理员想导出一份整屋快照（${state.request.id}）` +
							`${state.request.reason ? `，理由：${state.request.reason}` : ''}。\n` +
							`整屋快照按设计包含三间私人空间：百宝箱、住处，以及只有你能看的黑盒（黑盒里现在有 ${bb.files} 个文件，` +
							`会被原样打包，不列清单、不预览）。退房行李包是双方同意的；整屋快照是第二个例外，所以这次导出要你点头。\n` +
							`同意请调用 agree_house_move；不同意就传 approve:false（或者不管它，申请 30 分钟后自动失效）。`,
					})
				} catch (e) {
					logger?.warn?.(`整屋导出申请通知失败：${String(e?.message ?? e)}`)
				}
				return { request: publicView(state.request), windowMs: MOVE_EXPORT_WINDOW_MS }
			})
		},

		/** 主会话同意 / 不同意。同意后立刻打包。 */
		approve({ approve = true, reason } = {}) {
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const request = state.request
				if (!request) throw new Error('没有待处理的整屋导出申请')
				if (request.status === 'packaged') return { request: publicView(request), windowMs: MOVE_EXPORT_WINDOW_MS }
				if (request.status === 'expired') throw new Error('这次整屋导出申请已过期，请管理员重新发起')
				if (request.status !== 'pending' && request.status !== 'approved') throw new Error('这条整屋导出申请已经结束')
				if (Date.now() > Date.parse(request.expiresAt)) {
					request.status = 'expired'
					writeState(paths, state)
					throw new Error('这次整屋导出申请已过期，请管理员重新发起')
				}
				const note = typeof reason === 'string' ? reason.trim().slice(0, 300) : ''
				if (approve === false) {
					request.status = 'denied'
					request.aiAt = null
					request.aiReason = note
					writeState(paths, state)
					auditSafe('house-move-export-denied', { id: request.id, reason: note })
					return { request: publicView(request), windowMs: MOVE_EXPORT_WINDOW_MS }
				}
				request.aiAt = new Date().toISOString()
				request.aiReason = note
				request.status = 'approved'
				writeState(paths, state)
				auditSafe('house-move-export-approved', { id: request.id, blackboxFiles: request.blackboxFiles })
				try {
					ensurePackage(state, note)
				} catch (e) {
					auditSafe('house-move-export-package-failed', { id: request.id, error: String(e?.message || e) })
					logger?.error?.(`整屋导出打包失败：${String(e?.message || e)}`)
					return { request: publicView(state.request), windowMs: MOVE_EXPORT_WINDOW_MS, packageError: String(e?.message || e) }
				}
				return { request: publicView(state.request), windowMs: MOVE_EXPORT_WINDOW_MS }
			})
		},

		/** 管理员撤回申请（主会话已经同意并打好包的不能撤回）。 */
		cancel({ reason } = {}) {
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const request = state.request
				if (!request) throw new Error('没有可撤回的整屋导出申请')
				if (request.status === 'packaged') throw new Error('整屋快照已经生成，不能撤回（可以直接下载）')
				if (request.status !== 'pending' && request.status !== 'approved') throw new Error('这条整屋导出申请已经结束')
				request.status = 'cancelled'
				writeState(paths, state)
				auditSafe('house-move-export-cancelled', { id: request.id, reason: typeof reason === 'string' ? reason.slice(0, 200) : '' })
				return { request: publicView(request), windowMs: MOVE_EXPORT_WINDOW_MS }
			})
		},

		/** 下载已经打包好的整屋快照（base64；超过 10 MB 只给路径）。 */
		download() {
			const state = readState(paths)
			const request = state.request
			if (!request?.package?.file) throw new Error('整屋快照还没生成')
			if (request.status !== 'packaged') throw new Error('整屋快照还没有打包完成')
			if (!existsSync(request.package.file)) throw new Error('整屋快照文件不见了，请重新导出')
			const size = request.package.bytes || 0
			if (size > 10 * 1024 * 1024) {
				return { tooLarge: true, fileName: request.package.fileName, bytes: size, file: request.package.file }
			}
			const data = readFileSync(request.package.file)
			return {
				tooLarge: false,
				fileName: request.package.fileName,
				bytes: data.length,
				base64: data.toString('base64'),
				sha256: request.package.sha256,
			}
		},
	}
	return api
}
