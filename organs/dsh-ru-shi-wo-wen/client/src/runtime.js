/**
 * 运行时单例：把设置、朗读（TTS）、聆听（VAD + 本地识别）、会话桥、语音目录
 * 与 UI 状态存储接在一起。宿主不同版本的差异都被隔离在各模块内部。
 * @module
 */

import { createSettingsStore } from './settings.js'
import { createStore } from './store.js'
import { createTts, describeVoice } from './tts.js'
import { createSpeechBridge, describePreparation, pickLocalProvider } from './stt.js'
import { createListener } from './listener.js'
import { decideHeardAction, joinDraft, shortenText } from './session.js'
import { withProsodyNote } from './pitch.js'
import { createObservation, createPerceptionInbox, decideObservationRoute } from './perception.js'
import {
	COMPANION_POLL_MS, initialCompanionState, normalizeRestState, unwrapRemoteResult, formatCompanionWindow,
} from './companion.js'
import {
	ORGAN_POLL_MS, initialOrganState, normalizeOrganStatus, unwrapOrganResult,
} from './organ.js'

const SAMPLE_NOTICE_MS = 8000
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function initialPrep(speech) {
	return describePreparation(pickLocalProvider(speech.catalog), speech.connected)
}

/**
 * @param {{
 *   env?: any,
 *   settingsOptions?: any,
 *   onNotice?: (notice: any) => void,
 * }} [options]
 */
export function createRuntime(options = {}) {
	const settings = createSettingsStore(options.settingsOptions)
	const env = options.env ?? {}
	const initialSpeech = { attached: false, connected: false, catalog: null, error: null, preparing: false }
	const initialSettings = settings.get()
	const store = createStore({
		settings: initialSettings,
		speech: initialSpeech,
		preparation: initialPrep(initialSpeech),
		listen: { phase: 'off', error: null, levelDb: -100, lastHeard: null },
		tts: { phase: 'idle', messageId: null, sampling: false, error: null, voiceName: null, chunkCount: 0 },
		voices: [],
		notice: null,
		companion: initialCompanionState(),
		organ: initialOrganState(),
		perception: { inboxCount: 0, lastRoute: null },
	})

	const getState = () => store.getSnapshot()
	const patch = (partial) => store.set({ ...store.getSnapshot(), ...partial })
	const inbox = createPerceptionInbox()
	const companionEnv = {
		pollMs: options.companionEnv?.pollMs ?? COMPANION_POLL_MS,
		setInterval: options.companionEnv?.setInterval ?? ((fn, ms) => setInterval(fn, ms)),
		clearInterval: options.companionEnv?.clearInterval ?? ((id) => clearInterval(id)),
		now: options.companionEnv?.now ?? (() => Date.now()),
	}
	const organEnv = {
		pollMs: options.organEnv?.pollMs ?? ORGAN_POLL_MS,
		setInterval: options.organEnv?.setInterval ?? ((fn, ms) => setInterval(fn, ms)),
		clearInterval: options.organEnv?.clearInterval ?? ((id) => clearInterval(id)),
		now: options.organEnv?.now ?? (() => Date.now()),
	}
	let companionService = null
	/** 当前 companion 的来源命名空间：'shengWuZhong'（《如我所书》中枢）优先，'ruWoSuShu' 为旧接口回退。 */
	let companionSource = ''
	let companionPollTimer = null
	let companionSeq = 0
	let organService = null
	let organPollTimer = null
	let organSeq = 0
	// 同一时刻只允许一个 organStatus 请求在途：轮询不会在远程调用卡住时不断叠加请求；
	// 挂接 / 卸下会重置在途令牌，旧服务迟到的响应靠 organSeq 丢弃。
	let organRequestSerial = 0
	let organActiveRequest = 0
	let restGateActive = false
	let gateChain = Promise.resolve()
	let disposed = false
	let noticeTimer = null
	const syncPerceptionState = (extra = {}) => {
		const prev = getState().perception
		patch({ perception: { ...prev, inboxCount: inbox.size(), ...extra } })
	}
	const setNotice = (notice) => {
		const value = notice ? { ...notice, at: Date.now() } : null
		patch({ notice: value })
		if (noticeTimer != null) { clearTimeout(noticeTimer); noticeTimer = null }
		if (value) {
			noticeTimer = setTimeout(() => {
				const current = getState().notice
				if (current && current.at === value.at) patch({ notice: null })
			}, SAMPLE_NOTICE_MS)
			try { options.onNotice?.(value) } catch { /* ignore */ }
		}
	}

	const bridge = createSpeechBridge({
		onChange(speech) {
			const state = getState()
			if (state.listen.phase !== 'off' && !speech.connected) {
				// 识别服务掉线：停止聆听，避免继续采集却没有去处
				void listener.stop().catch(() => undefined)
			}
			patch({
				speech,
				preparation: initialPrep(speech),
			})
		},
	})

	const tts = createTts({
		getSettings: settings.get,
		env: env.ttsEnv,
		onChange(ttsState) {
			patch({ tts: ttsState })
		},
	})

	const listener = createListener({
		getSettings: settings.get,
		bridge,
		tts,
		env: env.listenerEnv,
		onState(listenState) {
			const prev = getState().listen
			patch({ listen: { ...prev, phase: listenState.phase, error: listenState.error } })
		},
		onLevel(db) {
			const prev = getState().listen
			patch({ listen: { ...prev, levelDb: db } })
		},
		onUtterance(utterance) { void handleHeard(utterance) },
		onNotice(notice) { setNotice(notice) },
		onBargeIn() { setNotice({ tone: 'info', text: '听见你说话了，已停下朗读' }) },
	})

	settings.subscribe((next) => {
		patch({ settings: next })
		listener.refreshSettings()
		refreshVoices()
	})

	/** 刷新可选音色列表（仅本地音色，除非用户显式允许云端音色）。 */
	function refreshVoices() {
		const list = tts.availableVoices().map((voice) => ({
			voiceURI: voice.voiceURI,
			name: voice.name,
			lang: String(voice.lang || '').replace('_', '-'),
			localService: voice.localService === true,
			default: Boolean(voice.default),
			label: describeVoice(voice),
		}))
		patch({ voices: list })
	}

	/** 开始观察浏览器音色列表变化（voiceschanged + 首屏异步加载）。 */
	function startVoiceWatch() {
		const synth = env.ttsEnv?.getSynth ? env.ttsEnv.getSynth() : (typeof window !== 'undefined' ? window.speechSynthesis : undefined)
		const disposers = []
		if (synth && typeof synth.addEventListener === 'function') {
			const onChanged = () => { refreshVoices() }
			synth.addEventListener('voiceschanged', onChanged)
			disposers.push(() => { try { synth.removeEventListener('voiceschanged', onChanged) } catch { /* ignore */ } })
		}
		refreshVoices()
		for (const delay of [50, 300, 1000, 2500]) {
			const timer = setTimeout(() => { refreshVoices(); if (getState().settings.voiceURI) refreshVoices() }, delay)
			disposers.push(() => clearTimeout(timer))
		}
		return () => { for (const dispose of disposers) { try { dispose() } catch { /* ignore */ } } }
	}

	// ---- 会话桥 ----
	let sessionBridge = null
	// 可选的宿主 conversation 服务（0.3+）：只用来读取其他插件施加的输入区软锁（conversation.blocks）。
	let conversationService = null
	// 每个订阅对象持有自己当前绑定的 store 退订函数；conversation 服务挂上/卸下时统一重绑。
	const blockSubscriptions = new Set()
	// 运行时自己也订阅当前会话的软锁：不依赖 Dock 是否挂载，软锁出现/消失都能及时停麦/停读与放回暂存。
	let sessionBlockStore = null
	let unsubscribeSessionBlock = null

	function rebindSessionBlock() {
		const next = sessionBridge?.sessionId && conversationService ? conversationService.blocks?.storeFor?.(sessionBridge.sessionId) : null
		const store = next && typeof next.subscribe === 'function' ? next : null
		if (store === sessionBlockStore) return
		if (typeof unsubscribeSessionBlock === 'function') { try { unsubscribeSessionBlock() } catch { /* ignore */ } }
		sessionBlockStore = store
		unsubscribeSessionBlock = store ? store.subscribe(() => { void applyAttentionGate() }) : null
	}

	function notifyBlockSubscriptions() {
		rebindSessionBlock()
		for (const entry of [...blockSubscriptions]) {
			try { entry.rebind() } catch { /* ignore */ }
		}
	}

	/**
	 * 挂上宿主 conversation 服务（由 ctx.inject(['conversation']) 触发；0.2.2 没有该服务时不调用）。
	 * @param {any} conversation
	 */
	function attachConversation(conversation) {
		if (!conversation || typeof conversation.blocks?.storeFor !== 'function') {
			conversationService = null
			notifyBlockSubscriptions()
			void applyAttentionGate()
			return
		}
		conversationService = conversation
		notifyBlockSubscriptions()
		void applyAttentionGate()
	}

	/** @param {any} [conversation] */
	function detachConversation(conversation) {
		if (!conversation || conversationService === conversation) {
			conversationService = null
			notifyBlockSubscriptions()
			void applyAttentionGate()
		}
	}

	/**
	 * 订阅某个会话的输入区软锁（React useSyncExternalStore 用）：软锁出现/消失、或 conversation 服务挂上/卸下都会回调。
	 * @param {string} sessionId
	 * @param {() => void} listener
	 * @returns {() => void} 取消订阅
	 */
	function subscribeComposerBlock(sessionId, listener) {
		if (typeof listener !== 'function') return () => {}
		let currentStore = null
		let unsubscribeStore = null
		let bound = false
		const rebind = () => {
			const first = !bound
			bound = true
			const store = sessionId ? conversationService?.blocks?.storeFor?.(sessionId) : null
			const next = store && typeof store.subscribe === 'function' ? store : null
			if (next === currentStore) return
			if (typeof unsubscribeStore === 'function') { try { unsubscribeStore() } catch { /* ignore */ } }
			currentStore = next
			unsubscribeStore = next ? next.subscribe(() => { try { listener() } catch { /* ignore */ } }) : null
			// 首次绑定由调用方紧接着读取快照；之后 store 因 conversation 挂上/卸下而变化时通知 React 重新读取。
			if (!first) { try { listener() } catch { /* ignore */ } }
		}
		const entry = { rebind }
		blockSubscriptions.add(entry)
		rebind()
		return () => {
			blockSubscriptions.delete(entry)
			if (typeof unsubscribeStore === 'function') { try { unsubscribeStore() } catch { /* ignore */ } }
			currentStore = null
			unsubscribeStore = null
		}
	}

	/**
	 * 读取某个会话当前的输入区软锁原因（例如《如我所书》休息段任务条通过 conversation.blocks 设置的“它在休息”）。
	 * 没有软锁、或宿主不提供 blocks 时返回空字符串。
	 * @param {string} sessionId
	 * @returns {string}
	 */
	function blockReasonFor(sessionId) {
		if (!sessionId) return ''
		try {
			const reason = conversationService?.blocks?.storeFor?.(sessionId)?.getSnapshot?.()?.reason
			return typeof reason === 'string' ? reason.trim() : ''
		} catch {
			return ''
		}
	}

	/**
	 * 当前会话的注意力门控：
	 * - 有 conversation.blocks 服务时，以软锁为准（能正确区分「临时叫醒」与「真正休息」）；
	 * - 旧宿主没有 blocks 时，退回到《如我所书》restState 的休息状态；
	 * - 软锁已清但《如我所书》仍在休息段时，标记 temporaryAwake（本会话临时醒着）。
	 * @param {string} [sessionId]
	 */
	function restGateFor(sessionId) {
		const id = sessionId || sessionBridge?.sessionId || ''
		const blockReason = blockReasonFor(id)
		const companion = getState().companion
		const mainMatches = !companion.mainSessionId || !id || companion.mainSessionId === id
		const companionResting = Boolean(companion.connected && companion.resting && mainMatches)
		if (blockReason) {
			return { resting: true, source: 'block', reason: blockReason, companionResting, temporaryAwake: false }
		}
		if (!conversationService && companionResting) {
			return {
				resting: true,
				source: 'companion',
				reason: formatCompanionWindow(companion) || '休息段',
				companionResting: true,
				temporaryAwake: false,
			}
		}
		return {
			resting: false,
			source: null,
			reason: '',
			companionResting,
			temporaryAwake: Boolean(conversationService && companionResting),
		}
	}

	/** 休息开始时停麦停读；醒来后把当前会话的暂存放回输入框。串行执行，避免竞态。 */
	function applyAttentionGate() {
		const run = async () => {
			if (disposed) return
			const sessionId = sessionBridge?.sessionId ?? ''
			const gate = restGateFor(sessionId)
			if (gate.resting) {
				if (!restGateActive) {
					restGateActive = true
					if (listener.isActive()) {
						try { await listener.stop() } catch { /* ignore */ }
					}
					if (tts.isSpeaking()) {
						try { tts.stop('resting') } catch { /* ignore */ }
					}
				}
				return
			}
			restGateActive = false
			flushInbox(sessionId, { silent: false })
		}
		gateChain = gateChain.then(run, run).catch(() => { /* ignore */ })
		return gateChain
	}

	/**
	 * 由 Dock 挂载时登记当前会话的输入能力。
	 * @param {{ sessionId: string, inputActions: any, getInput: () => { draft?: string, phase?: string } }} next
	 */
	function registerSession(next) {
		if (!next || !next.sessionId) return
		const changed = !sessionBridge || sessionBridge.sessionId !== next.sessionId
		sessionBridge = next
		if (changed) restGateActive = false
		rebindSessionBlock()
		void applyAttentionGate()
	}
	function unregisterSession(sessionId) {
		if (sessionBridge && sessionBridge.sessionId === sessionId) {
			sessionBridge = null
			restGateActive = false
			rebindSessionBlock()
		}
	}

	// ---- 《如我所书》作息状态桥（只读 restState；可选） ----
	function stopCompanionPoll() {
		if (companionPollTimer != null) {
			try { companionEnv.clearInterval(companionPollTimer) } catch { /* ignore */ }
			companionPollTimer = null
		}
	}

	function startCompanionPoll() {
		if (companionPollTimer != null) return
		const every = Number(companionEnv.pollMs)
		if (!Number.isFinite(every) || every <= 0) return
		companionPollTimer = companionEnv.setInterval(() => { void refreshCompanion() }, every)
		try { companionPollTimer?.unref?.() } catch { /* Node 测试环境 */ }
	}

	/**
	 * 挂上《如我所书》的 remote 命名空间（remote.ruWoSuShu）。缺省或卸载时不影响其他能力。
	 * @param {any} service
	 */
	function attachCompanion(service, source = 'ruWoSuShu') {
		if (!service || typeof service.restState !== 'function') return false
		if (companionService === service) { void refreshCompanion(); return true }
		// 《如我所书》中枢优先：已经接上中枢时，旧接口（如我所书旧 remote）不再顶替它
		if (companionSource === 'shengWuZhong' && source !== 'shengWuZhong') return false
		stopCompanionPoll()
		companionSeq += 1
		companionService = service
		companionSource = source
		patch({ companion: { ...initialCompanionState(), attached: true } })
		startCompanionPoll()
		void refreshCompanion()
		return true
	}

	/** @param {any} [service] 只卸载指定的那个服务，避免旧服务的清理误伤新连接 */
	function detachCompanion(service) {
		if (service && companionService && service !== companionService) return false
		stopCompanionPoll()
		companionSeq += 1
		companionService = null
		companionSource = ''
		patch({ companion: initialCompanionState() })
		void applyAttentionGate()
		return true
	}

	/**
	 * 主动读取一次《如我所书》休息状态。只保留休息所需字段；失败时清空休息标记（fail-open），
	 * 会话软锁仍然有效，下一次轮询/调用会自动恢复。
	 */
	async function refreshCompanion() {
		const service = companionService
		if (!service) return { ok: false, error: 'not-attached' }
		const seq = ++companionSeq
		try {
			const raw = await service.restState()
			if (seq !== companionSeq || service !== companionService || disposed) return { ok: false, stale: true }
			const unwrapped = unwrapRemoteResult(raw)
			if (!unwrapped.ok) throw new Error(unwrapped.error || 'restState 调用失败')
			const normalized = normalizeRestState(unwrapped.value)
			if (!normalized) throw new Error('restState 返回为空')
			patch({
				companion: {
					...initialCompanionState(),
					attached: true,
					connected: true,
					...normalized,
					fetchedAt: companionEnv.now(),
					error: null,
				},
			})
			await applyAttentionGate()
			return { ok: true, state: normalized }
		} catch (error) {
			if (seq !== companionSeq || service !== companionService || disposed) return { ok: false, stale: true }
			const message = error instanceof Error ? error.message : String(error)
			patch({
				companion: {
					...initialCompanionState(),
					attached: true,
					connected: false,
					fetchedAt: companionEnv.now(),
					error: message,
				},
			})
			await applyAttentionGate()
			return { ok: false, error: message }
		}
	}

	// ---- 器官私有运行状态（只读 organStatus；可选） ----
	function stopOrganPoll() {
		if (organPollTimer != null) {
			try { organEnv.clearInterval(organPollTimer) } catch { /* ignore */ }
			organPollTimer = null
		}
	}

	function startOrganPoll() {
		if (organPollTimer != null) return
		const every = Number(organEnv.pollMs)
		if (!Number.isFinite(every) || every <= 0) return
		// 定时轮询只在上一次请求结束后才发起下一次：远程调用卡住时不会每 15s 持续叠加请求。
		// 手动 / 挂接时的 refreshOrgan 仍可随时发起，用请求序号让旧响应自动作废。
		organPollTimer = organEnv.setInterval(() => { if (organActiveRequest === 0) void refreshOrgan() }, every)
		try { organPollTimer?.unref?.() } catch { /* Node 测试环境 */ }
	}

	function attachOrgan(service) {
		if (!service || typeof service.organStatus !== 'function') return false
		if (organService === service) { void refreshOrgan(); return true }
		stopOrganPoll()
		organSeq += 1
		organActiveRequest = 0
		organService = service
		patch({ organ: { ...initialOrganState(), attached: true } })
		startOrganPoll()
		void refreshOrgan()
		return true
	}

	function detachOrgan(service) {
		if (service && organService && service !== organService) return false
		stopOrganPoll()
		organSeq += 1
		organActiveRequest = 0
		organService = null
		patch({ organ: initialOrganState() })
		return true
	}

	async function refreshOrgan() {
		const service = organService
		if (!service) return { ok: false, error: 'not-attached' }
		const requestId = ++organRequestSerial
		organActiveRequest = requestId
		const seq = ++organSeq
		try {
			const raw = await service.organStatus()
			if (seq !== organSeq || service !== organService || disposed) return { ok: false, stale: true }
			const unwrapped = unwrapOrganResult(raw)
			if (!unwrapped.ok) throw new Error(unwrapped.error || 'organStatus 调用失败')
			const normalized = normalizeOrganStatus(unwrapped.value)
			if (!normalized) throw new Error('organStatus 返回为空')
			patch({
				organ: {
					...initialOrganState(),
					attached: true,
					connected: true,
					...normalized,
					fetchedAt: organEnv.now(),
					error: null,
				},
			})
			return { ok: true, state: normalized }
		} catch (error) {
			if (seq !== organSeq || service !== organService || disposed) return { ok: false, stale: true }
			const message = error instanceof Error ? error.message : String(error)
			patch({
				organ: {
					...initialOrganState(),
					attached: true,
					connected: false,
					fetchedAt: organEnv.now(),
					error: message,
				},
			})
			return { ok: false, error: message }
		} finally {
			if (organActiveRequest === requestId) organActiveRequest = 0
		}
	}

	/**
	 * 把一句话放进当前会话：草稿为空且空闲则发送，否则接进草稿。
	 * @param {string} text
	 * @param {{ source?: string, rawText?: string, prosody?: any }} [meta]
	 * @returns {Promise<{ action: 'send'|'append'|'none', ok: boolean, error?: string, blocked?: boolean }>}
	 */
	async function deliverText(text, meta = {}) {
		const trimmed = String(text ?? '').trim()
		const displayText = typeof meta.rawText === 'string' && meta.rawText.trim() !== '' ? meta.rawText.trim() : trimmed
		const current = getState()
		const bridgeState = sessionBridge
		const input = bridgeState?.getInput?.() ?? { draft: '', phase: 'plain' }
		const decision = decideHeardAction({
			text: trimmed,
			draft: input.draft,
			phase: input.phase,
			autoSend: current.settings.autoSend,
		})
		if (decision.action === 'none') return { action: 'none', ok: false }
		if (!bridgeState) {
			setNotice({ tone: 'warn', text: `听到了「${shortenText(displayText, 24)}」，但当前没有可用的会话输入框` })
			return { action: decision.action, ok: false, error: 'no-session' }
		}
		// 尊重其他插件（如《如我所书》休息段任务条）通过 conversation.blocks 施加的输入软锁：
		// 宿主只在 UI 上禁用输入框，inputActions.submit() 本身不检查 block；这里主动改为「只放进输入框，不自动发送」，
		// 避免语音把正在休息的智能体直接叫醒/绕过“现在叫醒它”的选择。
		const blockReason = blockReasonFor(bridgeState.sessionId)
		if (decision.action === 'send' && blockReason !== '') {
			const nextDraft = joinDraft(input.draft ?? '', trimmed)
			try {
				bridgeState.inputActions.setDraft(nextDraft)
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error)
				setNotice({ tone: 'error', text: `没能写入输入框：${message}` })
				return { action: 'append', ok: false, error: message }
			}
			setNotice({ tone: 'info', text: `当前会话在休息（${shortenText(blockReason, 18)}），没有自动发送，已把听到的话放进输入框` })
			return { action: 'append', ok: true, blocked: true }
		}
		if (decision.action === 'append') {
			const nextDraft = joinDraft(input.draft ?? '', trimmed)
			try {
				bridgeState.inputActions.setDraft(nextDraft)
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error)
				setNotice({ tone: 'error', text: `没能写入输入框：${message}` })
				return { action: 'append', ok: false, error: message }
			}
			const reasonText = decision.reason === 'draft-not-empty'
				? '输入框里已有草稿，已把听到的话接在后面，没有自动发送'
				: decision.reason === 'input-busy'
					? '上一条消息还在发送中，已把听到的话放进输入框'
					: '自动发送已关闭，已把听到的话放进输入框'
			setNotice({ tone: 'info', text: reasonText })
			return { action: 'append', ok: true }
		}
		// send：写入草稿 → 等输入状态同步 → submit()
		try {
			bridgeState.inputActions.setDraft(trimmed)
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			setNotice({ tone: 'error', text: `没能把听到的话放进输入框：${message}` })
			return { action: 'send', ok: false, error: message }
		}
		let synced = false
		for (let attempt = 0; attempt < 16; attempt++) {
			await sleep(attempt === 0 ? 60 : 50)
			const fresh = bridgeState.getInput?.() ?? {}
			if (String(fresh.draft ?? '').trim() === trimmed && (!fresh.phase || fresh.phase === 'plain')) { synced = true; break }
			if (fresh.phase && fresh.phase !== 'plain' && attempt >= 6) break
		}
		if (!synced) {
			setNotice({ tone: 'warn', text: '听到的话已放进输入框，但输入框暂时不能发送，请手动按回车' })
			return { action: 'send', ok: false, error: 'not-synced' }
		}
		try {
			const maybePromise = bridgeState.inputActions.submit()
			if (maybePromise && typeof maybePromise.then === 'function') await maybePromise
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			setNotice({ tone: 'error', text: `发送失败：${message}` })
			return { action: 'send', ok: false, error: message }
		}
		setNotice({ tone: 'info', text: `${meta.source === 'voice' ? '已把听到的话送出' : '已送出'}：${shortenText(displayText, 30)}` })
		return { action: 'send', ok: true }
	}

	/**
	 * 把休息期间暂存的观察放回当前会话输入框（不自动发送）。
	 * 仅在会话已登记、当前不处于休息门控时执行；写入失败会把观察按原顺序放回收件箱。
	 * @param {string} [sessionId]
	 * @param {{ silent?: boolean }} [options]
	 */
	function flushInbox(sessionId = sessionBridge?.sessionId ?? '', options = {}) {
		const target = sessionBridge
		if (!sessionId || !target || target.sessionId !== sessionId) return { count: 0, ok: false, error: 'no-session' }
		if (restGateFor(sessionId).resting) return { count: 0, ok: false, resting: true }
		const pending = inbox.drain(sessionId)
		if (pending.length === 0) return { count: 0, ok: true, action: 'none' }
		const current = getState()
		const texts = pending.map((observation) => {
			const prosody = current.settings.prosodyEnabled !== false && observation.metadata?.prosody && typeof observation.metadata.prosody === 'object'
				? observation.metadata.prosody
				: null
			return prosody && current.settings.prosodyToMessage !== false
				? withProsodyNote(observation.content, prosody)
				: observation.content
		})
		const input = target.getInput?.() ?? {}
		let nextDraft = typeof input.draft === 'string' ? input.draft : ''
		for (const text of texts) nextDraft = joinDraft(nextDraft, text)
		try {
			if (typeof target.inputActions?.setDraft !== 'function') throw new Error('当前会话没有可用的输入框')
			target.inputActions.setDraft(nextDraft)
		} catch (error) {
			inbox.restore(pending)
			const message = error instanceof Error ? error.message : String(error)
			syncPerceptionState()
			setNotice({ tone: 'error', text: `休息时收下的话没能放回输入框：${message}` })
			return { count: pending.length, ok: false, error: message }
		}
		syncPerceptionState({
			lastRoute: {
				action: 'flush',
				reason: 'awake',
				source: 'inbox',
				at: Date.now(),
				count: pending.length,
				observationIds: pending.map((item) => item.id),
			},
		})
		if (!options.silent) {
			setNotice({ tone: 'info', text: `醒来后已把休息时收下的 ${pending.length} 条放回输入框（没有自动发送）` })
		}
		return { count: pending.length, ok: true, action: 'append' }
	}

	/** 手动清空感知收件箱。 */
	function clearInbox() {
		const count = inbox.clear()
		syncPerceptionState(count > 0 ? {
			lastRoute: { action: 'clear', reason: 'user', at: Date.now(), count },
		} : {})
		if (count > 0) setNotice({ tone: 'info', text: `已清空感知收件箱里的 ${count} 条暂存` })
		return count
	}

	/**
	 * 处理一次识别结果：记录听到的话与音高分析（若有），先产出统一听觉观察事件，
	 * 再按当前会话是否在休息走注意力路由：
	 * - 休息中：按设置暂存到感知收件箱（醒来后放回输入框）或直接丢弃；
	 * - 清醒：把语调描述附进发送文本，交给会话（空闲自动发送，否则只进草稿）。
	 * 传入的 prosody 只有在「听出音调音高变化」开启时才会生效；关闭后既不展示也不附带。
	 */
	async function handleHeard(utterance) {
		const text = typeof utterance?.text === 'string' ? utterance.text.trim() : ''
		if (text === '') return { action: 'none', ok: false }
		const state = getState()
		const now = Date.now()
		const prosodyEnabled = state.settings.prosodyEnabled !== false
		const prosody = prosodyEnabled && utterance?.prosody && typeof utterance.prosody === 'object'
			? utterance.prosody
			: null
		const sessionId = sessionBridge?.sessionId ?? null
		patch({
			listen: {
				...state.listen,
				lastHeard: {
					text,
					at: now,
					durationMs: utterance.durationMs ?? null,
					prosody,
				},
			},
		})
		const observation = createObservation({
			modality: 'auditory',
			kind: 'speech',
			source: 'ru-shi-wo-wen',
			content: text,
			metadata: { prosody, durationMs: utterance.durationMs ?? null },
			at: now,
			sessionId,
		})
		const gate = restGateFor(sessionId ?? '')
		const route = decideObservationRoute({
			sleeping: gate.resting,
			policy: state.settings.restHeardPolicy,
			input: sessionBridge?.getInput?.() ?? { draft: '', phase: 'plain' },
			autoSend: state.settings.autoSend,
		})
		if (route.action === 'hold') {
			inbox.enqueue(observation)
			syncPerceptionState({
				lastRoute: {
					action: 'hold',
					reason: 'resting',
					source: gate.source || 'companion',
					at: now,
					observationId: observation.id,
				},
			})
			setNotice({
				tone: 'info',
				text: `它在休息，这句话先收进感知收件箱（共 ${inbox.size()} 条），醒来后再放回输入框`,
			})
			return { action: 'hold', ok: true, resting: true, observationId: observation.id }
		}
		if (route.action === 'discard') {
			syncPerceptionState({
				lastRoute: {
					action: 'discard',
					reason: 'resting',
					source: gate.source || 'companion',
					at: now,
					observationId: observation.id,
				},
			})
			setNotice({ tone: 'info', text: '它在休息，这句话按当前设置没有送进会话' })
			return { action: 'discard', ok: true, resting: true, observationId: observation.id }
		}
		// 清醒后若还有更早的暂存，先放回输入框；再处理这句话时草稿已非空，会按追加处理而不自动发送。
		if (sessionId && inbox.size(sessionId) > 0) {
			flushInbox(sessionId, { silent: true })
		}
		const outbound = prosody && state.settings.prosodyToMessage !== false
			? withProsodyNote(text, prosody)
			: text
		const result = await deliverText(outbound, { source: 'voice', rawText: text, prosody })
		syncPerceptionState({
			lastRoute: {
				action: result.action === 'send' ? 'send' : (result.action === 'append' ? 'draft' : 'none'),
				reason: result.blocked ? 'blocked' : (route.reason || result.error || 'open'),
				source: result.blocked ? 'block' : 'session',
				at: now,
				observationId: observation.id,
			},
		})
		return { ...result, observationId: observation.id }
	}

	// ---- 聆听开关 ----
	async function startListening() {
		const gate = restGateFor(sessionBridge?.sessionId ?? '')
		if (gate.resting) {
			const message = `它在休息（${shortenText(gate.reason, 18)}），暂时不能开始聆听`
			setNotice({ tone: 'info', text: message })
			return { ok: false, error: 'resting', message }
		}
		const state = getState()
		const prep = state.preparation
		if (!prep.usable) {
			const message = prep.kind === 'busy' ? `${prep.label}，请稍候` : `${prep.label}：${prep.detail}`
			setNotice({ tone: 'warn', text: message })
			return { ok: false, error: prep.kind, message }
		}
		if (tts.isSpeaking()) tts.stop('listen-start')
		try {
			await listener.start()
			return { ok: true }
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			setNotice({ tone: 'error', text: message })
			return { ok: false, error: error?.code ?? 'error', message }
		}
	}

	async function stopListening() {
		await listener.stop()
	}

	async function toggleListening() {
		if (listener.isActive()) { await stopListening(); return { ok: true, active: false } }
		const result = await startListening()
		return { ...result, active: listener.isActive() }
	}

	// ---- 朗读 ----
	function speakReply(reply) {
		if (!reply || typeof reply.text !== 'string' || reply.text.trim() === '') {
			setNotice({ tone: 'info', text: '还没有可以朗读的回复' })
			return { ok: false, reason: 'empty' }
		}
		if (restGateFor(sessionBridge?.sessionId ?? '').resting) {
			return { ok: false, reason: 'resting' }
		}
		const result = tts.speak({ text: reply.text, messageId: reply.messageId ?? null })
		if (!result.ok && result.reason !== 'empty') setNotice({ tone: 'warn', text: result.reason ?? '无法朗读' })
		return result
	}

	/** 逐条朗读按钮：读同一条时再点一次 = 停止，否则切换朗读这一条。 */
	function toggleSpeakMessage(reply) {
		const ttsState = getState().tts
		if (ttsState.phase === 'speaking' && !ttsState.sampling && reply?.messageId && ttsState.messageId === reply.messageId) {
			tts.stop('toggle')
			return { ok: true, stopped: true }
		}
		return speakReply(reply)
	}

	function stopSpeaking() {
		tts.stop('user')
	}

	function previewVoice() {
		const result = tts.sample()
		if (!result.ok && result.reason && !result.stopped) setNotice({ tone: 'warn', text: result.reason })
		return result
	}

	// ---- 设置 ----
	function updateSettings(patchObject) {
		const next = settings.patch(patchObject)
		return next
	}
	function resetSettings() {
		return settings.reset()
	}

	// ---- 本地模型准备 ----
	async function prepareLocalModel() {
		try {
			await bridge.prepare()
			return { ok: true }
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			setNotice({ tone: 'error', text: message })
			return { ok: false, error: message }
		}
	}

	function attachSpeech(remoteService, speechNamespace) {
		bridge.attach(remoteService, speechNamespace)
	}
	async function detachSpeech() {
		if (listener.isActive()) await listener.stop()
		await bridge.detach()
	}

	async function dispose() {
		disposed = true
		companionSeq += 1
		organSeq += 1
		stopCompanionPoll()
		stopOrganPoll()
		companionService = null
		organService = null
		if (typeof unsubscribeSessionBlock === 'function') { try { unsubscribeSessionBlock() } catch { /* ignore */ } }
		sessionBlockStore = null
		unsubscribeSessionBlock = null
		blockSubscriptions.clear()
		if (noticeTimer != null) { clearTimeout(noticeTimer); noticeTimer = null }
		try { await listener.stop() } catch { /* ignore */ }
		try { tts.stop('dispose') } catch { /* ignore */ }
		try { await bridge.detach() } catch { /* ignore */ }
		sessionBridge = null
		inbox.clear()
	}

	function clearNotice() {
		if (noticeTimer != null) { clearTimeout(noticeTimer); noticeTimer = null }
		patch({ notice: null })
	}

	return {
		store,
		subscribe: store.subscribe,
		getState,
		settings,
		tts,
		bridge,
		listener,
		registerSession,
		unregisterSession,
		attachConversation,
		detachConversation,
		subscribeComposerBlock,
		blockReasonFor,
		restGateFor,
		flushInbox,
		clearInbox,
		attachCompanion,
		detachCompanion,
		refreshCompanion,
		attachOrgan,
		detachOrgan,
		refreshOrgan,
		deliverText,
		handleHeard,
		startListening,
		stopListening,
		toggleListening,
		speakReply,
		toggleSpeakMessage,
		stopSpeaking,
		previewVoice,
		updateSettings,
		resetSettings,
		prepareLocalModel,
		attachSpeech,
		detachSpeech,
		refreshVoices,
		startVoiceWatch,
		setNotice,
		clearNotice,
		dispose,
	}
}