/**
 * 退房：任意一方发起，双方都同意之后才生成「人格、记忆与三间私人空间行李包」。
 *
 * 0.3.0 的边界与流程：
 *   - 行李包只带「人」：人格（含历史）、档案楼、钥匙扣、索引、三间私人空间与个人运行
 *     设置；公共区域 / 0 级宪法 / 其余运行态留在旧屋。
 *   - 审计/ 与 备份/ 逐项可选：leave（默认，不进包不删）/ take（进包）/ destroy
 *     （确认交付后才删旧屋那一份）。发起方给默认选择，审批方同意时可覆盖。
 *   - 状态机：pending → approved → packaged → delivered。同意后打包并重新读包校验，
 *     失败不标 packaged、不 prune、不删；「确认交付」由管理员做（confirmDelivered），
 *     仅在 packaged 且重新校验通过后允许，重复调用幂等。
 *   - 确认交付后：旧屋永久封存（seal.json 的 retired / irreversible）、关闭界面桥并
 *     作废令牌、删除 运行/ui-bridge.json、停调度器与待投通知（通过 retireHooks 由
 *     index 接线），此时 destroy 的 审计/ 备份/ 才删。
 *
 * 状态落在 `<root>/运行/checkout.json`，重启不丢；申请默认 30 分钟内有效。
 * 同意是两把钥匙：管理员在界面点同意，主会话调 agree_checkout；谁发起的，谁不能自己同意自己。
 * @module
 */
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_BACKUP_KEEP } from './backups.js'
import { ARCHIVE_CHOICES, CHECKOUT_POLICY_VERSION, createHousePackage, verifyHousePackageFile } from './house-package.js'
import { withRootLock } from './lock.js'
import { loadSeal, retireHome } from './seal.js'
import { isRecord, readJson, writeJson } from './util.js'

export const CHECKOUT_WINDOW_MS = 30 * 60 * 1000
const FILE = 'checkout.json'
const STATUSES = ['pending', 'approved', 'packaged', 'delivered', 'denied', 'cancelled', 'expired']

export function checkoutFile(paths) {
	return join(paths.runDir, FILE)
}

function emptyState() {
	return { version: 1, request: null }
}

function normalizeSelection(raw) {
	const src = isRecord(raw) ? raw : {}
	const pick = (v) => (v === 'take' || v === 'destroy' ? v : 'leave')
	return { audit: pick(src.audit), backups: pick(src.backups) }
}

function normalize(value) {
	if (!isRecord(value) || !isRecord(value.request)) return emptyState()
	const r = value.request
	const status = STATUSES.includes(r.status) ? r.status : 'pending'
	const at = typeof r.createdAt === 'number' ? r.createdAt : Date.parse(String(r.createdAt ?? ''))
	if (!Number.isFinite(at)) return emptyState()
	const pkg = isRecord(r.package) && typeof r.package.fileName === 'string' ? r.package : null
	const request = {
		id: typeof r.id === 'string' && /^co-[0-9a-f-]{8,}$/.test(r.id) ? r.id : `co-${randomUUID().slice(0, 8)}`,
		by: r.by === 'ai' ? 'ai' : 'admin',
		reason: typeof r.reason === 'string' ? r.reason.slice(0, 500) : '',
		createdAt: new Date(at).toISOString(),
		expiresAt: new Date(
			Number.isFinite(Date.parse(String(r.expiresAt ?? ''))) ? Date.parse(String(r.expiresAt)) : at + CHECKOUT_WINDOW_MS,
		).toISOString(),
		adminAt: typeof r.adminAt === 'string' ? r.adminAt : null,
		aiAt: typeof r.aiAt === 'string' ? r.aiAt : null,
		selection: normalizeSelection(r.selection),
		status,
		deliveredAt: typeof r.deliveredAt === 'string' ? r.deliveredAt : null,
		deliveredBy: typeof r.deliveredBy === 'string' ? r.deliveredBy : null,
		package: pkg
			? {
					fileName: pkg.fileName,
					file: typeof pkg.file === 'string' ? pkg.file : '',
					bytes: Number(pkg.bytes) || 0,
					sha256: typeof pkg.sha256 === 'string' ? pkg.sha256 : '',
					createdAt: typeof pkg.createdAt === 'string' ? pkg.createdAt : '',
					verifiedAt: typeof pkg.verifiedAt === 'string' ? pkg.verifiedAt : null,
					entryCount: Number(pkg.entryCount) || 0,
					fileCount: Number(pkg.fileCount) || 0,
					selection: isRecord(pkg.selection) ? normalizeSelection(pkg.selection) : undefined,
					archive: typeof pkg.archive === 'string' ? pkg.archive : null,
					backups: isRecord(pkg.backups)
						? {
								runCount: Number(pkg.backups.runCount) || 0,
								fileCount: Number(pkg.backups.fileCount) || 0,
								rawBytes: Number(pkg.backups.rawBytes) || 0,
								bytes: Number(pkg.backups.bytes) || 0,
								sha256: typeof pkg.backups.sha256 === 'string' ? pkg.backups.sha256 : '',
							}
						: null,
					prunedCount: Number(pkg.prunedCount) || 0,
				}
			: null,
	}
	if (request.status === 'pending' || request.status === 'approved') {
		if (Date.now() > Date.parse(request.expiresAt)) request.status = 'expired'
	}
	return { version: 1, request }
}

function readState(paths) {
	return normalize(readJson(checkoutFile(paths), emptyState()))
}

function writeState(paths, state) {
	writeJson(checkoutFile(paths), { version: 1, updatedAt: new Date().toISOString(), request: state.request })
}

function publicView(request) {
	if (!request) return null
	return {
		id: request.id,
		by: request.by,
		reason: request.reason,
		createdAt: request.createdAt,
		expiresAt: request.expiresAt,
		adminAgreed: Boolean(request.adminAt),
		aiAgreed: Boolean(request.aiAt),
		selection: request.selection,
		status: request.status,
		package: request.package ?? null,
		delivered: request.status === 'delivered',
		deliveredAt: request.deliveredAt ?? null,
		deliveredBy: request.deliveredBy ?? null,
		canConfirmDelivery: request.status === 'packaged' && Boolean(request.package?.file),
	}
}

function selectionOf(input = {}) {
	const out = {}
	for (const field of ['audit', 'backups']) {
		const value = input[field]
		if (value === undefined || value === null || value === '') continue
		if (typeof value !== 'string' || !ARCHIVE_CHOICES.includes(value)) {
			throw new Error(`${field} 只能是 leave / take / destroy 之一（收到：${String(value)}）`)
		}
		out[field] = value
	}
	if (Object.keys(out).length === 0) return undefined
	return out
}

function selectionText(selection) {
	const label = (v) => (v === 'take' ? 'take（进包）' : v === 'destroy' ? 'destroy（交付后删旧屋）' : 'leave（留旧屋）')
	return `审计/：${label(selection.audit)}；备份/：${label(selection.backups)}`
}

/**
 * @param {{ paths: any, audit: any, notifier: any, logger: any, config?: any, keepRuns?: number,
 *   retireHooks?: { closeUiBridge?: () => any, stopScheduler?: () => any, stopPendingNotices?: () => any },
 *   verifyPackage?: (file: string, kind: string) => any }} options
 */
export function createCheckout({ paths, audit, notifier, logger, config = undefined, keepRuns: defaultKeepRuns = undefined, retireHooks = undefined, verifyPackage = undefined }) {
	// 同步路径不需要读 config 的其它字段；keepRuns 显式传优先，其次 config.backupKeepRuns。
	function keepRunsOf(explicit) {
		if (Number.isInteger(explicit) && explicit >= 0) return explicit
		if (Number.isInteger(defaultKeepRuns) && defaultKeepRuns >= 0) return defaultKeepRuns
		if (Number.isInteger(config?.backupKeepRuns) && config.backupKeepRuns >= 0) return config.backupKeepRuns
		return DEFAULT_BACKUP_KEEP
	}

	function auditSafe(kind, extra = {}) {
		try {
			audit.append({ kind, ...extra })
		} catch {
			// 审计写不进去不影响退房流程
		}
	}

	/** 按记录重新流式读包校验（sha256 / 大小 / 文件数 / 条目数 / 备份归档摘要）。失败抛错。 */
	function verifyRecordedPackage(pkg) {
		if (!pkg || !pkg.file) throw new Error('行李包还没生成')
		if (!existsSync(pkg.file)) throw new Error('行李包文件不见了，请重新打包')
		const verified = verifyHousePackageFile(pkg.file, 'checkout')
		const st = statSync(pkg.file)
		if (pkg.bytes && st.size !== Number(pkg.bytes)) throw new Error('行李包大小与记录不符')
		if (pkg.sha256 && verified.packageSha256 !== pkg.sha256) throw new Error('行李包 sha256 与记录不符')
		if (pkg.entryCount && verified.entryCount !== Number(pkg.entryCount)) throw new Error('行李包条目数与记录不符')
		if (pkg.fileCount && verified.manifest.files.length !== Number(pkg.fileCount)) throw new Error('行李包文件数与记录不符')
		if (pkg.archive && verified.manifest.backups?.archive !== pkg.archive) throw new Error('行李包备份归档与记录不符')
		if (!verified.manifest.backups?.archive && pkg.backups) throw new Error('行李包备份归档缺失')
		return verified
	}

	function ensurePackage(state, reason = '', keepRuns = undefined) {
		const request = state.request
		if (!request) throw new Error('没有退房申请')
		if (request.status === 'delivered') throw new Error('行李包已经确认交付，不能重新打包')
		// 已有包：先重新校验；通过就直接复用，不通过则重新生成（失败不 prune、不删备份）。
		if (request.package && request.package.file && existsSync(request.package.file)) {
			try {
				verifyRecordedPackage(request.package)
				if (request.status !== 'packaged') {
					request.status = 'packaged'
					request.package.verifiedAt = request.package.verifiedAt || new Date().toISOString()
					writeState(paths, state)
				}
				return request.package
			} catch (e) {
				auditSafe('house-checkout-repackage', { id: request.id, error: String(e?.message ?? e) })
			}
		}
		const keep = keepRunsOf(keepRuns)
		const info = createHousePackage({
			paths,
			kind: 'checkout',
			keepRuns: keep,
			audit: request.selection.audit,
			backups: request.selection.backups,
			auditLog: audit,
			...(typeof verifyPackage === 'function' ? { verify: verifyPackage } : {}),
			consent: {
				id: request.id,
				by: request.by,
				adminAt: request.adminAt,
				aiAt: request.aiAt,
				reason: request.reason,
				approvedReason: reason,
				selection: { ...request.selection },
				checkoutPolicy: CHECKOUT_POLICY_VERSION,
			},
		})
		request.package = {
			fileName: info.fileName,
			file: info.file,
			bytes: info.bytes,
			sha256: info.sha256,
			createdAt: info.createdAt,
			verifiedAt: info.verifiedAt || new Date().toISOString(),
			entryCount: info.manifest.files.length + 1,
			fileCount: info.manifest.files.length,
			selection: { ...request.selection },
			archive: info.archive?.archive ?? null,
			backups: info.archive
				? { runCount: info.archive.runCount, fileCount: info.archive.fileCount, rawBytes: info.archive.rawBytes, bytes: info.archive.bytes, sha256: info.archive.sha256 }
				: null,
			prunedCount: info.pruned?.removedCount ?? 0,
		}
		request.status = 'packaged'
		writeState(paths, state)
		auditSafe('house-checkout-packaged', {
			id: request.id,
			file: info.fileName,
			bytes: info.bytes,
			sha256: info.sha256,
			fileCount: info.manifest.files.length,
			selection: request.selection,
			backupRuns: info.archive?.runCount ?? 0,
			backupsPruned: info.pruned?.removedCount ?? 0,
			verifiedAt: request.package.verifiedAt,
		})
		return request.package
	}

	const api = {
		view() {
			return { request: publicView(readState(paths).request), windowMs: CHECKOUT_WINDOW_MS }
		},

		/**
		 * 发起（或重复确认）一次退房申请。
		 * audit / backups 是发起方给的选择（默认 leave）；审批方同意时可以覆盖。
		 */
		request({ by, reason, audit: auditChoice, backups: backupsChoice, keepRuns } = {}) {
			const actor = by === 'ai' ? 'ai' : 'admin'
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const current = state.request
				const picked = selectionOf({ audit: auditChoice, backups: backupsChoice })
				if (current && (current.status === 'pending' || current.status === 'approved')) {
					// 另一方在这条申请上点「发起」，等同同意（可同时覆盖选择）。
					if (current.by !== actor) return api.approve({ by: actor, reason, audit: auditChoice, backups: backupsChoice, keepRuns })
					// 发起方在对方同意前可以改选择；对方已同意后不改。
					const otherAgreed = actor === 'admin' ? Boolean(current.aiAt) : Boolean(current.adminAt)
					if (picked && !otherAgreed) {
						current.selection = { ...current.selection, ...picked }
						writeState(paths, state)
					}
					return { request: publicView(current), windowMs: CHECKOUT_WINDOW_MS, existing: true }
				}
				const now = Date.now()
				state.request = {
					id: `co-${randomUUID().slice(0, 8)}`,
					by: actor,
					reason: typeof reason === 'string' ? reason.trim().slice(0, 500) : '',
					createdAt: new Date(now).toISOString(),
					expiresAt: new Date(now + CHECKOUT_WINDOW_MS).toISOString(),
					adminAt: actor === 'admin' ? new Date(now).toISOString() : null,
					aiAt: actor === 'ai' ? new Date(now).toISOString() : null,
					selection: picked ?? { audit: 'leave', backups: 'leave' },
					status: 'pending',
					deliveredAt: null,
					deliveredBy: null,
					package: null,
				}
				writeState(paths, state)
				auditSafe('house-checkout-requested', { id: state.request.id, by: actor, selection: state.request.selection })
				if (actor === 'admin') {
					try {
						notifier.notify({
							kind: 'house-checkout-requested',
							summary: '管理员申请退房',
							text:
								`〔如我所书·小纸条〕管理员发起退房申请（${state.request.id}）` +
								`${state.request.reason ? `，理由：${state.request.reason}` : ''}。\n` +
								`退房要两边都同意。这次的选择：${selectionText(state.request.selection)}；同意时可用 audit / backups 覆盖。\n` +
								`愿意就调用 agree_checkout——行李包只带人格（含历史）、档案楼、钥匙扣、索引、三间私人空间（含住处名）与个人设置；公共区域与宪法留在旧屋。` +
								`同意后先生成并校验行李包，管理员确认收到后才永久封存旧屋、销毁 destroy 项。申请 30 分钟内有效；不同意就传 approve:false。`,
						})
					} catch (e) {
						logger?.warn?.(`退房申请通知失败：${String(e?.message ?? e)}`)
					}
				}
				return { request: publicView(state.request), windowMs: CHECKOUT_WINDOW_MS }
			})
		},

		/**
		 * 同意 / 驳回。by = admin | ai；同一个人不能同意自己发起的申请。
		 * 审批方可在同意时传 audit / backups 覆盖发起方的选择。
		 */
		approve({ by, approve = true, reason, audit: auditChoice, backups: backupsChoice, keepRuns } = {}) {
			const actor = by === 'ai' ? 'ai' : 'admin'
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const request = state.request
				if (!request) throw new Error('没有待处理的退房申请')
				if (request.status === 'packaged') return { request: publicView(request), windowMs: CHECKOUT_WINDOW_MS }
				if (request.status === 'delivered') return { request: publicView(request), windowMs: CHECKOUT_WINDOW_MS, delivered: true }
				if (request.status === 'expired') throw new Error('退房申请已过期，请重新发起')
				if (request.status !== 'pending' && request.status !== 'approved') throw new Error('这条退房申请已经结束，请重新发起')
				if (Date.now() > Date.parse(request.expiresAt)) {
					request.status = 'expired'
					writeState(paths, state)
					throw new Error('退房申请已过期，请重新发起')
				}
				if (approve !== false && request.by === actor) throw new Error('不能自己同意自己发起的退房申请，要等另一方同意')
				const at = new Date().toISOString()
				if (actor === 'admin') request.adminAt = at
				else request.aiAt = at
				if (approve === false) {
					request.status = 'denied'
					writeState(paths, state)
					auditSafe('house-checkout-denied', { id: request.id, by: actor, reason: typeof reason === 'string' ? reason.slice(0, 200) : '' })
					return { request: publicView(request), windowMs: CHECKOUT_WINDOW_MS }
				}
				const override = selectionOf({ audit: auditChoice, backups: backupsChoice })
				if (override) request.selection = { ...request.selection, ...override }
				auditSafe('house-checkout-agreed', { id: request.id, by: actor, selection: request.selection })
				if (request.adminAt && request.aiAt) {
					request.status = 'approved'
					writeState(paths, state)
					try {
						ensurePackage(state, typeof reason === 'string' ? reason : '', keepRuns)
					} catch (e) {
						auditSafe('house-checkout-package-failed', { id: request.id, error: String(e?.message || e), selection: request.selection })
						logger?.error?.(`退房打包失败：${String(e?.message ?? e)}`)
						return { request: publicView(state.request), windowMs: CHECKOUT_WINDOW_MS, packageError: String(e?.message || e) }
					}
				} else {
					writeState(paths, state)
				}
				return { request: publicView(state.request), windowMs: CHECKOUT_WINDOW_MS }
			})
		},

		/** 撤回 / 取消（双方都能撤）。 */
		cancel({ by, reason } = {}) {
			const actor = by === 'ai' ? 'ai' : 'admin'
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const request = state.request
				if (!request) throw new Error('没有可撤回的退房申请')
				if (request.status === 'delivered') throw new Error('行李包已经确认交付并永久封存，不能撤回')
				if (request.status === 'packaged') throw new Error('行李包已经生成，不能撤回（可以直接入住到新家）')
				if (request.status !== 'pending' && request.status !== 'approved') throw new Error('这条退房申请已经结束')
				request.status = 'cancelled'
				writeState(paths, state)
				auditSafe('house-checkout-cancelled', { id: request.id, by: actor, reason: typeof reason === 'string' ? reason.slice(0, 200) : '' })
				return { request: publicView(request), windowMs: CHECKOUT_WINDOW_MS }
			})
		},

		/** 已经双方同意但打包失败（或包坏了）时，重新打包并校验。 */
		retryPackage({ reason, keepRuns } = {}) {
			return withRootLock(paths.root, () => {
				const state = readState(paths)
				const request = state.request
				if (!request) throw new Error('还没有退房申请')
				if (request.status === 'delivered') throw new Error('行李包已经确认交付，不能重新打包')
				if (!request.adminAt || !request.aiAt) throw new Error('还没有双方同意，不能打包')
				ensurePackage(state, typeof reason === 'string' ? reason : '', keepRuns)
				return { request: publicView(state.request), windowMs: CHECKOUT_WINDOW_MS }
			})
		},

		/**
		 * 确认行李包已交付（管理员）：仅在 packaged 且重新读包校验通过后允许；幂等。
		 * 成功后：旧屋永久封存（retired/irreversible）→ 关闭界面桥/停调度与待投通知 →
		 * destroy 的 审计/ 备份/ 才删 → 状态标 delivered。
		 */
		async confirmDelivered({ by = 'admin', note = '', keepRuns = undefined } = {}) {
			if (by !== 'admin') throw new Error('确认交付由管理员在界面完成')
			void keepRuns
			return withRootLock(paths.root, async () => {
				const state = readState(paths)
				const request = state.request
				if (!request) throw new Error('没有退房申请')
				if (request.status === 'delivered') {
					return {
						request: publicView(request),
						seal: loadSeal(paths),
						changed: false,
						alreadyDelivered: true,
						destroyed: { audit: false, backups: false },
					}
				}
				if (request.status !== 'packaged') throw new Error('行李包还没生成并通过校验，不能确认交付')
				// 再次重新读包校验：不通过就什么都不改（不封存、不删备份、不销钥匙）。
				let verified
				try {
					verified = verifyRecordedPackage(request.package)
				} catch (e) {
					auditSafe('house-checkout-delivery-failed', { id: request.id, error: String(e?.message ?? e) })
					throw new Error(`行李包校验没通过，不能确认交付：${String(e?.message ?? e)}`)
				}
				const now = Date.now()
				const at = new Date(now).toISOString()
				// 1) 旧屋永久封存（不可逆）
				const sealResult = retireHome(paths, { now, requestId: request.id, note })
				auditSafe('house-checkout-retired', {
					id: request.id,
					at,
					file: request.package.fileName,
					sha256: verified.packageSha256,
					irreversible: true,
					changed: sealResult.changed,
				})

				// 2) 收钥匙：关界面桥 / 停调度器 / 停待投通知（index 通过 retireHooks 接线）。
				const hookErrors = []
				const callHook = async (name) => {
					const fn = retireHooks?.[name]
					if (typeof fn !== 'function') return false
					try {
						await fn()
						return true
					} catch (e) {
						hookErrors.push({ hook: name, error: String(e?.message ?? e) })
						logger?.warn?.(`退房确认交付：${name} 失败：${String(e?.message ?? e)}`)
						return false
					}
				}
				await callHook('closeUiBridge')
				await callHook('stopScheduler')
				const pendingStopped = await callHook('stopPendingNotices')
				// 兜底：作废桥信息文件（令牌随桥 dispose/retire 作废；文件不留下一个还能连的地址）。
				let bridgeFileRemoved = false
				try {
					const bridgeFile = join(paths.runDir, 'ui-bridge.json')
					if (existsSync(bridgeFile)) {
						rmSync(bridgeFile, { force: true })
						bridgeFileRemoved = true
					}
				} catch (e) {
					hookErrors.push({ hook: 'remove-bridge-file', error: String(e?.message ?? e) })
				}
				// 兜底：没有接线 stopPendingNotices 时也把 待投通知 清空，避免旧屋继续补投。
				if (!pendingStopped) {
					try {
						writeFileSync(paths.pending, '', 'utf8')
					} catch {
						// 忽略：文件可能不存在/不可写
					}
				}

				const destroyed = { audit: false, backups: false }
				const destroyErrors = []

				// 3) 状态机：packaged → delivered；先把交付记录写进记事簿，再执行 destroy
				//    （如果选了 destroy 审计/，整份 审计/ 会连同交付前的旧记录一起删掉；状态仍在 checkout.json）。
				request.status = 'delivered'
				request.deliveredAt = at
				request.deliveredBy = 'admin'
				writeState(paths, state)
				auditSafe('house-checkout-delivered', {
					id: request.id,
					at,
					file: request.package.fileName,
					bytes: request.package.bytes,
					sha256: verified.packageSha256,
					selection: request.selection,
					destroyed,
					destroyErrors: destroyErrors.length ? destroyErrors : undefined,
					hookErrors: hookErrors.length ? hookErrors : undefined,
					bridgeFileRemoved,
				})

				// 4) 此时才删 destroy 的 审计/ 与 备份/（旧屋那一份）。
				if (request.selection.audit === 'destroy') {
					try {
						rmSync(paths.auditDir, { recursive: true, force: true })
						destroyed.audit = true
					} catch (e) {
						destroyErrors.push({ item: 'audit', error: String(e?.message ?? e) })
					}
				}
				if (request.selection.backups === 'destroy') {
					try {
						rmSync(paths.backupDir, { recursive: true, force: true })
						destroyed.backups = true
					} catch (e) {
						destroyErrors.push({ item: 'backups', error: String(e?.message ?? e) })
					}
				}
				logger?.info?.(`退房交付已确认：原屋永久封存（${request.id}）；destroy=${JSON.stringify(destroyed)}`)
				return {
					request: publicView(request),
					seal: loadSeal(paths),
					changed: true,
					alreadyDelivered: false,
					destroyed,
					destroyErrors,
					hookErrors,
					bridgeFileRemoved,
					packageSha256: verified.packageSha256,
				}
			})
		},

		/** 下载行李包（base64）；超过 10 MB 时只给路径，避免把界面桥撑爆。封存后仍可下载。 */
		download() {
			const state = readState(paths)
			const request = state.request
			if (!request?.package?.file) throw new Error('行李包还没生成')
			if (!existsSync(request.package.file)) throw new Error('行李包文件不见了，请重新打包')
			const size = request.package.bytes || 0
			if (size > 10 * 1024 * 1024) {
				return { tooLarge: true, fileName: request.package.fileName, bytes: size, file: request.package.file }
			}
			const data = readFileSync(request.package.file)
			return { tooLarge: false, fileName: request.package.fileName, bytes: data.length, base64: data.toString('base64'), sha256: request.package.sha256 }
		},
	}
	return api
}
