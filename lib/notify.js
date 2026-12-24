/**
 * 通知投递：把「如我所书」的通知送进前台桌（默认收件桌）上下文。
 *
 * - 目标：运行期前台桌指针 → config.mainSessionId → 最近活跃的顶层根会话。
 * - 目标桌不在线时，队列里的通知带 sessionId，只等这张桌醒来；不再被别的根会话抢走。
 * - 有明确来源的通知（如压缩后的「翻过一页」）由调用方传 sessionId，直接送回来源桌。
 * - notify()：空闲时 followup()（进入队列并唤醒），忙时 steer()（下一步边界消费）。
 * - injectNotice()：只进上下文、不唤醒（用于不该触发新一轮对话的告知）。
 * - 没有在线可投递的会话时：写入 运行/pending-notices.jsonl；带目标的行只由目标桌补投，
 *   旧版没有目标的行仍由下一个根会话补投。
 * - 消息来源标记为本插件自己的 kind，不会被当成真人指令。
 * @module
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { isTopLevelSessionHeader, readFrontDeskState } from './front-desk.js'
import { withRootLock } from './lock.js'
import { applyTerms } from './terms.js'
import { deepFreeze, ensureDir, isRecord, randomId } from './util.js'

export const SOURCE_KIND = 'ru-wo-su-shu'

export function createNotifier({ ctx, paths, config, audit, logger, getTerms }) {
	const activity = new Map()

	/** 当前生效的称呼（没接上就按默认）。 */
	function terms() {
		try {
			const value = typeof getTerms === 'function' ? getTerms() : undefined
			return isRecord(value) ? value : undefined
		} catch {
			return undefined
		}
	}

	function trackActivity(agentId) {
		if (agentId) activity.set(agentId, Date.now())
	}

	/** 取 agent 注册表；任何异常都当作「暂时没有」，由调用方走排队路径。 */
	function agentsService() {
		// 测试修复：Cordis 4.2 先取 ctx.get，直接读未 inject 的服务属性会抛。
		try {
			const got = ctx.get?.('agents')
			if (got) return got
		} catch {
			// 继续尝试直接属性
		}
		try {
			return ctx.agents
		} catch {
			return undefined
		}
	}

	function liveRoots() {
		const agents = agentsService()
		if (!agents) return []
		try {
			const raw =
				typeof agents.roots === 'function'
					? agents.roots() ?? []
					: typeof agents.list === 'function'
						? agents.list() ?? []
						: []
			return raw.filter((agent) => {
				const header = agent?.session?.header
				if (isRecord(header)) return isTopLevelSessionHeader(header)
				return true // 旧宿主/测试桩只有 id：仍按 agents 列表所提供的根集合处理
			})
		} catch {
			return []
		}
	}

	function isRoot(agent) {
		if (!agent?.id) return false
		const header = agent?.session?.header
		if (isRecord(header)) return isTopLevelSessionHeader(header)
		return liveRoots().some((a) => a.id === agent.id)
	}

	function liveAgent(id) {
		if (typeof id !== 'string' || id === '') return undefined
		const agents = agentsService()
		if (!agents) return undefined
		try {
			if (typeof agents.get === 'function') return agents.get(id) ?? undefined
		} catch {
			// 服务暂不可用
		}
		return undefined
	}

	/**
	 * 解析默认收件桌：前台桌指针 → 显式配置 mainSessionId（仍只取在线）→ 最近活跃根会话。
	 * 指针存在但目标桌当前不在线时，返回带 sessionId 的 target，由调用方排队给这张桌。
	 */
	function resolveTarget() {
		const state = readFrontDeskState(paths)
		if (state.current?.sessionId) {
			const sessionId = state.current.sessionId
			return { sessionId, agent: liveAgent(sessionId), source: 'front-desk' }
		}
		if (config.mainSessionId) {
			const fixed = liveAgent(config.mainSessionId)
			if (fixed) return { sessionId: fixed.id, agent: fixed, source: 'config' }
		}
		const roots = liveRoots()
		let best
		let bestAt = -1
		for (const a of roots) {
			const at = activity.get(a.id) ?? 0
			if (at > bestAt) {
				best = a
				bestAt = at
			}
		}
		const chosen = best ?? roots[0]
		return chosen ? { sessionId: chosen.id, agent: chosen, source: 'auto' } : { sessionId: undefined, agent: undefined, source: 'none' }
	}

	function resolveMainAgent() {
		return resolveTarget().agent
	}

	function sessionController() {
		try {
			const got = ctx.get?.('sessionController')
			if (got) return got
		} catch {
			// 继续尝试直接属性
		}
		try {
			return ctx.sessionController
		} catch {
			return undefined
		}
	}

	/**
	 * 作息提醒专用（1.6.1）：到点时如果当前主桌是冷会话，先请宿主把它恢复成在线 Agent，
	 * 随后的 notify() 才能 followup / steer 真正送进上下文。
	 * 只在确实有到点条目时调用（由 scheduler 控制），不会提前唤醒。
	 * 旧宿主没有 sessionController / resolveAgent、或恢复失败 / 超时（10 秒）时返回 undefined，
	 * notify() 会照旧落 missed / 补投，不抛错。
	 */
	async function ensureDefaultTargetAwake() {
		const target = resolveTarget()
		if (target.agent) return target.agent
		const sessionId = target.sessionId
		if (typeof sessionId !== 'string' || sessionId === '') return undefined
		const controller = sessionController()
		if (!controller || typeof controller.resolveAgent !== 'function') return undefined
		let timer
		try {
			const result = await Promise.race([
				controller.resolveAgent(sessionId),
				new Promise((resolve) => {
					timer = setTimeout(() => resolve({ __scheduleWakeTimeout: true }), 10000)
					if (typeof timer?.unref === 'function') timer.unref()
				}),
			])
			if (result?.__scheduleWakeTimeout === true) {
				logger.warn?.(`作息提醒唤醒主桌超时（${sessionId}）：按 missed 处理，等补投`)
				return undefined
			}
			return result?.agent ?? liveAgent(sessionId)
		} catch (e) {
			logger.warn?.(`作息提醒唤醒主桌失败（${sessionId}）：${String(e?.message ?? e)}`)
			return liveAgent(sessionId)
		} finally {
			if (timer) clearTimeout(timer)
		}
	}

	function noticeTarget(notice) {
		const explicit = typeof notice?.sessionId === 'string' && notice.sessionId.trim() !== ''
		if (explicit) {
			const sessionId = notice.sessionId.trim()
			return { sessionId, agent: liveAgent(sessionId), source: 'explicit' }
		}
		return resolveTarget()
	}

	function makeMessage(summary, text, form = 'notice') {
		// 称呼在这里统一替换一次：消息里的「智能体 / AI / 管理员」用当前称呼。
		const t = terms()
		return deepFreeze({
			id: randomId(),
			role: 'user',
			content: [{ type: 'text', text: applyTerms(text, t) }],
			source: { kind: SOURCE_KIND, form, summary: applyTerms(summary, t) },
		})
	}

	function queue(summary, text, kind, sessionId, silent = false) {
		try {
			// 排队文件是追加/重写混合：与 drainPending 一起持写锁，避免新入队的行被整文件重写吞掉。
			withRootLock(paths.root, () => {
				ensureDir(paths.runDir)
				const row = { time: new Date().toISOString(), kind, summary, text }
				if (typeof sessionId === 'string' && sessionId !== '') row.sessionId = sessionId
				// 公共区域的删房请求不写记事簿；排队时也记住这一点，补投时不会再补一条审计。
				if (silent) row.silent = true
				appendFileSync(paths.pending, `${JSON.stringify(row)}\n`, 'utf8')
			})
		} catch (e) {
			logger.warn?.(`通知入队失败：${String(e?.message ?? e)}`)
		}
	}

	function drainPending(agent) {
		try {
			// 读→投递→重写整个过程持写锁：既不会吞掉并发入队的通知，也不会两个进程重复补投同一批。
			return withRootLock(paths.root, () => {
				let raw
				try {
					raw = readFileSync(paths.pending, 'utf8')
				} catch {
					return 0
				}
				const lines = raw.split('\n').filter((l) => l.trim() !== '')
				if (lines.length === 0) return 0
				let delivered = 0
				const remaining = []
				for (const line of lines) {
					let item
					try {
						item = JSON.parse(line)
					} catch {
						continue
					}
					try {
						// 多桌：带目标的通知只让目标桌补投；旧版没有目标的行仍由任意根桌补投。
						if (typeof item.sessionId === 'string' && item.sessionId !== '' && item.sessionId !== agent.id) {
							remaining.push(line)
							continue
						}
						agent.inject(makeMessage(item.summary ?? '如我所书·小纸条', item.text ?? ''))
						delivered += 1
						if (item.silent !== true) {
							audit.append({ kind: 'notice-delivered', mode: 'inject', sessionId: agent.id, notice: item.kind, summary: item.summary })
						}
					} catch (e) {
						remaining.push(line)
						logger.warn?.(`补投通知失败：${String(e?.message ?? e)}`)
					}
				}
				try {
					writeFileSync(paths.pending, remaining.length ? `${remaining.join('\n')}\n` : '', 'utf8')
				} catch {
					// 保留失败不致命；最坏情况是下次重复投递
				}
				return delivered
			})
		} catch (e) {
			logger.warn?.(`补投通知失败：${String(e?.message ?? e)}`)
			return 0
		}
	}

	/**
	 * 需要进入上下文并让模型回应的通知（管理员侧修改等）。
	 * queueOnFailure=false 时，目标桌不在线 / 投递失败不写 pending，而是返回 delivered:'missed'，
	 * 由调用方自己决定要不要补（作息提醒走这条路：只补没送到的，睡觉不补）。
	 * @param {{ summary: string, text: string, kind: string, sessionId?: string, queueOnFailure?: boolean, record?: boolean }} notice
	 * @returns {{ delivered: 'steer' | 'followup' | 'queued' | 'missed', sessionId?: string }}
	 */
	function notify({ summary, text, kind, sessionId, queueOnFailure = true, record = true }) {
		const label = applyTerms(summary, terms())
		const log = record === false ? () => {} : (entry) => audit.append(entry)
		try {
			const target = noticeTarget({ summary, text, kind, sessionId })
			const agent = target.agent
			if (!agent) {
				if (queueOnFailure) {
					queue(summary, text, kind, target.sessionId, record === false)
					log({ kind: 'notice-queued', notice: kind, summary: label, sessionId: target.sessionId ?? null, target: target.source })
					return target.sessionId ? { delivered: 'queued', sessionId: target.sessionId } : { delivered: 'queued' }
				}
				log({ kind: 'notice-missed', notice: kind, summary: label, sessionId: target.sessionId ?? null, target: target.source })
				return target.sessionId ? { delivered: 'missed', sessionId: target.sessionId } : { delivered: 'missed' }
			}
			const message = makeMessage(summary, text)
			const busy = agent.status === 'running'
			if (busy) agent.steer(message)
			else agent.followup(message)
			log({ kind: 'notice-delivered', mode: busy ? 'steer' : 'followup', sessionId: agent.id, notice: kind, summary: label, target: target.source })
			return { delivered: busy ? 'steer' : 'followup', sessionId: agent.id }
		} catch (e) {
			if (queueOnFailure) {
				queue(summary, text, kind, sessionId, record === false)
				log({ kind: 'notice-queued', notice: kind, summary: label, error: String(e?.message ?? e) })
				return { delivered: 'queued' }
			}
			log({ kind: 'notice-missed', notice: kind, summary: label, error: String(e?.message ?? e), sessionId: sessionId ?? null })
			return sessionId ? { delivered: 'missed', sessionId } : { delivered: 'missed' }
		}
	}

	/**
	 * 只进上下文、不唤醒：用于「智能体刚写了共同日记，告知对方」这类不该触发新一轮对话的通知。
	 * @param {{ summary: string, text: string, kind: string }} notice
	 * @returns {{ delivered: 'inject' | 'queued', sessionId?: string }}
	 */
	function injectNotice({ summary, text, kind, sessionId }) {
		const label = applyTerms(summary, terms())
		try {
			const target = noticeTarget({ summary, text, kind, sessionId })
			const agent = target.agent
			if (!agent) {
				queue(summary, text, kind, target.sessionId)
				audit.append({ kind: 'notice-queued', notice: kind, summary: label, sessionId: target.sessionId ?? null, target: target.source })
				return target.sessionId ? { delivered: 'queued', sessionId: target.sessionId } : { delivered: 'queued' }
			}
			agent.inject(makeMessage(summary, text))
			audit.append({ kind: 'notice-delivered', mode: 'inject', sessionId: agent.id, notice: kind, summary: label, target: target.source })
			return { delivered: 'inject', sessionId: agent.id }
		} catch (e) {
			queue(summary, text, kind, sessionId)
			audit.append({ kind: 'notice-queued', notice: kind, summary: label, error: String(e?.message ?? e) })
			return { delivered: 'queued' }
		}
	}

	return { notify, injectNotice, trackActivity, drainPending, isRoot, resolveMainAgent, ensureDefaultTargetAwake, makeMessage }
}
