// @ts-nocheck
/**
 * 独立预览页入口（仅 design/如是我闻-界面预览.html 使用，不属于插件本体）。
 *
 * 模拟一个 DSH 会话：真实渲染 <Dock />（与插件里同一个组件 / 同一个 runtime），
 * 右侧控制台用来模拟「听到一句话 / 智能体回复 / 模型状态 / 草稿」，
 * 便于在没有 DSH 的浏览器里检查交互与样式。
 * 预览里的语音识别是模拟的；朗读用你浏览器的真实系统音色（若没有本地音色会如实提示）。
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { createRuntime } from '../runtime.js'
import { Dock } from '../ui/Dock.tsx'

const INITIAL_REPLY = [
	'你好，我是 DSH 里的智能体。这是《如是我闻》的界面预览：',
	'',
	'- 我的回复会被**自动朗读**，音色、语速、音调、音量都能在「设置」里调；默认逐句自适应音调（陈述 / 疑问 / 感叹句各有不同音高）；',
	'- 点任务条上的「开始聆听」，你说的话会变成文字送进对话；任务条还会显示说话时的音高变化；',
	'- 全程本地：识别走本机 SenseVoice（预览里为模拟），朗读走系统本地音色，不联网。',
].join('\n')

// 预览页的模拟语调数据（真实插件由 listener 在本地从 16 kHz 录音里分析 F0 得到）。
const PROSODY_RISING = {
	f0Median: 190, f0Low: 160, f0High: 245, startHz: 165, endHz: 238,
	rangeSt: 7.1, deltaSt: 6.4, tailDeltaSt: 4.2, trend: 'rising', tail: 'rising',
	contour: [165, 168, 172, 179, 185, 190, 194, 199, 205, 212, 218, 224, 229, 233, 236, 238],
	voicedRatio: 0.64, voicedFrames: 27,
}
const PROSODY_FALLING = {
	f0Median: 170, f0Low: 145, f0High: 196, startHz: 190, endHz: 152,
	rangeSt: 5.2, deltaSt: -3.9, tailDeltaSt: -3.1, trend: 'falling', tail: 'falling',
	contour: [190, 188, 186, 182, 180, 177, 174, 172, 169, 167, 164, 161, 158, 156, 154, 152],
	voicedRatio: 0.58, voicedFrames: 24,
}
const PROSODY_FLAT = {
	f0Median: 182, f0Low: 174, f0High: 190, startHz: 184, endHz: 180,
	rangeSt: 1.5, deltaSt: -0.3, tailDeltaSt: 0.4, trend: 'flat', tail: 'flat',
	contour: [184, 183, 185, 182, 181, 183, 182, 181, 182, 180, 181, 180, 181, 180, 179, 180],
	voicedRatio: 0.61, voicedFrames: 25,
}
const PROSODY_WAVE = {
	f0Median: 196, f0Low: 166, f0High: 228, startHz: 171, endHz: 198,
	rangeSt: 5.5, deltaSt: 2.5, tailDeltaSt: 3.0, trend: 'wave', tail: 'rising',
	contour: [171, 176, 190, 210, 224, 228, 214, 198, 184, 174, 168, 170, 179, 190, 198, 203],
	voicedRatio: 0.6, voicedFrames: 26,
}

const HEARD_LINES = [
	{ text: '今天天气怎么样？', prosody: PROSODY_RISING },
	{ text: '帮我总结一下刚才的内容。', prosody: PROSODY_FALLING },
	{ text: '明早八点提醒我开会。', prosody: PROSODY_FLAT },
	{ text: '这段话请用慢一点的语速读。', prosody: PROSODY_WAVE },
]

const REPLIES = [
	'好的，我来回应你刚才说的话。\n\n今天晴，气温 18 到 24 度，微风，很适合出门走走。\n\n- 上午：晴\n- 下午：多云\n\n记得带一杯水。',
	'收到，我先给你一个简短版：\n\n1. 先确认目标\n2. 再列出步骤\n3. 最后检查结果\n\n需要我展开哪一点？',
	'没问题，已经记下了。\n\n这条回复会被自动朗读；如果不想听，点任务条上的「朗读：开」即可关闭。',
	'好的。你可以试试在朗读时开口说话——默认会立刻停下朗读，改成听你说。',
]

// ---- 模拟会话状态 ----
function createMockStores() {
	let chatSeq = 1
	let chat = {
		order: ['tt-1'],
		nodes: new Map([['tt-1', {
			kind: 'turn-tail',
			data: {
				turn: 1,
				closing: { status: 'settled', blocks: [{ kind: 'text', text: INITIAL_REPLY }], finalNode: { messageId: 'm-1' } },
			},
		}]]),
	}
	const chatListeners = new Set()
	const chatStore = {
		getSnapshot: () => chat,
		subscribe: (listener) => { chatListeners.add(listener); return () => chatListeners.delete(listener) },
		pushReply(text) {
			chatSeq += 1
			const key = `tt-${chatSeq}`
			const nodes = new Map(chat.nodes)
			nodes.set(key, {
				kind: 'turn-tail',
				data: {
					turn: chatSeq,
					closing: { status: 'settled', blocks: [{ kind: 'text', text }], finalNode: { messageId: `m-${chatSeq}` } },
				},
			})
			chat = { order: [...chat.order, key], nodes }
			for (const listener of [...chatListeners]) listener()
		},
	}

	let input = { draft: '', phase: 'plain' }
	const inputListeners = new Set()
	const inputStore = {
		getSnapshot: () => input,
		subscribe: (listener) => { inputListeners.add(listener); return () => inputListeners.delete(listener) },
		patch(partial) {
			input = { ...input, ...partial }
			for (const listener of [...inputListeners]) listener()
		},
	}

	let messages = [
		{ id: 'u-1', role: 'user', text: '你好，如是我闻。' },
		{ id: 'a-1', role: 'assistant', text: INITIAL_REPLY },
	]
	const messageListeners = new Set()
	const messageStore = {
		getSnapshot: () => messages,
		subscribe: (listener) => { messageListeners.add(listener); return () => messageListeners.delete(listener) },
		push(message) {
			messages = [...messages, message]
			for (const listener of [...messageListeners]) listener()
		},
	}
	return { chatStore, inputStore, messageStore }
}

const { chatStore, inputStore, messageStore } = createMockStores()
const useConversationMock = (selector: any) => useSyncExternalStore(chatStore.subscribe, () => selector(chatStore.getSnapshot()))
const useInputMock = (selector: any) => useSyncExternalStore(inputStore.subscribe, () => selector(inputStore.getSnapshot()))
const useMessagesMock = () => useSyncExternalStore(messageStore.subscribe, messageStore.getSnapshot)

let heardIndex = 0
let replyIndex = 0
let messageSeq = 100
let pendingReplyTimer = null
const inputActions = {
	setDraft(text) {
		inputStore.patch({ draft: typeof text === 'string' ? text : '' })
	},
	submit() {
		const current = inputStore.getSnapshot()
		const text = String(current.draft || '').trim()
		if (text === '' || current.phase !== 'plain') return
		messageSeq += 1
		messageStore.push({ id: `u-${messageSeq}`, role: 'user', text })
		inputStore.patch({ draft: '', phase: 'sending' })
		setTimeout(() => {
			inputStore.patch({ phase: 'plain' })
			if (pendingReplyTimer != null) clearTimeout(pendingReplyTimer)
			pendingReplyTimer = setTimeout(() => {
				const reply = REPLIES[replyIndex % REPLIES.length]
				replyIndex += 1
				messageSeq += 1
				messageStore.push({ id: `a-${messageSeq}`, role: 'assistant', text: reply })
				chatStore.pushReply(reply)
			}, 700)
		}, 260)
	},
}

// ---- 预览 runtime（真实插件 runtime + 模拟的本地识别 remote） ----
const runtime = createRuntime({
	settingsOptions: { key: 'ru-shi-wo-wen-preview:settings:v1' },
})
runtime.startVoiceWatch()

let prep = { phase: 'ready' }
const previewProvider = () => ({
	id: 'sensevoice-local',
	name: 'SenseVoice（本地 · 预览模拟）',
	location: 'host-local',
	languages: ['auto', 'zh', 'en', 'yue', 'ja', 'ko'],
	preparation: prep,
})
const previewCatalog = () => ({
	providers: [previewProvider()],
	selection: { mode: 'explicit', providerId: 'sensevoice-local', language: 'auto' },
	maxAudioBytes: 10 * 1024 * 1024,
	maxDurationSeconds: 15,
})
const previewSpeech = {
	catalog: async () => ({ ok: true, value: previewCatalog() }),
	transcribe: async () => {
		const spec = HEARD_LINES[heardIndex % HEARD_LINES.length]
		heardIndex += 1
		return { ok: true, value: { text: spec.text } }
	},
	prepare: async () => {
		prep = { phase: 'ready' }
		return { ok: true, value: undefined }
	},
	cancelPreparation: async () => {
		prep = { phase: 'unprepared' }
		return { ok: true, value: undefined }
	},
}
runtime.attachSpeech({}, previewSpeech)

// 模拟《如我所书》中枢休息段的输入区软锁（conversation.blocks）：软锁存在时《如是我闻》任务条应整条不出现。
let previewBlock = undefined
const previewBlockListeners = new Set()
const previewBlockStore = {
	getSnapshot: () => previewBlock,
	subscribe: (listener) => { previewBlockListeners.add(listener); return () => { previewBlockListeners.delete(listener) } },
}
function setPreviewBlock(reason) {
	previewBlock = reason ? { reason } : undefined
	for (const listener of [...previewBlockListeners]) listener()
}
runtime.attachConversation({
	blocks: {
		storeFor: () => previewBlockStore,
		set: (_sessionId, block) => setPreviewBlock(block?.reason),
	},
})

// 模拟旧版《如我所书》的公开状态接口 remote.ruWoSuShu.restState（只演示休息段/清醒）。
// 预览里 conversation.blocks 仍然存在：休息时两条信号同时打开；点「现在叫醒它」只清软锁、不清休息段，
// 因而能演示「临时醒着」时任务条恢复且不误扣暂存。
let previewCompanionRest = false
const previewCompanion = {
	restState: async () => ({
		ok: true,
		value: {
			resting: previewCompanionRest,
			mainSessionId: 'preview-session',
			since: previewCompanionRest ? { date: '2026-12-25', time: '23:30' } : null,
			until: previewCompanionRest ? { date: '2026-12-26', time: '08:00' } : null,
			window: previewCompanionRest ? '23:30–08:00' : '',
			letters: [],
			deliveredCount: 0,
			limits: { maxChars: 200, maxItems: 10 },
		},
	}),
}
runtime.attachCompanion(previewCompanion, 'shengWuZhong')

let previewDailyCloseCount = 1
let previewFlushedRecords = 2
let previewOrganFail = false
const previewOrgan = {
	organStatus: async () => {
		if (previewOrganFail) throw new Error('宿主状态接口暂不可用（预览模拟）')
		return {
			ok: true,
			value: {
				version: '0.1.4',
			slot: 'ear-mouth',
			registered: true,
			gate: previewCompanionRest ? 'paused' : 'active',
			activeRecords: previewCompanionRest ? 4 : 1,
			dailyCloseCount: previewDailyCloseCount,
			lastClose: {
				at: '2026-12-26T15:10:00.000Z',
				day: '2026-12-26',
				runId: 'rofm-20261226-preview',
				flushedRecords: previewFlushedRecords,
				keptRecords: 1,
				archiveFiles: 1,
				clearedCaches: 0,
			},
			lastSchedule: { at: '2026-12-26T15:00:00.000Z', event: 'wake', day: '2026-12-26', time: '23:00' },
			},
		}
	},
}
runtime.attachOrgan(previewOrgan)

function setPrep(next) {
	prep = next
	void runtime.bridge.refresh()
}

const PREVIEW_THEME_KEY = 'ru-shi-wo-wen:preview-theme'

function readPreviewTheme() {
	try {
		const stored = globalThis.localStorage?.getItem(PREVIEW_THEME_KEY)
		if (stored === 'light' || stored === 'dark') return stored
	} catch { /* 隐私模式：跟随系统 */ }
	return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyPreviewTheme(theme) {
	const root = document.documentElement
	root.dataset.theme = theme
	root.style.colorScheme = theme
}

function PreviewApp() {
	const state = useSyncExternalStore(runtime.subscribe, runtime.getState)
	const [theme, setTheme] = useState(readPreviewTheme)
	useEffect(() => {
		applyPreviewTheme(theme)
		try { globalThis.localStorage?.setItem(PREVIEW_THEME_KEY, theme) } catch { /* 照常切换 */ }
	}, [theme])
	// 同源父页面（整合预览外壳）切换主题时会改写同一个 localStorage 键；
	// storage 事件不会在写入文档自身触发，正好用来同步外壳 → 本预览的 React 状态。
	useEffect(() => {
		const onStorage = (event: StorageEvent) => {
			if (event.key !== PREVIEW_THEME_KEY) return
			if (event.newValue === 'light' || event.newValue === 'dark') setTheme(event.newValue)
		}
		window.addEventListener('storage', onStorage)
		return () => window.removeEventListener('storage', onStorage)
	}, [])
	const restBlock = useSyncExternalStore(previewBlockStore.subscribe, previewBlockStore.getSnapshot)
	const [restNote, setRestNote] = useState('')
	const [previewResting, setPreviewResting] = useState(false)
	const messages = useMessagesMock()
	const input: any = inputStore.getSnapshot()
	const draft = input?.draft ?? ''
	const phase = input?.phase ?? 'plain'
	const updatePreviewResting = (value: boolean) => {
		previewCompanionRest = value
		setPreviewResting(value)
		void runtime.refreshCompanion()
		void runtime.refreshOrgan()
	}
	const lastHeard = state.listen.lastHeard?.text ?? '（还没有）'
	const simulateHeard = () => {
		const spec = HEARD_LINES[heardIndex % HEARD_LINES.length]
		heardIndex += 1
		const enabled = runtime.getState().settings.prosodyEnabled !== false
		void runtime.handleHeard({ text: spec.text, durationMs: 1100, prosody: enabled ? spec.prosody : null })
	}
	return (
		<div className="pv-page">
			<div className="pv-head">
				<h1>如是我闻 · 界面预览</h1>
				<span className="pv-badge">DSH 客户端插件 · 本地离线</span>
				<span className="pv-badge">兼容 DSH ≥ 0.2.2-rc.5</span>
				<button
					type="button"
					className="pv-theme-btn"
					data-testid="preview-theme-toggle"
					aria-label="切换深色或浅色预览"
					onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
				>
					{theme === 'dark' ? '☀ 切到浅色' : '☾ 切到深色'}
				</button>
			</div>
			<p className="pv-sub">
				下面是模拟的 DSH 会话：消息区底部、输入框上方就是《如是我闻》任务条（与插件里是同一个组件）。右侧「预览控制台」仅用于演示，不属于插件界面。<br />
				点右侧「模拟休息软锁」，可查看《如我所书》中枢休息段的效果：<b>《如是我闻》的任务条与设置面板整条不出现，只留下休息条</b>；休息中「模拟听到一句话」会进入感知收件箱，点「现在叫醒它」后放回输入框（不自动发送），设置面板里可查看对接状态。
			</p>
			<div className="pv-layout">
				<div className="pv-chat">
					<div className="pv-chat-top"><i />DSH · 预览会话</div>
					<div className="pv-messages" data-testid="messages">
						{messages.map((message) => (
							<div key={message.id} className="pv-msg" data-role={message.role}>
								<div className="pv-bubble">{String(message.text).replace(/\*\*/g, '')}</div>
							</div>
						))}
					</div>
					<div className="pv-composer">
						{restBlock ? (
							<>
								<div className="pv-rest-bar" data-testid="preview-rest-bar" role="status">
									<span className="pv-rest-dot" aria-hidden="true" />
									<b className="pv-rest-title">它在休息</b>
									<span className="pv-rest-badge">预览</span>
									<span className="pv-rest-hours">23:30–08:00</span>
									<span className="pv-rest-msg">消息先不进来。现在叫醒它，或留句话到醒来。</span>
									<span className="pv-rest-actions">
										<button type="button" data-testid="preview-wake" onClick={() => { setRestNote(''); setPreviewBlock(undefined) }}>现在叫醒它</button>
										<button type="button" onClick={() => { inputStore.patch({ draft: '（预览）醒来后帮我看看今天的待办' }); setRestNote('已模拟「留句话到醒来」：这句话会在醒来后出现在输入框里') }}>留句话到醒来</button>
									</span>
								</div>
								{restNote ? <div className="pv-rest-note" data-testid="preview-rest-note">{restNote}</div> : null}
							</>
						) : null}
						<Dock
							sessionId="preview-session"
							useConversation={useConversationMock}
							useInput={useInputMock}
							inputActions={inputActions}
							runtime={runtime}
						/>
						<div className="pv-input">
							<span className="pv-draft" data-empty={draft.trim() === '' ? 'true' : 'false'}>{draft.trim() === '' ? '输入框（模拟）：空' : draft}</span>
							<span className="pv-phase">{phase === 'plain' ? '空闲' : '发送中…'}</span>
						</div>
						<div className="pv-hint">↑ 输入框上方即插件任务条；点右侧控制台可模拟听到的话与智能体回复。</div>
					</div>
				</div>

				<div className="pv-side">
					<div className="pv-card">
						<h2>预览控制台（仅预览页）</h2>
						<div className="pv-stack">
							<button type="button" className="pv-btn" data-primary="true" onClick={simulateHeard}>
								模拟听到一句话<small>含音高变化（升 / 降 / 平 / 起伏）；走「听到 → 送进会话 → 智能体回复 → 朗读」</small>
							</button>
							<button type="button" className="pv-btn" onClick={() => {
								const reply = REPLIES[replyIndex % REPLIES.length]
								replyIndex += 1
								messageSeq += 1
								messageStore.push({ id: `a-${messageSeq}`, role: 'assistant', text: reply })
								chatStore.pushReply(reply)
							}}>模拟智能体新回复<small>触发自动朗读（若当前有本地音色）</small></button>
							<button type="button" className="pv-btn" onClick={() => {
								const current = inputStore.getSnapshot().draft
								inputStore.patch({ draft: current.trim() === '' ? '我有一段还没写完的草稿' : '' })
							}}>{draft.trim() === '' ? '放一段草稿进输入框' : '清空输入框草稿'}<small>有草稿时，听到的话只接在后面不发送</small></button>
						</div>
					</div>

					<div className="pv-card">
						<h2>模拟《如我所书》中枢休息段</h2>
						<button type="button" className="pv-btn" data-testid="toggle-rest-lock" onClick={() => {
							setRestNote('')
							if (!previewResting) {
								updatePreviewResting(true)
								setPreviewBlock('它在休息（23:30–08:00）。点「现在叫醒它」再发消息，或留句话到醒来。')
							} else {
								updatePreviewResting(false)
								setPreviewBlock(undefined)
							}
						}}>
							{previewResting ? '结束休息段（回到清醒）' : '模拟休息软锁（隐藏如是我闻任务条）'}<small>{previewResting ? '把中枢状态切回清醒并移除软锁' : '同时模拟《如我所书》中枢 restState 休息与输入区软锁；休息中听到的话进感知收件箱'}</small>
						</button>
					</div>

					<div className="pv-card">
						<h2>模拟器官日终信号</h2>
						<button type="button" className="pv-btn" data-testid="preview-daily-close" onClick={() => {
							previewDailyCloseCount += 1
							previewFlushedRecords += 2
							void runtime.refreshOrgan()
						}}>
							模拟 daily-close 落盘<small>只更新去正文后的计数；真实流程由基座 rofm 成功后触发</small>
						</button>
						<button type="button" className="pv-btn" data-testid="preview-organ-fail" onClick={() => {
							previewOrganFail = !previewOrganFail
							void runtime.refreshOrgan()
						}}>
							{previewOrganFail ? '恢复器官状态读取' : '模拟器官状态读取失败'}<small>切换器官状态读取失败态；恢复后回到已接收日终信号</small>
						</button>
					</div>

					<div className="pv-card">
						<h2>模拟本地识别模型状态</h2>
						<div className="pv-row">
							<button type="button" className="pv-btn" onClick={() => setPrep({ phase: 'ready' })}>就绪</button>
							<button type="button" className="pv-btn" onClick={() => setPrep({ phase: 'unprepared' })}>未准备</button>
							<button type="button" className="pv-btn" onClick={() => setPrep({ phase: 'downloading', completedBytes: 40, totalBytes: 100 })}>下载 40%</button>
						</div>
						<p className="pv-note" style={{ marginTop: 8 }}>点任务条「设置」可看到对应的本地模型卡片与「准备离线模型」按钮。</p>
					</div>

					<div className="pv-card">
						<h2>当前状态</h2>
						<div className="pv-kv"><span>聆听</span><b>{state.listen.phase}</b></div>
						<div className="pv-kv"><span>朗读</span><b>{state.tts.phase}{state.tts.sampling ? '（试听）' : ''}</b></div>
						<div className="pv-kv"><span>音色</span><b>{state.tts.voiceName || state.voices.length + ' 个可选'}</b></div>
						<div className="pv-kv"><span>本地识别</span><b>{state.preparation.label}</b></div>
						<div className="pv-kv"><span>最近听到</span><b style={{ maxWidth: 170, textAlign: 'right', overflowWrap: 'anywhere' }}>{lastHeard}</b></div>
						<div className="pv-kv"><span>中枢</span><b data-testid="preview-companion-state">{state.companion.connected ? (state.companion.resting ? `休息段${state.companion.window ? ` ${state.companion.window}` : ''}` : '清醒') : (state.companion.attached ? '读取中' : '未连接')}</b></div>
						<div className="pv-kv"><span>感知收件箱</span><b data-testid="preview-inbox-count">{state.perception.inboxCount} 条</b></div>
						<div className="pv-kv"><span>日终落盘</span><b data-testid="preview-organ-close-count">{state.organ.dailyCloseCount} 次</b></div>
						<p className="pv-note" style={{ marginTop: 6 }}>预览页的语音识别为模拟；朗读使用浏览器真实系统音色；《如我所书》中枢状态接口为模拟。</p>
					</div>

					<div className="pv-card">
						<p className="pv-note">插件说明与安装方式见包内 README。预览页的「开始聆听」如果被浏览器允许访问麦克风，会用真实麦克风做 VAD 分段，再把识别结果替换成模拟台词。</p>
					</div>
				</div>
			</div>
		</div>
	)
}

const container = document.getElementById('root')
if (container) createRoot(container).render(<PreviewApp />)