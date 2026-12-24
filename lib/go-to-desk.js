/**
 * 去某张桌办点事（go_to_desk）：主桌不动，我从当前主桌走到目标桌的上下文里把事办了，再回主桌。
 *
 * - 还是同一个人、同一份人格 / 记忆；不是把对面当成另一个智能体，也不是请它「接不接」；
 * - 只有当前主桌能调用；目标是同一屋里的另一张顶层桌（不是子智能体，也不是主桌自己）；
 * - 送话走 notify（空闲 followup / 忙时 steer），冷桌先用 sessionController.resolveAgent 叫醒；
 * - 工具调用里最多等 waitSeconds（默认 60，最多 120）；等到就把在那边最后说的话作为工具结果带回来；
 * - 没等到就立即返回「已到那边」；随后由后台等那张桌空闲，把带回来的话作为一条单独的消息递回原主桌；
 * - 不换主桌、不改作息表、不唤醒别的桌；要不要接着做由主桌自己决定。
 *
 * 后台等待只在本次插件进程内进行（最长 10 分钟）；插件重载后还没回来的那趟不会继续等。
 * @module
 */
import { blocksToText, randomId } from './util.js'

export const GO_TO_DESK_MAX_CHARS = 4000
export const GO_TO_DESK_DEFAULT_WAIT_SECONDS = 60
export const GO_TO_DESK_MAX_WAIT_SECONDS = 120
export const GO_TO_DESK_MAX_REPLY_CHARS = 4000
/** 后台等回来的上限：过了就不再等，给主桌递一句「还没回来」。 */
export const GO_TO_DESK_BACKGROUND_LIMIT_MS = 10 * 60 * 1000
const WAIT_CHUNK_MS = 30 * 1000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function charCount(text) {
	return Array.from(String(text ?? '')).length
}

function clipReply(text) {
	const chars = Array.from(String(text ?? ''))
	if (chars.length <= GO_TO_DESK_MAX_REPLY_CHARS) return { text: chars.join(''), chars: chars.length, truncated: false }
	return { text: `${chars.slice(0, GO_TO_DESK_MAX_REPLY_CHARS).join('')}…`, chars: chars.length, truncated: true }
}

function publicDesk(desk) {
	return {
		sessionId: desk.sessionId,
		title: desk.title ?? '',
		shortId: desk.shortId ?? '',
	}
}

/** 从 wait 的 assistantOutput.records 里取这轮最后一句有文字的 assistant 话。 */
function replyFromOutput(output) {
	const records = Array.isArray(output?.records) ? output.records : []
	let text = ''
	for (const record of [...records].reverse()) {
		const event = record?.type === 'event' ? record.event : record
		if (event?.type !== 'assistant/message') continue
		const piece = blocksToText(event?.data?.message?.content ?? event?.data?.content).trim()
		if (piece !== '') text = piece
	}
	return { text, records: records.length, truncated: output?.truncated === true }
}

function originLabel(desk, sessionId) {
	if (desk?.title) return `主桌「${desk.title}」${desk.shortId ? `（${desk.shortId}）` : ''}`
	return `主桌（${sessionId}）`
}

function buildPrompt({ origin, target, task }) {
	return [
		'〔如我所书·来这边办点事〕',
		`我从${originLabel(origin, origin?.sessionId)}过来，在这张桌「${target.title}」办点事：`,
		'',
		task,
		'',
		'（不用当成别人吩咐：我是同一个人，只是这次用这张桌的上下文来做。办完回主桌说一声；要写进日记、记忆段、档案或工作区的，按这件事该放的地方放。）',
	].join('\n')
}

function formatToolResult({ id, desk, delivery, waitSeconds, outcome }) {
	const base = {
		ok: true,
		id,
		target: publicDesk(desk),
		delivery,
		waitedSeconds: waitSeconds,
	}
	switch (outcome?.status) {
		case 'replied': {
			const reply = clipReply(outcome.reply)
			return {
				...base,
				status: 'replied',
				reply: reply.text,
				replyChars: reply.chars,
				replyTruncated: reply.truncated,
				note: '办完回来了；上面是我在那边最后说的话。',
			}
		}
		case 'input-required': {
			const reply = clipReply(outcome.reply)
			return {
				...base,
				status: 'input-required',
				reply: reply.text,
				replyChars: reply.chars,
				replyTruncated: reply.truncated,
				note: '我在那边停下来等答复（可能是在问人，或者在等审批），还没办完；要不要再过去看看，由你决定。',
			}
		}
		case 'empty':
			return {
				...base,
				status: 'done-empty',
				note: '我在那边这一轮结束了，但没留下文字；做了什么，要到那张桌或共享档案 / 工作区里看。',
			}
		case 'blocked':
			return {
				...base,
				status: 'blocked',
				note: '话送到那边了，但这一轮被拦住了（blocked），没有办成；可能卡在某个前置检查、审批或待回答的问题上。要不要再过去看看，由你决定。',
			}
		case 'timeout':
			return {
				...base,
				status: 'pending',
				note: '我已经在那边开始办了；还没回来。办完之后会另递一条消息回这张桌。',
			}
		case 'error':
			return {
				...base,
				status: 'reply-failed',
				error: String(outcome.error ?? '等回来时出错'),
				note: '话已经送到并叫醒了那张桌，但等回来时出了错；事情做到哪一步，要到那张桌看。',
			}
		default:
			return {
				...base,
				status: 'pending',
				note: '我已经在那边开始办了；还没回来。办完之后会另递一条消息回这张桌。',
			}
	}
}

function pendingResult({ id, desk, delivery, waitSeconds, canWait }) {
	const title = desk.title || desk.sessionId
	return {
		ok: true,
		id,
		target: publicDesk(desk),
		delivery,
		status: canWait ? 'pending' : 'sent',
		waitedSeconds: waitSeconds,
		note: canWait
			? `我已经到「${title}」那边开始办了；还没回来。办完后会另递一条消息回这张桌。`
			: `话已经送到「${title}」；这个宿主没有等回来的接口，办完的话要到那张桌看。`,
	}
}

function buildBackgroundNotice({ id, desk, outcome }) {
	const title = desk.title || desk.sessionId
	const clipped = clipReply(outcome?.reply ?? '')
	const head = `〔如我所书·从「${title}」回来〕`
	switch (outcome?.status) {
		case 'replied':
			return {
				summary: `从「${title}」带回来的话`,
				text: [
					head,
					`我从「${title}」办完回来了（${id}），带回来的话：`,
					'',
					clipped.text,
					'',
					'（这是我在那边办完后带回来的原话；要不要接着做，由我决定。）',
				].join('\n'),
			}
		case 'input-required':
			return {
				summary: `在「${title}」等答复`,
				text: [
					head,
					`我在「${title}」停下来在等答复（${id}），还没办完。`,
					...(clipped.text ? ['', '我在那边的原话：', clipped.text] : []),
					'',
					'（可能是在问人，或者在等审批；要不要再过去看看，由我决定。）',
				].join('\n'),
			}
		case 'empty':
			return {
				summary: `在「${title}」办完了但没带话`,
				text: [
					head,
					`我在「${title}」这一轮结束了（${id}），但没留下文字。`,
					'（可能把东西写进了共享档案或工作区；做了什么要到那张桌或共享文件里看。）',
				].join('\n'),
			}
		case 'blocked':
			return {
				summary: `在「${title}」被拦住了`,
				text: [
					head,
					`我在「${title}」这一轮被拦住了（blocked，${id}），没有办成。`,
					'（可能卡在某个前置检查、审批或待回答的问题上；话已经送到了。要不要再过去看看，由我决定。）',
				].join('\n'),
			}
		case 'timeout':
			return {
				summary: `在「${title}」还没回来`,
				text: [
					head,
					`我在「${title}」10 分钟还没回来（${id}）。`,
					'（可能还在忙，也可能卡住了；要不要再过去看看，由我决定。）',
				].join('\n'),
			}
		default:
			return {
				summary: `从「${title}」回来时出错`,
				text: [
					head,
					`我在「${title}」那边等回来时出了错（${id}）：${String(outcome?.error ?? '未知错误')}`,
					'（话已经送到了；事情做到哪一步，要到那张桌看。）',
				].join('\n'),
			}
	}
}

/**
 * @param {object} deps
 * @param {any} deps.ctx Cordis 上下文（取 sessionController）
 * @param {object} deps.paths 插件路径
 * @param {object} deps.config 配置
 * @param {object} deps.audit 记事簿
 * @param {object} deps.logger 日志
 * @param {object} deps.notifier createNotifier 的返回对象
 * @param {object} deps.frontDesk createFrontDesk 的返回对象（isCurrentMainAgent / resolveDesk / ensureAgentAwake）
 */
export function createGoToDesk({ ctx, paths, config, audit, logger, notifier, frontDesk }) {
	let disposed = false
	const activeControllers = new Set()

	function service(name) {
		try {
			const got = ctx?.get?.(name)
			if (got !== undefined && got !== null) return got
		} catch {
			// 继续尝试直接属性
		}
		try {
			return ctx?.[name]
		} catch {
			return undefined
		}
	}

	/**
	 * 等目标桌在 baselineSeq 之后冒出这一轮的 assistant 消息。
	 * - 有 assistant 消息（哪怕没有文字，只调了工具）→ replied / empty；input-required 单独报；
	 * - 空闲但还没有 assistant 消息：短退化重试（消息可能刚入队）；不把「还没开始」误报成「做完了」；
	 * - 超过 backgroundLimitMs → timeout。
	 */
	async function waitForReply({ sessionId, baselineSeq, signal, backgroundLimitMs = GO_TO_DESK_BACKGROUND_LIMIT_MS }) {
		const controller = service('sessionController')
		if (!controller || typeof controller.wait !== 'function') return { status: 'unsupported' }
		// idle 但 wait 没有带回任何 assistant 消息时，区分「消息还没开始跑」和「这一轮已经结束但没说话」。
		// 只看 wait 的 assistant 输出无法区分，所以查一眼 baseline 之后的 turn/end。
		async function turnEndAfterBaseline() {
			const sq = service('sessionQuery')
			if (!sq || typeof sq.readSession !== 'function') return undefined
			try {
				const snap = await sq.readSession(sessionId)
				const events = Array.isArray(snap?.events) ? snap.events : []
				let end
				for (const ev of events) {
					if (!Number.isFinite(ev?.seq) || ev.seq <= baselineSeq) continue
					if (ev.type === 'turn/end') end = ev?.data?.reason?.kind ?? 'unknown'
				}
				return end
			} catch {
				return undefined
			}
		}
		const deadline = Date.now() + backgroundLimitMs
		let idleMisses = 0
		for (;;) {
			if (disposed || signal?.aborted) return { status: 'error', error: '等待被取消' }
			const remaining = deadline - Date.now()
			if (remaining <= 0) return { status: 'timeout' }
			let res
			try {
				res = await controller.wait(
					{
						sessionId,
						afterSeq: Number.isInteger(baselineSeq) ? baselineSeq : -1,
						timeoutMs: Math.max(1, Math.min(remaining, WAIT_CHUNK_MS)),
						maxMessages: 8,
					},
					signal,
				)
			} catch (e) {
				if (disposed || signal?.aborted) return { status: 'error', error: '等待被取消' }
				return { status: 'error', error: String(e?.message ?? e) }
			}
			if (disposed || signal?.aborted) return { status: 'error', error: '等待被取消' }
			const parsed = replyFromOutput(res?.output)
			const base = { reply: parsed.text, truncated: parsed.truncated, records: parsed.records }
			if (res?.reason === 'input-required') return { status: 'input-required', ...base }
			if (res?.reason === 'idle' && parsed.records > 0) {
				return parsed.text === '' ? { status: 'empty', ...base } : { status: 'replied', ...base }
			}
			if (res?.reason === 'idle') {
				const advanced = Number.isFinite(res?.state?.cursor) && res.state.cursor > baselineSeq
				if (advanced) {
					const end = await turnEndAfterBaseline()
					if (end === 'blocked') return { status: 'blocked', ...base }
					if (end !== undefined) return { status: 'empty', ...base, end }
				}
				// 还没看到这一轮的 assistant 消息：可能刚 followup，马上就会开始；渐退重试，不把空当回话。
				idleMisses += 1
				const pause = Math.min(5000, 150 * 2 ** Math.min(idleMisses, 5))
				await sleep(pause)
				continue
			}
			// timeout 块：继续等到 deadline
		}
	}

	/**
	 * 去一张侧桌办点事。
	 * @param {{ agent: any, target: string, task: string, waitSeconds?: number }} input
	 */
	async function goToDesk({ agent, target, task, waitSeconds = GO_TO_DESK_DEFAULT_WAIT_SECONDS } = {}) {
		if (!frontDesk?.isCurrentMainAgent?.(agent)) {
			throw new Error('只有当前主桌能去别的桌办事。其他桌和子智能体要回主桌再说，或者请管理员换桌。')
		}
		const rawTarget = typeof target === 'string' ? target.trim() : ''
		if (rawTarget === '') throw new Error('请填 target：要去哪张桌办事（sessionId、短标或桌名）')
		const doing = typeof task === 'string' ? task.trim() : ''
		if (doing === '') throw new Error('要办的事不能为空')
		const chars = charCount(doing)
		if (chars > GO_TO_DESK_MAX_CHARS) {
			throw new Error(`要办的事最多 ${GO_TO_DESK_MAX_CHARS} 字（现在 ${chars} 字）；写清要做什么和必要的上下文就好。`)
		}
		const wait = Number.isInteger(waitSeconds) ? waitSeconds : GO_TO_DESK_DEFAULT_WAIT_SECONDS
		if (wait < 0 || wait > GO_TO_DESK_MAX_WAIT_SECONDS) {
			throw new Error(`waitSeconds 必须是 0–${GO_TO_DESK_MAX_WAIT_SECONDS} 的整数`)
		}
		const resolved = await frontDesk.resolveDesk(rawTarget)
		if (!resolved?.ok) throw new Error(resolved?.error ?? `找不到「${rawTarget}」这张桌`)
		const desk = resolved.desk
		if (desk.sessionId === agent.id) {
			throw new Error('那就是当前主桌。要在这张桌办，直接办就好，不用 go_to_desk。')
		}
		const originResolved = await frontDesk.resolveDesk(agent.id).catch(() => null)
		const originDesk = originResolved?.ok
			? originResolved.desk
			: { sessionId: agent.id, title: '', shortId: '' }

		// 冷桌先叫醒；叫不醒就不假装自己到了那边。
		let targetAgent
		try {
			targetAgent = await frontDesk.ensureAgentAwake(desk.sessionId)
		} catch (e) {
			logger?.warn?.(`去某桌办事前唤醒侧桌失败（${desk.sessionId}）：${String(e?.message ?? e)}`)
		}
		if (!targetAgent) {
			audit.append({
				kind: 'go-to-desk-failed',
				from: agent.id,
				to: desk.sessionId,
				target: desk.title,
				error: '叫不醒目标桌',
			})
			throw new Error(`叫不醒「${desk.title}」这张桌（它可能离线、被归档，或宿主没有恢复能力）；这次没有过去。`)
		}
		const baselineSeq = Number.isFinite(targetAgent.session?.seq) ? targetAgent.session.seq - 1 : -1
		const id = `go-${randomId().slice(0, 8)}`
		const text = buildPrompt({ origin: originDesk, target: desk, task: doing })
		const sent = notifier.notify({
			kind: 'go-to-desk',
			summary: `去「${desk.title}」办点事`,
			text,
			sessionId: desk.sessionId,
			queueOnFailure: false,
		})
		if (sent?.delivered !== 'followup' && sent?.delivered !== 'steer') {
			audit.append({
				kind: 'go-to-desk-failed',
				id,
				from: agent.id,
				to: desk.sessionId,
				target: desk.title,
				error: '投递失败',
				delivered: sent?.delivered ?? null,
			})
			throw new Error(`话没有送到「${desk.title}」那边；这次没去成，可以稍后再试或请管理员看看那张桌。`)
		}
		const delivery = sent.delivered
		audit.append({
			kind: 'go-to-desk-started',
			id,
			from: agent.id,
			to: desk.sessionId,
			target: desk.title,
			mode: delivery,
			chars,
			waitSeconds: wait,
		})

		const controller = service('sessionController')
		const canWait = typeof controller?.wait === 'function'
		if (!canWait) {
			// 旧宿主能活着送达，但没有 wait：不假装能带话回来。
			audit.append({ kind: 'go-to-desk-returned', id, from: agent.id, to: desk.sessionId, status: 'unsupported', via: 'none' })
			return pendingResult({ id, desk, delivery, waitSeconds: 0, canWait: false })
		}

		const abort = new AbortController()
		activeControllers.add(abort)
		const replyPromise = waitForReply({ sessionId: desk.sessionId, baselineSeq, signal: abort.signal }).finally(() => {
			activeControllers.delete(abort)
		})

		let foreground
		if (wait > 0) {
			let timer
			try {
				foreground = await Promise.race([
					replyPromise.then((outcome) => ({ outcome })),
					new Promise((resolve) => {
						timer = setTimeout(() => resolve({ timedOut: true }), wait * 1000)
					}),
				])
			} finally {
				if (timer) clearTimeout(timer)
			}
		}

		if (foreground && !foreground.timedOut) {
			const outcome = foreground.outcome
			const replyChars = outcome?.status === 'replied' || outcome?.status === 'input-required' ? charCount(outcome.reply ?? '') : 0
			audit.append({
				kind: 'go-to-desk-returned',
				id,
				from: agent.id,
				to: desk.sessionId,
				status: outcome?.status ?? 'unknown',
				replyChars,
				via: 'tool-result',
			})
			return formatToolResult({ id, desk, delivery, waitSeconds: wait, outcome })
		}

		// 没等到：先告诉主桌「已经到那边了」；后台等它办完，再单独把带回来的话递回主桌。
		void replyPromise
			.then(async (outcome) => {
				if (disposed) return
				const notice = buildBackgroundNotice({ id, desk, outcome })
				let delivered = null
				try {
					delivered = notifier.notify({
						kind: 'go-to-desk-return',
						summary: notice.summary,
						text: notice.text,
						sessionId: originDesk.sessionId,
						queueOnFailure: true,
					})
				} catch (e) {
					logger?.warn?.(`从某桌回来时递回主桌失败（${originDesk.sessionId}）：${String(e?.message ?? e)}`)
				}
				audit.append({
					kind: 'go-to-desk-returned',
					id,
					from: originDesk.sessionId,
					to: desk.sessionId,
					status: outcome?.status ?? 'unknown',
					replyChars: charCount(outcome?.reply ?? ''),
					via: 'notice',
					noticeDelivered: delivered?.delivered ?? null,
				})
			})
			.catch((e) => {
				logger?.warn?.(`去某桌办事的后台等待失败：${String(e?.message ?? e)}`)
			})

		return pendingResult({ id, desk, delivery, waitSeconds: wait, canWait: true })
	}

	function dispose() {
		disposed = true
		for (const controller of activeControllers) {
			try {
				controller.abort()
			} catch {
				// 忽略
			}
		}
		activeControllers.clear()
	}

	return { goToDesk, dispose }
}
