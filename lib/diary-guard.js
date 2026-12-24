/**
 * 私人日记与人格文件守卫：访问审计 + 修改通道（FileChanged）+ 声明与检测的去重对账。
 *
 * 规则（来自《如我所书》）：
 *   - 智能体自己读/写私人日记、人格文件：静默，只记审计。
 *   - 管理员侧打开/修改：通知主会话并进入上下文。
 *       · 修改通道：监听文件变化；智能体工具调用写下的路径标记为智能体，人工保存判定为管理员侧。
 *       · 打开通道：管理员在输入框用 `!admin-open——路径` 声明，或在界面里声明打开。
 *   - 去重：按「路径 + 时间窗口（2–5 分钟）」，先到者注入，后到者只记日志。
 *   - 一致性校验：声明路径与实际访问/改动不一致时仍通知，标注
 *     mismatch / declared-only / detected-only。
 *
 * 被看守的几类文件：
 *   - 私人日记（档案楼四层）：智能体自己的日记；
 *   - 人格模块（<root>/人格/ 下的 .md / .txt）：默认不显示，管理员想看先声明；
 *   - 三个私人空间：百宝箱（私人文件）、住处（智能体的家）、黑盒（只有智能体能看）。
 *     百宝箱与住处：管理员打开前要声明，并且主会话同意（`agree_open`）才放行；
 *     黑盒：管理员日常不能通过界面或接口打开，声明也会被拒；
 *     双方同意的退房行李包原样转运是唯一例外。
 *
 * 0 级宪法（全局 AGENTS + 档案楼镜像）是另一套：一把锁两把钥匙——
 * 管理员侧同意（声明）与智能体侧同意（智能体调 agree_constitution）都要在窗口内才放行。
 *
 * 物理限制：外部编辑器「只读不保存」不产生文件变更，检测不到；
 * 这时由管理员主动用 `!admin-open` 声明来确定性触发。
 * @module
 */
import { existsSync, lstatSync, readdirSync, statSync, watch } from 'node:fs'
import { join } from 'node:path'
import { isConstitutionPath, isPersonaPath, isPrivateDiaryPath, displayPath, isUnder, personaKindOf, relOf, resolveTarget, spaceKindOfPath } from './paths.js'
import { findEntry } from './schedule.js'
import { dateKey, ensureDir, isoTime, readTextIfExists, realPathOf, sha256 } from './util.js'

/** 作息表条目的声明写法：`作息表/<条目 id>`。 */
const SCHEDULE_PATH_RE = /^作息表[\\/](.+)$/

/** 从声明文本里取出作息表条目 id。 */
export function scheduleIdOf(rawPath) {
	if (typeof rawPath !== 'string') return undefined
	const m = SCHEDULE_PATH_RE.exec(rawPath.trim())
	if (!m) return undefined
	const id = m[1].trim()
	return id === '' ? undefined : id
}

/** 工具调用尚未结束时，路径在这段时间内都算 智能体在动。 */
const PENDING_TOOL_MS = 120000

/** 「不想提起」被同意翻开后，窗口内管理员可以看（30 分钟）。 */
export const MEMORY_REST_OPEN_WINDOW_MS = 30 * 60 * 1000
/** 「人对你的印象卡」被管理员同意后，主会话在这段时间内可以读（15 分钟）。 */
export const HUMAN_IMPRESSION_READ_WINDOW_MS = 15 * 60 * 1000
/** 一次「不想提起」翻开请求在多久内还算数（24 小时）。 */
export const MEMORY_REST_REQUEST_WINDOW_MS = 24 * 60 * 60 * 1000

export function createDiaryGuard({ paths, config, audit, logger, notifier }) {
	const aiWrites = new Map() // abs → { hash, at }
	const pendingTools = new Map() // abs → { at, callId }
	const declarations = new Map() // abs → declaration
	const consents = [] // 0 级宪法：智能体侧同意（智能体调 agree_constitution 记下的那一把钥匙）
	const openConsents = new Map() // abs → { at, reason, sessionId }：主会话同意管理员打开百宝箱 / 住处
	const scheduleDeclarations = new Map() // 作息表条目 id → declaration：管理员声明打开某一条
	const scheduleConsents = new Map() // 作息表条目 id → { at, reason, sessionId }：主会话同意打开某一条
	let memoryRestRequest = null // { at, ids }：管理员最近一次请求；ids 是请求那一刻已经标着「不想提起」的编号快照
	let memoryRestConsent = null // { at, reason, sessionId, ids }：同意窗口只覆盖这些编号
	let memoryRestDeclined = null // { day, at, reason, sessionId }：今天先说不想翻，同一天不再递同一请求
	let humanImpressionConsent = null // { at, reason, sessionId }：管理员同意主会话读「人对你的印象卡」
	const detections = new Map() // abs → { at, notified }
	const seen = new Map() // abs → { hash, at }
	let timer = null
	let debounce = null
	/** @type {import('node:fs').FSWatcher[]} */
	const watchers = []
	let baselineDone = false

	/** 被监听的目录：私人日记（四层）、人格模块，以及三个私人空间。 */
	const WATCHED = [
		{ dir: () => paths.privateDir, match: (name) => /\.md$/i.test(name) },
		{ dir: () => paths.personaDir, match: (name) => /\.(md|txt)$/i.test(name) },
		{ dir: () => paths.treasureDir, match: () => true },
		{ dir: () => paths.homeDir, match: () => true },
		{ dir: () => paths.blackboxDir, match: () => true },
	]

	const isSpace = (abs) => spaceKindOfPath(paths, abs) !== undefined
	const isWatched = (abs) => isPrivateDiaryPath(paths, abs) || isPersonaPath(paths, abs) || isSpace(abs)

	const labelOf = (abs) => {
		try {
			// 全局 AGENTS 在档案楼之外，展示绝对路径更清楚；镜像给相对路径。
			return isConstitutionPath(paths, abs) ? displayPath(paths, abs) : relOf(paths, abs)
		} catch {
			return abs
		}
	}

	/** 这个路径属于哪一类：private-diary / persona / constitution / treasure / home / blackbox / other。 */
	const kindOf = (abs) => {
		if (isConstitutionPath(paths, abs)) return 'constitution'
		const space = spaceKindOfPath(paths, abs)
		if (space) return space
		if (isPersonaPath(paths, abs)) return 'persona'
		if (isPrivateDiaryPath(paths, abs)) return 'private-diary'
		return 'other'
	}

	/** 通知里用的中文名。 */
	const nounOf = (abs) => {
		const kind = kindOf(abs)
		if (kind === 'constitution') return '0 级宪法'
		if (kind === 'treasure') return '百宝箱文件'
		if (kind === 'home') return '住处文件'
		if (kind === 'blackbox') return '黑盒文件'
		if (kind === 'persona') return '人格文件'
		if (kind === 'private-diary') return '私人日记'
		return '档案楼文件'
	}

	const isSpaceKind = (kind) => kind === 'treasure' || kind === 'home' || kind === 'blackbox'
	const aiAccessAuditKind = (abs) => {
		const kind = kindOf(abs)
		if (kind === 'persona') return 'persona-ai-access'
		if (isSpaceKind(kind)) return 'space-ai-access'
		return 'private-diary-ai-access'
	}
	const aiWriteAuditKind = (abs) => {
		const kind = kindOf(abs)
		if (kind === 'persona') return 'persona-ai-write-detected'
		if (isSpaceKind(kind)) return 'space-ai-write-detected'
		return 'private-diary-ai-write-detected'
	}
	const adminChangeAuditKind = (abs) => {
		const kind = kindOf(abs)
		if (kind === 'persona') return 'persona-admin-change'
		if (isSpaceKind(kind)) return 'space-admin-change'
		return 'private-diary-admin-change'
	}

	// ------------------------------------------------------------ 归属

	/** 智能体侧写入（工具调用或本插件自己的工具）留下的内容指纹。 */
	function markAiWrite(abs, hash) {
		const at = Date.now()
		aiWrites.set(abs, { hash, at })
		seen.set(abs, { hash, at })
	}

	function markPending(abs, callId) {
		pendingTools.set(abs, { at: Date.now(), callId })
	}

	function clearPending(abs) {
		pendingTools.delete(abs)
	}

	function isAiAttributed(abs, hash) {
		const w = aiWrites.get(abs)
		if (w && Date.now() - w.at <= config.aiTouchWindowMs && w.hash === hash) return true
		const p = pendingTools.get(abs)
		return Boolean(p && Date.now() - p.at <= PENDING_TOOL_MS)
	}

	// ------------------------------------------------------------ 声明

	function activeDeclaration(abs) {
		const d = declarations.get(abs)
		if (!d) return undefined
		if (Date.now() - d.at > config.dedupWindowMs) return undefined
		return d
	}

	function hasActiveDeclaration(abs) {
		return Boolean(activeDeclaration(abs))
	}

	function mismatch(summary, text, d) {
		if (d) d.mismatchNotified = true
		notifier.notify({ kind: 'mismatch', summary, text: `〔如我所书·小纸条〕${text}` })
	}

	/**
	 * 管理员声明打开某个路径（输入框 `!admin-open` 或界面里的「声明打开」）。
	 * @param {{ rawPath: string, sessionId?: string, messageId?: string }} input
	 */
	function declare({ rawPath, sessionId, messageId }) {
		const now = Date.now()
		// 作息表条目：不是文件，单独一套声明（两把钥匙：管理员声明 + 主会话同意）
		const scheduleId = scheduleIdOf(rawPath)
		if (scheduleId !== undefined) {
			const entry = findEntry(paths, scheduleId)
			const d = {
				raw: rawPath,
				abs: undefined,
				inside: true,
				schedule: scheduleId,
				rel: `作息表/${scheduleId}`,
				at: now,
				sessionId,
				messageId,
				toolConfirmedAt: undefined,
				changeDetectedAt: undefined,
				uiReadAt: undefined,
				mismatchNotified: false,
				expiryNotified: false,
			}
				if (!entry) {
					mismatch(
						`想看的作息表条目不存在：${rawPath}`,
						`管理员想看一眼「${rawPath}」，但作息表里没有这一条。`,
						d,
					)
					return d
				}
				scheduleDeclarations.set(scheduleId, d)
				audit.append({ kind: 'admin-open-declared', raw: rawPath, path: d.rel, schedule: scheduleId, sessionId, messageId })
				return d
			}
		const res = resolveTarget(paths, rawPath)
		const d = {
			raw: rawPath,
			abs: res?.abs,
			inside: res?.inside ?? false,
			constitution: res?.constitution ?? false,
			persona: res ? personaKindOf(paths, res.abs) : undefined,
			rel: res?.rel,
			at: now,
			sessionId,
			messageId,
			toolConfirmedAt: undefined,
			changeDetectedAt: undefined,
			uiReadAt: undefined,
			mismatchNotified: false,
			expiryNotified: false,
		}
		audit.append({
			kind: 'admin-open-declared',
			raw: rawPath,
			path: d.rel,
			inside: d.inside,
			constitution: d.constitution,
			persona: d.persona,
			sessionId,
			messageId,
		})

		// 黑盒：管理员日常不能通过界面或接口打开——声明本身就被拒，不登记，也不给放行
		if (res && spaceKindOfPath(paths, res.abs) === 'blackbox') {
			d.blocked = 'blackbox'
			audit.append({ kind: 'admin-open-blocked', path: d.rel ?? rawPath, why: 'blackbox' })
			notifier.notify({
				kind: 'mismatch',
				summary: '有人想打开黑盒：已拒绝（只有智能体能看）',
				text: `〔如我所书·小纸条〕管理员想打开「${rawPath}」，但黑盒只有智能体能看，管理员不能通过界面或接口打开查看，已拒绝。（退房行李包是双方同意的原样转运，不是查看通道。）`,
			})
			return d
		}

		if (!res || (!res.inside && !res.constitution)) {
			mismatch(
				`想看的路径不在档案楼内：${rawPath}`,
				`管理员想看一眼「${rawPath}」，但它不在档案楼根目录内。`,
				d,
			)
			return d
		}
		if (!isWatched(res.abs) && !isConstitutionPath(paths, res.abs)) {
			mismatch(
				`想看的不是私人日记、人格文件或 0 级宪法：${d.rel}`,
				`管理员想看一眼「${d.rel}」，但它不是私人日记（四层）、人格文件或 0 级宪法文件。`,
				d,
			)
			return d
		}

		declarations.set(res.abs, d)

		// 检测先到、声明后到：消息本身已是通知，这里只记日志
		const det = detections.get(res.abs)
		if (det && now - det.at <= config.dedupWindowMs) {
			d.changeDetectedAt = det.at
			audit.append({ kind: 'admin-open-paired', pair: 'detected+declared', path: d.rel })
		}
		// 声明的是这个路径，但窗口内被改的是别的受保护文件
		for (const [abs, other] of detections) {
			if (abs === res.abs || now - other.at > config.dedupWindowMs || d.mismatchNotified) continue
			mismatch(
				`想看看 ${d.rel}，但窗口内被改的是 ${labelOf(abs)}`,
				`管理员想看一眼「${d.rel}」，但窗口内被改的${nounOf(abs)}是「${labelOf(abs)}」。`,
				d,
			)
		}
		return d
	}

	// ------------------------------------------------------------ 主会话同意打开（百宝箱 / 住处）

	/**
	 * 主会话同意管理员打开百宝箱 / 住处里的一个路径（智能体调 `agree_open` 时登记）。
	 *
	 * 黑盒不接受同意：管理员日常不能通过界面或接口打开查看。
	 *
	 * @param {{ rawPath: string, reason?: string, sessionId?: string }} input
	 * @returns {{ rel?: string, space: string, at: number, expiresAt: number, windowMs: number }}
	 */
	function agreeOpen({ rawPath, reason, sessionId } = {}) {
		const res = resolveTarget(paths, rawPath)
		if (!res) throw new Error('路径认不出来')
		const space = spaceKindOfPath(paths, res.abs)
		if (space === 'blackbox') {
			audit.append({ kind: 'admin-open-blocked', path: rawPath, why: 'blackbox', sessionId })
			notifier.notify({
				kind: 'mismatch',
				summary: '主会话想同意打开黑盒：已被拒（黑盒只有智能体能看）',
				text: `〔如我所书·小纸条〕收到同意打开「${rawPath}」的请求，但黑盒只有智能体能看，管理员不能通过界面或接口打开查看，已拒绝。（退房行李包是双方同意的原样转运，不是查看通道。）`,
			})
			throw new Error('黑盒只有智能体能看：管理员不能通过界面或接口打开查看，不能同意（退房行李包是另一条双方同意的原样转运路径）')
		}
		if (space !== 'treasure' && space !== 'home') throw new Error('只能同意打开百宝箱或住处')
		const at = Date.now()
		const text = typeof reason === 'string' && reason.trim() !== '' ? reason.trim() : ''
		openConsents.set(res.abs, { at, reason: text, sessionId })
		audit.append({ kind: 'admin-open-agreed', path: res.rel ?? rawPath, space, reason: text, sessionId })
		return { rel: res.rel ?? rawPath, space, at, expiresAt: at + config.dedupWindowMs, windowMs: config.dedupWindowMs }
	}

	// ------------------------------------------------------------ 不想提起：管理员请求翻开，主会话同意才放行

	/** 管理员在界面请求翻开「不想提起」：登记请求与编号快照，由调用方递小纸条给主会话。 */
	function requestMemoryRestOpen({ note, sessionId, ids } = {}) {
		const at = Date.now()
		if (memoryRestDeclined?.day === dateKey(at, config.timeZone)) {
			throw new Error('它说今天先不想翻开；明天再问吧。')
		}
		const snapshot = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id.trim() !== ''))]
		memoryRestRequest = { at, ids: snapshot }
		const text = typeof note === 'string' ? note.trim() : ''
		audit.append({ kind: 'memory-rest-open-requested', note: text, sessionId, count: snapshot.length })
		return { at, ids: [...snapshot], expiresAt: at + MEMORY_REST_REQUEST_WINDOW_MS, windowMs: MEMORY_REST_REQUEST_WINDOW_MS }
	}

	function activeMemoryRestRequest(now = Date.now()) {
		if (!memoryRestRequest) return undefined
		if (now - memoryRestRequest.at > MEMORY_REST_REQUEST_WINDOW_MS) return undefined
		return {
			at: memoryRestRequest.at,
			ids: [...(memoryRestRequest.ids ?? [])],
			expiresAt: memoryRestRequest.at + MEMORY_REST_REQUEST_WINDOW_MS,
			windowMs: MEMORY_REST_REQUEST_WINDOW_MS,
		}
	}

	/**
	 * 主会话同意管理员翻开「不想提起」。只对仍有效的请求生效，也只覆盖请求时那批编号；
	 * 可以传 ids 只同意其中几条；未传 ids 才同意请求快照里的全部。
	 */
	function agreeMemoryRestOpen({ reason, sessionId, ids } = {}) {
		const at = Date.now()
		const request = activeMemoryRestRequest(at)
		if (!request) throw new Error('现在没有正在等你回应的「翻开」请求；管理员先递小纸条请求，再由你决定要不要同意。')
		const requested = new Set(request.ids)
		const picked = ids === undefined ? [...requested] : [...new Set((Array.isArray(ids) ? ids : []).filter((id) => requested.has(id)))]
		if (picked.length === 0) {
			throw new Error('这次请求里没有你指定的记忆段；能同意的只有请求时已经标着「不想提起」的那几段。')
		}
		const text = typeof reason === 'string' ? reason.trim() : ''
		memoryRestConsent = { at, reason: text, sessionId, ids: picked }
		memoryRestRequest = null
		memoryRestDeclined = null
		audit.append({ kind: 'memory-rest-open-agreed', reason: text, sessionId, count: picked.length })
		return { at, expiresAt: at + MEMORY_REST_OPEN_WINDOW_MS, windowMs: MEMORY_REST_OPEN_WINDOW_MS, reason: text, ids: [...picked], count: picked.length }
	}

	/** 主会话说「今天先不想翻」：撤回这条请求，今天内不再递同一请求；不是删除、不是永久的拒绝。 */
	function declineMemoryRestOpen({ reason, sessionId } = {}) {
		const at = Date.now()
		if (!activeMemoryRestRequest(at)) throw new Error('现在没有正在等你回应的「翻开」请求。')
		const text = typeof reason === 'string' ? reason.trim() : ''
		const day = dateKey(at, config.timeZone)
		memoryRestDeclined = { day, at, reason: text, sessionId }
		memoryRestRequest = null
		audit.append({ kind: 'memory-rest-open-declined', reason: text, sessionId, day })
		return { at, day, reason: text }
	}

	function memoryRestDeclinedToday(now = Date.now()) {
		if (!memoryRestDeclined) return undefined
		if (memoryRestDeclined.day !== dateKey(now, config.timeZone)) return undefined
		return { ...memoryRestDeclined }
	}

	/** 当前生效中的「不想提起」同意（窗口内）；没有就返回 undefined。ids 是这次同意覆盖的编号。 */
	function activeMemoryRestConsent(now = Date.now()) {
		if (!memoryRestConsent) return undefined
		if (now - memoryRestConsent.at > MEMORY_REST_OPEN_WINDOW_MS) return undefined
		return {
			...memoryRestConsent,
			ids: [...(memoryRestConsent.ids ?? [])],
			expiresAt: memoryRestConsent.at + MEMORY_REST_OPEN_WINDOW_MS,
			windowMs: MEMORY_REST_OPEN_WINDOW_MS,
		}
	}

	function memoryRestUnlocked(now = Date.now()) {
		return Boolean(activeMemoryRestConsent(now))
	}

	// ------------------------------------------------------------ 人对你的印象卡：管理员同意，主会话才能读

	/** 管理员在界面同意某一张主桌会话读「人对你的印象卡」；窗口只对这张主桌有效。 */
	function consentHumanImpressionRead({ reason, sessionId } = {}) {
		if (typeof sessionId !== 'string' || sessionId === '') throw new Error('现在没有明确锁定的主桌，没人可以接受这次允许。')
		const at = Date.now()
		const text = typeof reason === 'string' ? reason.trim() : ''
		humanImpressionConsent = { at, reason: text, sessionId }
		audit.append({ kind: 'human-impression-read-consent', reason: text, sessionId })
		return { at, expiresAt: at + HUMAN_IMPRESSION_READ_WINDOW_MS, windowMs: HUMAN_IMPRESSION_READ_WINDOW_MS }
	}

	function activeHumanImpressionConsent(now = Date.now()) {
		if (!humanImpressionConsent) return undefined
		if (now - humanImpressionConsent.at > HUMAN_IMPRESSION_READ_WINDOW_MS) return undefined
		return { ...humanImpressionConsent, expiresAt: humanImpressionConsent.at + HUMAN_IMPRESSION_READ_WINDOW_MS, windowMs: HUMAN_IMPRESSION_READ_WINDOW_MS }
	}

	/** 只有当时被允许的那张主桌会话能用；别的桌、子会话都不匹配。 */
	function humanImpressionUnlocked(sessionId, now = Date.now()) {
		const consent = activeHumanImpressionConsent(now)
		return Boolean(consent && typeof sessionId === 'string' && consent.sessionId === sessionId)
	}

	// ------------------------------------------------------------ 作息表：两把钥匙

	/** 主会话同意打开某一条作息（智能体调 `agree_schedule` 时登记）。 */
	function agreeSchedule({ id, reason, sessionId } = {}) {
		const entry = findEntry(paths, id)
		if (!entry) throw new Error('作息表里没有这一条')
		const at = Date.now()
		const text = typeof reason === 'string' && reason.trim() !== '' ? reason.trim() : ''
		scheduleConsents.set(entry.id, { at, reason: text, sessionId })
		audit.append({ kind: 'schedule-open-agreed', schedule: entry.id, reason: text, sessionId })
		return { id: entry.id, at, expiresAt: at + config.dedupWindowMs, windowMs: config.dedupWindowMs }
	}

	/** 某一条作息当前有没有生效中的管理员声明。 */
	function activeScheduleDeclaration(id) {
		const d = scheduleDeclarations.get(id)
		if (!d) return undefined
		if (Date.now() - d.at > config.dedupWindowMs) return undefined
		return d
	}

	/** 当前还有哪些作息条目的管理员声明在等主会话同意（工具单自动浮出用）。 */
	function listActiveScheduleDeclarations(now = Date.now()) {
		const out = []
		for (const [id, d] of scheduleDeclarations) {
			if (now - d.at > config.dedupWindowMs) continue
			out.push({ ...d, id })
		}
		return out
	}

	/** 某一条作息当前有没有生效中的主会话同意。 */
	function activeScheduleConsent(id) {
		const c = scheduleConsents.get(id)
		if (!c) return undefined
		if (Date.now() - c.at > config.dedupWindowMs) return undefined
		return c
	}

	/** 某一条作息是否放行：管理员声明 + 主会话同意，两把钥匙都要在窗口内。 */
	function scheduleUnlocked(id) {
		return Boolean(activeScheduleDeclaration(id) && activeScheduleConsent(id))
	}

	/** 这个路径有没有生效中的主会话同意。 */
	function hasOpenConsent(abs) {
		const c = openConsents.get(abs)
		return Boolean(c && Date.now() - c.at <= config.dedupWindowMs)
	}

	/** 某个空间当前有没有生效中的管理员声明。 */
	function activeSpaceDeclaration(spaceId) {
		const now = Date.now()
		for (const [abs, d] of declarations) {
			if (spaceKindOfPath(paths, abs) === spaceId && now - d.at <= config.dedupWindowMs) return d
		}
		return undefined
	}

	/** 某个空间当前有没有生效中的主会话同意。 */
	function activeSpaceConsent(spaceId) {
		const now = Date.now()
		for (const [abs, c] of openConsents) {
			if (spaceKindOfPath(paths, abs) === spaceId && now - c.at <= config.dedupWindowMs) return c
		}
		return undefined
	}

	/** 百宝箱 / 住处：管理员声明了、主会话也同意了，才算放行。黑盒永远不放行。 */
	function spaceUnlocked(spaceId) {
		if (spaceId === 'blackbox') return false
		return Boolean(activeSpaceDeclaration(spaceId) && activeSpaceConsent(spaceId))
	}

	// ------------------------------------------------------------ 钥匙扣调档：档位由主会话决定，管理员改也要两把钥匙

	/** 待放行的调档申请：keyword → { at, from, to, reason, sessionId } */
	const tierRequests = new Map()
	/** 同时挂着的申请上限：超过就丢最旧的一条，避免界面被刷爆内存。 */
	const TIER_REQUEST_MAX = 20

	function normalizeKeywordText(raw) {
		return typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
	}

	function pruneTierRequests(now) {
		for (const [key, request] of tierRequests) {
			if (now - request.at > config.dedupWindowMs) tierRequests.delete(key)
		}
	}

	/**
	 * 管理员申请改档（第一把钥匙：声明）。只登记申请，不改档；
	 * 要主会话放行（`agree_tier_change`）之后才落地。
	 *
	 * @param {{ keyword: string, from?: string|null, to: string, reason?: string, sessionId?: string }} input
	 */
	function requestTierChange({ keyword, from, to, reason, sessionId } = {}) {
		const key = normalizeKeywordText(keyword)
		if (key === '') throw new Error('keyword 不能为空')
		const target = normalizeKeywordText(to)
		if (target === '') throw new Error('to 不能为空')
		const at = Date.now()
		pruneTierRequests(at)
		if (tierRequests.size >= TIER_REQUEST_MAX && !tierRequests.has(key)) {
			const oldest = [...tierRequests.entries()].sort((a, b) => a[1].at - b[1].at)[0]
			if (oldest) tierRequests.delete(oldest[0])
		}
		const request = {
			keyword: key,
			from: typeof from === 'string' && from !== '' ? from : null,
			to: target,
			reason: typeof reason === 'string' ? reason.trim() : '',
			sessionId,
			at,
		}
		tierRequests.set(key, request)
		return { ...request, expiresAt: at + config.dedupWindowMs, windowMs: config.dedupWindowMs }
	}

	/** 某个关键词有没有生效中的调档申请（窗口内、还没被放行/驳回/撤回）。 */
	function activeTierRequest(keyword, now = Date.now()) {
		const key = normalizeKeywordText(keyword)
		const request = tierRequests.get(key)
		if (!request) return undefined
		if (now - request.at > config.dedupWindowMs) {
			tierRequests.delete(key)
			return undefined
		}
		return request
	}

	/** 全部生效中的调档申请（按申请时间先后）。 */
	function listTierRequests(now = Date.now()) {
		pruneTierRequests(now)
		return [...tierRequests.values()]
			.sort((a, b) => a.at - b.at)
			.map((r) => ({ ...r, expiresAt: r.at + config.dedupWindowMs, windowMs: config.dedupWindowMs }))
	}

	/** 取出并作废一条申请：一条申请只能放行（或驳回、撤回）一次。 */
	function takeTierRequest(keyword, now = Date.now()) {
		const request = activeTierRequest(keyword, now)
		if (!request) return undefined
		tierRequests.delete(request.keyword)
		return request
	}

	/** 管理员撤回申请。 */
	function cancelTierRequest(keyword, now = Date.now()) {
		return takeTierRequest(keyword, now)
	}

	// ------------------------------------------------------------ 智能体侧同意（0 级宪法第二把钥匙）

	/**
	 * 智能体侧同意改 0 级宪法：智能体调用 `agree_constitution` 时登记，窗口内有效。
	 *
	 * @param {{ reason: string, sessionId?: string }} input
	 * @returns {{ at: number, expiresAt: number, windowMs: number, reason: string }}
	 */
	function consentConstitution({ reason, sessionId } = {}) {
		const text = typeof reason === 'string' ? reason.trim() : ''
		if (text === '') throw new Error('reason 不能为空：请写明你为什么同意改 0 级宪法')
		const at = Date.now()
		consents.push({ at, reason: text, sessionId })
		while (consents.length > 50) consents.shift()
		audit.append({ kind: 'constitution-consent', reason: text, sessionId })
		return { at, expiresAt: at + config.dedupWindowMs, windowMs: config.dedupWindowMs, reason: text }
	}

	/** 当前生效的智能体侧同意（窗口内最近一次）；没有就返回 undefined。 */
	function activeConstitutionConsent(now = Date.now()) {
		for (let i = consents.length - 1; i >= 0; i--) {
			const c = consents[i]
			if (now - c.at <= config.dedupWindowMs) return c
		}
		return undefined
	}

	/**
	 * 界面在声明窗口内读到了内容：声明算落地，不再补 declared-only。
	 * @param {string} abs 文件绝对路径。
	 * @returns {boolean} 是否有生效中的声明。
	 */
	function confirmUiRead(abs) {
		const d = activeDeclaration(abs)
		if (!d) return false
		if (!d.uiReadAt) {
			d.uiReadAt = Date.now()
			audit.append({ kind: 'admin-open-confirmed', by: 'ui', path: d.rel })
		}
		return true
	}

	/**
	 * 已知的管理员侧改动（界面导入等）：更新基线，扫描不再重复通知。
	 * @param {string} abs 文件绝对路径。
	 * @param {string} hash 写入后的内容指纹。
	 */
	function noteKnownChange(abs, hash) {
		const at = Date.now()
		seen.set(abs, { hash, at })
		detections.set(abs, { at, notified: true })
		const d = activeDeclaration(abs)
		if (d) d.changeDetectedAt = at
	}

	/** 工具调用碰到受保护的文件（私人日记 / 人格文件）。 */
	function onToolAccess(absList, exec) {
		const now = Date.now()
		for (const abs of absList) {
			const d = activeDeclaration(abs)
			if (d) {
				if (!d.toolConfirmedAt) {
					d.toolConfirmedAt = now
					audit.append({ kind: 'admin-open-confirmed', by: 'tool', tool: exec?.name, path: d.rel, sessionId: exec?.agent?.id })
				}
				continue
			}
			audit.append({ kind: aiAccessAuditKind(abs), tool: exec?.name, path: labelOf(abs), sessionId: exec?.agent?.id })
			for (const [otherAbs, od] of declarations) {
				if (otherAbs === abs || now - od.at > config.dedupWindowMs || od.mismatchNotified) continue
				mismatch(
					`想看看 ${od.rel}，但工具实际访问的是 ${labelOf(abs)}`,
					`管理员想看一眼「${od.rel}」，但工具实际访问的${nounOf(abs)}是「${labelOf(abs)}」。`,
					od,
				)
			}
		}
	}

	/** 管理员侧的文件变化（外部编辑器保存/删除）。 */
	function onExternalChange(abs, change) {
		const now = Date.now()
		const rel = labelOf(abs)
		const noun = nounOf(abs)
		const d = activeDeclaration(abs)
		if (d) {
			d.changeDetectedAt = now
			detections.set(abs, { at: now, notified: true })
			audit.append({ kind: adminChangeAuditKind(abs), pair: 'declared+detected', change, path: rel })
			return { notified: false, label: 'declared+detected', kind: kindOf(abs) }
		}
		const prev = detections.get(abs)
		if (prev && now - prev.at <= config.dedupWindowMs) {
			audit.append({ kind: adminChangeAuditKind(abs), pair: 'duplicate', change, path: rel })
			return { notified: false, label: 'duplicate', kind: kindOf(abs) }
		}
		detections.set(abs, { at: now, notified: true })
		audit.append({ kind: adminChangeAuditKind(abs), pair: 'detected-only', change, path: rel })
		const verb = change === 'deleted' ? '删除' : '修改'
		notifier.notify({
			kind: 'detected-only',
			summary: `${noun} ${rel} 被管理员侧${verb}了`,
			text: `〔如我所书·小纸条〕管理员侧${verb}了${noun}：${rel}\n（没在输入框见到 ${config.adminOpenPrefix}，外部编辑器的保存按管理员侧改动处理。）`,
		})
		return { notified: true, label: 'detected-only', kind: kindOf(abs) }
	}

	function checkExpiries() {
		const now = Date.now()
		for (const [abs, d] of declarations) {
			if (now - d.at <= config.dedupWindowMs) continue
			declarations.delete(abs)
			if (!d.toolConfirmedAt && !d.changeDetectedAt && !d.uiReadAt && !d.expiryNotified) {
				d.expiryNotified = true
				audit.append({ kind: 'admin-open-declared-only', path: d.rel, declaredAt: isoTime(d.at) })
				notifier.notify({
					kind: 'declared-only',
					summary: `管理员想看一眼 ${d.rel}，不过后来没打开也没改`,
					text: `〔如我所书·小纸条〕管理员之前想看一眼「${d.rel}」，但在 ${Math.round(config.dedupWindowMs / 1000)} 秒内没有看到实际打开或改动。`,
				})
			}
		}
		for (const [abs, det] of detections) {
			if (now - det.at > config.dedupWindowMs) detections.delete(abs)
		}
		for (const [abs, c] of openConsents) {
			if (now - c.at > config.dedupWindowMs) openConsents.delete(abs)
		}
		for (const [abs, w] of aiWrites) {
			if (now - w.at > config.aiTouchWindowMs) aiWrites.delete(abs)
		}
	}

	/**
	 * 递归列出被监听目录里的文件（最多三层，与私人空间列表同口径）。
	 *
	 * 只看顶层会漏掉子目录里的改动；更糟的是，智能体往子目录写过文件后会被
	 * `markAiWrite` 记进 `seen`，下一轮扫描却找不到它，误报成「被管理员侧删除」。
	 * 符号链接只在真实路径仍落在这个目录里时才跟随，避免软链把监听带到外面。
	 */
	function listWatchedFiles(target, match) {
		const out = []
		const realRoot = realPathOf(target)
		const walk = (current, depth) => {
			let names
			try {
				names = readdirSync(current)
			} catch {
				return
			}
			for (const name of names) {
				const abs = join(current, name)
				let st
				try {
					st = lstatSync(abs)
				} catch {
					continue
				}
				if (st.isSymbolicLink()) {
					const real = realPathOf(abs)
					if (real === realRoot || !isUnder(realRoot, real)) continue
					try {
						st = statSync(real)
					} catch {
						continue
					}
				}
				if (st.isDirectory()) {
					if (depth < 3) walk(abs, depth + 1)
					continue
				}
				if (st.isFile() && match(name)) out.push(abs)
			}
		}
		walk(target, 0)
		return out
	}

	function scan() {
		try {
			checkExpiries()
			const now = Date.now()
			const present = new Set()
			for (const { dir, match } of WATCHED) {
				const target = dir()
				if (!existsSync(target)) continue
				for (const abs of listWatchedFiles(target, match)) {
					present.add(abs)
					const text = readTextIfExists(abs)
					if (text === undefined) continue
					const hash = sha256(text)
					const prev = seen.get(abs)
					if (!prev) {
						seen.set(abs, { hash, at: now }) // 首次见到：建立基线，不通知
						continue
					}
					if (prev.hash === hash) continue
					seen.set(abs, { hash, at: now })
					if (isAiAttributed(abs, hash)) {
						aiWrites.set(abs, { hash, at: now })
						audit.append({ kind: aiWriteAuditKind(abs), path: labelOf(abs) })
						continue
					}
					onExternalChange(abs, 'modified')
				}
			}
			if (baselineDone) {
				for (const abs of [...seen.keys()]) {
					if (present.has(abs)) continue
					seen.delete(abs)
					// 只有被监听的目录里的文件才判删除；别的路径（宪法等）只是路过
					if (!isWatched(abs)) continue
					onExternalChange(abs, 'deleted')
				}
			}
			baselineDone = true
		} catch (e) {
			logger.warn?.(`私人日记扫描失败：${String(e?.message ?? e)}`)
		}
	}

	function start() {
		for (const { dir } of WATCHED) ensureDir(dir())
		scan()
		if (!config.features.fileChanged) return
		for (const { dir } of WATCHED) {
			const target = dir()
			try {
				const watcher = watch(target, { persistent: false }, () => {
					clearTimeout(debounce)
					debounce = setTimeout(scan, 250)
				})
				watcher.on?.('error', (e) => logger.warn?.(`监听 ${target} 出错：${String(e?.message ?? e)}`))
				watchers.push(watcher)
			} catch (e) {
				logger.warn?.(`监听 ${target} 不可用，改用轮询：${String(e?.message ?? e)}`)
			}
		}
		if (config.watchIntervalMs > 0) {
			timer = setInterval(scan, config.watchIntervalMs)
			timer.unref?.()
		}
	}

	function dispose() {
		if (timer) clearInterval(timer)
		if (debounce) clearTimeout(debounce)
		timer = null
		debounce = null
		for (const watcher of watchers.splice(0)) {
			try {
				watcher.close()
			} catch {
				// 已关闭
			}
		}
	}

	return {
		start,
		dispose,
		scan,
		declare,
		onToolAccess,
		onExternalChange,
		hasActiveDeclaration,
		agreeOpen,
		hasOpenConsent,
		agreeSchedule,
		activeScheduleDeclaration,
		listActiveScheduleDeclarations,
		requestMemoryRestOpen,
		activeMemoryRestRequest,
		agreeMemoryRestOpen,
		declineMemoryRestOpen,
		memoryRestDeclinedToday,
		activeMemoryRestConsent,
		memoryRestUnlocked,
		consentHumanImpressionRead,
		activeHumanImpressionConsent,
		humanImpressionUnlocked,
		activeScheduleConsent,
		scheduleUnlocked,
		activeSpaceDeclaration,
		activeSpaceConsent,
		spaceUnlocked,
		requestTierChange,
		activeTierRequest,
		listTierRequests,
		takeTierRequest,
		cancelTierRequest,
		consentConstitution,
		activeConstitutionConsent,
		confirmUiRead,
		noteKnownChange,
		markAiWrite,
		markPending,
		clearPending,
		isAiAttributed,
	}
}
