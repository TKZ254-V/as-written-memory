/**
 * 《如是我闻》输入框上方任务条：
 * - 状态点 + 文案（待命 / 聆听 / 听见 / 识别 / 朗读 / 出错）；
 * - 实时电平、最新听到的话与音高变化（语调徽章 + mini 轮廓）、提示条；
 * - 开始/停止聆听、朗读开关、重读/停止、展开设置面板（本地识别模型、音色、语速/基准音调/逐句音调起伏、VAD、自动发送、打断、音高分析）。
 *
 * 只依赖会话标准 props：sessionId / useConversation / useInput / inputActions，
 * 以及 slot inject 注入的 runtime。这些在 DSH 0.2.2-rc.5 与 0.3.x 都存在。
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { latestAssistantReply, replyKey, shortenText } from '../session.js'
import { contourPolyline, describeProsody } from '../pitch.js'
import { organStatusOf } from '../organ.js'

const selectDraft = (input: any) => (input && typeof input.draft === 'string' ? input.draft : '')
const selectPhase = (input: any) => (input && typeof input.phase === 'string' ? input.phase : 'plain')
const selectLatestId = (snapshot: any) => latestAssistantReply(snapshot)?.messageId ?? ''
const selectLatestText = (snapshot: any) => latestAssistantReply(snapshot)?.text ?? ''

const LANGUAGE_LABELS = {
	auto: '自动检测',
	zh: '中文',
	en: 'English',
	yue: '粤语',
	ja: '日本語',
	ko: '한국어',
}

function levelPercent(db) {
	if (!Number.isFinite(db) || db <= -60) return 0
	return Math.max(0, Math.min(100, ((db + 60) / 55) * 100))
}

function statusOf(state) {
	const { listen, tts, preparation } = state
	if (listen.phase === 'requesting') return { key: 'requesting', text: '正在打开麦克风…' }
	if (listen.phase === 'hearing') return { key: 'hearing', text: '听见你说话了…' }
	if (listen.phase === 'transcribing') return { key: 'transcribing', text: '正在识别…' }
	if (listen.phase === 'error') return { key: 'error', text: `聆听出错：${shortenText(listen.error || '未知错误', 20)}` }
	if (tts.phase === 'speaking' && !tts.sampling) return { key: 'speaking', text: '正在朗读回复…' }
	if (listen.phase === 'listening') return { key: 'listening', text: '正在聆听…' }
	if (!preparation.usable) return { key: 'idle', text: preparation.label }
	return { key: 'idle', text: '待命' }
}

function routingStatusOf(companion: any, blockReason: string, sessionId?: string) {
	const connected = Boolean(companion?.connected)
	const resting = connected && companion.resting
	const windowText = companion?.window || [companion?.since?.time, companion?.until?.time].filter(Boolean).join('–')
	if (!connected) {
		if (companion?.error) {
			return { kind: 'idle', title: '未连接到《如我所书》中枢', detail: `最近一次读取失败（${shortenText(companion.error, 28)}）；会话软锁仍然有效，稍后会自动重试。` }
		}
		if (companion?.attached) {
			return { kind: 'idle', title: '正在读取《如我所书》中枢状态…', detail: '等待 restState 返回；未连接时仍按 DSH 会话软锁联动。' }
		}
		return { kind: 'idle', title: '未连接到《如我所书》中枢', detail: '未检测到远程状态接口（remote.shengWuZhong.restState，或旧版 remote.ruWoSuShu.restState）；仍可按 DSH 会话软锁联动。' }
	}
	if (!resting) {
		return { kind: 'ready', title: '已连接《如我所书》中枢', detail: '当前不在休息段，听到的话按正常路由送进会话。' }
	}
	const segment = `休息段${windowText ? ` ${windowText}` : ''}`
	const mainMatches = !sessionId || !companion.mainSessionId || companion.mainSessionId === sessionId
	if (blockReason) {
		return { kind: 'ready', title: '已连接《如我所书》中枢', detail: `${segment}；本会话正在休息，任务条与朗读已暂停，听到的话按下方策略处理。` }
	}
	if (!mainMatches) {
		return { kind: 'ready', title: '已连接《如我所书》中枢', detail: `${segment}（主桌休息中）；当前会话不是休息中的主桌，不受影响。` }
	}
	return { kind: 'ready', title: '已连接《如我所书》中枢', detail: `${segment}；本会话当前未被软锁（临时叫醒或尚未同步），任务条保持可用。` }
}

function routeText(route: any): string {
	if (!route) return ''
	if (route.action === 'hold') return '最近路由：休息中暂存到感知收件箱'
	if (route.action === 'discard') return '最近路由：休息中按策略丢弃'
	if (route.action === 'flush') return `最近路由：醒来后把 ${route.count ?? 0} 条暂存放回输入框`
	if (route.action === 'clear') return `最近路由：手动清空 ${route.count ?? 0} 条暂存`
	if (route.action === 'send') return '最近路由：送进当前会话'
	if (route.action === 'draft') return route.reason === 'blocked' ? '最近路由：会话被软锁，只放进草稿' : '最近路由：只放进输入框，未自动发送'
	if (route.action === 'none') return '最近路由：没有可用的会话输入框'
	return ''
}

function MicIcon({ active }) {
	return active ? (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<rect x="5.5" y="1.8" width="5" height="7.4" rx="2.5" />
			<path d="M3.4 7.4a4.6 4.6 0 0 0 9.2 0M8 12v2.4M5.4 14.4h5.2" />
		</svg>
	) : (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<rect x="5.5" y="1.8" width="5" height="7.4" rx="2.5" />
			<path d="M3.4 7.4a4.6 4.6 0 0 0 9.2 0M8 12v2.4M5.4 14.4h5.2" />
		</svg>
	)
}

function SpeakerIcon({ off }) {
	return (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M2.2 6.2h2.3L7.4 3.6v8.8L4.5 9.8H2.2z" />
			{off ? <path d="m10.2 6.2 3.6 3.6m0-3.6-3.6 3.6" /> : <path d="M9.6 6.1a2.9 2.9 0 0 1 0 3.8M11.4 4.5a5.3 5.3 0 0 1 0 7" />}
		</svg>
	)
}

function PlayIcon({ stop }) {
	return stop ? (
		<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.8" y="3.8" width="8.4" height="8.4" rx="1.4" /></svg>
	) : (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M2.2 6.2h2.3L7.4 3.6v8.8L4.5 9.8H2.2z" />
			<path d="M9.6 6.1a2.9 2.9 0 0 1 0 3.8M11.4 4.5a5.3 5.3 0 0 1 0 7" />
		</svg>
	)
}

function GearIcon() {
	return (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<circle cx="8" cy="8" r="2.1" />
			<path d="M8 1.8v1.4m0 9v1.4M1.8 8h1.4m9 0h1.4M3.6 3.6l1 1m5.8 5.8 1 1m0-7.8-1 1m-5.8 5.8-1 1" />
		</svg>
	)
}

export function Dock(props: any) {
	const { sessionId, useConversation, useInput, inputActions, runtime } = props
	const state: any = useSyncExternalStore(runtime.subscribe, runtime.getState)
	const { settings, preparation, listen, tts, speech, voices, notice, companion, organ, perception } = state
	const [expanded, setExpanded] = useState(false)

	const useConv: any = typeof useConversation === 'function' ? useConversation : (selector: any) => selector(null)
	const useInp: any = typeof useInput === 'function' ? useInput : (selector: any) => selector(null)
	const latestId = useConv(selectLatestId)
	const latestText = useConv(selectLatestText)
	const draft = useInp(selectDraft)
	const inputPhase = useInp(selectPhase)
	// 《如我所书》休息段等插件通过宿主 conversation.blocks 施加的输入区软锁：存在时整条任务条不渲染。
	const subscribeBlock = useCallback((listener: () => void) => runtime.subscribeComposerBlock(sessionId, listener), [runtime, sessionId])
	const getBlockReason = useCallback(() => runtime.blockReasonFor(sessionId), [runtime, sessionId])
	const blockReason: string = useSyncExternalStore(subscribeBlock, getBlockReason, getBlockReason)
	// 会话级主门控仍是 conversation.blocks（能区分临时叫醒）；旧宿主没有 blocks 时退回 companion.restate。
	const restingNow: boolean = Boolean(runtime.restGateFor(sessionId)?.resting)

	// 进入休息（出现软锁或状态接口判定休息）时顺手关掉麦克风并停止正在进行的朗读，
	// 避免任务条隐藏后仍在后台采集或说话；醒来时把休息期间的暂存放回输入框（不自动发送）。
	useEffect(() => {
		if (restingNow) {
			const phase = runtime.getState().listen.phase
			if (phase !== 'off' && phase !== 'error') { void runtime.stopListening() }
			if (runtime.getState().tts.phase === 'speaking') runtime.stopSpeaking()
			return
		}
		runtime.flushInbox(sessionId)
	}, [restingNow, sessionId, runtime])

	// 把最新的输入框状态交给 runtime（事件回调里读 ref，避免闭包过期）
	const draftRef = useRef('')
	const phaseRef = useRef('plain')
	draftRef.current = draft ?? ''
	phaseRef.current = inputPhase ?? 'plain'
	const actionsRef = useRef(inputActions)
	actionsRef.current = inputActions

	useEffect(() => {
		if (!sessionId) return undefined
		runtime.registerSession({
			sessionId,
			inputActions: {
				setDraft: (...args) => actionsRef.current?.setDraft?.(...args),
				submit: (...args) => actionsRef.current?.submit?.(...args),
			},
			getInput: () => ({ draft: draftRef.current, phase: phaseRef.current }),
		})
		return () => {
			runtime.unregisterSession(sessionId)
		}
	}, [runtime, sessionId])

	// 自动朗读：会话出现新的已完成助手回复时读出来；首次打开 / 切会话只记基线，不读历史。
	const baselineRef = useRef(null)
	useEffect(() => {
		const reply = latestId || latestText ? { messageId: latestId || null, text: latestText } : null
		const key = replyKey(reply)
		if (!baselineRef.current || baselineRef.current.sessionId !== sessionId) {
			baselineRef.current = { sessionId, key }
			return
		}
		if (key === baselineRef.current.key) return
		baselineRef.current.key = key
		if (!reply) return
		// 会话在休息（《如我所书》休息段 / 软锁输入框）时不自动朗读；基线已更新，醒来后也不会补读休息期间的消息。
		if (restingNow) return
		if (!runtime.getState().settings.speakEnabled) return
		runtime.speakReply(reply)
	}, [runtime, sessionId, latestId, latestText, restingNow])

	const status = statusOf(state)
	const listeningActive = listen.phase === 'listening' || listen.phase === 'hearing' || listen.phase === 'transcribing' || listen.phase === 'requesting'
	const speaking = tts.phase === 'speaking'
	const speakingReply = speaking && !tts.sampling
	const percent = levelPercent(listen.levelDb)
	const latestReply = useMemo(() => (latestId || latestText ? { messageId: latestId || null, text: latestText } : null), [latestId, latestText])
	const heardText = listen.lastHeard?.text ?? ''
	const heardProsody = listen.lastHeard?.prosody ?? null
	const prosodyInfo = useMemo(() => (heardProsody ? describeProsody(heardProsody) : null), [heardProsody])
	const prosodyPoints = useMemo(() => (heardProsody ? contourPolyline(heardProsody.contour, 96, 18, 2) : ''), [heardProsody])

	const onMic = useCallback(() => {
		const current = runtime.getState()
		if (current.listen.phase === 'off' && !current.preparation.usable) setExpanded(true)
		void runtime.toggleListening()
	}, [runtime])

	const onSpeakToggle = useCallback(() => {
		const next = !runtime.getState().settings.speakEnabled
		runtime.updateSettings({ speakEnabled: next })
		if (!next && runtime.tts.isSpeaking()) runtime.stopSpeaking()
	}, [runtime])

	const onReadLatest = useCallback(() => {
		const current = runtime.getState()
		if (current.tts.phase === 'speaking' && !current.tts.sampling) { runtime.stopSpeaking(); return }
		if (latestReply) runtime.toggleSpeakMessage(latestReply)
		else runtime.setNotice({ tone: 'info', text: '还没有可以朗读的回复' })
	}, [runtime, latestReply])

	const effectiveVoiceName = voices.length > 0 ? (runtime.tts.currentVoiceName?.() || '') : ''
	const selectedVoiceLabel = useMemo((): any => {
		if (settings.voiceURI) {
			const hit = voices.find((voice) => voice.voiceURI === settings.voiceURI)
			if (hit) return hit.label
		}
		return effectiveVoiceName || '无可用本地音色'
	}, [settings.voiceURI, voices, effectiveVoiceName])

	const languageOptions = useMemo((): any => {
		const catalog = speech.catalog
		const local = catalog?.providers?.find?.((p) => p && (p.id === 'sensevoice-local' || p.location === 'host-local'))
		const languages = Array.isArray(local?.languages) && local.languages.length > 0 ? local.languages : ['auto']
		return languages.map((code) => ({ code, label: LANGUAGE_LABELS[code] ?? code }))
	}, [speech.catalog])

	const maxRecordSeconds = useMemo((): any => {
		const hostMax = Number(speech.catalog?.maxDurationSeconds)
		return Number.isFinite(hostMax) && hostMax > 0 ? Math.min(30, hostMax) : 15
	}, [speech.catalog])

	const set = useCallback((patch) => runtime.updateSettings(patch), [runtime])
	const previewing = speaking && tts.sampling
	const companionStatus = useMemo(() => routingStatusOf(companion, blockReason, sessionId), [companion, blockReason, sessionId])
	const organStatus = useMemo(() => organStatusOf(organ), [organ])
	const lastRouteText = useMemo(() => routeText(perception?.lastRoute), [perception?.lastRoute])

	// 会话在休息（或被其他插件软锁输入框）时，《如是我闻》的任务条和设置面板整条不出现。
	if (restingNow) return null

	return (
		<div className="ts-dock" data-status={status.key} data-companion={companion?.connected ? 'connected' : companion?.attached ? 'connecting' : 'standalone'} data-testid="ru-shi-wo-wen-dock" role="region" aria-label="如是我闻：语音听与说">
			<div className="ts-row">
				<div className="ts-status" title={`识别与朗读都在本机完成；当前识别：${preparation.label}`}>
					<span className="ts-dot" aria-hidden="true" />
					<span className="ts-status-text">{status.text}</span>
					<span className="ts-cap">本地</span>
				</div>
				<div className="ts-meter" aria-hidden="true" title={`音量 ${Math.round(listen.levelDb)} dBFS`}>
					<span className="ts-meter-fill" style={{ width: `${percent.toFixed(1)}%` }} />
				</div>
				<span className="ts-heard" title={heardText || undefined}>
					{heardText ? <><strong>听到：</strong>“{shortenText(heardText, 22)}”</> : (speaking && tts.voiceName ? <><strong>音色：</strong>{tts.voiceName}</> : (settings.speakEnabled ? '智能体回复会自动朗读' : '自动朗读已关闭'))}
				</span>
				<div className="ts-actions">
					<button type="button" className="ts-btn" aria-pressed={listeningActive} onClick={onMic} title={listeningActive ? '停止聆听并释放麦克风' : '开始聆听（本地识别）'}>
						<MicIcon active={listeningActive} />
						{listeningActive ? '停止聆听' : '开始聆听'}
					</button>
					<button type="button" className="ts-btn" aria-pressed={settings.speakEnabled} onClick={onSpeakToggle} title="自动朗读智能体的新回复">
						<SpeakerIcon off={!settings.speakEnabled} />
						{settings.speakEnabled ? '朗读：开' : '朗读：关'}
					</button>
					<button type="button" className="ts-btn" onClick={onReadLatest} disabled={!latestReply} title={speakingReply ? '停止朗读' : '重读上一条智能体回复'}>
						<PlayIcon stop={speakingReply} />
						{speakingReply ? '停止' : '重读'}
					</button>
					<button type="button" className="ts-btn" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} title="音色、识别模型与聆听参数">
						<GearIcon />
						设置
					</button>
				</div>
			</div>

			{heardProsody && prosodyInfo ? (
				<div className="ts-prosody" data-testid="ru-shi-wo-wen-prosody" title={`说话时的音高变化：${prosodyInfo.summary}`}>
					<span className="ts-prosody-tag">音调</span>
					<svg className="ts-prosody-spark" viewBox="0 0 96 18" preserveAspectRatio="none" aria-hidden="true">
						<polyline points={prosodyPoints} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
					<span className="ts-prosody-text" data-testid="ru-shi-wo-wen-prosody-text">{prosodyInfo.summary}</span>
				</div>
			) : null}

			{notice ? (
				<div className="ts-notice" data-tone={notice.tone} role="status">
					<span>{notice.text}</span>
					<button type="button" onClick={() => runtime.clearNotice()} aria-label="关闭提示">×</button>
				</div>
			) : null}

			{tts.error && !notice ? (
				<div className="ts-notice" data-tone="warn" role="status"><span>{tts.error}</span></div>
			) : null}

			{expanded ? (
				<div className="ts-panel" data-testid="ru-shi-wo-wen-panel">
					<div className="ts-section" data-testid="section-listen">
						<div className="ts-section-title">听 · 本地语音识别 <span data-role="hint">（DSH 本地 SenseVoice，不联网）</span></div>
						<div className="ts-status-card" data-kind={preparation.kind} data-testid="prep-card">
							<div className="ts-status-line">
								<span>{preparation.label}</span>
								{preparation.kind === 'busy' ? <span className="ts-soft">请稍候…</span> : null}
							</div>
							{preparation.kind === 'busy' && preparation.percent != null ? (
								<div className="ts-progress" aria-hidden="true"><span style={{ width: `${preparation.percent}%` }} /></div>
							) : null}
							<div className="ts-soft">{preparation.detail}</div>
							<div className="ts-inline-actions">
								{preparation.kind === 'unprepared' || preparation.kind === 'failed' ? (
									<button type="button" className="ts-btn" data-variant="primary" data-testid="prepare-model" disabled={speech.preparing || listen.phase !== 'off'}
										onClick={() => { void runtime.prepareLocalModel() }}>
										{speech.preparing ? '正在准备…' : '准备离线模型（约 239 MB，一次下载）'}
									</button>
								) : null}
								{preparation.kind === 'busy' ? (
									<button type="button" className="ts-btn" onClick={() => { void runtime.bridge.cancelPrepare() }}>取消准备</button>
								) : null}
								{preparation.kind === 'ready' ? <span className="ts-soft">✓ 可离线识别</span> : null}
							</div>
						</div>
						<div className="ts-field">
							<label htmlFor="ts-language">识别语言</label>
							<select id="ts-language" value={settings.language} onChange={(event) => set({ language: event.target.value })}>
								{languageOptions.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
							</select>
						</div>
						<label className="ts-check">
							<input type="checkbox" checked={settings.autoSend} onChange={(event) => set({ autoSend: event.target.checked })} />
							<span>听到的话自动发送<span className="ts-soft">草稿为空且输入框空闲时作为用户消息发出；已有草稿时只接在草稿末尾</span></span>
						</label>
						<label className="ts-check">
							<input type="checkbox" checked={settings.bargeIn} onChange={(event) => set({ bargeIn: event.target.checked })} />
							<span>说话时打断朗读<span className="ts-soft">朗读中检测到你开口，立即停下并听你说（需要开麦）</span></span>
						</label>
						<label className="ts-check">
							<input id="ts-prosody-enabled" type="checkbox" checked={settings.prosodyEnabled} onChange={(event) => set({ prosodyEnabled: event.target.checked })} />
							<span>听出音调音高的变化<span className="ts-soft">本地分析每句话的音高（F0）、升降与尾音，在任务条显示音高曲线与描述</span></span>
						</label>
						<label className="ts-check">
							<input id="ts-prosody-to-message" type="checkbox" checked={settings.prosodyEnabled && settings.prosodyToMessage} disabled={!settings.prosodyEnabled} onChange={(event) => set({ prosodyToMessage: event.target.checked })} />
							<span>把语调告诉智能体<span className="ts-soft">在送进会话的话后面附「语调：音高上扬，约 165→238 Hz，起伏 7.1 个半音」，让智能体感知你的音高变化</span></span>
						</label>
						<div className="ts-field">
							<label htmlFor="ts-vad">起音阈值</label>
							<input id="ts-vad" type="range" min="-70" max="-25" step="1" value={settings.vadThresholdDb} onChange={(event) => set({ vadThresholdDb: Number(event.target.value) })} />
							<span className="ts-value">{settings.vadThresholdDb} dB</span>
						</div>
						<div className="ts-field">
							<label htmlFor="ts-silence">静音收句</label>
							<input id="ts-silence" type="range" min="300" max="2500" step="50" value={settings.silenceMs} onChange={(event) => set({ silenceMs: Number(event.target.value) })} />
							<span className="ts-value">{(settings.silenceMs / 1000).toFixed(2)} s</span>
						</div>
						<div className="ts-field">
							<label htmlFor="ts-max">最长一句</label>
							<input id="ts-max" type="range" min="2" max={maxRecordSeconds} step="1" value={Math.min(maxRecordSeconds, Math.round(settings.maxUtteranceMs / 1000))} onChange={(event) => set({ maxUtteranceMs: Number(event.target.value) * 1000 })} />
							<span className="ts-value">{Math.min(maxRecordSeconds, Math.round(settings.maxUtteranceMs / 1000))} s</span>
						</div>
						<div className="ts-soft">录音只交给本机的 DSH 语音识别服务（宿主的 speech remote → 本地 sensevoice-local），不上传云端。</div>
					</div>

					<div className="ts-section" data-testid="section-speak">
						<div className="ts-section-title">说 · 朗读音色 <span data-role="hint">（系统本地音色，不联网）</span></div>
						<div className="ts-field">
							<label htmlFor="ts-voice">音色</label>
							<select id="ts-voice" value={voices.some((voice) => voice.voiceURI === settings.voiceURI) ? settings.voiceURI : ''} onChange={(event) => set({ voiceURI: event.target.value })}>
								<option value="">自动选择（本地中文音色）</option>
								{voices.map((voice) => <option key={voice.voiceURI || voice.name} value={voice.voiceURI}>{voice.label}{voice.localService ? '' : '（云端，需联网）'}</option>)}
							</select>
						</div>
						<div className="ts-inline-actions">
							<button type="button" className="ts-btn" data-testid="preview-voice" onClick={() => runtime.previewVoice()} title="用当前音色试听一句">
								<PlayIcon stop={previewing} />{previewing ? '停止试听' : '试听'}
							</button>
							<button type="button" className="ts-btn" onClick={() => runtime.refreshVoices()} title="重新读取系统音色">刷新音色</button>
							<span className="ts-soft">当前：{selectedVoiceLabel}</span>
						</div>
						{voices.length === 0 ? (
							<div className="ts-notice" data-tone="warn"><span>当前系统没有可用的本地音色。可在系统设置里安装语音包，或勾选下面的「列出云端音色」（需要联网）。</span></div>
						) : null}
						<div className="ts-field">
							<label htmlFor="ts-rate">语速</label>
							<input id="ts-rate" type="range" min="0.5" max="2" step="0.05" value={settings.rate} onChange={(event) => set({ rate: Number(event.target.value) })} />
							<span className="ts-value">{settings.rate.toFixed(2)}×</span>
						</div>
						<div className="ts-field">
							<label htmlFor="ts-pitch">音调</label>
							<input id="ts-pitch" type="range" min="0" max="2" step="0.05" value={settings.pitch} onChange={(event) => set({ pitch: Number(event.target.value) })} />
							<span className="ts-value">{settings.pitch.toFixed(2)}</span>
						</div>
						<label className="ts-check">
							<input id="ts-auto-pitch" type="checkbox" checked={settings.autoPitch} onChange={(event) => set({ autoPitch: event.target.checked })} />
							<span>逐句自适应音调<span className="ts-soft">按句型（陈述 / 疑问 / 感叹）和句子位置，为每句话单独调节音高；上面的「音调」是基准</span></span>
						</label>
						<div className="ts-field">
							<label htmlFor="ts-pitch-range">音调起伏</label>
							<input id="ts-pitch-range" type="range" min="0" max="2" step="0.05" value={settings.pitchRange} disabled={!settings.autoPitch} onChange={(event) => set({ pitchRange: Number(event.target.value) })} />
							<span className="ts-value">{settings.pitchRange.toFixed(2)}</span>
						</div>
						<div className="ts-field">
							<label htmlFor="ts-volume">音量</label>
							<input id="ts-volume" type="range" min="0" max="1" step="0.05" value={settings.volume} onChange={(event) => set({ volume: Number(event.target.value) })} />
							<span className="ts-value">{Math.round(settings.volume * 100)}%</span>
						</div>
						<label className="ts-check">
							<input id="ts-cloud-voices" type="checkbox" checked={settings.showCloudVoices} onChange={(event) => set({ showCloudVoices: event.target.checked })} />
							<span>列出云端音色<span className="ts-soft">取消勾选时只列出本地音色，保证离线可用</span></span>
						</label>
						<div className="ts-soft">朗读使用浏览器 / 操作系统的语音合成，不请求网络。可调音色、语速、音调、音量；默认逐句自适应音调：疑问句更高、感叹句更亮、陈述句随篇幅轻微下降。音色列表取决于系统已安装的语音。</div>
					</div>

					<div className="ts-section" data-testid="section-routing">
						<div className="ts-section-title">感知路由 <span data-role="hint">（与《如我所书》中枢作息状态对接）</span></div>
						<div className="ts-status-card" data-kind={companionStatus.kind} data-testid="ru-shi-wo-wen-companion-status">
							<div className="ts-status-line">
								<span>{companionStatus.title}</span>
							</div>
							<div className="ts-soft" data-testid="companion-status-detail">{companionStatus.detail}</div>
						</div>
						<div className="ts-status-card" data-kind={organStatus.kind} data-testid="ru-shi-wo-wen-organ-status">
							<div className="ts-status-line">
								<span>{organStatus.title}</span>
								<span className="ts-cap">daily-close</span>
								<span className="ts-cap">私有运行账</span>
							</div>
							<div className="ts-soft" data-testid="organ-status-detail">{organStatus.detail}</div>
							{organ?.connected ? (
								<div className="ts-inline-actions">
									<span className="ts-soft">
										{organ.gate === 'paused' ? '作息门控：休息暂停中' : organ.gate === 'active' ? '作息门控：可接收作息事件' : '作息门控：等待宿主状态'}
									</span>
									<span className="ts-soft" data-testid="organ-record-count">活跃账本 {organ.activeRecords ?? '—'} 条</span>
									<span className="ts-soft">日终落盘 {organ.dailyCloseCount ?? 0} 次</span>
								</div>
							) : null}
						</div>
						<div className="ts-field">
							<label htmlFor="ts-rest-policy">休息中听到的话</label>
							<select id="ts-rest-policy" value={settings.restHeardPolicy} onChange={(event) => set({ restHeardPolicy: event.target.value })}>
								<option value="hold">暂存，醒来后放回输入框（不自动发送）</option>
								<option value="discard">直接丢弃</option>
							</select>
						</div>
						<div className="ts-inline-actions">
							<span className="ts-soft" data-testid="ru-shi-wo-wen-inbox">感知收件箱：暂存 {perception?.inboxCount ?? 0} 条</span>
							{perception?.inboxCount > 0 ? (
								<button type="button" className="ts-btn" data-testid="clear-inbox" onClick={() => runtime.clearInbox()}>清空暂存</button>
							) : null}
						</div>
						{lastRouteText ? <div className="ts-soft" data-testid="ru-shi-wo-wen-last-route">{lastRouteText}</div> : null}
						<div className="ts-soft">界面只读取中枢公开作息状态与器官自己的去标识运行计数；不读取人格、记忆、留言或语音正文。宿主在真实 rofm 成功后接收 daily-close，并把对应区间运行账写入器官私有目录；浏览器草稿和休息暂存不会被日终清理；休息暂存仍只保存在本页内存，刷新页面会清空。若未连接，会话软锁仍会生效。</div>
					</div>

					<div className="ts-footer">
						<span className="ts-footnote">设置保存在本浏览器；语音识别与朗读都在本机完成。</span>
						<button type="button" className="ts-btn" data-tone="danger" onClick={() => runtime.resetSettings()}>恢复默认</button>
					</div>
				</div>
			) : null}
		</div>
	)
}