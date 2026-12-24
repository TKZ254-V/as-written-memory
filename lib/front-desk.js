/**
 * 主桌（明确锁定的前台桌）与「一屋多桌」。
 *
 * 一个智能体就是一个家：各张桌共享人格、记忆、档案和审计，但上下文与压缩各自独立。
 * 前台桌（主桌）是一根明确的指针：它既是「没有明确来源的系统通知默认送到哪里」，
 * 也是唯一有主桌权限的桌——只有当前主桌能发起换桌、修改人格。
 * 自动选择（最近活跃的在线顶层桌）只在没有明确主桌时兜底默认通知，不赋主桌权限。
 * 管理员另有独立于日常征询的急救改派通道（emergencySetMainDesk），用于旧主桌损坏等紧急情况。
 *
 * 管理员发起换桌：先向旧主桌征询，旧主桌调用 agree_front_desk 同意后生效。
 * 当前主桌自行发起换桌：只在新、旧两张桌各通知管理员，不经过管理员审查。
 *
 * 状态与「换桌簿」同写一份 `运行/front-desk.json`（current / request / outbox / history / agentMoves）。
 * `outbox` 是指针变更的可靠告知队列：先落盘，再按 sessionId 精准投递——目标桌空闲时用 followup 唤醒，
 * 忙时用 steer 进入下一步；离线桌等醒来补投。换桌征询和每次换桌的知会都要进入对应桌的正文，不能停在后台。
 * @module
 */
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { applyTermsBoth, loadTerms } from './terms.js'
import { dateKey, ensureDir, isRecord, isoTime, randomId, readJson, writeJson } from './util.js'

export const FRONT_DESK_TAG = '〔如我所书·换桌〕'
/** 换桌征询的有效期：不是普通通知的两三分钟去重窗口。 */
export const FRONT_DESK_REQUEST_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const FRONT_DESK_HISTORY_LIMIT = 100
/** 当前主桌的智能体每天最多自己发起多少次换桌；管理员发起的征询 / 急救改派不占这个次数。 */
export const FRONT_DESK_AGENT_MOVES_PER_DAY = 1

export const FRONT_DESK_TEMPLATE_KEYS = Object.freeze([
	'askText',
	'oldText',
	'newText',
	'agentOldText',
	'agentNewText',
])

/** 可用的占位符；模板里出现别的 {{…}} 会被拒绝，避免管理员写了却没人替换。 */
export const FRONT_DESK_PLACEHOLDERS = Object.freeze([
	'oldId',
	'oldTitle',
	'oldShort',
	'oldSnippet',
	'oldLastActiveAt',
	'newId',
	'newTitle',
	'newShort',
	'newSnippet',
	'newLastActiveAt',
	'reason',
	'time',
	'actor',
	'actorId',
	'requestId',
	'expiresAt',
])

/**
 * 默认文案。给管理员看的都是可改的模板；`{{…}}` 由系统替换。
 * 默认用第一人称：换的是默认收件桌，不是「旧主桌退位」。
 */
export const FRONT_DESK_DEFAULT_TEMPLATES = Object.freeze({
	askText: [
		'管理员想把你现在的前台桌搬到「{{newTitle}}」（{{newId}}）去聊，先来问问你的意思。',
		'原因：{{reason}}',
		'目标桌最近活跃：{{newLastActiveAt}}',
		'最近一句：{{newSnippet}}',
		'',
		'搬的是默认收件桌：对话、记忆、人格、日记和档案都还在这间屋里，不会被搬走或复制。',
	].join('\n'),
	oldText:
		'前台桌已经搬到「{{newTitle}}」（{{newId}}）了。搬的是默认收件桌；这桌的对话、记忆、人格、日记和档案都还在同一间屋里，有来源的小纸条仍会回到这桌。',
	newText:
		'从现在起，你是前台桌（默认收件桌）了。以后没有明确来源的系统小纸条默认送到这里；旧桌「{{oldTitle}}」（{{oldId}}）的对话还留在原处。记忆、人格、日记和档案仍是同一份。',
	agentOldText:
		'前台桌已经由这桌搬到「{{newTitle}}」（{{newId}}）了（这次是主桌自己发起的）。原因：{{reason}}。这桌的对话、记忆、人格、日记和档案都还在同一间屋里，有来源的小纸条仍会回到这桌。',
	agentNewText:
		'从现在起，你是前台桌（默认收件桌）了。原桌：「{{oldTitle}}」（{{oldId}}）；现桌：「{{newTitle}}」（{{newId}}）。原因：{{reason}}。以后没有明确来源的系统小纸条默认送到这里；两份对话不会自动合并，记忆、人格、日记和档案仍是同一份。',
})

export function frontDeskStateFile(paths) {
	return paths.frontDesk ?? join(paths.runDir, 'front-desk.json')
}

export function frontDeskTemplatesFile(paths) {
	return paths.frontDeskTemplates ?? join(paths.runDir, 'front-desk-templates.json')
}

function emptyState() {
	return { version: 1, current: null, request: null, outbox: [], history: [], agentMoves: null, updatedAt: null }
}

function emptyTemplates() {
	return { templates: { ...FRONT_DESK_DEFAULT_TEMPLATES }, defaults: { ...FRONT_DESK_DEFAULT_TEMPLATES }, overridden: [] }
}

/** 稳定短标：用于请文案里快速指认一张桌。 */
export function sessionShortId(sessionId) {
	const raw = typeof sessionId === 'string' ? sessionId.trim() : ''
	const tail = raw.replace(/^session-/i, '')
	const first = tail.split('-')[0] ?? ''
	return (first || tail).slice(0, 8) || '未知'
}

/** 从管理员粘贴的会话 ID / 地址中取出 session-…；不保留 URL 上的令牌。 */
export function extractSessionId(raw) {
	if (typeof raw !== 'string') return undefined
	const s = raw.trim()
	if (s === '') return undefined
	const m = s.match(/session-[A-Za-z0-9_-]+/i)
	if (m) return m[0].replace(/[-_]+$/u, '')
	if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return `session-${s}`
	return undefined
}

function isPositiveTime(value) {
	return (typeof value === 'number' && Number.isFinite(value) && value > 0) || (typeof value === 'string' && Number.isFinite(Date.parse(value)))
}

function timeMs(value) {
	if (typeof value === 'number' && Number.isFinite(value)) return value
	if (typeof value === 'string') {
		const n = Date.parse(value)
		if (Number.isFinite(n)) return n
	}
	return undefined
}

/** 显示到分钟：2026-12-19 17:49（按配置时区）。 */
export function formatFrontDeskTime(value, timeZone = 'UTC') {
	const ms = timeMs(value)
	if (ms === undefined) return '未知'
	try {
		const parts = new Intl.DateTimeFormat('en-CA', {
			timeZone: timeZone || 'UTC',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23',
		}).formatToParts(new Date(ms))
		const get = (type) => parts.find((p) => p.type === type)?.value ?? ''
		return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`
	} catch {
		return new Date(ms).toISOString().slice(0, 16).replace('T', ' ')
	}
}

/**
 * 顶层根会话：没有父会话，delegationDepth 为 0/缺省，不是智能体子会话。
 * `side` / `rewind` 仍可能是用户可见的顶层桌，保留为可选。
 */
export function isTopLevelSessionHeader(header) {
	if (!isRecord(header)) return false
	if (header.parentSession) return false
	if (typeof header.delegationDepth === 'number' && header.delegationDepth > 0) return false
	if (header.origin === 'subagent') return false
	return true
}

/** Agent 对象是否属于顶层根会话。读不到拓扑信息时不自作判断（返回 true，由调用方再用别的证据确认）。 */
export function isTopLevelAgent(agent) {
	if (!agent?.id) return false
	const header = agent?.session?.header ?? agent?.header
	if (isRecord(header)) return isTopLevelSessionHeader(header)
	if (typeof agent?.delegationDepth === 'number' && agent.delegationDepth > 0) return false
	if (agent?.parentSession) return false
	if (agent?.origin === 'subagent') return false
	return true
}

function normalizeStoredRequest(raw) {
	if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id.trim() === '') return null
	if (!isRecord(raw.old) || typeof raw.old.sessionId !== 'string') return null
	if (!isRecord(raw.target) || typeof raw.target.sessionId !== 'string') return null
	if (!isRecord(raw.texts)) return null
	return raw
}

/** 读换桌状态（坏文件当空状态；通知与视图都从这一份读）。 */
export function readFrontDeskState(paths) {
	let raw
	try {
		raw = readJson(frontDeskStateFile(paths), undefined)
	} catch {
		raw = undefined
	}
	if (!isRecord(raw)) return emptyState()
	const current =
		isRecord(raw.current) && typeof raw.current.sessionId === 'string' && raw.current.sessionId.trim() !== '' ? raw.current : null
	const request = normalizeStoredRequest(raw.request)
	const outbox = Array.isArray(raw.outbox)
		? raw.outbox.filter((item) => isRecord(item) && typeof item.id === 'string' && typeof item.sessionId === 'string' && typeof item.text === 'string')
		: []
	const history = Array.isArray(raw.history) ? raw.history.filter(isRecord).slice(-FRONT_DESK_HISTORY_LIMIT) : []
	const agentMoves =
		isRecord(raw.agentMoves) && typeof raw.agentMoves.day === 'string' && Number.isFinite(raw.agentMoves.count)
			? { day: raw.agentMoves.day, count: Math.max(0, Math.floor(raw.agentMoves.count)) }
			: null
	return {
		version: 1,
		current,
		request,
		outbox,
		history,
		agentMoves,
		updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
	}
}

function writeState(paths, state, nowMs) {
	ensureDir(paths.runDir)
	writeJson(frontDeskStateFile(paths), {
		version: 1,
		current: state.current ?? null,
		request: state.request ?? null,
		outbox: state.outbox ?? [],
		history: (state.history ?? []).slice(-FRONT_DESK_HISTORY_LIMIT),
		agentMoves: state.agentMoves ?? null,
		updatedAt: isoTime(nowMs),
	})
}

/** 只读模板覆盖与生效值。 */
export function loadFrontDeskTemplates(paths) {
	let raw
	try {
		raw = readJson(frontDeskTemplatesFile(paths), undefined)
	} catch {
		raw = undefined
	}
	const stored = isRecord(raw) && isRecord(raw.templates) ? raw.templates : {}
	const overrides = {}
	for (const key of FRONT_DESK_TEMPLATE_KEYS) {
		const value = stored[key]
		if (typeof value === 'string' && value.trim() !== '') overrides[key] = value.trim()
	}
	return {
		templates: { ...FRONT_DESK_DEFAULT_TEMPLATES, ...overrides },
		defaults: { ...FRONT_DESK_DEFAULT_TEMPLATES },
		overridden: Object.keys(overrides),
	}
}

function templateFieldNames(key) {
	return key
}

/** 校验模板里的占位符与长度；不认识的 {{x}} 会直接告诉管理员可用清单。 */
export function validateFrontDeskTemplate(raw, key = '模板') {
	if (typeof raw !== 'string') throw new Error(`${templateFieldNames(key)} 必须是字符串`)
	const text = raw.trim()
	if (text === '') throw new Error(`${templateFieldNames(key)} 不能为空`)
	if (Array.from(text).length > 3000) throw new Error(`${templateFieldNames(key)} 太长（上限 3000 字）`)
	const allowed = new Set(FRONT_DESK_PLACEHOLDERS)
	for (const m of text.matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)) {
		if (!allowed.has(m[1])) {
			throw new Error(`文案里有不认识的占位符 {{${m[1]}}}；可用：${FRONT_DESK_PLACEHOLDERS.map((p) => `{{${p}}}`).join('、')}`)
		}
	}
	return text
}

/** 单次替换；替换进去的值不会被再次当成占位符扫描。 */
export function fillFrontDeskTemplate(template, vars = {}) {
	return String(template ?? '').replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (match, key) =>
		Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key] ?? '') : match,
	)
}

function textOfMessage(message) {
	if (!isRecord(message)) return ''
	const blocks = Array.isArray(message.content) ? message.content : []
	return blocks
		.filter((b) => isRecord(b) && b.type === 'text' && typeof b.text === 'string')
		.map((b) => b.text)
		.join('\n')
		.trim()
}

function clipSnippet(text, max = 160) {
	const oneLine = String(text ?? '')
		.replace(/\s+/g, ' ')
		.trim()
	if (oneLine === '') return null
	return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine
}

/** 子代理/子会话在 DSH 拓扑上不算根桌。 */
export function isDeskHeader(header) {
	if (!isRecord(header) || typeof header.id !== 'string') return false
	return isTopLevelSessionHeader(header)
}

export function createFrontDesk({ ctx, paths, config, audit, logger, getTerms, now = () => Date.now(), requestTtlMs = FRONT_DESK_REQUEST_TTL_MS }) {
	const tz = config.timeZone || 'UTC'
	const activity = new Map()
	let notifier

	function setNotifier(value) {
		notifier = value
	}

	function terms() {
		try {
			const value = typeof getTerms === 'function' ? getTerms() : undefined
			if (isRecord(value)) return value
		} catch {
			// 挂载早期读不到就按默认
		}
		try {
			return loadTerms(paths)
		} catch {
			return { agent: '智能体', admin: '管理员' }
		}
	}

	function tr(text) {
		return applyTermsBoth(String(text ?? ''), terms())
	}

	function auditEvent(entry) {
		try {
			audit?.append?.(entry)
		} catch {
			// 审计失败不能挡住换桌本身
		}
	}

	/**
	 * 今天（配置时区）已经由当前主桌的智能体自己发起过几次换桌。
	 * 优先读状态文件里的 agentMoves；没有这份新字段的旧家 / 旧数据，从换桌簿里的 agent-moved 事件回数。
	 */
	function agentMovesUsed(state, nowMs) {
		const today = dateKey(nowMs, tz)
		if (state?.agentMoves?.day === today) {
			return Number.isFinite(state.agentMoves.count) ? Math.max(0, Math.floor(state.agentMoves.count)) : 0
		}
		let count = 0
		for (const event of Array.isArray(state?.history) ? state.history : []) {
			if (event?.event !== 'agent-moved') continue
			const at = typeof event.at === 'string' ? Date.parse(event.at) : NaN
			if (Number.isFinite(at) && dateKey(at, tz) === today) count += 1
		}
		return count
	}

	/** 给界面 / 工具 / 状态视图用的今日额度。 */
	function agentMoveQuota(state, nowMs) {
		const used = agentMovesUsed(state, nowMs)
		return {
			day: dateKey(nowMs, tz),
			used,
			limit: FRONT_DESK_AGENT_MOVES_PER_DAY,
			remaining: Math.max(0, FRONT_DESK_AGENT_MOVES_PER_DAY - used),
		}
	}

	function agentMoveLimitError() {
		return `今天已经自己发起过 ${FRONT_DESK_AGENT_MOVES_PER_DAY} 次换桌了——每天只能由当前主桌的智能体自己发起 ${FRONT_DESK_AGENT_MOVES_PER_DAY} 次（按 ${tz} 的日期算，明天恢复）。请管理员发起换桌征询或用急救改派，这两种不占这个次数。`
	}

	function auditAgentMoveLimited(agent, state, nowMs) {
		const quota = agentMoveQuota(state, nowMs)
		auditEvent({
			kind: 'front-desk-agent-move-limited',
			sessionId: agent?.id ?? null,
			day: quota.day,
			used: quota.used,
			limit: quota.limit,
			summary: tr(`智能体今天自己发起换桌的次数已用完（${quota.used}/${quota.limit}）`),
			via: 'tool',
		})
		return quota
	}

	function service(name) {
		try {
			const got = ctx?.get?.(name)
			if (got !== undefined && got !== null) return got
		} catch {
			// 某些 Cordis 版本直接读会抛：退回属性
		}
		try {
			const got = ctx?.[name]
			if (got !== undefined && got !== null) return got
		} catch {
			// 不存在
		}
		return undefined
	}

	function agentsService() {
		return service('agents')
	}

	function liveAgent(id) {
		if (typeof id !== 'string' || id === '') return undefined
		const agents = agentsService()
		if (!agents) return undefined
		try {
			if (typeof agents.get === 'function') return agents.get(id) ?? undefined
		} catch {
			// 宿主服务暂时不可用
		}
		return undefined
	}

	/**
	 * 目标桌此刻不在线（冷会话）时，尽力请 sessionController.resolveAgent 把它恢复成在线 Agent，
	 * 这样换桌知会也能像在线桌一样 followup 唤醒，而不是等用户点开才补投。
	 * 旧宿主没有 sessionController、或恢复失败 / 超时，则返回 undefined，照旧留在 outbox 等补投。
	 */
	async function ensureAgentAwake(sessionId) {
		const existing = liveAgent(sessionId)
		if (existing) return existing
		const controller = service('sessionController')
		if (!controller || typeof controller.resolveAgent !== 'function') return undefined
		let timer
		try {
			const result = await Promise.race([
				controller.resolveAgent(sessionId),
				new Promise((resolve) => {
					timer = setTimeout(() => resolve({ __frontDeskTimeout: true }), 10000)
					if (typeof timer?.unref === 'function') timer.unref()
				}),
			])
			if (result?.__frontDeskTimeout === true) {
				logger?.warn?.(`唤醒离线桌超时（${sessionId}）：先留在待投递，等它上线再补`)
				return undefined
			}
			const resolved = result?.agent ?? liveAgent(sessionId)
			if (resolved) return resolved
			const error = result?.error
			logger?.warn?.(`唤醒离线桌失败（${sessionId}）：${String(error?.message ?? error ?? 'resolveAgent 没有返回 agent')}`)
		} catch (e) {
			logger?.warn?.(`唤醒离线桌失败（${sessionId}）：${String(e?.message ?? e)}`)
		} finally {
			if (timer) clearTimeout(timer)
		}
		return liveAgent(sessionId)
	}

	/**
	 * 换桌落盘（或发出征询）后、flushOutbox 之前调用：outbox 里若还有收件人当前不在线，
	 * 先在后台把那张桌恢复出来；随后 flushOutbox 才能把旧桌、新桌都唤醒，而不是等用户去点开。
	 */
	async function wakeOutboxRecipients(ids) {
		const pending = readFrontDeskState(paths).outbox.map((item) => item.sessionId)
		const targets = [...new Set((ids ?? []).filter((id) => typeof id === 'string' && id !== '' && pending.includes(id)))]
		if (targets.length === 0) return
		await Promise.all(
			targets.map(async (sessionId) => {
				if (liveAgent(sessionId)) return
				await ensureAgentAwake(sessionId)
			}),
		)
	}

	function trackActivity(agentId, at = now()) {
		if (typeof agentId === 'string' && agentId !== '') activity.set(agentId, at)
	}

	function recordHistory(state, event) {
		state.history = [...(state.history ?? []), event].slice(-FRONT_DESK_HISTORY_LIMIT)
	}

	function publicDesk(desk) {
		if (!isRecord(desk) || typeof desk.sessionId !== 'string') return null
		const title = typeof desk.title === 'string' && desk.title.trim() !== '' ? desk.title : `未命名桌（${sessionShortId(desk.sessionId)}）`
		return {
			sessionId: desk.sessionId,
			title,
			shortId: typeof desk.shortId === 'string' && desk.shortId !== '' ? desk.shortId : sessionShortId(desk.sessionId),
			live: desk.live === true,
			createdAt: isPositiveTime(desk.createdAt) ? isoTime(timeMs(desk.createdAt)) : null,
			lastActiveAt: isPositiveTime(desk.lastActiveAt) ? isoTime(timeMs(desk.lastActiveAt)) : null,
			snippet: typeof desk.snippet === 'string' && desk.snippet !== '' ? desk.snippet : null,
		}
	}

	/** 当前「明确锁定的主桌」的 sessionId；没有显式指针（只有自动选择/config 兜底）时返回 null。 */
	function mainSessionId() {
		const state = readFrontDeskState(paths)
		const id = state.current?.sessionId
		return typeof id === 'string' && id !== '' ? id : null
	}

	/**
	 * 是不是当前主桌。只在「显式指针 + 顶层根会话」两个条件都成立时才算：
	 * - 自动选择 / config mainSessionId 只决定默认收件，不赋主桌权限；
	 * - 子智能体、子会话永远不是主桌。
	 */
	function isCurrentMainAgent(agent) {
		if (!agent?.id || !isTopLevelAgent(agent)) return false
		return mainSessionId() === agent.id
	}

	function pairSummary(old, target) {
		return `${old?.title ?? '旧桌'} → ${target?.title ?? '目标桌'}`
	}

	function makeOutboxItem({ sessionId, role, kind, summary, text }) {
		return {
			id: `fdn-${randomId().slice(0, 12)}`,
			sessionId,
			role,
			kind,
			summary,
			text,
			form: 'front-desk',
			createdAt: isoTime(now()),
		}
	}

	function dropPendingAsks(state, requestId) {
		if (!Array.isArray(state.outbox)) return
		state.outbox = state.outbox.filter((item) => !(item.kind === 'front-desk-ask' && item.requestId === requestId))
	}

	/** 请求过期或已被别的路径作废时，把 request/outbox/history 一起收干净。 */
	async function retireRequest({ requestId, event, summary, reason, nowMs }) {
		let changed = false
		let request = null
		await withRootLock(paths.root, () => {
			const state = readFrontDeskState(paths)
			if (!state.request || (requestId && state.request.id !== requestId)) return
			request = state.request
			state.request = null
			dropPendingAsks(state, request.id)
			recordHistory(state, {
				at: isoTime(nowMs),
				event,
				requestId: request.id,
				by: 'system',
				bySessionId: null,
				from: { sessionId: request.old.sessionId, title: request.old.title ?? '' },
				to: { sessionId: request.target.sessionId, title: request.target.title ?? '' },
				reason: reason ?? null,
				summary,
			})
			writeState(paths, state, nowMs)
			changed = true
		})
		if (changed && request) {
			auditEvent({
				kind: `front-desk-${event === 'stale' ? 'stale' : event === 'expired' ? 'expired' : event === 'cancelled' ? 'cancelled' : event === 'rejected' ? 'rejected' : 'stale'}`,
				requestId: request.id,
				oldSessionId: request.old.sessionId,
				newSessionId: request.target.sessionId,
				summary,
				reason: reason ?? null,
				via: 'system',
			})
		}
		return changed
	}

	async function sweepExpired(nowMs) {
		const state = readFrontDeskState(paths)
		const request = state.request
		if (!request) return false
		const expires = timeMs(request.expiresAt)
		if (expires !== undefined && expires > nowMs) return false
		return retireRequest({
			requestId: request.id,
			event: 'expired',
			summary: tr(`搬到「${request.target.title ?? request.target.sessionId}」的换桌征询已过期，前台桌未变`),
			nowMs,
		})
	}

	async function clearMissingPointer(missingId, nowMs) {
		let cleared = false
		let retiredRequest = null
		await withRootLock(paths.root, () => {
			const state = readFrontDeskState(paths)
			if (state.current?.sessionId !== missingId) return
			const previousTitle = typeof state.current.title === 'string' ? state.current.title : ''
			state.current = null
			recordHistory(state, {
				at: isoTime(nowMs),
				event: 'pointer-missing',
				requestId: null,
				by: 'system',
				bySessionId: null,
				from: { sessionId: missingId, title: previousTitle },
				to: null,
				reason: null,
				summary: tr(`前台桌指向的会话 ${missingId} 已不在会话列表中，已清除指针并按自动选择`),
			})
			if (state.request && state.request.old.sessionId === missingId) {
				retiredRequest = state.request
				state.request = null
				dropPendingAsks(state, retiredRequest.id)
				recordHistory(state, {
					at: isoTime(nowMs),
					event: 'stale',
					requestId: retiredRequest.id,
					by: 'system',
					bySessionId: null,
					from: { sessionId: retiredRequest.old.sessionId, title: retiredRequest.old.title ?? '' },
					to: { sessionId: retiredRequest.target.sessionId, title: retiredRequest.target.title ?? '' },
					reason: '旧主桌已不存在',
					summary: tr(`换桌征询失效：旧主桌 ${missingId} 已不存在`),
				})
			}
			writeState(paths, state, nowMs)
			cleared = true
		})
		if (cleared) {
			auditEvent({
				kind: 'front-desk-pointer-cleared',
				sessionId: missingId,
				summary: tr(`前台桌指针指向的会话已不存在，已改回自动选择`),
				via: 'system',
			})
			if (retiredRequest) {
				auditEvent({
					kind: 'front-desk-stale',
					requestId: retiredRequest.id,
					oldSessionId: retiredRequest.old.sessionId,
					newSessionId: retiredRequest.target.sessionId,
					summary: tr(`换桌征询失效：旧主桌 ${missingId} 已不存在`),
					reason: '旧主桌已不存在',
					via: 'system',
				})
			}
		}
		return cleared
	}

	function chooseAuto(candidates) {
		const live = candidates.filter((c) => c.live)
		if (live.length === 0) return undefined
		let best
		let bestAt = -1
		let anyActivity = false
		for (const c of live) {
			const at = activity.get(c.sessionId) ?? 0
			if (at <= 0) continue
			anyActivity = true
			if (at > bestAt) {
				best = c
				bestAt = at
			}
		}
		if (anyActivity) return best
		// 还没收到过活动事件时，和通知投递保持一致：按 agents.list 的加载顺序取第一张顶层桌。
		// 不能一边看「最近标题更新时间」、一边又取 roots[0]，否则界面显示的前台桌与实际收件桌会不同。
		return live.slice().sort((a, b) => (a.liveOrder ?? Number.MAX_SAFE_INTEGER) - (b.liveOrder ?? Number.MAX_SAFE_INTEGER))[0]
	}

	async function readTitles(sq, ids) {
		const titles = new Map()
		if (!sq || ids.length === 0) return titles
		if (typeof sq.readTitleSnapshots === 'function') {
			try {
				const rows = await sq.readTitleSnapshots(ids)
				for (const row of Array.isArray(rows) ? rows : []) {
					const value = row?.status === 'fulfilled' ? row.value : undefined
					const title = value?.title?.title
					if (typeof row?.sessionId === 'string' && typeof title === 'string' && title.trim() !== '') {
						titles.set(row.sessionId, { title: title.trim(), updatedAt: timeMs(value?.title?.updatedAt) })
					}
				}
				if (titles.size > 0) return titles
			} catch {
				// 再试单会话接口
			}
		}
		if (typeof sq.readTitle === 'function') {
			for (const id of ids.slice(0, 80)) {
				try {
					const snap = await sq.readTitle(id)
					const title = snap?.title
					if (typeof title === 'string' && title.trim() !== '') {
						titles.set(id, { title: title.trim(), updatedAt: timeMs(snap?.updatedAt) })
					}
				} catch {
					// 某个会话读标题失败不影响其它桌
				}
			}
		}
		return titles
	}

	/** 读全部顶层桌：会话列表 + 当前 live 根会话兜底；标题与最近活跃用于让旧主桌认出目标。 */
	async function listCatalog() {
		const sq = service('sessionQuery')
		const liveRootsRaw = []
		const agents = agentsService()
		let liveAgents = []
		if (agents && typeof agents.list === 'function') {
			try {
				liveAgents = agents.list() ?? []
			} catch {
				liveAgents = []
			}
		}
		for (const agent of liveAgents) {
			if (isTopLevelAgent(agent)) liveRootsRaw.push(agent)
		}
		const liveIds = new Set(liveRootsRaw.map((a) => a.id))
		const liveOrder = new Map(liveRootsRaw.map((a, index) => [a.id, index]))

		let records = []
		let complete = false
		if (sq && typeof sq.listSessions === 'function') {
			try {
				const list = await sq.listSessions()
				records = Array.isArray(list) ? list : []
				complete = true
			} catch {
				records = []
				complete = false
			}
		}

		const byId = new Map()
		for (const record of records) {
			const header = record?.header ?? record
			if (!isDeskHeader(header)) continue
			if (!byId.has(header.id)) byId.set(header.id, { sessionId: header.id, header, live: record?.live === true })
			else if (record?.live === true) byId.get(header.id).live = true
		}
		for (const agent of liveRootsRaw) {
			if (!byId.has(agent.id)) {
				byId.set(agent.id, {
					sessionId: agent.id,
					header: agent.session?.header ?? agent.header ?? { id: agent.id },
					live: true,
				})
			} else byId.get(agent.id).live = true
		}

		const ids = [...byId.keys()]
		const titles = await readTitles(sq, ids)

		// live 会话如果有宿主元数据，把 lastPromptAt 也算进最近活跃
		const liveLastPrompt = new Map()
		if (sq && typeof sq.getListMetadata === 'function') {
			for (const agent of liveRootsRaw) {
				try {
					const meta = sq.getListMetadata(agent.session)
					if (isRecord(meta) && typeof meta.lastPromptAt === 'number' && meta.lastPromptAt > 0) liveLastPrompt.set(agent.id, meta.lastPromptAt)
				} catch {
					// 老宿主没有这个方法
				}
			}
		}

		const candidates = [...byId.values()]
			.map((row) => {
				const header = isRecord(row.header) ? row.header : {}
				const titleRow = titles.get(row.sessionId)
				const headerTitle = typeof header.title === 'string' && header.title.trim() !== '' ? header.title.trim() : ''
				const title = titleRow?.title ?? (headerTitle || `未命名桌（${sessionShortId(row.sessionId)}）`)
				const createdAt = timeMs(header.createdAt)
				const lastActiveAt = Math.max(
					titleRow?.updatedAt ?? 0,
					liveLastPrompt.get(row.sessionId) ?? 0,
					activity.get(row.sessionId) ?? 0,
					createdAt ?? 0,
				)
				return {
					sessionId: row.sessionId,
					title,
					shortId: sessionShortId(row.sessionId),
					live: row.live === true || liveIds.has(row.sessionId),
					liveOrder: liveOrder.get(row.sessionId) ?? Number.MAX_SAFE_INTEGER,
					createdAt: createdAt ?? undefined,
					lastActiveAt: lastActiveAt > 0 ? lastActiveAt : undefined,
				}
			})
			.sort((a, b) => (b.lastActiveAt ?? 0) - (a.lastActiveAt ?? 0) || a.sessionId.localeCompare(b.sessionId))

		return { candidates, complete }
	}

	/**
	 * 找一张桌（给「去某桌办事」等要用桌名 / 短标 / sessionId 指人的地方）：
	 * sessionId / 短标 / 完整桌名都认；重名要改用 sessionId；列表服务不可用时，带 session-… 的 id 仍可尝试。
	 * 只返回顶层根会话；子智能体 / 子会话不会被当成桌。
	 */
	async function resolveDesk(target) {
		const raw = typeof target === 'string' ? target.trim() : ''
		if (raw === '') return { ok: false, error: '请给一张桌的 sessionId、短标或桌名' }
		let catalog
		try {
			catalog = await listCatalog()
		} catch {
			catalog = { candidates: [], complete: false }
		}
		const sid = extractSessionId(raw)
		let matches = []
		if (sid) matches = catalog.candidates.filter((c) => c.sessionId === sid)
		if (matches.length === 0) {
			matches = catalog.candidates.filter((c) => c.sessionId === raw || c.shortId === raw || c.title === raw)
		}
		if (matches.length === 0 && sid && !catalog.complete) {
			return {
				ok: true,
				desk: {
					sessionId: sid,
					title: `未命名桌（${sessionShortId(sid)}）`,
					shortId: sessionShortId(sid),
					live: Boolean(liveAgent(sid)),
				},
			}
		}
		if (matches.length === 0) {
			return { ok: false, error: `没有找到「${raw}」这张桌。可以先用 front_desk_status 看看桌列表（sessionId / 短标 / 桌名）。` }
		}
		if (matches.length > 1) {
			const names = matches.map((m) => `${m.title}（${m.shortId}）`).join('、')
			return { ok: false, error: `有 ${matches.length} 张桌都匹配「${raw}」：${names}；请用 sessionId 指定。` }
		}
		return { ok: true, desk: matches[0] }
	}

	/** 最近一句与最近活跃时间：旧主桌同意前凭这个认人。 */
	async function recentInfo(sessionId) {
		const sq = service('sessionQuery')
		let events = []
		if (sq && typeof sq.readSurface === 'function') {
			try {
				const snap = await sq.readSurface(sessionId)
				events = Array.isArray(snap?.events) ? snap.events : []
			} catch {
				events = []
			}
		}
		if ((!events || events.length === 0) && sq && typeof sq.readSession === 'function') {
			try {
				const snap = await sq.readSession(sessionId)
				events = Array.isArray(snap?.events) ? snap.events : []
			} catch {
				events = []
			}
		}
		let latestHuman
		let latestAssistant
		let latestTime = 0
		for (const ev of events) {
			const when = typeof ev?.time === 'number' ? ev.time : 0
			if (when > latestTime) latestTime = when
			if (ev?.type === 'user/message') {
				const text = textOfMessage(ev.data)
				if (text && ev.data?.source?.kind === 'user') latestHuman = text
			} else if (ev?.type === 'assistant/message') {
				const text = textOfMessage(ev.data?.message)
				if (text) latestAssistant = text
			}
		}
		return { snippet: clipSnippet(latestHuman ?? latestAssistant ?? ''), lastActiveAt: latestTime > 0 ? latestTime : undefined }
	}

	async function enrichDesk(desk) {
		if (!desk) return desk
		const info = await recentInfo(desk.sessionId)
		const baseAt = isPositiveTime(desk.lastActiveAt) ? timeMs(desk.lastActiveAt) ?? 0 : 0
		return {
			...desk,
			snippet: info.snippet ?? null,
			lastActiveAt: Math.max(baseAt, info.lastActiveAt ?? 0) || undefined,
		}
	}

	function buildVars({ old, target, reason, requestId, expiresAt, actorKind, actorId, nowMs }) {
		const t = terms()
		const oldTitle = old?.title || (old?.sessionId ? `未命名桌（${sessionShortId(old.sessionId)}）` : '旧桌')
		const newTitle = target?.title || (target?.sessionId ? `未命名桌（${sessionShortId(target.sessionId)}）` : '目标桌')
		const reasonText = typeof reason === 'string' && reason.trim() !== '' ? reason.trim() : '未说明原因'
		return {
			oldId: old?.sessionId ?? '',
			oldTitle,
			oldShort: old?.sessionId ? old.shortId ?? sessionShortId(old.sessionId) : '',
			oldSnippet: old?.snippet ?? '（没有读到最近一句）',
			oldLastActiveAt: isPositiveTime(old?.lastActiveAt) ? formatFrontDeskTime(old.lastActiveAt, tz) : '未知',
			newId: target?.sessionId ?? '',
			newTitle,
			newShort: target?.sessionId ? target.shortId ?? sessionShortId(target.sessionId) : '',
			newSnippet: target?.snippet ?? '（没有读到最近一句）',
			newLastActiveAt: isPositiveTime(target?.lastActiveAt) ? formatFrontDeskTime(target.lastActiveAt, tz) : '未知',
			reason: reasonText,
			time: formatFrontDeskTime(nowMs, tz),
			actor: actorKind === 'agent' ? t.agent : t.admin,
			actorId: actorId ?? '',
			requestId: requestId ?? '',
			expiresAt: expiresAt ? formatFrontDeskTime(expiresAt, tz) : '',
		}
	}

	function askFooter(vars) {
		return [
			`〔申请编号：${vars.requestId} · 有效至 ${vars.expiresAt}。`,
			`只认旧主桌（${vars.oldTitle} / ${vars.oldId}）的答复：同意请调用 agree_front_desk，requestId 传 ${vars.requestId}；`,
			`不同意请调用 agree_front_desk，并把 approve 传 false。〕`,
		].join('\n')
	}

	function buildAskText(template, vars) {
		return `${FRONT_DESK_TAG}\n${fillFrontDeskTemplate(template, vars)}\n\n${askFooter(vars)}`
	}

	function buildNoticeText(template, vars) {
		return `${FRONT_DESK_TAG}\n${fillFrontDeskTemplate(template, vars)}`
	}

	function templateOrDefault(override, template) {
		if (typeof override === 'string' && override.trim() !== '') return validateFrontDeskTemplate(override)
		return validateFrontDeskTemplate(template)
	}

	function queueAudit(item, mode) {
		auditEvent({
			kind: 'front-desk-notice',
			noticeId: item.id,
			sessionId: item.sessionId,
			role: item.role,
			notice: item.kind,
			summary: item.summary,
			mode,
			requestId: item.requestId ?? null,
			via: 'front-desk',
		})
	}

	/** 给某张桌的待投递通知：落盘在 state.outbox，只有真正投递（followup / steer / inject）成功才移走。 */
	function addOutboxItem(state, item, nowMs) {
		state.outbox.push(item)
		queueAudit(item, 'queued')
		void nowMs
	}

	/**
	 * 把 outbox 里的待投消息按 sessionId 直投；离线或投递失败的继续留在 outbox。
	 * 换桌消息必须真的进到对方正文并激活它：目标桌空闲时 followup 唤醒一轮，忙时 steer 进下一步
	 * （和 notify() 的规则一致）；只有旧宿主没有这两个方法时才退回 inject。
	 * 只在目标 agent 接收后移除，做到可重试、不串桌、不重复。
	 */
	function flushOutbox(onlyAgentId) {
		const delivered = []
		const deliveryModes = new Map()
		const remainingCount = { count: 0 }
		try {
			withRootLock(paths.root, () => {
				const state = readFrontDeskState(paths)
				if (state.outbox.length === 0) return
				const deliveredIds = new Set()
				for (const item of state.outbox) {
					if (onlyAgentId && item.sessionId !== onlyAgentId) continue
					const agent = liveAgent(item.sessionId)
					if (!agent) continue
					try {
						const message =
							typeof notifier?.makeMessage === 'function'
								? notifier.makeMessage(item.summary, item.text, item.form ?? 'front-desk')
								: {
										id: randomId(),
										role: 'user',
										content: [{ type: 'text', text: item.text }],
										source: { kind: 'ru-wo-su-shu', form: item.form ?? 'front-desk', summary: item.summary },
									}
						const wakeMode = agent.status === 'running' ? 'steer' : 'followup'
						const mode =
							typeof agent[wakeMode] === 'function'
								? wakeMode
								: typeof agent.inject === 'function'
									? 'inject'
									: undefined
						if (!mode) throw new Error('目标桌没有可用的消息投递接口')
						agent[mode](message)
						deliveredIds.add(item.id)
						delivered.push(item)
						deliveryModes.set(item.id, mode)
					} catch (e) {
						logger?.warn?.(`换桌通知投递失败（${item.sessionId}）：${String(e?.message ?? e)}`)
					}
				}
				if (deliveredIds.size > 0) {
					state.outbox = state.outbox.filter((item) => !deliveredIds.has(item.id))
					writeState(paths, state, now())
				}
				remainingCount.count = state.outbox.length
			})
			for (const item of delivered) queueAudit(item, deliveryModes.get(item.id) ?? 'inject')
		} catch (e) {
			logger?.warn?.(`换桌通知投递失败：${String(e?.message ?? e)}`)
		}
		return { delivered, pending: remainingCount.count }
	}

	async function collect({ historyLimit = 20, candidateLimit = 200 } = {}) {
		const nowMs = now()
		await sweepExpired(nowMs)
		let state = readFrontDeskState(paths)
		const catalog = await listCatalog()
		const notes = []
		let pointerIssue = null
		let current = null

		if (state.current?.sessionId) {
			const found = catalog.candidates.find((c) => c.sessionId === state.current.sessionId)
			const meta = {
				source: 'front-desk',
				since: state.current.since ?? null,
				by: state.current.by ?? null,
				reason: state.current.reason ?? null,
				requestId: state.current.requestId ?? null,
			}
			if (found) current = { ...found, ...meta }
			else if (catalog.complete) {
				pointerIssue = tr(`原来的前台桌 ${state.current.sessionId} 已不在会话列表中，已清除指针并按自动选择。`)
				await clearMissingPointer(state.current.sessionId, nowMs)
				state = readFrontDeskState(paths)
				notes.push(pointerIssue)
			} else {
				const live = Boolean(liveAgent(state.current.sessionId))
				current = {
					sessionId: state.current.sessionId,
					title:
						typeof state.current.title === 'string' && state.current.title.trim() !== ''
							? state.current.title
							: `未命名桌（${sessionShortId(state.current.sessionId)}）`,
					shortId: sessionShortId(state.current.sessionId),
					live,
					createdAt: undefined,
					lastActiveAt: undefined,
					...meta,
				}
				notes.push('会话列表暂时不可用，前台桌先按已记录的指针显示。')
			}
		}

		if (!current && config.mainSessionId) {
			const found = catalog.candidates.find((c) => c.sessionId === config.mainSessionId)
			// 与 notifier.resolveTarget 保持一致：旧配置只在对应会话在线时才兜底。
			// 离线/已删的 mainSessionId 不能让界面显示的「当前前台桌」和实际收件桌分叉。
			if (found && found.live) {
				current = { ...found, source: 'config', since: null, by: null, reason: null, requestId: null }
			} else if (catalog.complete) {
				notes.push(
					tr(
						found
							? `配置里的 mainSessionId=${config.mainSessionId} 当前不在线（不接收默认小纸条），已按自动选择。`
							: `配置里的 mainSessionId=${config.mainSessionId} 找不到对应的顶层桌，已按自动选择。`,
					),
				)
			}
		}

		if (!current) {
			const chosen = chooseAuto(catalog.candidates)
			if (chosen) current = { ...chosen, source: 'auto', since: null, by: null, reason: null, requestId: null }
		}

		const request = state.request
		let pending = null
		if (request) {
			pending = {
				id: request.id,
				old: publicDesk(request.old),
				target: publicDesk(request.target),
				reason: typeof request.reason === 'string' ? request.reason : '',
				texts: {
					ask: typeof request.texts?.ask === 'string' ? request.texts.ask : '',
					old: typeof request.texts?.old === 'string' ? request.texts.old : '',
					new: typeof request.texts?.new === 'string' ? request.texts.new : '',
				},
				createdAt: request.createdAt ?? null,
				expiresAt: request.expiresAt ?? null,
			}
		}

		const candidatesAll = []
		if (current && !catalog.candidates.some((c) => c.sessionId === current.sessionId)) {
			candidatesAll.push({ ...publicDesk(current), isCurrent: true })
		}
		for (const c of catalog.candidates) {
			candidatesAll.push({ ...publicDesk(c), isCurrent: current?.sessionId === c.sessionId })
		}
		const limited = candidatesAll.slice(0, Math.max(0, candidateLimit))

		const currentPublic = current
			? {
					...publicDesk(current),
					source: current.source ?? 'auto',
					since: current.since ?? null,
					by: current.by ?? null,
					reason: current.reason ?? null,
					requestId: current.requestId ?? null,
				}
			: null

		const templateInfo = loadFrontDeskTemplates(paths)
		return {
			nowMs,
			state,
			catalog,
			current: currentPublic,
			pending,
			notes,
			pointerIssue,
			history: state.history.slice(-Math.max(1, historyLimit)).reverse(),
			candidates: limited,
			candidatesTruncated: candidatesAll.length > limited.length,
			pendingNotices: state.outbox.map((item) => ({
				id: item.id,
				sessionId: item.sessionId,
				role: item.role,
				kind: item.kind,
				summary: item.summary,
				createdAt: item.createdAt ?? null,
			})),
			templates: templateInfo.templates,
			templateDefaults: templateInfo.defaults,
			templatesOverridden: templateInfo.overridden,
			agentMoves: agentMoveQuota(state, nowMs),
			updatedAt: state.updatedAt,
		}
	}

	async function view(options = {}) {
		const auto = await collect(options)
		return {
			current: auto.current,
			/** true = current 是明确锁定的主桌；auto / config 只是默认收件兜底，没有主桌权限。 */
			mainLocked: auto.current?.source === 'front-desk',
			pending: auto.pending,
			notes: auto.notes,
			history: auto.history,
			candidates: auto.candidates,
			candidatesTruncated: auto.candidatesTruncated,
			pendingNotices: auto.pendingNotices,
			templates: auto.templates,
			templateDefaults: auto.templateDefaults,
			templatesOverridden: auto.templatesOverridden,
			agentMoves: auto.agentMoves,
			configMainSessionId: config.mainSessionId || null,
			pointerMissing: auto.pointerIssue !== null,
			updatedAt: auto.updatedAt,
		}
	}

	async function updateTemplates(patch = {}, { via = 'ui' } = {}) {
		if (!isRecord(patch)) throw new Error('参数必须是对象')
		let changed = []
		await withRootLock(paths.root, () => {
			let overrides = {}
			try {
				const raw = readJson(frontDeskTemplatesFile(paths), undefined)
				const stored = isRecord(raw) && isRecord(raw.templates) ? raw.templates : {}
				for (const key of FRONT_DESK_TEMPLATE_KEYS) {
					if (typeof stored[key] === 'string' && stored[key].trim() !== '') overrides[key] = stored[key].trim()
				}
			} catch {
				overrides = {}
			}
			if (patch.reset === true) {
				overrides = {}
				changed = [...FRONT_DESK_TEMPLATE_KEYS]
			} else {
				for (const key of FRONT_DESK_TEMPLATE_KEYS) {
					if (!Object.hasOwn(patch, key)) continue
					const value = patch[key]
					if (value === undefined) continue
					if (value === null || (typeof value === 'string' && value.trim() === '')) {
						if (Object.hasOwn(overrides, key)) {
							delete overrides[key]
							changed.push(key)
						}
						continue
					}
					const text = validateFrontDeskTemplate(value, key)
					overrides[key] = text
					changed.push(key)
				}
			}
			try {
				if (Object.keys(overrides).length === 0) rmSync(frontDeskTemplatesFile(paths), { force: true })
				else writeJson(frontDeskTemplatesFile(paths), { version: 1, updatedAt: isoTime(now()), templates: overrides })
			} catch (e) {
				throw new Error(`保存换桌文案失败：${String(e?.message ?? e)}`)
			}
		})
		// 去掉重复的变更项
		changed = [...new Set(changed)]
		const summary = tr(
			patch.reset === true
				? '管理员把换桌文案恢复成默认了'
				: `管理员更新了换桌文案（${changed.join('、') || '无变化'}）`,
		)
		auditEvent({ kind: 'front-desk-templates-changed', changed, reset: patch.reset === true, summary, via })
		return loadFrontDeskTemplates(paths)
	}

	async function getSnapshotForRequest() {
		const auto = await collect({ historyLimit: 5 })
		return auto
	}

	async function requestAdminChange({ sessionId, reason, askText, oldText, newText }, { via = 'ui' } = {}) {
		const targetId = extractSessionId(sessionId)
		if (!targetId) throw new Error('请填入要搬去的那张桌的 session ID（或含有 session-… 的会话地址）')
		const reasonText = typeof reason === 'string' ? reason.trim() : ''
		if (Array.from(reasonText).length > 500) throw new Error('原因太长（上限 500 字）')

		const auto = await getSnapshotForRequest()
		if (auto.pending) throw new Error('已有一条待同意的换桌征询；请先撤回，或等旧主桌答复/过期后再发起。')
		if (!auto.current || auto.current.source !== 'front-desk') {
			throw new Error('现在没有明确锁定的主桌，无法发起换桌征询；请管理员先在「设置 → 前台桌」用「急救改派 / 锁定主桌」指定一张主桌。')
		}
		const old = auto.current
		if (targetId === old.sessionId) throw new Error('目标桌就是当前前台桌，不用搬')
		const targetRaw = auto.catalog.candidates.find((c) => c.sessionId === targetId)
		if (!targetRaw) throw new Error(`找不到目标桌 ${targetId}，或它不是一张可用的顶层根桌（子智能体会话、已删除会话不能当桌）`)
		const target = await enrichDesk(targetRaw)
		const oldEnriched = await enrichDesk({
			sessionId: old.sessionId,
			title: old.title,
			shortId: old.shortId,
			live: old.live,
			createdAt: old.createdAt ? timeMs(old.createdAt) : undefined,
			lastActiveAt: old.lastActiveAt ? timeMs(old.lastActiveAt) : undefined,
			snippet: old.snippet ?? undefined,
		})

		const requestId = `fd-${randomId().slice(0, 12)}`
		const nowMs = auto.nowMs
		const expiresMs = nowMs + requestTtlMs
		const expiresAt = isoTime(expiresMs)
		const templates = loadFrontDeskTemplates(paths).templates
		const rawAsk = templateOrDefault(askText, templates.askText)
		const rawOld = templateOrDefault(oldText, templates.oldText)
		const rawNew = templateOrDefault(newText, templates.newText)
		const vars = buildVars({
			old: oldEnriched,
			target,
			reason: reasonText,
			requestId,
			expiresAt,
			actorKind: 'admin',
			actorId: '',
			nowMs,
		})
		const textAsk = buildAskText(rawAsk, vars)
		const textOld = buildNoticeText(rawOld, vars)
		const textNew = buildNoticeText(rawNew, vars)
		const summaryAsk = tr(`如我所书·换桌征询：${old.title} → ${target.title}`)
		const summaryOld = tr(`如我所书·换桌小纸条：主桌已搬到 ${target.title}`)
		const summaryNew = tr(`如我所书·换桌小纸条：你已成为前台桌（${old.title} → ${target.title}）`)

		const oldDescriptor = {
			sessionId: old.sessionId,
			title: old.title,
			shortId: old.shortId ?? sessionShortId(old.sessionId),
			live: old.live === true,
			createdAt: isPositiveTime(old.createdAt) ? isoTime(timeMs(old.createdAt)) : undefined,
			lastActiveAt: isPositiveTime(oldEnriched.lastActiveAt) ? isoTime(oldEnriched.lastActiveAt) : undefined,
			snippet: oldEnriched.snippet ?? null,
		}
		const targetDescriptor = {
			sessionId: target.sessionId,
			title: target.title,
			shortId: target.shortId ?? sessionShortId(target.sessionId),
			live: target.live === true,
			createdAt: isPositiveTime(target.createdAt) ? isoTime(timeMs(target.createdAt)) : undefined,
			lastActiveAt: isPositiveTime(target.lastActiveAt) ? isoTime(target.lastActiveAt) : undefined,
			snippet: target.snippet ?? null,
		}
		const request = {
			id: requestId,
			createdAt: isoTime(nowMs),
			expiresAt,
			old: oldDescriptor,
			target: targetDescriptor,
			reason: reasonText,
			texts: { ask: textAsk, old: textOld, new: textNew },
		}
		const askItem = makeOutboxItem({
			sessionId: old.sessionId,
			role: 'ask',
			kind: 'front-desk-ask',
			summary: summaryAsk,
			text: textAsk,
		})
		askItem.requestId = requestId

		let changed = false
		await withRootLock(paths.root, () => {
			const state = readFrontDeskState(paths)
			if (state.request) {
				const ex = timeMs(state.request.expiresAt)
				if (ex === undefined || ex > nowMs) throw new Error('已有一条待同意的换桌征询；请先撤回后再发起。')
				// 边界情况：快照之后、拿锁之前刚好过期。清掉旧申请及其待投征询再写新申请。
				dropPendingAsks(state, state.request.id)
				state.history.push({
					at: isoTime(nowMs),
					event: 'expired',
					requestId: state.request.id,
					by: 'system',
					bySessionId: null,
					from: { sessionId: state.request.old.sessionId, title: state.request.old.title ?? '' },
					to: { sessionId: state.request.target.sessionId, title: state.request.target.title ?? '' },
					reason: null,
					summary: tr(`搬到「${state.request.target.title ?? state.request.target.sessionId}」的换桌征询已过期，前台桌未变`),
				})
			}
			// 快照之后若明确主桌已被别的路径改动（或不再有主桌），不用这份旧征询。
			// 注意：config.mainSessionId / 自动选择都不算主桌，不能拿来续命。
			if (state.current?.sessionId !== old.sessionId) {
				throw new Error('主桌刚刚变了，请刷新后再发起征询。')
			}
			state.request = request
			state.outbox.push(askItem)
			state.history.push({
				at: isoTime(nowMs),
				event: 'requested',
				requestId,
				by: 'admin',
				bySessionId: null,
				from: { sessionId: old.sessionId, title: old.title },
				to: { sessionId: target.sessionId, title: target.title },
				reason: reasonText,
				summary: summaryAsk,
			})
			if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
			writeState(paths, state, nowMs)
			changed = true
		})
		if (changed) {
			auditEvent({
				kind: 'front-desk-requested',
				requestId,
				oldSessionId: old.sessionId,
				newSessionId: target.sessionId,
				summary: summaryAsk,
				reason: reasonText || null,
				via,
			})
			queueAudit(askItem, 'queued')
			await wakeOutboxRecipients([old.sessionId])
			flushOutbox(old.sessionId)
		}
		return {
			ok: true,
			requestId,
			expiresAt,
			old: publicDesk(oldDescriptor),
			target: publicDesk(targetDescriptor),
		}
	}

	async function cancelAdminRequest({ reason } = {}, { via = 'ui' } = {}) {
		const request = readFrontDeskState(paths).request
		if (!request) throw new Error('现在没有待同意的换桌征询')
		const nowMs = now()
		let changed = false
		await withRootLock(paths.root, () => {
			const state = readFrontDeskState(paths)
			if (!state.request || state.request.id !== request.id) return
			state.request = null
			dropPendingAsks(state, request.id)
			const summary = tr(`管理员撤回了搬到「${request.target.title ?? request.target.sessionId}」的换桌征询`)
			state.history.push({
				at: isoTime(nowMs),
				event: 'cancelled',
				requestId: request.id,
				by: 'admin',
				bySessionId: null,
				from: { sessionId: request.old.sessionId, title: request.old.title ?? '' },
				to: { sessionId: request.target.sessionId, title: request.target.title ?? '' },
				reason: typeof reason === 'string' && reason.trim() !== '' ? reason.trim() : null,
				summary,
			})
			if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
			writeState(paths, state, nowMs)
			changed = true
		})
		if (!changed) throw new Error('这条换桌征询已经结束或已被替换')
		auditEvent({
			kind: 'front-desk-cancelled',
			requestId: request.id,
			oldSessionId: request.old.sessionId,
			newSessionId: request.target.sessionId,
			summary: tr(`管理员撤回了搬到「${request.target.title ?? request.target.sessionId}」的换桌征询`),
			via,
		})
		return { ok: true, requestId: request.id }
	}

	async function agreeRequest({ agent, requestId, approve = true, reason } = {}) {
		if (!agent?.id) throw new Error('只能由旧主桌根会话答复换桌征询')
		if (!isTopLevelAgent(agent)) throw new Error('只有顶层根会话可以答复换桌征询，子智能体/子会话不行')
		const wanted = typeof requestId === 'string' ? requestId.trim() : ''
		const reasonText = typeof reason === 'string' ? reason.trim() : ''
		if (Array.from(reasonText).length > 500) throw new Error('理由太长（上限 500 字）')
		const nowMs = now()

		const outcome = await withRootLock(paths.root, async () => {
			const state = readFrontDeskState(paths)
			const request = state.request
			if (!request) return { kind: 'error', error: '没有待同意的换桌征询（可能已经过期、撤回或处理过了）' }
			const expires = timeMs(request.expiresAt)
			if (expires !== undefined && expires <= nowMs) {
				state.request = null
				dropPendingAsks(state, request.id)
				state.history.push({
					at: isoTime(nowMs),
					event: 'expired',
					requestId: request.id,
					by: 'system',
					bySessionId: null,
					from: { sessionId: request.old.sessionId, title: request.old.title ?? '' },
					to: { sessionId: request.target.sessionId, title: request.target.title ?? '' },
					reason: null,
					summary: tr(`搬到「${request.target.title ?? request.target.sessionId}」的换桌征询已过期，前台桌未变`),
				})
				if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
				writeState(paths, state, nowMs)
				auditEvent({
					kind: 'front-desk-expired',
					requestId: request.id,
					oldSessionId: request.old.sessionId,
					newSessionId: request.target.sessionId,
					summary: tr(`搬到「${request.target.title ?? request.target.sessionId}」的换桌征询已过期，前台桌未变`),
					via: 'tool',
					sessionId: agent.id,
				})
				return { kind: 'error', error: '这次换桌征询已经过期，前台桌没有动；请管理员重新发起' }
			}
			if (wanted !== '' && wanted !== request.id) {
				return { kind: 'error', error: `申请编号不匹配：当前待同意的征询是 ${request.id}，不是 ${wanted}` }
			}
			if (request.old.sessionId !== agent.id) {
				return { kind: 'error', error: `只有被征询的旧主桌（${request.old.title ?? request.old.sessionId} / ${request.old.sessionId}）可以答复；这张桌不能代为同意。` }
			}
			if (approve !== true) {
				state.request = null
				dropPendingAsks(state, request.id)
				const summary = tr(`旧主桌不同意搬到「${request.target.title ?? request.target.sessionId}」，前台桌未变`)
				state.history.push({
					at: isoTime(nowMs),
					event: 'rejected',
					requestId: request.id,
					by: 'agent',
					bySessionId: agent.id,
					from: { sessionId: request.old.sessionId, title: request.old.title ?? '' },
					to: { sessionId: request.target.sessionId, title: request.target.title ?? '' },
					reason: reasonText || null,
					summary,
				})
				if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
				writeState(paths, state, nowMs)
				return { kind: 'rejected', request }
			}

			// 答之前再确认：旧主桌仍然是当前明确锁定的主桌（不能用 config / 自动选择续命），目标桌也还在。
			if (state.current?.sessionId !== request.old.sessionId) {
				state.request = null
				dropPendingAsks(state, request.id)
				const summary = tr('这次换桌征询已失效：旧主桌已不再是当前明确锁定的主桌')
				state.history.push({
					at: isoTime(nowMs),
					event: 'stale',
					requestId: request.id,
					by: 'system',
					bySessionId: null,
					from: { sessionId: request.old.sessionId, title: request.old.title ?? '' },
					to: { sessionId: request.target.sessionId, title: request.target.title ?? '' },
					reason: '旧主桌已不再是当前明确锁定的主桌',
					summary,
				})
				if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
				writeState(paths, state, nowMs)
				auditEvent({ kind: 'front-desk-stale', requestId: request.id, oldSessionId: request.old.sessionId, newSessionId: request.target.sessionId, summary, reason: '旧主桌已不再是当前明确锁定的主桌', via: 'tool', sessionId: agent.id })
				return { kind: 'error', error: '旧主桌已不再是当前主桌（或主桌在等待期间已经变了），这次征询失效；请管理员重新发起' }
			}
			const catalog = await listCatalog()
			const targetNowRaw = catalog.candidates.find((c) => c.sessionId === request.target.sessionId)
			if (catalog.complete && !targetNowRaw) {
				state.request = null
				dropPendingAsks(state, request.id)
				const summary = tr('这次换桌征询已失效：目标桌已经不存在或不再是顶层根会话')
				state.history.push({
					at: isoTime(nowMs),
					event: 'stale',
					requestId: request.id,
					by: 'system',
					bySessionId: null,
					from: { sessionId: request.old.sessionId, title: request.old.title ?? '' },
					to: { sessionId: request.target.sessionId, title: request.target.title ?? '' },
					reason: '目标桌已不存在',
					summary,
				})
				if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
				writeState(paths, state, nowMs)
				auditEvent({ kind: 'front-desk-stale', requestId: request.id, oldSessionId: request.old.sessionId, newSessionId: request.target.sessionId, summary, reason: '目标桌已不存在', via: 'tool', sessionId: agent.id })
				return { kind: 'error', error: '目标桌已经不存在，这次征询失效；前台桌没有动' }
			}
			const targetNow = targetNowRaw ?? request.target
			const targetTitle = targetNow.title ?? request.target.title ?? request.target.sessionId
			const oldTitle = request.old.title ?? request.old.sessionId

			state.current = {
				sessionId: targetNow.sessionId,
				title: targetTitle,
				shortId: sessionShortId(targetNow.sessionId),
				since: isoTime(nowMs),
				by: { kind: 'admin', sessionId: agent.id, via: 'old-main-consent' },
				reason: request.reason || null,
				requestId: request.id,
			}
			state.request = null
			dropPendingAsks(state, request.id)
			const summary = tr(`旧主桌同意：前台桌由「${oldTitle}」搬到「${targetTitle}」`)
			state.history.push({
				at: isoTime(nowMs),
				event: 'changed',
				requestId: request.id,
				by: 'admin',
				bySessionId: agent.id,
				from: { sessionId: request.old.sessionId, title: oldTitle },
				to: { sessionId: targetNow.sessionId, title: targetTitle },
				reason: request.reason || null,
				summary,
			})
			if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
			const oldNotice = makeOutboxItem({
				sessionId: request.old.sessionId,
				role: 'old',
				kind: 'front-desk-notice',
				summary: tr('如我所书·换桌小纸条：主桌已搬走'),
				text: request.texts.old,
			})
			oldNotice.requestId = request.id
			const newNotice = makeOutboxItem({
				sessionId: targetNow.sessionId,
				role: 'new',
				kind: 'front-desk-notice',
				summary: tr('如我所书·换桌小纸条：你已成为前台桌'),
				text: request.texts.new,
			})
			newNotice.requestId = request.id
			state.outbox.push(oldNotice, newNotice)
			queueAudit(oldNotice, 'queued')
			queueAudit(newNotice, 'queued')
			writeState(paths, state, nowMs)
			return { kind: 'ok', request, target: targetNow }
		})

		if (outcome.kind !== 'ok') {
			if (outcome.kind === 'rejected' && outcome.request) {
				const request = outcome.request
				auditEvent({
					kind: 'front-desk-rejected',
					requestId: request.id,
					oldSessionId: request.old.sessionId,
					newSessionId: request.target.sessionId,
					summary: tr(`旧主桌不同意搬到「${request.target.title ?? request.target.sessionId}」，前台桌未变`),
					reason: reasonText || null,
					via: 'tool',
					sessionId: agent.id,
				})
				return { ok: true, approved: false, requestId: request.id, old: publicDesk(request.old), target: publicDesk(request.target), reason: reasonText || null }
			}
			throw new Error(outcome.error ?? '换桌征询未能处理')
		}

		const request = outcome.request
		const target = outcome.target
		auditEvent({
			kind: 'front-desk-changed',
			requestId: request.id,
			oldSessionId: request.old.sessionId,
			newSessionId: target.sessionId,
			oldTitle: request.old.title ?? null,
			newTitle: target.title ?? target.sessionId,
			summary: tr(`旧主桌同意：前台桌由「${request.old.title ?? request.old.sessionId}」搬到「${target.title ?? target.sessionId}」`),
			reason: request.reason || null,
			via: 'admin-consent',
			sessionId: agent.id,
		})
		// 刚写入的 outbox 通知：旧桌、新桌各一条。旧桌此刻正在作答（steer 进下一步）；
		// 新桌如果冷着，先恢复成在线 Agent，再 followup 唤醒，做到两张桌同时被叫醒。
		await wakeOutboxRecipients([request.old.sessionId, target.sessionId])
		flushOutbox()
		const stateAfter = readFrontDeskState(paths)
		const noticeState = (sid) => (stateAfter.outbox.some((i) => i.requestId === request.id && i.sessionId === sid) ? 'pending' : 'injected')
		return {
			ok: true,
			approved: true,
			requestId: request.id,
			old: publicDesk(request.old),
			target: publicDesk(target),
			notices: { old: noticeState(request.old.sessionId), new: noticeState(target.sessionId) },
		}
	}

	/**
	 * 给「智能体自己新开一张桌，再搬过去」用：在宿主里新建一个顶层会话并放进当前桌的工作区。
	 * 依赖 DSH 0.3 的 sessionController；0.2.1 没有它，就提示改用已有桌。
	 */
	async function createNewDeskSession(agent, requestedTitle) {
		const controller = service('sessionController')
		if (!controller || typeof controller.create !== 'function') {
			throw new Error('当前宿主不支持由智能体新开会话（没有 sessionController）；请传 target 搬去已有桌，或请管理员先新建一张桌。')
		}
		const header = isRecord(agent?.session?.header) ? agent.session.header : {}
		let workspaceId
		try {
			const registry = service('workspaceRegistry')
			if (registry && typeof registry.list === 'function') {
				const workspaces = registry.list() ?? []
				const hit = workspaces.find((w) => Array.isArray(w?.sessionIds) && w.sessionIds.includes(agent.id))
				if (hit?.id) workspaceId = hit.id
				else if (typeof header.cwd === 'string' && header.cwd !== '') {
					const samePath = workspaces.find(
						(w) => typeof w?.path === 'string' && w.path.toLowerCase() === header.cwd.toLowerCase(),
					)
					if (samePath?.id) workspaceId = samePath.id
				}
			}
		} catch {
			// 读不到工作区名单就只带 cwd（如果知道）；都没有时由宿主决定默认目录
		}
		const request = {}
		if (workspaceId !== undefined) request.workspaceId = workspaceId
		else if (typeof header.cwd === 'string' && header.cwd !== '') request.cwd = header.cwd
		if (typeof header.agentPreset === 'string' && header.agentPreset !== '') request.agentPreset = header.agentPreset
		let created
		try {
			created = await controller.create(request)
		} catch (e) {
			throw new Error(`新开一张桌失败：${String(e?.message ?? e)}`)
		}
		const createdId =
			extractSessionId(created?.sessionId) ??
			(typeof created?.sessionId === 'string' && created.sessionId.trim() !== '' ? created.sessionId.trim() : undefined)
		if (!createdId) throw new Error('新开桌失败：宿主没有返回新会话的 session ID')
		const cleanTitle = (typeof requestedTitle === 'string' ? requestedTitle : '').replace(/\s+/g, ' ').trim() || '新桌'
		if (typeof controller.rename === 'function') {
			try {
				await controller.rename({ sessionId: createdId, title: cleanTitle })
			} catch (e) {
				logger?.warn?.(`新桌命名失败（${createdId}）：${String(e?.message ?? e)}`)
			}
		}
		return { sessionId: createdId, title: cleanTitle }
	}

	/** 新桌已经建出来，但换桌没有落盘时尽力藏起来，别留一张没人知道的空桌。 */
	async function discardNewDeskSession(sessionId) {
		try {
			const registry = service('workspaceRegistry')
			if (registry && typeof registry.archiveSession === 'function') {
				await registry.archiveSession(sessionId, { stopActivity: true })
			}
		} catch (e) {
			logger?.warn?.(`回滚新开桌失败（${sessionId}）：${String(e?.message ?? e)}`)
		}
	}

	async function moveByAgent({ agent, sessionId, newDesk = false, title, reason } = {}) {
		if (!agent?.id) throw new Error('只能由一张顶层桌发起换桌')
		if (!isTopLevelAgent(agent)) throw new Error('只有顶层根会话可以发起换桌，子智能体/子会话不行')
		if (!isCurrentMainAgent(agent)) {
			auditEvent({ kind: 'main-desk-denied', action: 'move-front-desk', tool: 'move_front_desk', sessionId: agent?.id ?? null })
			throw new Error('只有当前主桌能发起换桌。自动选择只兜底默认小纸条、不赋主桌权限；请管理员先锁定主桌，或由管理员用急救改派指定主桌。')
		}
		const reasonText = typeof reason === 'string' ? reason.trim() : ''
		if (Array.from(reasonText).length > 500) throw new Error('原因太长（上限 500 字）')
		if (title !== undefined && typeof title !== 'string') throw new Error('新桌名字 title 必须是字符串')
		const wantsNewDesk = newDesk === true
		const titleText = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : ''
		if (Array.from(titleText).length > 60) throw new Error('新桌名字太长（上限 60 字）')
		if (titleText !== '' && !wantsNewDesk) throw new Error('title 只在 newDesk: true 新开一张桌时可用；搬去已有桌不用起名')
		const targetId = extractSessionId(sessionId)
		if (wantsNewDesk && targetId) throw new Error('target 和 newDesk 只能选一个：搬去已有桌填 target，新开一张桌传 newDesk: true')
		if (!wantsNewDesk && !targetId) {
			throw new Error('请填 target（已有桌的 session ID，或含 session-… 的会话地址），或传 newDesk: true 让智能体新开一张桌搬过去')
		}

		const auto = await getSnapshotForRequest()
		const old = auto.current
		if (!old || old.source !== 'front-desk' || old.sessionId !== agent.id) {
			throw new Error('只有当前主桌能发起换桌；主桌刚刚变了，请重新查看后再试。')
		}
		const nowMs = auto.nowMs
		if (agentMovesUsed(auto.state, nowMs) >= FRONT_DESK_AGENT_MOVES_PER_DAY) {
			auditAgentMoveLimited(agent, auto.state, nowMs)
			throw new Error(agentMoveLimitError())
		}
		if (!wantsNewDesk && old.sessionId === targetId) throw new Error('目标桌就是当前主桌，不用搬')

		const oldEnriched = old ? await enrichDesk(old) : null
		const templates = loadFrontDeskTemplates(paths).templates
		const rawOld = templateOrDefault(undefined, templates.agentOldText)
		const rawNew = templateOrDefault(undefined, templates.agentNewText)

		let target
		let createdNewDeskId = null
		let clearedPendingRequest = false
		let staleRequest = null
		let oldDescriptor = null
		let targetDescriptor = null
		let historySummary = ''
		try {
			if (wantsNewDesk) {
				const created = await createNewDeskSession(agent, titleText)
				createdNewDeskId = created.sessionId
				target = {
					sessionId: created.sessionId,
					title: created.title,
					shortId: sessionShortId(created.sessionId),
					live: true,
					createdAt: nowMs,
					lastActiveAt: nowMs,
					snippet: null,
				}
			} else {
				const targetRaw = auto.catalog.candidates.find((c) => c.sessionId === targetId)
				if (!targetRaw) throw new Error(`找不到目标桌 ${targetId}，或它不是一张可用的顶层根桌（子智能体会话、已删除会话不能当桌）`)
				target = await enrichDesk(targetRaw)
			}

			const vars = buildVars({
				old: oldEnriched,
				target,
				reason: reasonText,
				requestId: '',
				expiresAt: '',
				actorKind: 'agent',
				actorId: agent.id,
				nowMs,
			})
			const textOld = buildNoticeText(rawOld, vars)
			const textNew = buildNoticeText(rawNew, vars)
			const oldSummary = tr(`如我所书·换桌小纸条：智能体把主桌搬到 ${target.title}`)
			const newSummary = tr(`如我所书·换桌小纸条：你已成为前台桌（${old?.title ?? '原桌'} → ${target.title}）`)

			targetDescriptor = {
				sessionId: target.sessionId,
				title: target.title,
				shortId: target.shortId ?? sessionShortId(target.sessionId),
				live: target.live === true,
				createdAt: target.createdAt ? isoTime(target.createdAt) : undefined,
				lastActiveAt: isPositiveTime(target.lastActiveAt) ? isoTime(target.lastActiveAt) : undefined,
				snippet: target.snippet ?? null,
			}
			oldDescriptor = oldEnriched
				? {
						sessionId: oldEnriched.sessionId,
						title: oldEnriched.title,
						shortId: oldEnriched.shortId ?? sessionShortId(oldEnriched.sessionId),
						live: oldEnriched.live === true,
						createdAt: isPositiveTime(oldEnriched.createdAt) ? isoTime(timeMs(oldEnriched.createdAt)) : undefined,
						lastActiveAt: isPositiveTime(oldEnriched.lastActiveAt) ? isoTime(timeMs(oldEnriched.lastActiveAt)) : undefined,
						snippet: oldEnriched.snippet ?? null,
					}
				: null
			historySummary = wantsNewDesk
				? tr(`智能体新开一张桌并换了过去：前台桌由「${oldDescriptor?.title ?? '（无）'}」搬到「${targetDescriptor.title}」`)
				: tr(`智能体发起换桌：前台桌由「${oldDescriptor?.title ?? '（无）'}」搬到「${targetDescriptor.title}」`)

			await withRootLock(paths.root, () => {
				const state = readFrontDeskState(paths)
				if (state.current?.sessionId !== agent.id) {
					if (!wantsNewDesk && state.current?.sessionId === targetId) throw new Error('目标桌就是当前主桌，不用搬')
					throw new Error('只有当前主桌能发起换桌；主桌刚刚变了，请重新查看后再发起换桌')
				}
				const usedBefore = agentMovesUsed(state, nowMs)
				if (usedBefore >= FRONT_DESK_AGENT_MOVES_PER_DAY) throw new Error(agentMoveLimitError())
				if (state.request) {
					staleRequest = state.request
					clearedPendingRequest = true
					state.request = null
					dropPendingAsks(state, staleRequest.id)
					state.history.push({
						at: isoTime(nowMs),
						event: 'stale',
						requestId: staleRequest.id,
						by: 'system',
						bySessionId: null,
						from: { sessionId: staleRequest.old.sessionId, title: staleRequest.old.title ?? '' },
						to: { sessionId: staleRequest.target.sessionId, title: staleRequest.target.title ?? '' },
						reason: '智能体已自行换桌',
						summary: tr('智能体已自行换桌，待同意的换桌征询失效'),
					})
				}
				state.current = {
					sessionId: target.sessionId,
					title: target.title,
					shortId: sessionShortId(target.sessionId),
					since: isoTime(nowMs),
					by: { kind: 'agent', sessionId: agent.id, ...(wantsNewDesk ? { createdNewDesk: true } : {}) },
					reason: reasonText || null,
					requestId: null,
				}
				if (old && old.sessionId !== target.sessionId) {
					const oldItem = makeOutboxItem({
						sessionId: old.sessionId,
						role: 'old',
						kind: 'front-desk-notice',
						summary: oldSummary,
						text: textOld,
					})
					state.outbox.push(oldItem)
					queueAudit(oldItem, 'queued')
				}
				const newItem = makeOutboxItem({
					sessionId: target.sessionId,
					role: 'new',
					kind: 'front-desk-notice',
					summary: newSummary,
					text: textNew,
				})
				state.outbox.push(newItem)
				queueAudit(newItem, 'queued')
				state.history.push({
					at: isoTime(nowMs),
					event: 'agent-moved',
					requestId: null,
					by: 'agent',
					bySessionId: agent.id,
					from: oldDescriptor ? { sessionId: oldDescriptor.sessionId, title: oldDescriptor.title } : null,
					to: { sessionId: targetDescriptor.sessionId, title: targetDescriptor.title },
					reason: reasonText || null,
					summary: historySummary,
					createdNewDesk: wantsNewDesk,
				})
				if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
				state.agentMoves = { day: dateKey(nowMs, tz), count: usedBefore + 1 }
				writeState(paths, state, nowMs)
			})
		} catch (e) {
			if (createdNewDeskId) await discardNewDeskSession(createdNewDeskId)
			throw e
		}
		if (staleRequest) {
			auditEvent({
				kind: 'front-desk-stale',
				requestId: staleRequest.id,
				oldSessionId: staleRequest.old.sessionId,
				newSessionId: staleRequest.target.sessionId,
				summary: tr('智能体已自行换桌，待同意的换桌征询失效'),
				reason: '智能体已自行换桌',
				via: 'tool',
				sessionId: agent.id,
			})
		}
		auditEvent({
			kind: 'front-desk-changed',
			requestId: null,
			oldSessionId: oldDescriptor?.sessionId ?? null,
			newSessionId: targetDescriptor.sessionId,
			oldTitle: oldDescriptor?.title ?? null,
			newTitle: targetDescriptor.title,
			summary: historySummary,
			reason: reasonText || null,
			via: 'agent',
			sessionId: agent.id,
			createdNewDesk: wantsNewDesk,
		})
		// 普通换桌：旧桌、新桌都要醒。目标桌若冷着，先恢复成在线 Agent，再 followup。
		await wakeOutboxRecipients([oldDescriptor?.sessionId, targetDescriptor.sessionId])
		const flush = flushOutbox()
		const stateAfter = readFrontDeskState(paths)
		const pendingRole = (role) => stateAfter.outbox.some((i) => i.role === role && (i.role === 'new' ? i.sessionId === targetDescriptor.sessionId : i.sessionId === oldDescriptor?.sessionId))
		const deliveredRoles = new Set(flush.delivered.filter((i) => i.kind === 'front-desk-notice').map((i) => i.role))
		return {
			ok: true,
			approved: false,
			via: 'agent',
			old: oldDescriptor ? publicDesk(oldDescriptor) : null,
			target: publicDesk(targetDescriptor),
			written: true,
			createdNewDesk: wantsNewDesk,
			activeConsultationCleared: clearedPendingRequest,
			notices: {
				old: oldDescriptor ? (pendingRole('old') ? 'pending' : deliveredRoles.has('old') ? 'injected' : 'none') : 'none',
				new: pendingRole('new') ? 'pending' : deliveredRoles.has('new') ? 'injected' : 'none',
			},
			agentMoves: agentMoveQuota(stateAfter, nowMs),
		}
	}

	/**
	 * 管理员急救改派 / 首次锁定主桌。
	 *
	 * 这是与日常「管理员征询 → 旧主桌同意」分开的急救通道：
	 * - 必须 confirm===true 且 reason 非空（二次确认 + 必填原因）；
	 * - 不经过旧主桌同意，直接改明确主桌指针；
	 * - 会取消挂起的换桌征询，并通知旧主桌（若原来有）与新主桌；
	 * - 历史事件记 emergency-changed，审计记 front-desk-emergency-changed。
	 * 首次锁定（原来没有明确主桌）走同一个入口，by.via = 'initial-lock'。
	 */
	async function emergencySetMainDesk({ sessionId, reason, confirm } = {}, { via = 'ui' } = {}) {
		if (confirm !== true) throw new Error('急救改派 / 锁定主桌是写操作，必须二次确认（confirm 传 true）')
		const targetId = extractSessionId(sessionId)
		if (!targetId) throw new Error('请填入要锁定或改派的目标桌 session ID（或含有 session-… 的会话地址）')
		const reasonText = typeof reason === 'string' ? reason.trim() : ''
		if (reasonText === '') throw new Error('急救改派 / 锁定主桌必须填写原因')
		if (Array.from(reasonText).length > 500) throw new Error('原因太长（上限 500 字）')

		const auto = await getSnapshotForRequest()
		const previous = auto.current?.source === 'front-desk' ? auto.current : null
		if (previous?.sessionId === targetId) throw new Error('这张桌已经是当前主桌，不用改派')
		const targetRaw = auto.catalog.candidates.find((c) => c.sessionId === targetId)
		if (!targetRaw) throw new Error(`找不到目标桌 ${targetId}，或它不是一张可用的顶层根桌（子智能体会话、已删除会话不能当桌）`)
		const target = await enrichDesk(targetRaw)
		const previousEnriched = previous ? await enrichDesk(previous) : null
		const nowMs = auto.nowMs
		const viaKind = previous ? 'emergency' : 'initial-lock'

		const targetDescriptor = {
			sessionId: target.sessionId,
			title: target.title,
			shortId: target.shortId ?? sessionShortId(target.sessionId),
			live: target.live === true,
			createdAt: target.createdAt ? isoTime(target.createdAt) : undefined,
			lastActiveAt: isPositiveTime(target.lastActiveAt) ? isoTime(target.lastActiveAt) : undefined,
			snippet: target.snippet ?? null,
		}
		const oldDescriptor = previousEnriched
			? {
					sessionId: previousEnriched.sessionId,
					title: previousEnriched.title,
					shortId: previousEnriched.shortId ?? sessionShortId(previousEnriched.sessionId),
					live: previousEnriched.live === true,
					createdAt: isPositiveTime(previousEnriched.createdAt) ? isoTime(timeMs(previousEnriched.createdAt)) : undefined,
					lastActiveAt: isPositiveTime(previousEnriched.lastActiveAt) ? isoTime(timeMs(previousEnriched.lastActiveAt)) : undefined,
					snippet: previousEnriched.snippet ?? null,
				}
			: null

		const changeSummary = previousEnriched
			? tr(`管理员急救改派：主桌由「${previousEnriched.title}」改派到「${target.title}」`)
			: tr(`管理员锁定主桌：「${target.title}」`)
		const staleSummary = tr('管理员急救改派，待同意的换桌征询失效')
		const oldSummary = tr(`如我所书·急救改派：主桌已改派到 ${target.title}`)
		const newSummary = previousEnriched
			? tr(`如我所书·急救改派：你已成为主桌（${previousEnriched.title} → ${target.title}）`)
			: tr(`如我所书·主桌锁定：你已成为主桌（${target.title}）`)

		const vars = buildVars({
			old: previousEnriched,
			target,
			reason: reasonText,
			requestId: '',
			expiresAt: '',
			actorKind: 'admin',
			actorId: '',
			nowMs,
		})
		const oldText = previousEnriched
			? buildNoticeText(
					[
						'管理员启动了急救改派：主桌已从这桌改派到「{{newTitle}}」（{{newId}}）。',
						'原因：{{reason}}。',
						'这桌不再是主桌：不能再改人格、发起换桌。对话、记忆、人格、日记和档案仍在这间屋里；有来源的小纸条仍会回到这桌。',
					].join('\n'),
					vars,
				)
			: ''
		const newText = buildNoticeText(
			[
				previousEnriched ? '管理员启动了急救改派：从现在起，你是主桌（也是默认收件桌）。' : '管理员已锁定主桌：从现在起，你是主桌（也是默认收件桌）。',
				previousEnriched ? '原主桌：「{{oldTitle}}」（{{oldId}}）。' : '',
				'原因：{{reason}}。',
				'只有当前主桌能改人格、发起换桌。',
			]
				.filter(Boolean)
				.join('\n'),
			vars,
		)

		let staleRequest = null
		let changed = false
		await withRootLock(paths.root, () => {
			const state = readFrontDeskState(paths)
			const expectedOld = previousEnriched?.sessionId ?? null
			if ((state.current?.sessionId ?? null) !== expectedOld) {
				throw new Error('主桌刚刚变了，请刷新后再试')
			}
			if (state.current?.sessionId === targetId) throw new Error('这张桌已经是当前主桌，不用改派')
			if (state.request) {
				staleRequest = state.request
				state.request = null
				dropPendingAsks(state, staleRequest.id)
				state.history.push({
					at: isoTime(nowMs),
					event: 'stale',
					requestId: staleRequest.id,
					by: 'system',
					bySessionId: null,
					from: { sessionId: staleRequest.old.sessionId, title: staleRequest.old.title ?? '' },
					to: { sessionId: staleRequest.target.sessionId, title: staleRequest.target.title ?? '' },
					reason: '管理员急救改派',
					summary: staleSummary,
				})
			}
			state.current = {
				sessionId: target.sessionId,
				title: target.title,
				shortId: sessionShortId(target.sessionId),
				since: isoTime(nowMs),
				by: { kind: 'admin', sessionId: null, via: viaKind },
				reason: reasonText || null,
				requestId: null,
			}
			if (oldDescriptor) {
				const oldItem = makeOutboxItem({
					sessionId: oldDescriptor.sessionId,
					role: 'old',
					kind: 'front-desk-notice',
					summary: oldSummary,
					text: oldText,
				})
				state.outbox.push(oldItem)
				queueAudit(oldItem, 'queued')
			}
			const newItem = makeOutboxItem({
				sessionId: targetDescriptor.sessionId,
				role: 'new',
				kind: 'front-desk-notice',
				summary: newSummary,
				text: newText,
			})
			state.outbox.push(newItem)
			queueAudit(newItem, 'queued')
			state.history.push({
				at: isoTime(nowMs),
				event: 'emergency-changed',
				requestId: null,
				by: 'admin',
				bySessionId: null,
				from: oldDescriptor ? { sessionId: oldDescriptor.sessionId, title: oldDescriptor.title } : null,
				to: { sessionId: targetDescriptor.sessionId, title: targetDescriptor.title },
				reason: reasonText,
				summary: changeSummary,
			})
			if (state.history.length > FRONT_DESK_HISTORY_LIMIT) state.history = state.history.slice(-FRONT_DESK_HISTORY_LIMIT)
			writeState(paths, state, nowMs)
			changed = true
		})
		if (!changed) throw new Error('急救改派没有落盘，请重试')

		if (staleRequest) {
			auditEvent({
				kind: 'front-desk-stale',
				requestId: staleRequest.id,
				oldSessionId: staleRequest.old.sessionId,
				newSessionId: staleRequest.target.sessionId,
				summary: staleSummary,
				reason: '管理员急救改派',
				via: 'ui-emergency',
			})
		}
		auditEvent({
			kind: 'front-desk-emergency-changed',
			requestId: null,
			oldSessionId: oldDescriptor?.sessionId ?? null,
			newSessionId: targetDescriptor.sessionId,
			oldTitle: oldDescriptor?.title ?? null,
			newTitle: targetDescriptor.title,
			summary: changeSummary,
			reason: reasonText,
			via,
			viaKind,
			pendingCleared: Boolean(staleRequest),
		})
		// 急救改派只保证新主桌被唤醒（冷的话先恢复）。旧主桌可能已经坏掉 / 收不到消息，
		// 不强行复活它；它若仍在线，下面的 flushOutbox 会照常把那张知会投递过去。
		await wakeOutboxRecipients([targetDescriptor.sessionId])
		const flush = flushOutbox()
		const stateAfter = readFrontDeskState(paths)
		const pendingRole = (role, sid) => stateAfter.outbox.some((i) => i.role === role && i.sessionId === sid)
		const deliveredRoles = new Set(flush.delivered.filter((i) => i.kind === 'front-desk-notice').map((i) => i.role))
		return {
			ok: true,
			emergency: true,
			via: viaKind,
			old: oldDescriptor ? publicDesk(oldDescriptor) : null,
			target: publicDesk(targetDescriptor),
			pendingCleared: Boolean(staleRequest),
			notices: {
				old: oldDescriptor ? (pendingRole('old', oldDescriptor.sessionId) ? 'pending' : deliveredRoles.has('old') ? 'injected' : 'none') : 'none',
				new: pendingRole('new', targetDescriptor.sessionId) ? 'pending' : deliveredRoles.has('new') ? 'injected' : 'none',
			},
		}
	}

	async function onAgentCreated(agent) {
		if (!agent?.id) return
		if (isTopLevelAgent(agent)) {
			// 首次打开 / 新建的桌可能正是某个待投通知的目标。
			flushOutbox(agent.id)
			// 顺便让「找不到的旧主桌」有机会被清掉；失败不影响创建。
			try {
				await collect({ historyLimit: 1 })
			} catch {
				// 列表服务尚未就绪
			}
		}
	}

	function onPreStep(agent) {
		if (!agent?.id) return
		if (isTopLevelAgent(agent)) flushOutbox(agent.id)
	}

	return {
		setNotifier,
		trackActivity,
		view,
		collect,
		createAdminRequest: requestAdminChange,
		requestAdminChange,
		cancelAdminRequest,
		agreeRequest,
		moveByAgent,
		emergencySetMainDesk,
		isCurrentMainAgent,
		mainSessionId,
		updateTemplates,
		loadTemplates: () => loadFrontDeskTemplates(paths),
		flushOutbox,
		onAgentCreated,
		onPreStep,
		readState: () => readFrontDeskState(paths),
		resolveDesk,
		ensureAgentAwake,
	}
}
