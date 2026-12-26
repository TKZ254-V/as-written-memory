/**
 * 会话侧纯逻辑：从聊天快照提取「最新一条最终助手回复」、按 messageId 找文本、
 * 以及「听到一句话之后该发送还是接进草稿」的决策。
 * 0.2.2-rc.5 与 0.3.x 的 ChatSnapshot 结构一致（order + nodes: Map）。
 * @module
 */

/**
 * 把助手内容块拼成可朗读的文本（只取 text 块，跳过思考与工具调用）。
 * @param {any} blocks
 * @returns {string}
 */
export function blocksToText(blocks) {
	if (!Array.isArray(blocks)) return ''
	return blocks
		.filter((block) => block && block.kind === 'text' && typeof block.text === 'string')
		.map((block) => block.text)
		.join('\n')
		.trim()
}

function nodeAt(snapshot, key) {
	const nodes = snapshot?.nodes
	if (!nodes) return undefined
	if (nodes instanceof Map) return nodes.get(key)
	if (typeof nodes.get === 'function') return nodes.get(key)
	return nodes[key]
}

function orderedNodes(snapshot) {
	const order = Array.isArray(snapshot?.order) ? snapshot.order : []
	const out = []
	for (const key of order) {
		const node = nodeAt(snapshot, key)
		if (node) out.push(node)
	}
	if (out.length === 0 && snapshot?.nodes && typeof snapshot.nodes.values === 'function') {
		for (const node of snapshot.nodes.values()) out.push(node)
	}
	return out
}

function replyFromAssistantData(data) {
	if (!data) return null
	const messageId = data.finalNode?.messageId ?? data.messageId ?? null
	const text = blocksToText(data.blocks) || blocksToText(data.finalNode?.blocks)
	if (!text) return null
	return { messageId, text }
}

/**
 * 取当前会话最新一条已完成的智能体最终回复。
 * 优先看每个轮次结束时的 `turn-tail` 节点（closing 即该轮最终回答，不包含中间步骤文本）；
 * 老结构没有 turn-tail 时退回最后一条已完成的 `assistant-step`。
 * @param {any} snapshot ChatSnapshot（useConversation 选择器的入参）
 * @returns {{ messageId: string | null, text: string } | null}
 */
export function latestAssistantReply(snapshot) {
	if (!snapshot) return null
	const nodes = orderedNodes(snapshot)
	for (let i = nodes.length - 1; i >= 0; i--) {
		const node = nodes[i]
		if (!node || node.kind !== 'turn-tail') continue
		const closing = node.data?.closing
		const reply = replyFromAssistantData(closing)
		if (reply) return reply
	}
	for (let i = nodes.length - 1; i >= 0; i--) {
		const node = nodes[i]
		if (!node || node.kind !== 'assistant-step') continue
		const data = node.data
		if (!data || data.status === 'running') continue
		const reply = replyFromAssistantData(data)
		if (reply) return reply
	}
	return null
}

/**
 * 按 durable messageId 找一条助手消息的文本（逐条朗读按钮用）。
 * @param {any} snapshot
 * @param {string} messageId
 * @returns {string}
 */
export function findAssistantText(snapshot, messageId) {
	if (!snapshot || !messageId) return ''
	const nodes = orderedNodes(snapshot)
	for (let i = nodes.length - 1; i >= 0; i--) {
		const node = nodes[i]
		if (!node) continue
		if (node.kind === 'turn-tail') {
			const closing = node.data?.closing
			if (closing && (closing.finalNode?.messageId === messageId || closing.messageId === messageId)) {
				const text = blocksToText(closing.blocks) || blocksToText(closing.finalNode?.blocks)
				if (text) return text
			}
		}
		if (node.kind === 'assistant-step') {
			const data = node.data
			if (data && (data.finalNode?.messageId === messageId || data.messageId === messageId)) {
				const text = blocksToText(data.blocks) || blocksToText(data.finalNode?.blocks)
				if (text) return text
			}
		}
	}
	return ''
}

/**
 * 拼接草稿：保留用户原有内容，把听到的话接在后面。
 * @param {string} draft
 * @param {string} spoken
 */
export function joinDraft(draft, spoken) {
	const base = typeof draft === 'string' ? draft : ''
	const add = typeof spoken === 'string' ? spoken.trim() : ''
	if (add === '') return base
	if (base.trim() === '') return add
	if (/\s$/.test(base)) return base + add
	return `${base} ${add}`
}

/**
 * 听到一句话之后应做什么：
 * - 自动发送关闭 → append（只放草稿）
 * - 输入框有草稿 → append（不替用户把草稿发出去）
 * - 输入框不在 plain 状态（正在提交/发送）→ append
 * - 其余 → send（作为用户消息送出，交给 DSH 智能体回应）
 * @param {{ text: string, draft?: string, phase?: string, autoSend?: boolean }} input
 * @returns {{ action: 'send' | 'append' | 'none', reason?: string }}
 */
export function decideHeardAction(input) {
	const text = typeof input?.text === 'string' ? input.text.trim() : ''
	if (text === '') return { action: 'none', reason: 'empty' }
	if (input.autoSend === false) return { action: 'append', reason: 'auto-send-off' }
	const draft = typeof input.draft === 'string' ? input.draft : ''
	if (draft.trim() !== '') return { action: 'append', reason: 'draft-not-empty' }
	const phase = typeof input.phase === 'string' ? input.phase : 'plain'
	if (phase !== 'plain') return { action: 'append', reason: 'input-busy' }
	return { action: 'send' }
}

/** UI 里截短长文本。 */
export function shortenText(text, max = 32) {
	const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
	if (clean.length <= max) return clean
	return `${clean.slice(0, Math.max(1, max - 1))}…`
}

/** 占位：把可能带签名的消息 id 变成稳定 key（不暴露原始 id）。 */
export function replyKey(reply) {
	if (!reply) return ''
	if (reply.messageId) return `id:${reply.messageId}`
	let hash = 5381
	for (let i = 0; i < reply.text.length; i++) hash = ((hash << 5) + hash + reply.text.charCodeAt(i)) | 0
	return `t:${reply.text.length}:${hash}`
}