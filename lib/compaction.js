/**
 * 上下文压缩：把久远的对话压成摘要，保留最近 X 轮。
 *
 * 触发：主会话空闲（`agent/status` 转入 idle）时量一次上下文压力；
 * 达到阈值（默认 65%）就压缩，保留最近 keepRounds 轮真人对话。
 *
 * 顺序固定为「先归档、再压缩、最后告知」：
 *   1. 归档 —— 跑一次 rofm，把当天的对话原文收进档案楼（压缩只改模型看到的表层，原文仍在日志里）
 *   2. 压缩 —— 用 `ctx.compaction.compactRegion(start, end, agent, signal)` 把选定区间换成一条摘要
 *   3. 告知 —— 向主会话发一句话（默认「如我所书又翻过了一页，记忆已经收录到记忆楼」）
 *
 * 能力探测：`ctx.tokenMeter` / `ctx.compaction` / `ctx.sessionQuery` 都是可选的；
 * 缺哪个就跳过这次压缩，只在第一次记一条警告，绝不抛错打断宿主。
 *
 * 区间按 **surface 位置** 选（不是 seq 数值大小）：替换副本会让可见 seq 不单调。
 * @module
 */
import { join } from 'node:path'
import { isSealed } from './seal.js'
import { isRecord, isoTime, writeJson } from './util.js'

/** 归档没成功时不谎称「记忆已经收录」，改发这一句。 */
export const ARCHIVE_FAILED_NOTICE = '如我所书又翻过了一页，但这一页没能收进记忆楼（归档失败，请检查运行报告）'

/** 表层上会产生消息的事件类型（与 DSH 的 surface 词表一致）。 */
const HEAD_TYPES = new Set(['system/message', 'developer/message'])

function safe(fn) {
	try {
		return fn()
	} catch {
		return undefined
	}
}

/** 把一条表层事件压成选区间时需要的最小信息。 */
function toNode(ev) {
	const type = ev?.type
	const data = ev?.data
	const message = type === 'user/message' ? data : isRecord(data) ? data.message : undefined
	const content = Array.isArray(message?.content) ? message.content : []
	const calls = []
	for (const b of content) {
		if (isRecord(b) && b.type === 'tool-call' && typeof b.id === 'string') calls.push(b.id)
	}
	const resultId = type === 'tool/result' && typeof message?.toolCallId === 'string' ? message.toolCallId : undefined
	const source = isRecord(message?.source) ? message.source : undefined
	return {
		seq: ev?.seq,
		type,
		calls,
		resultId,
		/** 真人发的消息：只有它才算一轮 */
		human: type === 'user/message' && source?.kind === 'user',
		/** 任何 user/message（含注入上下文）：没有真人消息时的退路 */
		user: type === 'user/message',
	}
}

/** 区间 [first, endIdx] 结束时还没配上的工具调用 / 没有来源的工具结果。 */
function unbalanced(nodes, first, endIdx) {
	const pending = new Set()
	let orphan = 0
	for (let i = first; i <= endIdx; i++) {
		const n = nodes[i]
		for (const id of n.calls) pending.add(id)
		if (n.resultId !== undefined) {
			if (pending.has(n.resultId)) pending.delete(n.resultId)
			else orphan += 1
		}
	}
	return pending.size + orphan
}

export function createCompactor({ ctx, paths, config, audit, logger, notifier, rofm, getSettings }) {
	/** 每次用之前现取：界面改过设置后立刻生效，不用重启。 */
	const settings = () => (typeof getSettings === 'function' ? getSettings() : config.compaction)
	/** 多桌：每张桌各自进行中与冷却，A 桌压缩不挡 B 桌。 */
	const running = new Set()
	const lastAt = new Map()
	let last
	let warned = false

	function warnOnce(reason) {
		if (warned) return
		warned = true
		logger.warn?.(`上下文压缩已跳过：${reason}`)
		audit.append({ kind: 'compaction-unsupported', reason })
	}

	/**
	 * 取某个 agent 会话自己的服务。
	 *
	 * DSH 0.3 的 agent 预设（创造模式 / 标准模式）把 compaction 放在
	 * `cordis:group` 的隔离 realm 里：根 ctx.get('compaction') 看不到它。
	 * 只有 agentPresets.serviceFor(agent, 'compaction') 能查到该组合里的那个服务。
	 */
	function serviceForAgent(agent, name) {
		const presets = safe(() => ctx.get('agentPresets'))
		if (agent && presets && typeof presets.serviceFor === 'function') {
			const scoped = safe(() => presets.serviceFor(agent, name))
			if (scoped !== undefined && scoped !== null) return scoped
		}
		const fromAgent = safe(() => agent?.ctx?.get?.(name))
		if (fromAgent !== undefined && fromAgent !== null) return fromAgent
		return safe(() => ctx.get(name))
	}

	/** 宿主是否提供了压缩能力（看这个 agent 所在预设组合里的那个 compaction）。 */
	function capability(agent) {
		const c = serviceForAgent(agent, 'compaction')
		if (!c || typeof c.compactRegion !== 'function') {
			return { ok: false, reason: '宿主没有 ctx.compaction.compactRegion' }
		}
		return { ok: true }
	}

	/** 量当前上下文压力：优先用 measure()（反映当前表层，压缩后立刻变小）。 */
	function measure(agent) {
		const cfg = settings()
		const tm = safe(() => ctx.get('tokenMeter'))
		const session = agent?.session
		if (!tm || !session) return undefined
		const cp = typeof tm.contextPressure === 'function' ? safe(() => tm.contextPressure(session)) : undefined
		const hostWindow = isRecord(cp) && typeof cp.contextWindow === 'number' && cp.contextWindow > 0 ? cp.contextWindow : undefined
		let tokens
		let source
		if (typeof tm.measure === 'function') {
			const m = safe(() => tm.measure(session))
			if (isRecord(m) && typeof m.totalTokens === 'number') {
				tokens = m.totalTokens
				source = 'measure'
			}
		}
		if (tokens === undefined && isRecord(cp) && typeof cp.pressureTokens === 'number') {
			tokens = cp.pressureTokens
			source = 'pressure'
		}
		if (tokens === undefined) return undefined
		// 手动设置的窗口优先；0 = 用宿主报的窗口；宿主没报就按 1M 算
		const window = cfg.contextWindow > 0 ? cfg.contextWindow : (hostWindow ?? cfg.fallbackContextWindow)
		return { tokens, window, hostWindow, ratio: tokens / window, source }
	}

	/** 读当前表层（按模型看到的顺序）。 */
	async function readNodes(agent) {
		const sq = safe(() => ctx.get('sessionQuery'))
		if (sq && typeof sq.readSurface === 'function') {
			const snap = await sq.readSurface(agent.id)
			const events = Array.isArray(snap?.events) ? snap.events : []
			if (events.length > 0) return { nodes: events.map(toNode), source: 'readSurface' }
		}
		// 退路：会话自带的 surface 顺序 + 原始日志补类型
		const order = agent?.session?.surface?.nodes
		if (!Array.isArray(order) || order.length === 0) return { nodes: [], source: 'none' }
		const bySeq = new Map()
		if (sq && typeof sq.readSession === 'function') {
			const log = await sq.readSession(agent.id)
			for (const ev of log?.events ?? []) bySeq.set(ev?.seq, ev)
		}
		const nodes = order.map((seq) => {
			const ev = bySeq.get(seq)
			return ev ? toNode(ev) : { seq, type: 'unknown', calls: [], resultId: undefined, human: false, user: false }
		})
		return { nodes, source: 'session.surface' }
	}

	/**
	 * 选压缩区间：头部系统节点不参与；尾部保留 keepRounds 轮；结束边界往前退到工具配对平衡。
	 * @returns {{ first: number, endIdx: number, keepIdx: number, start: number, end: number } | undefined}
	 */
	function plan(nodes, keepRounds, agent) {
		if (nodes.length === 0) return undefined
		let first = 0
		while (first < nodes.length && HEAD_TYPES.has(nodes[first].type)) first++
		// 整段表层里一个真人消息都没有（全是注入上下文）：退一步按 user/message 计数
		const hasHuman = nodes.some((n) => n.human)
		const isRound = hasHuman ? (n) => n.human : (n) => n.user
		let seen = 0
		let keepIdx = -1
		for (let i = nodes.length - 1; i >= first; i--) {
			if (!isRound(nodes[i])) continue
			seen += 1
			if (seen === keepRounds) {
				keepIdx = i
				break
			}
		}
		if (keepIdx <= first) return undefined // 轮数不够：没有可压缩的区间
		let endIdx = keepIdx - 1
		if (endIdx < first) return undefined

		const host = serviceForAgent(agent, 'compaction')
		const hostBalancedAfter = host && typeof host.toolPairingBalancedAfter === 'function'
			? (seq) => {
					try {
						return host.toolPairingBalancedAfter(agent.session, seq) === true
					} catch {
						return undefined // 宿主判定不可用：只信自己的检查
					}
				}
			: undefined

		while (endIdx >= first) {
			if (unbalanced(nodes, first, endIdx) === 0) {
				if (!hostBalancedAfter || hostBalancedAfter(nodes[endIdx].seq) !== false) break
			}
			endIdx -= 1
		}
		if (endIdx < first) return undefined
		return { first, endIdx, keepIdx, start: nodes[first].seq, end: nodes[endIdx].seq }
	}

	/** 去掉值为 undefined 的字段：压缩报告会作为 compact_now 的工具返回值过 DSH 的 lossless JSON 校验。 */
	function stripUndefined(value) {
		if (Array.isArray(value)) return value.map(stripUndefined)
		if (!isRecord(value)) return value
		const out = {}
		for (const key of Object.keys(value)) {
			if (value[key] !== undefined) out[key] = stripUndefined(value[key])
		}
		return out
	}

	async function body({ agent, force, trigger, signal }) {
		const cfg = settings()
		const now = Date.now()
		const m = measure(agent)
		if (!m) return { skipped: 'unmeasurable' }
		const base = { tokens: m.tokens, window: m.window, ratio: Number(m.ratio.toFixed(4)), threshold: cfg.thresholdRatio }
		if (!force && m.ratio < cfg.thresholdRatio) return { ...base, skipped: 'below-threshold' }

		const { nodes, source } = await readNodes(agent)
		const p = plan(nodes, cfg.keepRounds, agent)
		if (!p) return { ...base, skipped: 'no-range', surface: source, nodes: nodes.length }

		// 1. 先归档：压缩只换掉模型看到的表层，原文仍在日志里，但先把当天的话收进档案楼更稳
		let archived = true
		let archive
		if (cfg.archiveBeforeCompact) {
			archive = await rofm.run({ trigger: 'compaction' })
			const dates = archive?.dates?.length ?? 0
			const errors = archive?.errors?.length ?? 0
			archived = !archive?.skipped && dates > 0 && errors === 0
		}

		// 2. 压缩
		const compaction = serviceForAgent(agent, 'compaction')
		if (!compaction) throw new Error('宿主没有 ctx.compaction.compactRegion')
		let result
		let range = { start: p.start, end: p.end, nodes: p.endIdx - p.first + 1, keptFrom: nodes[p.keepIdx].seq }
		if (trigger !== 'tool' && typeof compaction.compactNow === 'function') {
			// 自动触发出现在 agent/status 转 idle 之后：DSH 0.3 的 compactRegion 要求存在打开的轮次
			// （owner: current-turn），空闲时调它会报「no open turn」。空闲走宿主提供的 compactNow：
			// 它自己 claim runMaintenance（所以 run() 里不能再包一层）、自己选可压区间、写 turn:null 的标记对。
			result = await compaction.compactNow(agent, signal ?? new AbortController().signal)
			if (!result) return { ...base, skipped: 'no-range', surface: source, nodes: nodes.length }
			if (result.shadowedRange) {
				range = {
					start: result.shadowedRange.start,
					end: result.shadowedRange.end,
					nodes: Array.isArray(result.shadowedSeqs) ? result.shadowedSeqs.length : 0,
				}
			}
		} else {
			// compact_now（当前活动轮次内）或旧宿主：用插件按 keepRounds 自己选的区间。
			result = await compaction.compactRegion(p.start, p.end, agent, signal)
		}

		// 3. 告知触发压缩的这张桌（有明确来源，不能送默认收件桌）
		const text = archived ? cfg.notice : ARCHIVE_FAILED_NOTICE
		const notice = { summary: '如我所书·翻页', text, kind: 'compaction', sessionId: agent.id }
		const delivery = cfg.wake ? notifier.notify(notice) : notifier.injectNotice(notice)

		const report = stripUndefined({
			...base,
			at: isoTime(now),
			trigger,
			sessionId: agent.id,
			keepRounds: cfg.keepRounds,
			surface: source,
			range,
			archived,
			archive: archive ? { runId: archive.runId, dates: archive.dates?.length ?? 0, errors: archive.errors?.length ?? 0 } : undefined,
			compactionId: result?.compactionId,
			shadowedSeqs: Array.isArray(result?.shadowedSeqs) ? result.shadowedSeqs.length : undefined,
			shadowedTokenCount: result?.shadowedTokenCount,
			notice: text,
			delivered: delivery?.delivered,
		})
		lastAt.set(agent.id, Date.now())
		last = report
		audit.append({ kind: 'compaction-run', ...report })
		try {
			// 封存期间不往 运行/ 里新增压缩报告；压缩本身仍可进行（rofm 归档会被跳过）
			if (!isSealed(paths)) writeJson(join(paths.runDir, `compaction-${isoTime(now).replace(/[:.]/g, '-')}.json`), report)
		} catch {
			// 报告写不进去不影响压缩结果
		}
		return report
	}

	/**
	 * 压缩一次。
	 * @param {{ agent?: any, force?: boolean, trigger?: string }} [options] force=true 时无视阈值与冷却
	 */
	async function run(options = {}) {
		const cfg = settings()
		const force = options.force === true
		const trigger = options.trigger ?? 'auto'
		if (!cfg.enabled && !force) return { skipped: 'disabled' }
		const agent = options.agent ?? safe(() => notifier.resolveMainAgent())
		if (!agent?.session) return { skipped: 'no-session' }
		const agentId = agent.id ?? '__default__'
		if (running.has(agentId)) return { skipped: 'already-running' }
		const cap = capability(agent)
		if (!cap.ok) {
			warnOnce(cap.reason)
			return { skipped: 'unsupported', reason: cap.reason }
		}
		if (!force) {
			if (agent.status !== 'idle') return { skipped: 'busy' }
			if (Date.now() - (lastAt.get(agentId) ?? 0) < cfg.cooldownMs) return { skipped: 'cooldown' }
		}
		running.add(agentId)
		try {
			const work = (signal) => body({ agent, force, trigger, signal })
			// 空闲自动路径（宿主有 compactNow 时）由 compactNow 自己 claim runMaintenance，
			// 这里不能再包一层（会 nested maintenance / busy）；手动 tool 路径本身就在活动轮次里，
			// 也不能调 runMaintenance。只有「旧宿主没有 compactNow」才沿用原来的外层 runMaintenance。
			const compaction = serviceForAgent(agent, 'compaction')
			if (trigger !== 'tool' && typeof agent.runMaintenance === 'function' && typeof compaction?.compactNow !== 'function') {
				return await agent.runMaintenance(work)
			}
			return await work(undefined)
		} catch (e) {
			const error = String(e?.message ?? e)
			audit.append({ kind: 'compaction-failed', trigger, sessionId: agent.id, error })
			logger.warn?.(`上下文压缩失败：${error}`)
			return { skipped: 'failed', error }
		} finally {
			running.delete(agentId)
		}
	}

	/** agent/status 转入空闲时调用；只管主会话（根会话）。 */
	async function onIdle(agent) {
		if (!settings().enabled || !agent?.session) return { skipped: 'disabled' }
		if (!notifier.isRoot(agent)) return { skipped: 'not-root' }
		return run({ agent, trigger: 'idle' })
	}

	return {
		run,
		onIdle,
		measure,
		capability,
		isRunning: (agentId) => (agentId === undefined ? running.size > 0 : running.has(agentId)),
		status: () => {
			const cfg = settings()
			return {
				enabled: cfg.enabled,
				supported: capability(safe(() => notifier.resolveMainAgent())).ok,
				thresholdRatio: cfg.thresholdRatio,
				keepRounds: cfg.keepRounds,
				contextWindow: cfg.contextWindow,
				last,
			}
		},
	}
}
