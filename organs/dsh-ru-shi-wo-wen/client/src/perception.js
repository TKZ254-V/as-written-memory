/**
 * 统一感知事件与注意力路由（v1）。
 *
 * 目前由听觉（《如是我闻》）产出 speech 观察；结构按「模态无关」设计，
 * 后续视觉插件（《所见所得》）可以复用同一套信封与收件箱约定：
 *
 *   {
 *     schema: 'dsh.perception.v1',
 *     id: 'obs-…',
 *     modality: 'auditory' | 'visual',
 *     kind: 'speech' | 'scene' | …,
 *     source: 'ru-shi-wo-wen' | 'suo-jian-suo-de' | …,
 *     content: '可读文本',
 *     metadata: { prosody?, durationMs?, confidence?, … },
 *     occurredAt: 'ISO-8601',
 *     sessionId: '目标会话 id' | null,
 *   }
 *
 * 路由只负责决定「休息中暂存 / 丢弃、清醒时发送 / 放进草稿」，
 * 不解释内容，也不把原始音频或画面放进事件。
 * @module
 */

export const PERCEPTION_SCHEMA = 'dsh.perception.v1'
export const PERCEPTION_INBOX_LIMIT = 16

let observationSeq = 0
function nextObservationId(prefix) {
	observationSeq += 1
	return `${prefix}-${Date.now().toString(36)}-${observationSeq.toString(36)}`
}

function trimString(value) {
	return typeof value === 'string' ? value.trim() : ''
}

/**
 * 构造统一感知事件；内容为空时返回 null。
 * @param {{
 *   id?: string, modality?: string, kind?: string, source?: string, content?: string,
 *   metadata?: Record<string, any>, occurredAt?: string, at?: number, sessionId?: string | null,
 * }} [input]
 */
export function createObservation(input = {}) {
	const content = trimString(input.content)
	if (content === '') return null
	const prefix = input.modality === 'visual' ? 'vis' : 'obs'
	const at = Number.isFinite(input.at) ? Number(input.at) : Date.now()
	return {
		schema: PERCEPTION_SCHEMA,
		id: trimString(input.id) || nextObservationId(prefix),
		modality: trimString(input.modality) || 'auditory',
		kind: trimString(input.kind) || 'speech',
		source: trimString(input.source) || 'ru-shi-wo-wen',
		content,
		metadata: input.metadata && typeof input.metadata === 'object' ? { ...input.metadata } : {},
		occurredAt: trimString(input.occurredAt) || new Date(at).toISOString(),
		sessionId: trimString(input.sessionId) || null,
	}
}

/**
 * 把其他插件或测试送来的原始观察规范化成 v1 信封；不是本协议、或没有文本内容时返回 null。
 * 允许视觉等插件只带 `content` / `text`，其余字段缺省时由这里补齐。
 * @param {any} raw
 * @param {{ source?: string }} [defaults]
 */
export function normalizeObservation(raw, defaults = {}) {
	if (!raw || typeof raw !== 'object') return null
	if (raw.schema != null && raw.schema !== PERCEPTION_SCHEMA) return null
	const content = trimString(raw.content) || trimString(raw.text)
	if (content === '') return null
	return createObservation({
		id: raw.id,
		modality: raw.modality || 'auditory',
		kind: raw.kind || 'speech',
		source: raw.source || defaults.source || 'ru-shi-wo-wen',
		content,
		metadata: raw.metadata,
		occurredAt: raw.occurredAt,
		at: typeof raw.occurredAt === 'number' ? raw.occurredAt : undefined,
		sessionId: raw.sessionId,
	})
}

function matchesSession(observation, sessionId) {
	if (sessionId === undefined) return true
	return observation.sessionId === sessionId || observation.sessionId == null
}

/**
 * 内存感知收件箱：只暂存休息期间收到的观察，不落盘、不上传。
 * 超过上限时丢弃最旧的，避免长时间休息占满内存。
 * @param {{ limit?: number }} [options]
 */
export function createPerceptionInbox(options = {}) {
	const limit = Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : PERCEPTION_INBOX_LIMIT
	let items = []

	return {
		get limit() { return limit },
		enqueue(observation) {
			if (!observation || trimString(observation.content) === '') return null
			items.push(observation)
			if (items.length > limit) items = items.slice(items.length - limit)
			return observation
		},
		/** 不传 sessionId 返回全部；传 null 只返回未绑定会话的暂存。 */
		list(sessionId) {
			if (sessionId === undefined) return [...items]
			return items.filter((item) => item.sessionId === sessionId).map((item) => ({ ...item }))
		},
		/** 不传 sessionId 统计全部；传具体会话时，未绑定会话的暂存也归它。 */
		size(sessionId) {
			if (sessionId === undefined) return items.length
			return items.filter((item) => matchesSession(item, sessionId)).length
		},
		/** 取出某个会话（含未绑定会话的暂存）的观察；不传 sessionId 取出全部。 */
		drain(sessionId) {
			if (sessionId === undefined) {
				const drained = items
				items = []
				return drained
			}
			const drained = []
			const kept = []
			for (const item of items) {
				if (matchesSession(item, sessionId)) drained.push(item)
				else kept.push(item)
			}
			items = kept
			return drained
		},
		/** 写入草稿失败时按原顺序放回队首。 */
		restore(observations) {
			if (!Array.isArray(observations) || observations.length === 0) return
			items = [...observations, ...items]
			if (items.length > limit) items = items.slice(items.length - limit)
		},
		clear(sessionId) {
			if (sessionId === undefined) {
				const count = items.length
				items = []
				return count
			}
			const before = items.length
			items = items.filter((item) => !matchesSession(item, sessionId))
			return before - items.length
		},
	}
}

/**
 * 注意力路由的纯决策：只根据当前会话是否在休息、休息策略和输入框状态决定去向。
 * - 休息中：`hold`（进收件箱）或 `discard`（直接丢弃），绝不送进会话
 * - 清醒：`send`（交给会话）或 `draft`（只进输入框）
 * @param {{ sleeping?: boolean, policy?: 'hold'|'discard', input?: { draft?: string, phase?: string }, autoSend?: boolean }} [input]
 */
export function decideObservationRoute(input = {}) {
	if (input.sleeping) {
		return input.policy === 'discard'
			? { action: 'discard', reason: 'resting' }
			: { action: 'hold', reason: 'resting' }
	}
	if (input.autoSend === false) return { action: 'draft', reason: 'auto-send-off' }
	const draft = typeof input.input?.draft === 'string' ? input.input.draft : ''
	if (draft.trim() !== '') return { action: 'draft', reason: 'draft-not-empty' }
	const phase = typeof input.input?.phase === 'string' ? input.input.phase : 'plain'
	if (phase !== 'plain') return { action: 'draft', reason: 'input-busy' }
	return { action: 'send', reason: 'idle' }
}