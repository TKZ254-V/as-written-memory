/**
 * 说：浏览器本地语音合成（window.speechSynthesis）。
 *
 * 只用系统本地音色（voice.localService === true），不请求任何网络服务；
 * 音色、语速、音调、音量均可调并持久化。长文本按句切段排队朗读，
 * 默认按句型和句子位置为每句话单独调节 pitch（逐句自适应音调），
 * 支持随时停止（打断）、试听与列表刷新。
 * @module
 */

import { normalizeSettings } from './settings.js'
import { chunkForSpeech, toSpeechText } from './speech-text.js'

/** 自动优先的中文音色名关键字（各系统常见本地中文音色的友好顺序）。 */
const PREFERRED_NAMES = ['Xiaoxiao', 'Xiaoyi', 'Yunxi', 'Yunyang', 'Huihui', 'Yaoyao', 'Kangkang', 'Tingting', 'Meijia', 'Sinji', 'Ting-Ting']

/**
 * 判断音色是否为本地音色。
 * @param {any} voice
 */
export function isLocalVoice(voice) {
	return Boolean(voice) && voice.localService === true
}

/**
 * 判断音色是否中文（普通话 / 粤语 / 台湾国语）。
 * @param {any} voice
 */
export function isChineseVoice(voice) {
	if (!voice || typeof voice.lang !== 'string') return false
	return /^(zh|cmn)([-_]|$)/i.test(voice.lang)
}

/**
 * 按设置过滤可用音色：默认只保留本地音色，保证离线可用。
 * @param {any[]} voices
 * @param {{ showCloudVoices?: boolean }} [settings]
 */
export function filterVoices(voices, settings = {}) {
	const list = Array.isArray(voices) ? voices.filter(Boolean) : []
	const local = list.filter(isLocalVoice)
	return settings.showCloudVoices ? list : local
}

/**
 * 从候选音色里选一个：优先用户指定（voiceURI），否则自动挑本地中文音色。
 * @param {any[]} voices 已按设置过滤过的音色
 * @param {string} voiceURI
 */
export function pickVoice(voices, voiceURI) {
	const list = Array.isArray(voices) ? voices : []
	if (voiceURI) {
		const hit = list.find((voice) => voice.voiceURI === voiceURI)
		if (hit) return hit
	}
	const chinese = list.filter(isChineseVoice)
	const pool = chinese.length > 0 ? chinese : list
	if (pool.length === 0) return undefined
	const mainland = pool.filter((voice) => /^zh[-_]CN/i.test(String(voice.lang || '')) || /^cmn/i.test(String(voice.lang || '')))
	const preferred = mainland.length > 0 ? mainland : pool
	for (const keyword of PREFERRED_NAMES) {
		const hit = preferred.find((voice) => String(voice.name || '').toLowerCase().includes(keyword.toLowerCase()))
		if (hit) return hit
	}
	return preferred.find((voice) => voice.default) ?? preferred[0]
}

/**
 * 供 UI 展示的音色摘要。
 * @param {any} voice
 */
export function describeVoice(voice) {
	if (!voice) return ''
	const lang = String(voice.lang || '').replace('_', '-')
	return lang ? `${voice.name} · ${lang}` : String(voice.name || '')
}

const SAMPLE_TEXT = '你好，我是你的智能体。现在用这个音色和你说话，听起来怎么样？'

function clampPitch(value) {
	if (!Number.isFinite(value)) return 1
	return Math.round(Math.min(2, Math.max(0, value)) * 1000) / 1000
}

/**
 * 判断一句话的语气类型，用于逐句音调规划。
 * @param {string} text
 * @returns {'question'|'exclamation'|'ellipsis'|'statement'}
 */
export function classifySentencePitch(text) {
	const trimmed = String(text ?? '').trim().replace(/[”’」』）)\]】]+$/u, '')
	if (/[?？]$/.test(trimmed)) return 'question'
	if (/[!！]$/.test(trimmed)) return 'exclamation'
	if (/(…|\.{3})$/.test(trimmed)) return 'ellipsis'
	return 'statement'
}

/**
 * 说：为每一句规划独立的 pitch。
 *
 * 以 settings.pitch 为基准，按句型和位置叠加偏移，再乘以「音调起伏」（pitchRange）：
 * - 疑问句更高（+0.12），感叹句更亮（+0.16），省略句略低（-0.08）；
 * - 陈述句随篇幅轻微下降（+0.04 → -0.04），连续同类型句子交替微调，避免机械平直；
 * - autoPitch 关闭或 pitchRange 为 0 时，所有句子使用基准 pitch。
 *
 * @param {string[]} chunks 按句切好的朗读片段
 * @param {{ pitch?: number, autoPitch?: boolean, pitchRange?: number }} [settings]
 * @returns {number[]} 与 chunks 等长的 pitch 数组（每个值夹在 0–2）
 */
export function planSentencePitches(chunks, settings = {}) {
	const list = Array.isArray(chunks) ? chunks : []
	const base = Number.isFinite(settings.pitch) ? settings.pitch : 1
	const range = Number.isFinite(settings.pitchRange) ? Math.max(0, Math.min(2, settings.pitchRange)) : 1
	const autoPitch = settings.autoPitch !== false
	if (!autoPitch || range === 0 || list.length === 0) return list.map(() => clampPitch(base))
	const types = list.map(classifySentencePitch)
	return list.map((_chunk, index) => {
		const type = types[index]
		const position = list.length > 1 ? index / (list.length - 1) : 0.5
		let offset = 0
		if (type === 'question') offset = 0.12
		else if (type === 'exclamation') offset = 0.16
		else if (type === 'ellipsis') offset = -0.08
		else offset = 0.04 - 0.08 * position
		if (index > 0 && types[index - 1] === type) offset += index % 2 === 1 ? 0.035 : -0.035
		return clampPitch(base + offset * range)
	})
}

/**
 * @param {{
 *   getSettings?: () => ReturnType<typeof normalizeSettings> | Record<string, any>,
 *   env?: {
 *     getSynth?: () => any,
 *     getUtterance?: () => any,
 *     getVoices?: () => any[],
 *     setTimeout?: (fn: () => void, ms: number) => any,
 *     clearTimeout?: (handle: any) => void,
 *   },
 *   onChange?: (state: { phase: 'idle'|'speaking', messageId: string | null, sampling: boolean, error: string | null, voiceName: string | null, chunkCount: number }) => void,
 * }} [options]
 */
export function createTts(options = {}) {
	const getSettings = options.getSettings ?? (() => normalizeSettings({}))
	const env = options.env ?? {}
	const getSynth = env.getSynth ?? (() => (typeof window !== 'undefined' ? window.speechSynthesis : undefined))
	const getUtterance = env.getUtterance ?? (() => globalThis.SpeechSynthesisUtterance)
	const getVoices = env.getVoices ?? (() => {
		const synth = getSynth()
		try { return synth && typeof synth.getVoices === 'function' ? synth.getVoices() : [] } catch { return [] }
	})
	const setTimer = env.setTimeout ?? ((fn, ms) => setTimeout(fn, ms))
	const clearTimer = env.clearTimeout ?? ((handle) => clearTimeout(handle))

	let state = { phase: 'idle', messageId: null, sampling: false, error: null, voiceName: null, chunkCount: 0 }
	let currentRun = null
	let runSeq = 0

	const setState = (next) => {
		state = next
		try { options.onChange?.(state) } catch (error) { console.error('[ru-shi-wo-wen] tts onChange', error) }
	}

	/** 当前可选音色（已按设置过滤）。 */
	function availableVoices() {
		return filterVoices(getVoices(), getSettings())
	}

	/** 当前选中的音色（考虑设置与自动挑选）。 */
	function currentVoice(voices = availableVoices()) {
		const s = getSettings()
		return pickVoice(voices, s.voiceURI)
	}

	function finish(run, error = null) {
		if (currentRun !== run) return
		if (run.timer != null) { clearTimer(run.timer); run.timer = null }
		currentRun = null
		setState({ phase: 'idle', messageId: null, sampling: false, error, voiceName: run.voiceName, chunkCount: 0 })
	}

	/**
	 * 朗读一段文本。新调用会自动停掉上一次未读完的内容。
	 * @param {{ text: string, messageId?: string | null, sample?: boolean }} request
	 * @returns {{ ok: boolean, reason?: string, voiceName?: string, chunkCount?: number }}
	 */
	function speak(request) {
		const text = typeof request?.text === 'string' ? request.text : ''
		const clean = toSpeechText(text)
		const settings = getSettings()
		const chunks = chunkForSpeech(clean, 160, { perSentence: true })
		const pitches = planSentencePitches(chunks, settings)
		stop('replaced')
		if (chunks.length === 0) {
			setState({ ...state, phase: 'idle', messageId: null, sampling: false, error: null })
			return { ok: false, reason: 'empty' }
		}
		const synth = getSynth()
		const Utterance = getUtterance()
		if (!synth || typeof synth.speak !== 'function' || typeof Utterance !== 'function') {
			const error = '当前浏览器不支持语音合成（speechSynthesis），无法朗读'
			setState({ phase: 'idle', messageId: null, sampling: false, error, voiceName: null, chunkCount: 0 })
			return { ok: false, reason: error }
		}
		const voices = availableVoices()
		if (voices.length === 0) {
			const error = settings.showCloudVoices
				? '当前环境没有可用的语音合成音色'
				: '当前系统没有可用的本地音色。请在操作系统里安装语音（Windows：设置-时间和语言-语音；macOS：系统设置-辅助功能-朗读内容），或勾选「列出云端音色」（需要联网）'
			setState({ phase: 'idle', messageId: null, sampling: false, error, voiceName: null, chunkCount: 0 })
			return { ok: false, reason: error }
		}
		const voice = currentVoice(voices)
		const run = {
			id: ++runSeq,
			messageId: request.messageId ?? null,
			sampling: Boolean(request.sample),
			cancelled: false,
			settled: 0,
			total: chunks.length,
			timer: null,
			voiceName: voice ? describeVoice(voice) : null,
		}
		currentRun = run
		setState({ phase: 'speaking', messageId: run.messageId, sampling: run.sampling, error: null, voiceName: run.voiceName, chunkCount: chunks.length })

		// 保险丝：个别浏览器（Chrome）偶发 onend 不回调，按估算时长兜底收尾。
		const estimatedMs = Math.max(5000, Math.round((clean.length * 280) / Math.max(0.5, settings.rate)) + 4000)
		run.timer = setTimer(() => { finish(run) }, estimatedMs)

		const finishChunk = () => {
			if (currentRun !== run || run.cancelled) return
			run.settled += 1
			if (run.settled >= run.total) finish(run)
		}
		try {
			if (typeof synth.cancel === 'function') synth.cancel()
			if (typeof synth.resume === 'function') synth.resume()
			for (let index = 0; index < chunks.length; index++) {
				const chunk = chunks[index]
				const utterance = new Utterance(chunk)
				utterance.lang = voice?.lang || 'zh-CN'
				if (voice) utterance.voice = voice
				else if (voice === undefined) utterance.lang = 'zh-CN'
				utterance.rate = settings.rate
				utterance.pitch = pitches[index]
				utterance.volume = settings.volume
				const chunkIndexSeed = run.settled
				utterance.onend = () => { void chunkIndexSeed; finishChunk() }
				utterance.onerror = (event) => {
					if (currentRun !== run || run.cancelled) return
					const reason = event?.error || 'speech-error'
					if (reason === 'interrupted' || reason === 'canceled') return
					finish(run, `朗读失败（${reason}）`)
				}
				synth.speak(utterance)
			}
		} catch (error) {
			finish(run, error instanceof Error ? error.message : String(error))
			return { ok: false, reason: error instanceof Error ? error.message : String(error) }
		}
		return { ok: true, voiceName: run.voiceName, chunkCount: chunks.length }
	}

	/**
	 * 停止当前朗读。
	 * @param {string} [reason]
	 */
	function stop(reason = 'user') {
		const run = currentRun
		if (run == null) {
			const synth = getSynth()
			try { if (synth && typeof synth.cancel === 'function') synth.cancel() } catch { /* ignore */ }
			return
		}
		run.cancelled = true
		currentRun = null
		if (run.timer != null) { clearTimer(run.timer); run.timer = null }
		const synth = getSynth()
		try { if (synth && typeof synth.cancel === 'function') synth.cancel() } catch { /* ignore */ }
		setState({ phase: 'idle', messageId: null, sampling: false, error: null, voiceName: run.voiceName, chunkCount: 0 })
		void reason
	}

	/** 试听当前音色。 */
	function sample() {
		if (state.phase === 'speaking' && state.sampling) {
			stop('sample-stop')
			return { ok: true, stopped: true }
		}
		return speak({ text: SAMPLE_TEXT, messageId: '__sample__', sample: true })
	}

	return {
		speak,
		stop,
		sample,
		availableVoices,
		currentVoice: () => currentVoice(),
		currentVoiceName: () => { const v = currentVoice(); return v ? describeVoice(v) : '' },
		getState: () => state,
		isSpeaking: () => state.phase === 'speaking',
	}
}