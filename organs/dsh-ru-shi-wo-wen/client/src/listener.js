/**
 * 听：麦克风采集 → VAD 分段 → 16 kHz WAV → 宿主本地识别 → 文字。
 *
 * 全程本地：不调用浏览器云端语音识别；转写只走 SpeechBridge（本地 Provider）。
 * 朗读进行中检测到用户开口时，可按设置立刻停读（barge-in）并把这句录下来。
 * @module
 */

import { VadMachine, frameLevel } from './vad.js'
import { bytesToBase64, encodeWave, resampleTo16kMono, TARGET_SAMPLE_RATE } from './wav.js'
import { analyzePitch } from './pitch.js'

const TICK_MS = 50

export class ListenerError extends Error {
	constructor(code, message) {
		super(message)
		this.name = 'ListenerError'
		this.code = code
	}
}

function micErrorMessage(error) {
	const name = error && error.name
	if (name === 'NotAllowedError' || name === 'SecurityError') return '麦克风权限被拒绝。请在浏览器地址栏的站点权限里允许麦克风后重试。'
	if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return '没有找到可用的麦克风设备。'
	if (name === 'NotReadableError' || name === 'TrackStartError') return '麦克风正被其他程序占用，或设备暂时不可用。'
	if (name === 'OverconstrainedError') return '当前麦克风不满足采集参数。'
	return error instanceof Error ? `无法打开麦克风：${error.message}` : '无法打开麦克风'
}

function pickRecorderMime(Recorder) {
	const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
	try {
		if (typeof Recorder.isTypeSupported === 'function') {
			for (const mime of candidates) if (Recorder.isTypeSupported(mime)) return mime
		}
	} catch { /* ignore */ }
	return ''
}

/**
 * @param {{
 *   getSettings: () => any,
 *   bridge: any,
 *   tts?: any,
 *   onState?: (state: { phase: 'off'|'requesting'|'listening'|'hearing'|'transcribing'|'error', error: string | null }) => void,
 *   onLevel?: (db: number, rms: number) => void,
 *   onUtterance?: (utterance: { text: string, durationMs: number, heardAt: number, prosody?: any }) => void,
 *   onNotice?: (notice: { tone: 'info'|'warn'|'error', text: string }) => void,
 *   onBargeIn?: () => void,
 *   env?: {
 *     getUserMedia?: (constraints: any) => Promise<any>,
 *     AudioContext?: any,
 *     MediaRecorder?: any,
 *     setInterval?: (fn: () => void, ms: number) => any,
 *     clearInterval?: (handle: any) => void,
 *     now?: () => number,
 *     Blob?: any,
 *   },
 * }} options
 */
export function createListener(options) {
	const getSettings = options.getSettings
	const bridge = options.bridge
	const tts = options.tts
	const env = options.env ?? {}
	const now = env.now ?? (() => Date.now())
	const setIntervalFn = env.setInterval ?? ((fn, ms) => setInterval(fn, ms))
	const clearIntervalFn = env.clearInterval ?? ((handle) => clearInterval(handle))

	let state = { phase: 'off', error: null }
	const setState = (next) => {
		if (state.phase === next.phase && state.error === next.error) return
		state = next
		try { options.onState?.(state) } catch (error) { console.error('[ru-shi-wo-wen] listener onState', error) }
	}
	const notice = (tone, text) => {
		try { options.onNotice?.({ tone, text }) } catch (error) { console.error('[ru-shi-wo-wen] listener onNotice', error) }
	}

	let stream = null
	let audioCtx = null
	let analyser = null
	let timer = null
	let vad = new VadMachine()
	let samples = null
	let uiDb = -100
	let suspended = false // 转写期间暂停起音检测
	let recorder = null
	let chunks = []
	let recording = false
	let recordingStartedAt = 0
	let transcribeAbort = null
	let disposed = false
	let trackEndedHandler = null

	const effectiveMaxSeconds = () => {
		const catalog = bridge?.getState?.().catalog
		const hostMax = Number(catalog?.maxDurationSeconds)
		return Number.isFinite(hostMax) && hostMax > 0 ? hostMax : 30
	}

	const syncVadConfig = () => {
		const s = getSettings()
		const maxMs = Math.max(2000, Math.min(s.maxUtteranceMs, effectiveMaxSeconds() * 1000 - 150))
		vad.configure({
			thresholdDb: s.vadThresholdDb,
			silenceMs: s.silenceMs,
			minSpeechMs: s.minSpeechMs,
			maxUtteranceMs: maxMs,
		})
	}

	/**
	 * 停止一段 MediaRecorder，并保证同一录音器只 stop 一次。
	 * 收句、丢弃与 stop() 可能同时到达，共用同一个 Promise，避免互相覆盖 onstop 导致悬挂。
	 */
	const stopRecorder = (active) => {
		if (!active) return Promise.resolve()
		if (active.__stopPromise) return active.__stopPromise
		active.__stopPromise = new Promise((resolve, reject) => {
			if (active.state !== 'recording') { resolve(undefined); return }
			active.onstop = () => resolve(undefined)
			active.onerror = () => reject(new Error('recorder-error'))
			try { active.stop() } catch { resolve(undefined) }
		})
		return active.__stopPromise
	}

	const startRecording = () => {
		if (recording || !stream) return
		const Recorder = env.MediaRecorder ?? globalThis.MediaRecorder
		if (typeof Recorder !== 'function') return
		try {
			const mime = pickRecorderMime(Recorder)
			const next = mime ? new Recorder(stream, { mimeType: mime }) : new Recorder(stream)
			const sessionChunks = []
			recorder = next
			chunks = sessionChunks
			recording = true
			recordingStartedAt = now()
			// 每一段录音持有自己的 chunks 数组，避免上一段收尾时清空新一段已收的数据。
			next.ondataavailable = (event) => { if (event?.data && event.data.size > 0) sessionChunks.push(event.data) }
			next.onerror = (event) => {
				console.error('[ru-shi-wo-wen] MediaRecorder error', event)
				notice('error', '录音过程中出错，请再试一次')
			}
			next.start()
		} catch (error) {
			recording = false
			recorder = null
			chunks = []
			console.error('[ru-shi-wo-wen] startRecording failed', error)
		}
	}

	const discardRecording = async () => {
		const active = recorder
		const oldChunks = chunks
		recording = false
		recorder = null
		if (!active) { if (chunks === oldChunks) chunks = []; return }
		try { await stopRecorder(active) } catch { /* ignore */ }
		if (chunks === oldChunks) chunks = []
	}

	const finishRecording = async (truncated) => {
		const active = recorder
		if (!active || !recording) return null
		recording = false
		recorder = null
		// 注意：不能先清空 chunks —— 最后一次 ondataavailable 会在 stop() 时才到达。
		const capturedChunks = chunks
		try {
			await stopRecorder(active)
		} catch (error) {
			console.error('[ru-shi-wo-wen] stop recorder failed', error)
			if (chunks === capturedChunks) chunks = []
			return null
		}
		if (chunks === capturedChunks) chunks = []
		if (disposed || state.phase === 'off') return null
		const BlobCtor = env.Blob ?? globalThis.Blob
		const blob = new BlobCtor(capturedChunks, { type: active.mimeType || 'audio/webm' })
		if (blob.size === 0) return null
		syncVadConfig()
		const maxSeconds = Math.max(1, Math.min(effectiveMaxSeconds(), getSettings().maxUtteranceMs / 1000))
		const ctx = audioCtx
		if (!ctx) return null
		const arrayBuffer = await blob.arrayBuffer()
		if (disposed || state.phase === 'off') return null
		const decoded = await ctx.decodeAudioData(arrayBuffer)
		if (disposed || state.phase === 'off') return null
		const resampled = await resampleTo16kMono(decoded, ctx, maxSeconds)
		if (disposed || state.phase === 'off') return null
		const wave = encodeWave(resampled, TARGET_SAMPLE_RATE)
		const durationMs = Math.round((resampled.length / TARGET_SAMPLE_RATE) * 1000)
		let prosody = null
		if (getSettings().prosodyEnabled !== false) {
			try {
				prosody = analyzePitch(resampled, TARGET_SAMPLE_RATE)
			} catch (error) {
				// 音高分析失败不能影响识别主流程
				console.warn('[ru-shi-wo-wen] pitch analysis failed', error)
			}
		}
		void truncated
		return { wave, durationMs, prosody }
	}

	const transcribeAndEmit = async (recordingResult) => {
		if (disposed || state.phase === 'off') return
		if (!recordingResult) {
			vad.reset()
			suspended = false
			setState({ phase: 'listening', error: null })
			return
		}
		suspended = true
		setState({ phase: 'transcribing', error: null })
		const settings = getSettings()
		transcribeAbort = new AbortController()
		try {
			const base64 = bytesToBase64(recordingResult.wave)
			const result = await bridge.transcribe(base64, { language: settings.language, signal: transcribeAbort.signal })
			if (disposed || state.phase === 'off') return
			const text = (result?.text ?? '').trim()
			if (text === '') {
				notice('info', '没听清，再说一次吧')
			} else {
				options.onUtterance?.({ text, durationMs: recordingResult.durationMs, heardAt: now(), prosody: recordingResult.prosody ?? null })
			}
		} catch (error) {
			if (disposed || state.phase === 'off') return
			if (error?.name === 'AbortError') return
			notice('error', error instanceof Error ? error.message : String(error))
		} finally {
			transcribeAbort = null
			if (!disposed && state.phase !== 'off') {
				vad.reset()
				suspended = false
				setState({ phase: 'listening', error: null })
			}
		}
	}

	const tick = () => {
		if (!analyser || state.phase === 'off') return
		try {
			if (!samples || samples.length !== analyser.fftSize) samples = new Float32Array(analyser.fftSize)
			analyser.getFloatTimeDomainData(samples)
		} catch { return }
		const { db, rms } = frameLevel(samples)
		uiDb = uiDb <= -99 ? db : uiDb * 0.78 + db * 0.22
		try { options.onLevel?.(uiDb, rms) } catch { /* ignore */ }
		if (suspended) return
		syncVadConfig()
		const events = vad.push(db, now())
		for (const event of events) {
			if (event.type === 'speech-start') {
				const settings = getSettings()
				let stoppedSpeaking = false
				if (settings.bargeIn && tts && typeof tts.isSpeaking === 'function' && tts.isSpeaking()) {
					tts.stop('barge-in')
					stoppedSpeaking = true
					try { options.onBargeIn?.() } catch { /* ignore */ }
				}
				void stoppedSpeaking
				startRecording()
				setState({ phase: 'hearing', error: null })
			} else if (event.type === 'speech-end') {
				// 收句后立即暂停起音检测：录音收尾 / 解码 / 重采样期间用户又开口时，
				// 不能启动第二段录音，也不能污染第一段的 chunks。
				suspended = true
				setState({ phase: 'transcribing', error: null })
				const truncated = Boolean(event.truncated)
				void (async () => {
					let result = null
					try { result = await finishRecording(truncated) } catch (error) {
						console.error('[ru-shi-wo-wen] finishRecording failed', error)
						if (!disposed && state.phase !== 'off') notice('error', '这段录音处理失败，请再说一次')
					}
					await transcribeAndEmit(result)
				})()
			} else if (event.type === 'speech-discard') {
				void discardRecording()
				if (!disposed) setState({ phase: 'listening', error: null })
			}
		}
	}

	/**
	 * 开始聆听。失败时抛 ListenerError（UI 捕获并展示原因）。
	 */
	async function start() {
		if (state.phase !== 'off' && state.phase !== 'error') return
		disposed = false
		const prep = bridge?.preparation?.()
		if (!prep || !prep.usable) {
			const message = prep ? (prep.kind === 'busy' ? prep.label : `${prep.label}：${prep.detail}`) : '语音识别服务不可用'
			setState({ phase: 'error', error: message })
			throw new ListenerError(prep?.kind ?? 'not-ready', message)
		}
		setState({ phase: 'requesting', error: null })
		const getMedia = env.getUserMedia ?? (() => {
			const devices = globalThis.navigator?.mediaDevices
			if (!devices || typeof devices.getUserMedia !== 'function') throw new Error('当前页面无法访问麦克风（需要 localhost 或 HTTPS）')
			return devices.getUserMedia({
				audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 },
				video: false,
			})
		})
		try {
			stream = await getMedia()
		} catch (error) {
			const message = micErrorMessage(error)
			setState({ phase: 'error', error: message })
			throw new ListenerError('mic', message)
		}
		if (disposed) { stopTracks(); setState({ phase: 'off', error: null }); return }
		try {
			const AudioCtor = env.AudioContext ?? globalThis.AudioContext ?? globalThis.webkitAudioContext
			if (!AudioCtor) throw new Error('当前浏览器不支持 Web Audio')
			audioCtx = new AudioCtor()
			if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') { try { await audioCtx.resume() } catch { /* ignore */ } }
			const source = audioCtx.createMediaStreamSource(stream)
			analyser = audioCtx.createAnalyser()
			analyser.fftSize = 1024
			analyser.smoothingTimeConstant = 0.2
			source.connect(analyser)
		} catch (error) {
			await teardownCapture()
			const message = error instanceof Error ? error.message : '音频初始化失败'
			setState({ phase: 'error', error: message })
			throw new ListenerError('audio', message)
		}
		const track = stream?.getAudioTracks?.()[0]
		if (track && typeof track.addEventListener === 'function') {
			trackEndedHandler = () => {
				if (state.phase === 'off' || disposed) return
				notice('warn', '麦克风已断开，聆听已停止')
				// 先完整停掉采集，再落「麦克风已断开」；否则 stop() 末尾的 off 会覆盖错误状态。
				void stop().then(() => {
					if (state.phase === 'off') setState({ phase: 'error', error: '麦克风已断开' })
				})
			}
			track.addEventListener('ended', trackEndedHandler)
		}
		vad = new VadMachine()
		syncVadConfig()
		uiDb = -100
		suspended = false
		recording = false
		recorder = null
		chunks = []
		setState({ phase: 'listening', error: null })
		timer = setIntervalFn(tick, TICK_MS)
	}

	function stopTracks() {
		try { stream?.getTracks?.().forEach((track) => track.stop()) } catch { /* ignore */ }
		stream = null
	}

	async function teardownCapture() {
		if (timer != null) { clearIntervalFn(timer); timer = null }
		try { transcribeAbort?.abort() } catch { /* ignore */ }
		transcribeAbort = null
		// 无论当前处于「正在录音 / 已收句等待 stop」哪一步，都要把还在活动的 MediaRecorder 停掉。
		const activeRecorder = recorder
		recording = false
		recorder = null
		chunks = []
		if (activeRecorder) {
			try { await stopRecorder(activeRecorder) } catch { /* ignore */ }
		}
		const ctx = audioCtx
		audioCtx = null
		analyser = null
		samples = null
		stopTracks()
		try { if (ctx && ctx.state !== 'closed') await ctx.close() } catch { /* ignore */ }
	}

	/** 停止聆听并释放麦克风。 */
	async function stop() {
		disposed = true
		suspended = true
		await teardownCapture()
		uiDb = -100
		try { options.onLevel?.(-100, 0) } catch { /* ignore */ }
		setState({ phase: 'off', error: null })
	}

	return {
		start,
		stop,
		getState: () => state,
		isActive: () => state.phase !== 'off' && state.phase !== 'error',
		/** 设置变更后立即让 VAD 生效（不重启采集）。 */
		refreshSettings: () => { if (state.phase !== 'off') syncVadConfig() },
	}
}