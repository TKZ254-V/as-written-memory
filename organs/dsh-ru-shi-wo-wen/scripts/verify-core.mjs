#!/usr/bin/env node
/**
 * 《如是我闻》核心逻辑自测（纯 Node，不依赖 DSH 宿主 / 浏览器）。
 * 覆盖：设置规范化与持久化、Markdown 朗读清洗与分句、WAV 编码、
 * VAD 状态机、本地音色筛选与朗读（speechSynthesis 假对象）、
 * speech remote 桥（强制本地 provider / 错误映射 / 准备状态）、
 * 会话快照提取与自动送话决策、runtime 送话与自动朗读联动、
 * 音高分析（听）与逐句音调规划（说）、
 * listener 端到端（假麦克风 + 假录音器 + 假识别 + 音高分析）。
 */
import assert from 'node:assert/strict'
import { createSettingsStore, normalizeSettings, DEFAULT_SETTINGS, SETTINGS_KEY, LEGACY_SETTINGS_KEY } from '../client/src/settings.js'
import { toSpeechText, chunkForSpeech } from '../client/src/speech-text.js'
import { encodeWave, bytesToBase64, waveDurationMs } from '../client/src/wav.js'
import { VadMachine, frameLevel } from '../client/src/vad.js'
import { createTts, filterVoices, pickVoice, describeVoice, isLocalVoice, classifySentencePitch, planSentencePitches } from '../client/src/tts.js'
import { analyzePitch, describeProsody, withProsodyNote, contourPolyline } from '../client/src/pitch.js'
import {
	pickLocalProvider, describePreparation, describeTranscribeError, createSpeechBridge,
} from '../client/src/stt.js'
import {
	blocksToText, latestAssistantReply, findAssistantText, decideHeardAction, joinDraft, shortenText, replyKey,
} from '../client/src/session.js'
import { createRuntime } from '../client/src/runtime.js'
import { createListener } from '../client/src/listener.js'
import {
	PERCEPTION_SCHEMA, PERCEPTION_INBOX_LIMIT, createObservation, normalizeObservation, createPerceptionInbox, decideObservationRoute,
} from '../client/src/perception.js'
import { COMPANION_NAMESPACE, normalizeRestState, unwrapRemoteResult } from '../client/src/companion.js'
import { initialOrganState, organStatusOf } from '../client/src/organ.js'

let passed = 0
const failures = []
async function test(name, fn) {
	try {
		await fn()
		passed += 1
		console.log(`  ✓ ${name}`)
	} catch (error) {
		failures.push({ name, error })
		console.error(`  ✗ ${name}\n    ${error?.stack ?? error}`)
	}
}
async function waitUntil(fn, timeout = 1000, label = 'condition') {
	const start = Date.now()
	for (;;) {
		if (await fn()) return true
		if (Date.now() - start > timeout) throw new Error(`等待超时：${label}`)
		await new Promise((resolve) => setTimeout(resolve, 5))
	}
}
function makeConversationStub(initialReason = '') {
	let snapshot = initialReason ? { reason: initialReason } : undefined
	const listeners = new Set()
	const blockStore = {
		getSnapshot: () => snapshot,
		subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
	}
	return {
		store: blockStore,
		conversation: { blocks: { storeFor: () => blockStore } },
		set(reason) {
			snapshot = reason ? { reason } : undefined
			for (const listener of [...listeners]) listener()
		},
		listenerCount: () => listeners.size,
	}
}
function makeCompanionStub(resting = false, extra = {}) {
	let value = {
		resting,
		mainSessionId: 's1',
		since: resting ? { date: '2026-12-25', time: '23:30' } : null,
		until: resting ? { date: '2026-12-26', time: '08:00' } : null,
		window: resting ? '23:30–08:00' : '',
		letters: [{ id: 'private', text: '不应被读取的留言正文' }],
		deliveredCount: 1,
		limits: { maxChars: 200, maxItems: 10 },
		...extra,
	}
	return {
		service: { restState: async () => ({ ok: true, value }) },
		setValue(next) { value = { ...value, ...next } },
		getValue: () => value,
	}
}

// ---------- 假环境 ----------
function makeToneSamples(durationSec, hzAt, sampleRate = 16000, amp = 0.5) {
	const count = Math.floor(durationSec * sampleRate)
	const out = new Float32Array(count)
	let phase = 0
	for (let i = 0; i < count; i++) {
		const hz = hzAt(i / sampleRate, durationSec)
		phase += (2 * Math.PI * hz) / sampleRate
		out[i] = amp * Math.sin(phase)
	}
	return out
}

function makeNoiseSamples(count, sampleRate = 16000) {
	let seed = 123456789
	const out = new Float32Array(count)
	for (let i = 0; i < count; i++) {
		seed = (seed * 1664525 + 1013904223) >>> 0
		out[i] = (seed / 0xffffffff - 0.5) * 0.5 * Math.sin(i / 97)
		void sampleRate
	}
	return out
}

function memoryStorage() {
	const map = new Map()
	return {
		getItem: (k) => (map.has(k) ? map.get(k) : null),
		setItem: (k, v) => { map.set(k, String(v)) },
		removeItem: (k) => { map.delete(k) },
		map,
	}
}

function makeVoices() {
	return [
		{ voiceURI: 'local-zh-1', name: 'Microsoft Xiaoxiao - Chinese (China)', lang: 'zh-CN', localService: true, default: true },
		{ voiceURI: 'local-zh-2', name: 'Microsoft Yunxi - Chinese (China)', lang: 'zh-CN', localService: true, default: false },
		{ voiceURI: 'local-en-1', name: 'Daniel', lang: 'en-GB', localService: true, default: false },
		{ voiceURI: 'cloud-zh-1', name: 'Google 普通话（中国大陆）', lang: 'zh-CN', localService: false, default: false },
	]
}

function makeTtsEnv(voices = makeVoices()) {
	const uttered = []
	const synth = {
		cancelled: 0,
		spoken: uttered,
		getVoices: () => voices,
		speak(u) { uttered.push(u) },
		cancel() { this.cancelled += 1 },
		resume() {},
		addEventListener() {},
		removeEventListener() {},
	}
	class FakeUtterance {
		constructor(text) { this.text = text }
	}
	let nextTimer = 1
	const timers = new Map()
	const env = {
		getSynth: () => synth,
		getUtterance: () => FakeUtterance,
		getVoices: () => voices,
		setTimeout: (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id },
		clearTimeout: (id) => { timers.delete(id) },
	}
	return { env, synth, uttered, timers }
}

function makeCatalog(overrides = {}) {
	const provider = {
		id: 'sensevoice-local',
		name: 'SenseVoice（本地）',
		location: 'host-local',
		languages: ['auto', 'zh', 'en', 'yue', 'ja', 'ko'],
		preparation: { phase: 'ready' },
		...overrides.provider,
	}
	const cloud = {
		id: 'deepseek-asr', name: 'DeepSeek ASR', location: 'cloud', languages: ['auto', 'zh'],
		preparation: { phase: 'ready' },
	}
	return {
		providers: overrides.providers ?? [cloud, provider],
		selection: { mode: 'auto', providerId: 'deepseek-asr', language: 'auto' },
		maxAudioBytes: 10 * 1024 * 1024,
		maxDurationSeconds: 15,
	}
}

// ---------- 1. 设置 ----------
console.log('\n[1] settings')
await test('默认值符合约定：自动朗读开、自动发送开、打断开、只列本地音色', () => {
	const s = normalizeSettings({})
	assert.equal(s.speakEnabled, true)
	assert.equal(s.autoSend, true)
	assert.equal(s.bargeIn, true)
	assert.equal(s.showCloudVoices, false)
	assert.equal(s.language, 'auto')
	assert.equal(s.vadThresholdDb, -45)
	assert.equal(s.silenceMs, 900)
	assert.equal(s.autoPitch, true)
	assert.equal(s.pitchRange, 1)
	assert.equal(s.prosodyEnabled, true)
	assert.equal(s.prosodyToMessage, true)
	assert.equal(s.restHeardPolicy, 'hold')
})

await test('越界与非法字段被收敛', () => {
	const s = normalizeSettings({ rate: 9, pitch: -3, volume: 5, vadThresholdDb: 0, silenceMs: 1, language: 'fr', voiceURI: 42 })
	assert.equal(s.rate, 2)
	assert.equal(s.pitch, 0)
	assert.equal(s.volume, 1)
	assert.equal(s.vadThresholdDb, -20)
	assert.equal(s.silenceMs, 300)
	assert.equal(s.language, 'auto')
	assert.equal(s.voiceURI, '')
	const s2 = normalizeSettings({ autoPitch: 'yes', pitchRange: 9, prosodyEnabled: 0, prosodyToMessage: null })
	assert.equal(s2.autoPitch, true, '非布尔值回落到默认 true')
	assert.equal(s2.pitchRange, 2)
	assert.equal(s2.prosodyEnabled, true)
	assert.equal(s2.prosodyToMessage, true)
	assert.equal(s2.restHeardPolicy, 'hold', '未知休息策略回落到 hold')
	assert.equal(normalizeSettings({ restHeardPolicy: 'discard' }).restHeardPolicy, 'discard')
	assert.equal(normalizeSettings({ restHeardPolicy: 'drop' }).restHeardPolicy, 'hold')
})

await test('旧版设置键自动迁移到新键：保留音色/语速等偏好，不覆盖已有新键', () => {
	const storage = memoryStorage()
	storage.setItem(LEGACY_SETTINGS_KEY, JSON.stringify({ voiceURI: 'local-zh-2', rate: 1.3, pitch: 0.8, customOldField: 1 }))
	const store = createSettingsStore({ storage })
	assert.equal(store.get().voiceURI, 'local-zh-2')
	assert.equal(store.get().rate, 1.3)
	assert.equal(store.get().pitch, 0.8)
	assert.equal(store.get().autoPitch, true)
	assert.equal(store.get().prosodyEnabled, true)
	assert.ok(storage.getItem(SETTINGS_KEY), '首次读取后应写入新键')
	assert.equal('customOldField' in JSON.parse(storage.getItem(SETTINGS_KEY)), false)
	// 已有新键时以新键为准
	storage.setItem(SETTINGS_KEY, JSON.stringify({ voiceURI: 'local-zh-1', rate: 0.9 }))
	const again = createSettingsStore({ storage })
	assert.equal(again.get().voiceURI, 'local-zh-1')
	assert.equal(again.get().rate, 0.9)
})

await test('patch 持久化到 localStorage 并可重新读取', () => {
	const storage = memoryStorage()
	const store = createSettingsStore({ storage })
	let events = 0
	store.subscribe(() => { events += 1 })
	store.patch({ voiceURI: 'local-zh-2', rate: 1.25, pitch: 0.9 })
	assert.equal(events, 1)
	const again = createSettingsStore({ storage })
	assert.equal(again.get().voiceURI, 'local-zh-2')
	assert.equal(again.get().rate, 1.25)
	assert.equal(again.get().pitch, 0.9)
	again.patch({ rate: 1.25 })
	assert.equal(store.get().rate, 1.25)
	store.reset()
	assert.deepEqual(store.get(), DEFAULT_SETTINGS)
})

// ---------- 2. 朗读文本 ----------
console.log('\n[2] speech-text')
await test('Markdown 清洗：代码块跳过、链接留标题、标题/列表/引用/强调/表格去掉标记', () => {
	const md = [
		'# 标题一',
		'> 引用的话',
		'- **加粗** 和 *斜体* 以及 ~~删除~~',
		'1. 第一步 [文档](https://example.com/a(b))',
		'![图](https://x/y.png)',
		'```js',
		'const a = 1',
		'```',
		'行内 `code` 保留',
		'| 列A | 列B |',
		'| --- | --- |',
		'| 甲 | 乙 |',
	].join('\n')
	const out = toSpeechText(md)
	assert.match(out, /标题一/)
	assert.match(out, /引用的话/)
	assert.match(out, /加粗 和 斜体 以及 删除/)
	assert.match(out, /第一步 文档/)
	assert.match(out, /^图$/m)
	assert.doesNotMatch(out, /const a = 1/)
	assert.doesNotMatch(out, /```/)
	assert.doesNotMatch(out, /\*\*/)
	assert.match(out, /行内 code 保留/)
	assert.match(out, /列A，列B/)
	assert.match(out, /甲，乙/)
})

await test('空输入与非字符串返回空串', () => {
	assert.equal(toSpeechText(''), '')
	assert.equal(toSpeechText(null), '')
	assert.equal(toSpeechText(undefined), '')
	assert.equal(toSpeechText('   \n\n  '), '')
})

await test('chunkForSpeech 按句切分且不超长', () => {
	const long = '第一句话。第二句话很长，'.repeat(3) + '结束！'
	const chunks = chunkForSpeech(long, 20)
	assert.ok(chunks.length > 1)
	for (const chunk of chunks) assert.ok(chunk.length <= 20, `chunk too long: ${chunk.length}`)
	assert.equal(chunks.join(''), long.replace(/\s+/g, ''))
})

await test('超长单句在逗号处或按长度切分', () => {
	const sentence = '这是一个没有句号的很长的句子，' + '里面有很多内容'.repeat(30)
	const chunks = chunkForSpeech(sentence, 60)
	assert.ok(chunks.length >= 4)
	for (const chunk of chunks) assert.ok(chunk.length <= 60)
	assert.equal(chunks.join('').replace(/\s+/g, ''), sentence.replace(/\s+/g, ''))
})

await test('chunkForSpeech(perSentence)：每个短句单独成段，长句仍按长度切分', () => {
	const text = '第一句。' + '这是一个很长很长的句子，'.repeat(6) + '最后一句！'
	const chunks = chunkForSpeech(text, 20, { perSentence: true })
	assert.ok(chunks.length >= 6)
	assert.equal(chunks[0], '第一句。')
	assert.ok(chunks.at(-1).endsWith('最后一句！'))
	for (const chunk of chunks) assert.ok(chunk.length <= 20)
})

// ---------- 2.5 音高分析（听） ----------
console.log('\n[2.5] pitch / prosody')
await test('analyzePitch：识别升调 / 降调 / 平调 / 起伏，并给出音高范围与轮廓', () => {
	const rising = analyzePitch(makeToneSamples(1.5, (t, d) => 140 + (260 - 140) * (t / d)), 16000)
	assert.ok(rising)
	assert.equal(rising.trend, 'rising')
	assert.ok(rising.endHz > rising.startHz + 50)
	assert.ok(rising.rangeSt > 5)
	assert.ok(rising.contour.length === 16)
	assert.ok(rising.contour[0] < rising.contour.at(-1))
	assert.equal(rising.voicedRatio, 1)

	const falling = analyzePitch(makeToneSamples(1.5, (t, d) => 260 - (260 - 140) * (t / d)), 16000)
	assert.ok(falling)
	assert.equal(falling.trend, 'falling')
	assert.ok(falling.endHz < falling.startHz - 50)

	const flat = analyzePitch(makeToneSamples(1.5, () => 180), 16000)
	assert.ok(flat)
	assert.equal(flat.trend, 'flat')
	assert.ok(Math.abs(flat.f0Median - 180) < 3)
	assert.ok(flat.rangeSt < 1)

	const wave = analyzePitch(makeToneSamples(2.0, (t) => 190 + 45 * Math.sin(2 * Math.PI * t * 1.2)), 16000)
	assert.ok(wave)
	assert.equal(wave.trend, 'wave')
	assert.ok(wave.rangeSt > 4)
})

await test('analyzePitch：静音、直流与噪声返回 null（不阻塞识别）', () => {
	assert.equal(analyzePitch(new Float32Array(16000), 16000), null)
	assert.equal(analyzePitch(new Float32Array(16000).fill(0.01), 16000), null)
	assert.equal(analyzePitch(makeNoiseSamples(16000), 16000), null)
	assert.equal(analyzePitch(new Float32Array(100), 16000), null)
	assert.equal(analyzePitch(null, 16000), null)
})

await test('describeProsody / withProsodyNote：界面摘要与给智能体的语调附注', () => {
	const rising = analyzePitch(makeToneSamples(1.5, (t, d) => 150 + 100 * (t / d)), 16000)
	const info = describeProsody(rising)
	assert.match(info.label, /音高上扬/)
	assert.match(info.summary, /音高上扬/)
	assert.match(info.summary, /Hz/)
	assert.match(info.summary, /半音/)
	assert.match(info.note, /语调：音高上扬/)
	assert.equal(withProsodyNote('今天天气怎么样？', rising), `今天天气怎么样？ ${info.note}`)
	assert.equal(withProsodyNote('   ', rising), '')
	assert.deepEqual(describeProsody(null), { label: '', tail: '', summary: '', note: '' })
	assert.equal(withProsodyNote('没有语调', null), '没有语调')
	const points = contourPolyline(rising.contour, 96, 18, 2)
	assert.equal(points.split(' ').length, 16)
	for (const pair of points.split(' ')) {
		const [x, y] = pair.split(',').map(Number)
		assert.ok(x >= 0 && x <= 96 && y >= 0 && y <= 18)
	}
})

// ---------- 3. WAV ----------
console.log('\n[3] wav')
await test('encodeWave 写出规范头与 PCM16 采样', () => {
	const samples = new Float32Array([0, 0.5, -0.5, 1, -1])
	const bytes = encodeWave(samples, 16000)
	assert.equal(bytes.length, 44 + samples.length * 2)
	const text = (at, len) => String.fromCharCode(...bytes.subarray(at, at + len))
	assert.equal(text(0, 4), 'RIFF')
	assert.equal(text(8, 4), 'WAVE')
	assert.equal(text(12, 4), 'fmt ')
	assert.equal(text(36, 4), 'data')
	const view = new DataView(bytes.buffer)
	assert.equal(view.getUint32(24, true), 16000)
	assert.equal(view.getUint16(22, true), 1)
	assert.equal(view.getUint16(34, true), 16)
	assert.equal(view.getUint32(40, true), samples.length * 2)
	assert.equal(view.getInt16(44, true), 0)
	assert.equal(view.getInt16(46, true), Math.round(0.5 * 32767))
	assert.equal(view.getInt16(48, true), Math.round(-0.5 * 32768))
	assert.equal(view.getInt16(50, true), 32767)
	assert.equal(view.getInt16(52, true), -32768)
})

await test('bytesToBase64 与 waveDurationMs', () => {
	const bytes = encodeWave(new Float32Array(16000), 16000)
	const b64 = bytesToBase64(bytes)
	assert.equal(typeof b64, 'string')
	assert.equal(Buffer.from(b64, 'base64').length, bytes.length)
	assert.equal(waveDurationMs(bytes), 1000)
	assert.equal(waveDurationMs(new Uint8Array(10)), 0)
})

// ---------- 4. VAD ----------
console.log('\n[4] vad')
await test('连续两帧超阈值才起音；静音达到时长后收句', () => {
	const vad = new VadMachine({ thresholdDb: -45, silenceMs: 300, minSpeechMs: 100, maxUtteranceMs: 5000 })
	let t = 0
	const push = (db) => { const e = vad.push(db, t); t += 50; return e }
	assert.deepEqual(push(-50), [])
	assert.deepEqual(push(-40), []) // 一帧不够
	let events = push(-40) // 第二帧 → speech-start
	assert.deepEqual(events.map((e) => e.type), ['speech-start'])
	assert.deepEqual(push(-15), [])
	const endEvents = []
	for (let i = 0; i < 8; i++) endEvents.push(...push(-70))
	const end = endEvents.find((e) => e.type === 'speech-end')
	assert.ok(end, '应当收句')
	assert.ok(end.durationMs >= 100)
	assert.ok(end.peakDb >= -15)
	assert.equal(vad.inSpeech, false)
})

await test('过短片段按噪声丢弃', () => {
	const vad = new VadMachine({ thresholdDb: -45, silenceMs: 200, minSpeechMs: 400, maxUtteranceMs: 5000 })
	let t = 0
	const out = []
	for (const db of [-40, -40, -42, -70, -70, -70, -70, -70, -70]) { out.push(...vad.push(db, t)); t += 50 }
	assert.ok(out.some((e) => e.type === 'speech-start'))
	assert.ok(out.some((e) => e.type === 'speech-discard'))
	assert.ok(!out.some((e) => e.type === 'speech-end'))
})

await test('达到最长时长强制收句并带 truncated 标记', () => {
	const vad = new VadMachine({ thresholdDb: -45, silenceMs: 5000, minSpeechMs: 100, maxUtteranceMs: 300 })
	let t = 0
	const out = []
	for (let i = 0; i < 12; i++) { out.push(...vad.push(-20, t)); t += 50 }
	const end = out.find((e) => e.type === 'speech-end')
	assert.ok(end)
	assert.equal(end.truncated, true)
})

await test('frameLevel 计算 dBFS', () => {
	const silence = frameLevel(new Float32Array(64))
	assert.ok(silence.db <= -60)
	const loud = frameLevel(new Float32Array(64).fill(0.5))
	assert.ok(Math.abs(loud.db - 20 * Math.log10(0.5)) < 0.01)
})

// ---------- 5. TTS ----------
console.log('\n[5] tts')
await test('默认只保留本地音色；打开 showCloudVoices 才包含云端音色', () => {
	const voices = makeVoices()
	assert.equal(filterVoices(voices).length, 3)
	assert.ok(filterVoices(voices).every(isLocalVoice))
	assert.equal(filterVoices(voices, { showCloudVoices: true }).length, 4)
})

await test('pickVoice：按 voiceURI 命中，否则自动挑本地中文音色', () => {
	const voices = makeVoices()
	assert.equal(pickVoice(voices, 'local-zh-2').name.includes('Yunxi'), true)
	assert.equal(pickVoice(voices, 'not-exist').voiceURI, 'local-zh-1')
	assert.equal(pickVoice([voices[2]], '').voiceURI, 'local-en-1')
	assert.equal(describeVoice(voices[0]).includes('zh-CN'), true)
})

await test('speak：清洗 Markdown、按句切段、应用音色/语速/音调/音量，全部 onend 后回到 idle', () => {
	const { env, synth, uttered } = makeTtsEnv()
	const settings = normalizeSettings({ voiceURI: 'local-zh-2', rate: 1.3, pitch: 0.8, volume: 0.7 })
	const states = []
	const tts = createTts({ getSettings: () => settings, env, onChange: (s) => states.push(s.phase) })
	const text = '# 标题\n' + '这是一个比较长的句子用于切段测试。'.repeat(12) + '结束！'
	const result = tts.speak({ text })
	assert.equal(result.ok, true)
	assert.ok(result.chunkCount >= 2)
	assert.equal(uttered.length, result.chunkCount)
	assert.ok(uttered[0].text.startsWith('标题'))
	for (const u of uttered) assert.ok(u.text.length <= 160)
	assert.equal(uttered[0].voice.voiceURI, 'local-zh-2')
	assert.equal(uttered[0].rate, 1.3)
	// 默认开启逐句自适应音调：第一句是陈述句开头，pitch = 基准 0.8 + 0.04，而不是固定的 0.8
	assert.equal(uttered[0].pitch, 0.84)
	assert.equal(uttered.at(-1).pitch, 0.96, '最后一句是感叹句，音高高于基准')
	assert.equal(uttered[0].volume, 0.7)
	assert.equal(uttered[0].lang, 'zh-CN')
	assert.equal(tts.isSpeaking(), true)
	for (const u of uttered) u.onend()
	assert.equal(tts.isSpeaking(), false)
	assert.deepEqual(states, ['speaking', 'idle'])
})

await test('stop 取消朗读，后续 onend 不改变状态', () => {
	const { env, uttered, synth } = makeTtsEnv()
	const tts = createTts({ getSettings: () => normalizeSettings({}), env })
	tts.speak({ text: '第一句。第二句。' })
	tts.stop('user')
	assert.equal(tts.isSpeaking(), false)
	assert.ok(synth.cancelled >= 1)
	const before = tts.getState()
	for (const u of uttered) u.onend?.()
	assert.deepEqual(tts.getState(), before)
})

await test('没有本地音色时返回提示；允许云端音色后可朗读', () => {
	const cloudOnly = makeVoices().filter((v) => !v.localService)
	const { env, uttered } = makeTtsEnv(cloudOnly)
	const settings = normalizeSettings({})
	const tts = createTts({ getSettings: () => settings, env })
	const failed = tts.speak({ text: '你好' })
	assert.equal(failed.ok, false)
	assert.match(failed.reason, /没有可用的本地音色/)
	const settings2 = normalizeSettings({ showCloudVoices: true })
	const tts2 = createTts({ getSettings: () => settings2, env })
	const ok = tts2.speak({ text: '你好' })
	assert.equal(ok.ok, true)
	assert.equal(uttered.length, 1)
})

await test('空文本不朗读', () => {
	const { env, uttered } = makeTtsEnv()
	const tts = createTts({ getSettings: () => normalizeSettings({}), env })
	const result = tts.speak({ text: '   ```\ncode\n```  ' })
	assert.equal(result.ok, false)
	assert.equal(result.reason, 'empty')
	assert.equal(uttered.length, 0)
})

await test('classifySentencePitch / planSentencePitches：按句型与位置为每句话规划独立音高', () => {
	assert.equal(classifySentencePitch('今天天气怎么样？'), 'question')
	assert.equal(classifySentencePitch('太好了！'), 'exclamation')
	assert.equal(classifySentencePitch('然后呢……'), 'ellipsis')
	assert.equal(classifySentencePitch('好的。'), 'statement')
	assert.equal(classifySentencePitch('他说：“真的吗？”'), 'question')

	const chunks = ['你好。', '今天天气怎么样？', '太好了！', '然后呢……']
	const settings = normalizeSettings({ pitch: 1, autoPitch: true, pitchRange: 1 })
	const pitches = planSentencePitches(chunks, settings)
	assert.deepEqual(pitches, [1.04, 1.12, 1.16, 0.92])
	assert.ok(new Set(pitches).size > 1, '不同句子的音高不能完全相同')
	assert.ok(pitches[1] > pitches[0], '疑问句应高于陈述句')
	assert.ok(pitches[2] > pitches[0], '感叹句应高于陈述句')

	// 关闭逐句自适应或起伏为 0：全部复用基准 pitch
	assert.deepEqual(planSentencePitches(chunks, { ...settings, autoPitch: false }), [1, 1, 1, 1])
	assert.deepEqual(planSentencePitches(chunks, { ...settings, pitchRange: 0 }), [1, 1, 1, 1])
	// 起伏幅度放大偏移；越界时夹在 0–2
	const wide = planSentencePitches(chunks, { ...settings, pitchRange: 2 })
	assert.equal(wide[1], 1.24)
	assert.equal(wide[2], 1.32)
	assert.equal(planSentencePitches(['真的吗？'], { pitch: 2, autoPitch: true, pitchRange: 2 })[0], 2)
	assert.equal(planSentencePitches(['然后呢……'], { pitch: 0, autoPitch: true, pitchRange: 2 })[0], 0)
})

await test('speak 逐句设置 utterance.pitch：多句文本拆成独立 utterance，音高随句型变化', () => {
	const { env, uttered } = makeTtsEnv()
	const settings = normalizeSettings({ pitch: 1, autoPitch: true, pitchRange: 1 })
	const tts = createTts({ getSettings: () => settings, env })
	const result = tts.speak({ text: '第一句。第二句？第三句！第四句……' })
	assert.equal(result.ok, true)
	assert.equal(result.chunkCount, 4)
	assert.deepEqual(uttered.map((u) => u.text), ['第一句。', '第二句？', '第三句！', '第四句……'])
	assert.deepEqual(uttered.map((u) => u.pitch), [1.04, 1.12, 1.16, 0.92])
})

await test('sample 试听可再次点击停止（试听同样逐句调节音高）', () => {
	const { env, uttered } = makeTtsEnv()
	const tts = createTts({ getSettings: () => normalizeSettings({ pitch: 0.85 }), env })
	const first = tts.sample()
	assert.equal(first.ok, true)
	assert.equal(tts.getState().sampling, true)
	assert.equal(uttered.length, 2)
	assert.ok(new Set(uttered.map((u) => u.pitch)).size >= 2, '试听的两句话应有不同的音高（陈述 vs 疑问）')
	const second = tts.sample()
	assert.equal(second.stopped, true)
	assert.equal(tts.getState().phase, 'idle')
})

// ---------- 6. STT 桥 ----------
console.log('\n[6] speech bridge')
await test('pickLocalProvider 优先 sensevoice-local，只接受 host-local', () => {
	const cat = makeCatalog()
	assert.equal(pickLocalProvider(cat).id, 'sensevoice-local')
	assert.equal(pickLocalProvider({ providers: [{ id: 'x', location: 'cloud' }] }), undefined)
	assert.equal(pickLocalProvider({ providers: [{ id: 'other-local', location: 'host-local' }] }).id, 'other-local')
})

await test('describePreparation 覆盖未连接/无本地/未准备/下载进度/就绪/失败/取消', () => {
	assert.equal(describePreparation(undefined, false).kind, 'disconnected')
	assert.equal(describePreparation(undefined, true).kind, 'missing')
	const p = (preparation) => ({ id: 'sensevoice-local', location: 'host-local', languages: ['auto'], preparation })
	assert.equal(describePreparation(p({ phase: 'unprepared' })).kind, 'unprepared')
	assert.equal(describePreparation(p({ phase: 'ready' })).kind, 'ready')
	assert.equal(describePreparation(p({ phase: 'standby' })).usable, true)
	const downloading = describePreparation(p({ phase: 'downloading', completedBytes: 50, totalBytes: 200 }))
	assert.equal(downloading.kind, 'busy')
	assert.equal(downloading.percent, 25)
	assert.match(downloading.label, /25%/)
	assert.equal(describePreparation(p({ phase: 'failed', message: 'disk full' })).kind, 'failed')
	assert.match(describePreparation(p({ phase: 'failed', message: 'disk full' })).detail, /disk full/)
	assert.equal(describePreparation(p({ phase: 'cancelled' })).kind, 'unprepared')
	assert.equal(describePreparation(p({ phase: 'checking' })).kind, 'busy')
	assert.equal(describePreparation(p({ phase: 'unavailable', reason: 'sign-in-required' })).kind, 'unavailable')
})

await test('describeTranscribeError 给出可读中文', () => {
	assert.match(describeTranscribeError({ code: 'speech/invalid-audio', details: { reason: 'too-long' } }), /时长上限/)
	assert.match(describeTranscribeError({ code: 'speech/transcription-failed', details: { code: 'timeout' } }), /超时/)
	assert.match(describeTranscribeError({ code: 'speech/transcription-failed', details: { code: 'service-error' } }), /出错/)
	assert.match(describeTranscribeError({ code: 'speech/transcription-failed', details: { code: 'service-unavailable' } }), /不可用/)
	assert.match(describeTranscribeError({ code: 'boom', message: 'raw' }), /raw/)
})

await test('transcribe 显式带 providerId 强制本地（即使 catalog 选择是云端），并按支持语言传参', async () => {
	const calls = []
	let catalogResult = { ok: true, value: makeCatalog() }
	const ns = {
		catalog: async () => catalogResult,
		transcribe: async (request, signal) => { calls.push({ request, signal }); return { ok: true, value: { text: ' 你好世界 ' } } },
	}
	const bridge = createSpeechBridge({})
	bridge.attach({ $stream: undefined }, ns)
	await new Promise((r) => setTimeout(r, 0))
	const result = await bridge.transcribe('QUJD', { language: 'zh' })
	assert.equal(result.text, '你好世界')
	assert.equal(calls.length, 1)
	assert.equal(calls[0].request.providerId, 'sensevoice-local')
	assert.equal(calls[0].request.language, 'zh')
	assert.equal(calls[0].request.audioBase64, 'QUJD')
	const result2 = await bridge.transcribe('QUJD', { language: 'fr' })
	assert.equal(result2.text, '你好世界')
	assert.equal(calls[1].request.language, 'auto')
})

await test('未就绪 / 未连接时拒绝转写并给出原因', async () => {
	const bridge = createSpeechBridge({})
	await assert.rejects(() => bridge.transcribe('QUJD'), /未启用语音输入 Bundle/)
	const ns = { catalog: async () => ({ ok: true, value: makeCatalog({ provider: { preparation: { phase: 'unprepared' } } }) }) }
	bridge.attach({}, ns)
	await new Promise((r) => setTimeout(r, 0))
	await assert.rejects(() => bridge.transcribe('QUJD'), /尚未准备/)
	assert.equal(bridge.preparation().kind, 'unprepared')
})

await test('转写失败映射为 SpeechBridgeError 并带可读消息', async () => {
	const ns = {
		catalog: async () => ({ ok: true, value: makeCatalog() }),
		transcribe: async () => ({ ok: false, error: { code: 'speech/transcription-failed', details: { code: 'timeout' } } }),
	}
	const bridge = createSpeechBridge({})
	bridge.attach({}, ns)
	await new Promise((r) => setTimeout(r, 0))
	await assert.rejects(() => bridge.transcribe('QUJD'), /超时/)
})

await test('prepare 调用本地 provider 并刷新 catalog；进度通过 onChange 传出', async () => {
	const states = []
	const ns = {
		catalog: async () => ({ ok: true, value: makeCatalog({ provider: { preparation: { phase: 'unprepared' } } }) }),
		// 真实宿主生成的 client remote 会严格校验实参个数：prepare 必须传 2 个参数
		prepare: async (...args) => { prepared = args[0]; preparedArgCount = args.length; return { ok: true, value: undefined } },
	}
	let prepared = ''
	let preparedArgCount = 0
	const bridge = createSpeechBridge({ onChange: (s) => states.push(s) })
	bridge.attach({}, ns)
	await new Promise((r) => setTimeout(r, 0))
	assert.equal(bridge.preparation().kind, 'unprepared')
	await bridge.prepare()
	assert.equal(prepared, 'sensevoice-local')
	assert.equal(preparedArgCount, 2, 'prepare 必须显式传入第二个参数（undefined），否则宿主拒绝')
	assert.ok(states.length >= 2)
	await bridge.detach()
	assert.equal(bridge.getState().attached, false)
})

await test('follow 流可驱动 catalog 更新（含下载进度）', async () => {
	const handlers = {}
	let disposed = false
	const remote = {
		$stream: (opts) => {
			const handle = {
				async *[Symbol.asyncIterator]() {
					const catalog = makeCatalog({ provider: { preparation: { phase: 'downloading', completedBytes: 30, totalBytes: 100 } } })
					yield { value: catalog, accept() {} }
					return
				},
				dispose: async () => { disposed = true },
			}
			handlers.open = opts.open
			return handle
		},
	}
	const ns = {
		catalog: async () => ({ ok: true, value: makeCatalog() }),
		follow: () => ({ [Symbol.asyncIterator]: async function* () {} }),
	}
	const states = []
	const bridge = createSpeechBridge({ onChange: (s) => states.push(s) })
	bridge.attach(remote, ns)
	await new Promise((r) => setTimeout(r, 10))
	const last = states[states.length - 1]
	assert.equal(last.catalog.providers[1].preparation.phase, 'downloading')
	assert.equal(bridge.preparation().percent, 30)
	await bridge.detach()
	assert.equal(disposed, true)
})

await test('detach 期间未返回的 catalog 请求不会把 connected / catalog 写回状态', async () => {
	let releaseCatalog
	const gate = new Promise((resolve) => { releaseCatalog = resolve })
	const ns = {
		catalog: async () => { await gate; return { ok: true, value: makeCatalog() } },
	}
	const bridge = createSpeechBridge({})
	bridge.attach({}, ns)
	await bridge.detach()
	releaseCatalog()
	await new Promise((r) => setTimeout(r, 20))
	const state = bridge.getState()
	assert.equal(state.attached, false)
	assert.equal(state.connected, false, '卸载后迟到的 catalog 响应不能把 connected 改回 true')
	assert.equal(state.catalog, null)
})

// ---------- 7. 会话与送话决策 ----------
console.log('\n[7] session')
function chatNode(kind, data) { return { kind, data, target: 'chat' } }
function makeChatSnapshot() {
	const order = ['u1', 'a1', 'tt1', 'a2', 'tt2']
	const nodes = new Map()
	nodes.set('u1', chatNode('user', {}))
	nodes.set('a1', chatNode('assistant-step', { status: 'settled', blocks: [{ kind: 'text', text: '中间步骤' }], finalNode: { messageId: 'm-1', blocks: [{ kind: 'text', text: '中间步骤' }] } }))
	nodes.set('tt1', chatNode('turn-tail', { turn: 1, closing: { status: 'settled', blocks: [{ kind: 'text', text: '第一条最终回复' }], finalNode: { messageId: 'm-1' } } }))
	nodes.set('a2', chatNode('assistant-step', { status: 'settled', blocks: [{ kind: 'text', text: '最新回复第一段' }, { kind: 'reasoning', text: '思考不该读' }, { kind: 'text', text: '第二段' }], finalNode: { messageId: 'm-2' } }))
	nodes.set('tt2', chatNode('turn-tail', { turn: 2, closing: { status: 'settled', blocks: [{ kind: 'text', text: '最新回复第一段' }, { kind: 'reasoning', text: '思考不该读' }, { kind: 'text', text: '第二段' }], finalNode: { messageId: 'm-2' } } }))
	return { order, nodes }
}

await test('latestAssistantReply 取最后一轮 turn-tail.closing 的文本块，跳过 reasoning', () => {
	const reply = latestAssistantReply(makeChatSnapshot())
	assert.equal(reply.messageId, 'm-2')
	assert.equal(reply.text, '最新回复第一段\n第二段')
	assert.ok(!reply.text.includes('思考'))
})

await test('运行中的 assistant-step 与空 closing 不触发；无 turn-tail 时回退 assistant-step', () => {
	const snap = { order: ['tt'], nodes: new Map([['tt', chatNode('turn-tail', { closing: null })]]) }
	assert.equal(latestAssistantReply(snap), null)
	const fallback = {
		order: ['a'],
		nodes: new Map([['a', chatNode('assistant-step', { status: 'settled', blocks: [{ kind: 'text', text: '回退文本' }], finalNode: { messageId: 'm-x' } })]]),
	}
	assert.equal(latestAssistantReply(fallback).text, '回退文本')
	const running = {
		order: ['a'],
		nodes: new Map([['a', chatNode('assistant-step', { status: 'running', blocks: [{ kind: 'text', text: '还没完' }] })]]),
	}
	assert.equal(latestAssistantReply(running), null)
})

await test('findAssistantText 按 messageId 找文本', () => {
	const snap = makeChatSnapshot()
	assert.equal(findAssistantText(snap, 'm-1'), '第一条最终回复')
	assert.equal(findAssistantText(snap, 'm-2'), '最新回复第一段\n第二段')
	assert.equal(findAssistantText(snap, 'nope'), '')
})

await test('decideHeardAction：空/关闭自动发送/有草稿/发送中/空闲', () => {
	assert.equal(decideHeardAction({ text: '   ', autoSend: true }).action, 'none')
	assert.equal(decideHeardAction({ text: '你好', autoSend: false }).action, 'append')
	assert.equal(decideHeardAction({ text: '你好', autoSend: true, draft: '在写的草稿', phase: 'plain' }).action, 'append')
	assert.equal(decideHeardAction({ text: '你好', autoSend: true, draft: '在写的草稿', phase: 'plain' }).reason, 'draft-not-empty')
	assert.equal(decideHeardAction({ text: '你好', autoSend: true, draft: '', phase: 'sending' }).action, 'append')
	assert.equal(decideHeardAction({ text: '你好', autoSend: true, draft: '', phase: 'plain' }).action, 'send')
})

await test('joinDraft 不吞掉原草稿；shortenText 截断；replyKey 稳定', () => {
	assert.equal(joinDraft('', '你好'), '你好')
	assert.equal(joinDraft('原草稿', '你好'), '原草稿 你好')
	assert.equal(joinDraft('原草稿 ', '你好'), '原草稿 你好')
	assert.equal(joinDraft('只有草稿', ''), '只有草稿')
	assert.equal(shortenText('一二三四五六七八九十', 5).length, 5)
	assert.equal(replyKey({ messageId: 'm1', text: 'x' }), 'id:m1')
	assert.equal(replyKey({ messageId: null, text: 'abc' }), replyKey({ messageId: null, text: 'abc' }))
	assert.notEqual(replyKey({ text: 'abc' }), replyKey({ text: 'abd' }))
})

// ---------- 8. runtime 联动 ----------
console.log('\n[8] runtime')
await test('deliverText：空闲且草稿为空 → 写入并 submit（一次）', async () => {
	const storage = memoryStorage()
	const { env: ttsEnv } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage }, env: { ttsEnv } })
	const input = { draft: '', phase: 'plain' }
	let submits = 0
	const drafts = []
	runtime.registerSession({
		sessionId: 's1',
		inputActions: {
			setDraft: (text) => { drafts.push(text); input.draft = text },
			submit: () => { submits += 1 },
		},
		getInput: () => ({ ...input }),
	})
	const result = await runtime.deliverText('帮我看一下这个错误', { source: 'voice' })
	assert.equal(result.action, 'send')
	assert.equal(result.ok, true)
	assert.equal(drafts[0], '帮我看一下这个错误')
	assert.equal(submits, 1)
	assert.match(runtime.getState().notice.text, /已把听到的话送出/)
	await runtime.dispose()
})

await test('deliverText：已有草稿或发送中 → 只接草稿不发送；autoSend 关闭同理', async () => {
	const { env: ttsEnv } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv } })
	const input = { draft: '我的草稿', phase: 'plain' }
	let submits = 0
	runtime.registerSession({
		sessionId: 's1',
		inputActions: { setDraft: (text) => { input.draft = text }, submit: () => { submits += 1 } },
		getInput: () => ({ ...input }),
	})
	const r1 = await runtime.deliverText('听到的话')
	assert.equal(r1.action, 'append')
	assert.equal(input.draft, '我的草稿 听到的话')
	assert.equal(submits, 0)
	input.draft = ''
	input.phase = 'sending'
	const r2 = await runtime.deliverText('第二句')
	assert.equal(r2.action, 'append')
	assert.equal(submits, 0)
	input.draft = ''
	input.phase = 'plain'
	runtime.updateSettings({ autoSend: false })
	const r3 = await runtime.deliverText('第三句')
	assert.equal(r3.action, 'append')
	assert.equal(submits, 0)
	assert.equal(input.draft, '第三句')
	await runtime.dispose()
})

await test('deliverText：会话被 conversation.blocks 软锁（如《如我所书》休息段）时只放进输入框，不自动发送', async () => {
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env } })
	const input = { draft: '', phase: 'plain' }
	let submits = 0
	runtime.registerSession({
		sessionId: 's-rest',
		inputActions: { setDraft: (text) => { input.draft = text }, submit: () => { submits += 1 } },
		getInput: () => ({ ...input }),
	})
	let block
	runtime.attachConversation({ blocks: { storeFor: (id) => ({ getSnapshot: () => (id === 's-rest' ? block : undefined) }) } })
	// 休息中：听到的话不 submit，只放进输入框
	block = { reason: '它在休息（23:30–08:00）。点「现在叫醒它」再发消息，或留句话到醒来。' }
	const r1 = await runtime.deliverText('明天提醒我开会', { source: 'voice' })
	assert.equal(r1.action, 'append')
	assert.equal(r1.blocked, true)
	assert.equal(r1.ok, true)
	assert.equal(submits, 0, '软锁期间不得自动 submit')
	assert.equal(input.draft, '明天提醒我开会')
	assert.match(runtime.getState().notice.text, /当前会话在休息/)
	assert.match(runtime.getState().notice.text, /没有自动发送/)
	// 点「现在叫醒它」后 block 清空：自动发送恢复
	block = undefined
	input.draft = ''
	const r2 = await runtime.deliverText('现在可以发了吗', { source: 'voice' })
	assert.equal(r2.action, 'send')
	assert.equal(submits, 1)
	assert.equal(input.draft, '现在可以发了吗')
	// 软锁 + 已有草稿：仍走追加、不发送
	block = { reason: '它在休息' }
	input.draft = '已有草稿'
	const r3 = await runtime.deliverText('追加的话', { source: 'voice' })
	assert.equal(r3.action, 'append')
	assert.equal(submits, 1)
	assert.match(input.draft, /已有草稿/)
	assert.match(input.draft, /追加的话/)
	// 别的会话的锁不影响当前会话；卸载 conversation 后不再感知
	block = { reason: '它在休息' }
	assert.equal(runtime.blockReasonFor('other-session'), '')
	runtime.detachConversation()
	input.draft = ''
	const r4 = await runtime.deliverText('脱离后照常', { source: 'voice' })
	assert.equal(r4.action, 'send')
	assert.equal(submits, 2)
	await runtime.dispose()
})

await test('subscribeComposerBlock：软锁出现/消失、conversation 挂上/卸下都会通知订阅者', async () => {
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env } })
	let snapshot
	const storeListeners = new Set()
	const store = {
		getSnapshot: () => snapshot,
		subscribe: (listener) => { storeListeners.add(listener); return () => { storeListeners.delete(listener) } },
	}
	let notifications = 0
	const unsubscribe = runtime.subscribeComposerBlock('s1', () => { notifications += 1 })
	assert.equal(runtime.blockReasonFor('s1'), '')
	assert.equal(notifications, 0)
	// conversation 服务挂上：重绑并通知一次（此前拿不到 store）
	runtime.attachConversation({ blocks: { storeFor: (id) => (id === 's1' ? store : { getSnapshot: () => undefined }) } })
	assert.equal(notifications, 1)
	assert.equal(storeListeners.size, 1, '订阅应挂到当前会话的 block store 上')
	// store 内软锁出现 / 消失
	snapshot = { reason: '它在休息（23:30–08:00）' }
	for (const listener of [...storeListeners]) listener()
	assert.equal(runtime.blockReasonFor('s1'), '它在休息（23:30–08:00）')
	assert.equal(notifications, 2)
	snapshot = undefined
	for (const listener of [...storeListeners]) listener()
	assert.equal(runtime.blockReasonFor('s1'), '')
	assert.equal(notifications, 3)
	// conversation 卸下：退订旧 store 并通知
	runtime.detachConversation()
	assert.equal(notifications, 4)
	assert.equal(storeListeners.size, 0, 'detach 后应退订旧 store')
	// 取消订阅后不再收到通知
	unsubscribe()
	snapshot = { reason: 'x' }
	for (const listener of [...storeListeners]) listener()
	assert.equal(notifications, 4)
	await runtime.dispose()
})

await test('handleHeard 更新 lastHeard 并送进会话', async () => {
	const { env: ttsEnv, synth } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv } })
	const input = { draft: '', phase: 'plain' }
	let submittedText = ''
	runtime.registerSession({
		sessionId: 's1',
		inputActions: { setDraft: (text) => { input.draft = text }, submit: () => { submittedText = input.draft; input.draft = '' } },
		getInput: () => ({ ...input }),
	})
	await runtime.handleHeard({ text: '今天天气怎么样', durationMs: 1200 })
	assert.equal(runtime.getState().listen.lastHeard.text, '今天天气怎么样')
	assert.equal(submittedText, '今天天气怎么样')
	// 智能体回复 → 朗读
	runtime.speakReply({ messageId: 'm-9', text: '今天晴，气温 20 度。' })
	const spoken = synth.spoken
	assert.ok(spoken.length >= 1)
	assert.match(spoken[0].text, /今天晴/)
	assert.equal(runtime.getState().tts.phase, 'speaking')
	assert.equal(runtime.getState().tts.messageId, 'm-9')
	runtime.stopSpeaking()
	assert.equal(runtime.getState().tts.phase, 'idle')
	await runtime.dispose()
})

await test('handleHeard：记录音高分析，并把语调附注送进会话（可关闭）', async () => {
	const { env: ttsEnv } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv } })
	const input = { draft: '', phase: 'plain' }
	const submitted = []
	runtime.registerSession({
		sessionId: 's-prosody',
		inputActions: { setDraft: (text) => { input.draft = text }, submit: () => { submitted.push(input.draft); input.draft = '' } },
		getInput: () => ({ ...input }),
	})
	const prosody = { f0Median: 190, f0Low: 160, f0High: 245, startHz: 165, endHz: 238, rangeSt: 7.1, deltaSt: 6.4, tailDeltaSt: 4.2, trend: 'rising', tail: 'rising', contour: [165, 238], voicedRatio: 0.6, voicedFrames: 20 }
	await runtime.handleHeard({ text: '今天天气怎么样？', durationMs: 1200, prosody })
	assert.equal(runtime.getState().listen.lastHeard.text, '今天天气怎么样？')
	assert.equal(runtime.getState().listen.lastHeard.prosody, prosody)
	assert.match(submitted[0], /^今天天气怎么样？ （语调：音高上扬/)
	assert.match(submitted[0], /165→238 Hz/)
	assert.match(submitted[0], /起伏 7\.1 个半音/)

	// 关闭「把语调告诉智能体」：只送原文，仍记录/展示 prosody
	runtime.updateSettings({ prosodyToMessage: false })
	await runtime.handleHeard({ text: '第二句。', durationMs: 900, prosody: { ...prosody, trend: 'falling', tail: 'falling', startHz: 238, endHz: 165 } })
	assert.equal(submitted[1], '第二句。')
	assert.equal(runtime.getState().listen.lastHeard.prosody.trend, 'falling')

	// 关闭「听出音调音高变化」：不记录 prosody，也不附注
	runtime.updateSettings({ prosodyToMessage: true, prosodyEnabled: false })
	await runtime.handleHeard({ text: '第三句？', durationMs: 800, prosody })
	assert.equal(runtime.getState().listen.lastHeard.prosody, null)
	assert.equal(submitted[2], '第三句？')
	await runtime.dispose()
})

await test('toggleSpeakMessage：同一条再点停止，不同条切换', async () => {
	const { env: ttsEnv, synth } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv } })
	runtime.toggleSpeakMessage({ messageId: 'm-1', text: '第一条' })
	assert.equal(runtime.getState().tts.phase, 'speaking')
	const before = synth.spoken.length
	const stopped = runtime.toggleSpeakMessage({ messageId: 'm-1', text: '第一条' })
	assert.equal(stopped.stopped, true)
	assert.equal(runtime.getState().tts.phase, 'idle')
	runtime.toggleSpeakMessage({ messageId: 'm-2', text: '第二条' })
	assert.equal(runtime.getState().tts.messageId, 'm-2')
	assert.ok(synth.spoken.length > before)
	await runtime.dispose()
})

await test('attachSpeech 后 runtime 反映本地识别就绪；准备模型可触发', async () => {
	let prepared = ''
	const ns = {
		catalog: async () => ({ ok: true, value: makeCatalog() }),
		prepare: async (id) => { prepared = id; return { ok: true, value: undefined } },
		transcribe: async () => ({ ok: true, value: { text: '好的' } }),
	}
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env } })
	runtime.attachSpeech({}, ns)
	await new Promise((r) => setTimeout(r, 10))
	assert.equal(runtime.getState().preparation.usable, true)
	assert.equal(runtime.getState().preparation.kind, 'ready')
	const result = await runtime.prepareLocalModel()
	assert.equal(result.ok, true)
	assert.equal(prepared, 'sensevoice-local')
	assert.equal(runtime.getState().speech.connected, true)
	await runtime.dispose()
})

await test('没有本地音色时 previewVoice / speakReply 给出提示而不崩溃', async () => {
	const cloudOnly = makeVoices().filter((v) => !v.localService)
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv(cloudOnly).env } })
	runtime.updateSettings({ voiceURI: '' })
	const result = runtime.speakReply({ messageId: 'm1', text: '你好' })
	assert.equal(result.ok, false)
	assert.match(runtime.getState().notice.text, /本地音色/)
	await runtime.dispose()
})

// ---------- 9. listener 端到端（假麦克风 / 假录音器 / 假识别） ----------
console.log('\n[9] listener (fake env)')
function makeListenerEnv(options = {}) {
	const levels = { db: -100 }
	let trackStopped = false
	let recorderInstance = null
	const recorders = []
	const trackEndedHandlers = []
	const renderSamples = options.samples ?? null
	const stream = {
		getTracks: () => [{ stop: () => { trackStopped = true } }],
		getAudioTracks: () => [{
			addEventListener: (type, handler) => { if (type === 'ended' && typeof handler === 'function') trackEndedHandlers.push(handler) },
			stop: () => { trackStopped = true },
		}],
	}
	class FakeAnalyser {
		constructor() { this.fftSize = 1024; this.smoothingTimeConstant = 0; this.buf = null }
		getFloatTimeDomainData(buf) {
			// 用指定 dB 生成对应振幅的常值帧
			const amplitude = levels.db <= -99 ? 0 : Math.pow(10, levels.db / 20)
			buf.fill(amplitude)
		}
	}
	class FakeAudioContext {
		constructor() { this.state = 'running' }
		createMediaStreamSource() { return { connect() {} } }
		createAnalyser() { return new FakeAnalyser() }
		async decodeAudioData() {
			if (options.decodeGate) await options.decodeGate
			return { duration: renderSamples ? renderSamples.length / 16000 : 0.8, sampleRate: 48000 }
		}
		async resume() {}
		async close() { this.state = 'closed' }
	}
	class FakeMediaRecorder {
		static isTypeSupported(mime) { return mime === 'audio/webm;codecs=opus' }
		constructor() {
			this.state = 'inactive'
			this.mimeType = 'audio/webm;codecs=opus'
			recorderInstance = this
			recorders.push(this)
		}
		start() { this.state = 'recording' }
		stop() {
			this.state = 'inactive'
			const bytes = new Uint8Array(2048).fill(7)
			this.ondataavailable?.({ data: { size: bytes.length } })
			this.onstop?.()
		}
	}
	class FakeOfflineAudioContext {
		constructor(channels, frames, rate) { this.frames = frames; this.rate = rate }
		createBufferSource() { return { connect() {}, start() {}, set buffer(v) {} } }
		get destination() { return {} }
		async startRendering() {
			if (renderSamples) return { getChannelData: () => renderSamples.slice() }
			return { getChannelData: () => new Float32Array(this.frames).fill(0.01) }
		}
	}
	// Node 里 Blob 存在；用 Blob 承载假录音数据
	const timers = []
	let t = 1000
	const env = {
		now: () => t,
		setInterval: (fn) => { timers.push(fn); return timers.length },
		clearInterval: () => {},
		getUserMedia: async () => stream,
		AudioContext: FakeAudioContext,
		MediaRecorder: FakeMediaRecorder,
		Blob: globalThis.Blob,
		OfflineAudioContext: FakeOfflineAudioContext,
	}
	return {
		env,
		levels,
		timers,
		isTrackStopped: () => trackStopped,
		getRecorder: () => recorderInstance,
		getRecorders: () => recorders,
		triggerTrackEnded: () => { for (const handler of [...trackEndedHandlers]) handler() },
		advance: (ms) => { t += ms },
	}
}

await test('listener：VAD 起音 → 录音 → 静音收句 → 本地转写 → onUtterance', async () => {
	const fake = makeListenerEnv()
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		const utterances = []
		const states = []
		const notices = []
		let transcribeArgs = null
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true, kind: 'ready', label: '本地识别就绪', detail: '' }),
			transcribe: async (base64, opts) => { transcribeArgs = { base64, opts }; return { text: '你好世界' } },
		}
		const tts = { isSpeaking: () => false, stop: () => {} }
		const listener = createListener({
			getSettings: () => normalizeSettings({}),
			bridge, tts, env: fake.env,
			onState: (s) => states.push(s.phase),
			onUtterance: (u) => utterances.push(u),
			onNotice: (n) => notices.push(n),
		})
		await listener.start()
		assert.equal(listener.getState().phase, 'listening')
		const tick = () => { fake.advance(50); fake.timers[0]() }
		// 两帧说话 → 起音
		fake.levels.db = -25
		tick(); tick()
		assert.equal(listener.getState().phase, 'hearing')
		assert.ok(fake.getRecorder(), '应创建录音器')
		// 继续说话约 400 ms（让有效语音时长达标）
		for (let i = 0; i < 8; i++) tick()
		// 静音若干帧直到收句
		fake.levels.db = -70
		for (let i = 0; i < 24; i++) tick()
		await new Promise((r) => setTimeout(r, 60))
		assert.equal(utterances.length, 1)
		assert.equal(utterances[0].text, '你好世界')
		assert.ok(utterances[0].durationMs > 0)
		assert.equal(transcribeArgs.opts.language, 'auto')
		assert.ok(transcribeArgs.base64.length > 0)
		assert.equal(listener.getState().phase, 'listening')
		await listener.stop()
		assert.equal(listener.isActive(), false)
		assert.ok(fake.isTrackStopped())
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：录音收尾在本地分析音高，把 prosody 随 onUtterance 传出；关闭后为 null', async () => {
	const rising = makeToneSamples(0.8, (t, d) => 150 + 100 * (t / d))
	const run = async (settingsPatch) => {
		const fake = makeListenerEnv({ samples: rising })
		const prevOffline = globalThis.OfflineAudioContext
		globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
		try {
			const utterances = []
			const bridge = {
				getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
				preparation: () => ({ usable: true }),
				transcribe: async () => ({ text: '语调测试' }),
			}
			const listener = createListener({
				getSettings: () => normalizeSettings(settingsPatch),
				bridge, env: fake.env,
				onUtterance: (u) => utterances.push(u),
			})
			await listener.start()
			const tick = () => { fake.advance(50); fake.timers[0]() }
			fake.levels.db = -25
			tick(); tick()
			for (let i = 0; i < 8; i++) tick()
			fake.levels.db = -70
			for (let i = 0; i < 24; i++) tick()
			await new Promise((r) => setTimeout(r, 60))
			await listener.stop()
			assert.equal(utterances.length, 1)
			return utterances[0]
		} finally {
			globalThis.OfflineAudioContext = prevOffline
		}
	}
	const withProsody = await run({})
	assert.ok(withProsody.prosody, '应带上本地音高分析结果')
	assert.equal(withProsody.prosody.trend, 'rising')
	assert.ok(withProsody.prosody.endHz > withProsody.prosody.startHz)
	const disabled = await run({ prosodyEnabled: false })
	assert.equal(disabled.prosody, null)
})

await test('listener：朗读中检测到开口 → 停读（barge-in）并回调', async () => {
	const fake = makeListenerEnv()
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		let ttsSpeaking = true
		let stopped = 0
		let barged = 0
		const tts = { isSpeaking: () => ttsSpeaking, stop: () => { stopped += 1; ttsSpeaking = false } }
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => ({ text: '' }),
		}
		const listener = createListener({
			getSettings: () => normalizeSettings({ bargeIn: true }), bridge, tts, env: fake.env,
			onBargeIn: () => { barged += 1 },
		})
		await listener.start()
		fake.levels.db = -25
		fake.advance(50); fake.timers[0]()
		fake.advance(50); fake.timers[0]()
		assert.equal(stopped, 1)
		assert.equal(barged, 1)
		assert.equal(listener.getState().phase, 'hearing')
		await listener.stop()
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：过短噪声不转写；本地识别未就绪时 start 抛错并写 error 状态', async () => {
	const fake = makeListenerEnv()
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		let transcribed = 0
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => { transcribed += 1; return { text: 'x' } },
		}
		const listener = createListener({ getSettings: () => normalizeSettings({}), bridge, env: fake.env })
		await listener.start()
		fake.levels.db = -25
		fake.advance(50); fake.timers[0]()
		fake.advance(50); fake.timers[0]()
		fake.advance(50)
		fake.levels.db = -70
		for (let i = 0; i < 24; i++) { fake.advance(50); fake.timers[0]() }
		await new Promise((r) => setTimeout(r, 30))
		assert.equal(transcribed, 0)
		await listener.stop()

		const notReadyBridge = {
			getState: () => ({ catalog: null }),
			preparation: () => ({ usable: false, kind: 'unprepared', label: '本地模型尚未准备', detail: '请先准备模型' }),
			transcribe: async () => ({ text: '' }),
		}
		const listener2 = createListener({ getSettings: () => normalizeSettings({}), bridge: notReadyBridge, env: fake.env })
		await assert.rejects(() => listener2.start(), /尚未准备/)
		assert.equal(listener2.getState().phase, 'error')
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：短噪声丢弃后回到 listening，下一句仍可正常识别', async () => {
	const fake = makeListenerEnv()
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		const utterances = []
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => ({ text: '第二句' }),
		}
		const listener = createListener({
			getSettings: () => normalizeSettings({}), bridge, env: fake.env,
			onUtterance: (u) => utterances.push(u),
		})
		await listener.start()
		const tick = () => { fake.advance(50); fake.timers[0]() }
		fake.levels.db = -25
		tick(); tick(); tick()
		assert.equal(listener.getState().phase, 'hearing')
		fake.levels.db = -70
		for (let i = 0; i < 24; i++) tick()
		await new Promise((r) => setTimeout(r, 20))
		assert.equal(utterances.length, 0, '过短片段不应转写')
		assert.equal(listener.getState().phase, 'listening', '丢弃后应回到聆听状态，而不是卡在「听见你说话了…」')
		assert.equal(fake.getRecorder().state, 'inactive', '丢弃的录音器应停止')

		fake.levels.db = -25
		tick(); tick()
		assert.equal(listener.getState().phase, 'hearing')
		for (let i = 0; i < 8; i++) tick()
		fake.levels.db = -70
		for (let i = 0; i < 24; i++) tick()
		await new Promise((r) => setTimeout(r, 60))
		assert.equal(utterances.length, 1)
		assert.equal(utterances[0].text, '第二句')
		assert.equal(listener.getState().phase, 'listening')
		await listener.stop()
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：录音进行中 stop() 会停掉 MediaRecorder 并释放麦克风', async () => {
	const fake = makeListenerEnv()
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => ({ text: '不应转写' }),
		}
		const listener = createListener({ getSettings: () => normalizeSettings({}), bridge, env: fake.env })
		await listener.start()
		const tick = () => { fake.advance(50); fake.timers[0]() }
		fake.levels.db = -25
		tick(); tick()
		assert.equal(listener.getState().phase, 'hearing')
		const active = fake.getRecorder()
		assert.equal(active.state, 'recording')
		await listener.stop()
		assert.equal(active.state, 'inactive', 'stop() 必须显式停止正在录音的 MediaRecorder')
		assert.equal(listener.getState().phase, 'off')
		assert.equal(listener.isActive(), false)
		assert.ok(fake.isTrackStopped())
		await listener.stop()
		assert.equal(listener.getState().phase, 'off')
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：收句解码期间 stop() 后不会复活成 listening / transcribing', async () => {
	let releaseDecode
	const decodeGate = new Promise((resolve) => { releaseDecode = resolve })
	const fake = makeListenerEnv({ decodeGate })
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		let transcribed = 0
		const utterances = []
		const notices = []
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => { transcribed += 1; return { text: '不应出现' } },
		}
		const listener = createListener({
			getSettings: () => normalizeSettings({}), bridge, env: fake.env,
			onUtterance: (u) => utterances.push(u),
			onNotice: (n) => notices.push(n),
		})
		await listener.start()
		const tick = () => { fake.advance(50); fake.timers[0]() }
		fake.levels.db = -25
		tick(); tick()
		for (let i = 0; i < 8; i++) tick()
		fake.levels.db = -70
		for (let i = 0; i < 24; i++) tick()
		assert.equal(listener.getState().phase, 'transcribing')
		await listener.stop()
		assert.equal(listener.getState().phase, 'off')
		releaseDecode()
		await new Promise((r) => setTimeout(r, 40))
		assert.equal(listener.getState().phase, 'off', 'stop() 之后异步收尾不能把状态改回 listening')
		assert.equal(listener.getState().error, null)
		assert.equal(transcribed, 0)
		assert.equal(utterances.length, 0)
		assert.equal(notices.some((n) => /失败|出错/.test(n.text)), false, '用户主动停止后不应弹出「处理失败」提示')
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：收句解码期间再次开口不会启动第二段录音', async () => {
	let releaseDecode
	const decodeGate = new Promise((resolve) => { releaseDecode = resolve })
	const fake = makeListenerEnv({ decodeGate })
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		const utterances = []
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => ({ text: '第一段' }),
		}
		const listener = createListener({
			getSettings: () => normalizeSettings({}), bridge, env: fake.env,
			onUtterance: (u) => utterances.push(u),
		})
		await listener.start()
		const tick = () => { fake.advance(50); fake.timers[0]() }
		fake.levels.db = -25
		tick(); tick()
		for (let i = 0; i < 8; i++) tick()
		fake.levels.db = -70
		for (let i = 0; i < 24; i++) tick()
		assert.equal(listener.getState().phase, 'transcribing')
		assert.equal(fake.getRecorders().length, 1)
		// 解码还没结束，用户又开口：此时必须保持暂停起音，不能再起第二段录音
		fake.levels.db = -25
		tick(); tick(); tick()
		assert.equal(listener.getState().phase, 'transcribing')
		assert.equal(fake.getRecorders().length, 1, '收尾期间不应创建第二个 MediaRecorder')
		releaseDecode()
		await new Promise((r) => setTimeout(r, 60))
		assert.equal(utterances.length, 1)
		assert.equal(utterances[0].text, '第一段')
		assert.equal(listener.getState().phase, 'listening')
		await listener.stop()
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

await test('listener：麦克风被系统断开后停止采集并保持「麦克风已断开」错误状态', async () => {
	const fake = makeListenerEnv()
	const prevOffline = globalThis.OfflineAudioContext
	globalThis.OfflineAudioContext = fake.env.OfflineAudioContext
	try {
		const notices = []
		const bridge = {
			getState: () => ({ catalog: { maxDurationSeconds: 15 } }),
			preparation: () => ({ usable: true }),
			transcribe: async () => ({ text: '' }),
		}
		const listener = createListener({
			getSettings: () => normalizeSettings({}), bridge, env: fake.env,
			onNotice: (n) => notices.push(n),
		})
		await listener.start()
		assert.equal(listener.getState().phase, 'listening')
		fake.triggerTrackEnded()
		await new Promise((r) => setTimeout(r, 30))
		assert.equal(listener.getState().phase, 'error', '断开后应停留在错误状态，而不是被 stop() 覆盖成 off')
		assert.equal(listener.getState().error, '麦克风已断开')
		assert.equal(listener.isActive(), false)
		assert.ok(fake.isTrackStopped())
		assert.ok(notices.some((n) => /麦克风已断开/.test(n.text)))
	} finally {
		globalThis.OfflineAudioContext = prevOffline
	}
})

// ---------- 10. 感知事件 / 注意力路由 / 《如我所书》对接 ----------
console.log('\n[10] perception & companion integration')

await test('感知信封 v1：模态无关、空内容拒绝、规范化保留元数据且不泄漏私密字段', () => {
	const obs = createObservation({
		modality: 'auditory', kind: 'speech', source: 'ru-shi-wo-wen', content: '  今天天气怎么样？ ',
		metadata: { prosody: { trend: 'rising' }, durationMs: 1200 }, sessionId: 's1', at: Date.UTC(2026, 11, 25, 12, 0, 0),
	})
	assert.equal(obs.schema, PERCEPTION_SCHEMA)
	assert.equal(obs.modality, 'auditory')
	assert.equal(obs.content, '今天天气怎么样？')
	assert.equal(obs.sessionId, 's1')
	assert.deepEqual(obs.metadata, { prosody: { trend: 'rising' }, durationMs: 1200 })
	assert.equal(obs.occurredAt, '2026-12-25T12:00:00.000Z')
	assert.ok(obs.id.startsWith('obs-'))
	assert.equal(createObservation({ content: '   ' }), null)
	const visual = normalizeObservation({ modality: 'visual', kind: 'scene', source: 'suo-jian-suo-de', content: '桌上多了一个杯子', metadata: { confidence: 0.8 } })
	assert.equal(visual.schema, PERCEPTION_SCHEMA)
	assert.equal(visual.modality, 'visual')
	assert.ok(visual.id.startsWith('vis-'))
	assert.equal(normalizeObservation({ schema: 'other/v2', content: 'x' }), null)
	assert.equal(normalizeObservation({ content: '' }), null)
})

await test('注意力路由：休息 hold / discard；清醒 idle→send，草稿/发送中/关闭自动发送→draft', () => {
	assert.deepEqual(decideObservationRoute({ sleeping: true, policy: 'hold' }), { action: 'hold', reason: 'resting' })
	assert.deepEqual(decideObservationRoute({ sleeping: true, policy: 'discard' }), { action: 'discard', reason: 'resting' })
	assert.equal(decideObservationRoute({ sleeping: false, input: { draft: '', phase: 'plain' }, autoSend: true }).action, 'send')
	assert.equal(decideObservationRoute({ sleeping: false, input: { draft: '草稿', phase: 'plain' }, autoSend: true }).reason, 'draft-not-empty')
	assert.equal(decideObservationRoute({ sleeping: false, input: { draft: '', phase: 'sending' }, autoSend: true }).reason, 'input-busy')
	assert.equal(decideObservationRoute({ sleeping: false, input: { draft: '', phase: 'plain' }, autoSend: false }).reason, 'auto-send-off')
})

await test('感知收件箱：按会话取出并带上未绑定观察、超限丢最旧、失败按原顺序放回', () => {
	const inbox = createPerceptionInbox({ limit: 4 })
	const mk = (id, sessionId) => createObservation({ id, content: `内容-${id}`, sessionId })
	inbox.enqueue(mk('u1', null))
	inbox.enqueue(mk('a1', 's1'))
	inbox.enqueue(mk('b1', 's2'))
	inbox.enqueue(mk('a2', 's1'))
	assert.equal(inbox.size(), 4)
	assert.equal(inbox.size('s1'), 3, 's1 计数含未绑定会话的 u1')
	assert.deepEqual(inbox.list('s1').map((item) => item.id), ['a1', 'a2'])
	const drained = inbox.drain('s1')
	assert.deepEqual(drained.map((item) => item.id), ['u1', 'a1', 'a2'], '未绑定会话的观察归当前取出它的会话')
	assert.deepEqual(inbox.list().map((item) => item.id), ['b1'])
	inbox.restore(drained)
	assert.deepEqual(inbox.list().map((item) => item.id), ['u1', 'a1', 'a2', 'b1'], '放回时保持原顺序')
	// 超过上限丢最旧
	const bounded = createPerceptionInbox({ limit: 3 })
	for (const id of ['o1', 'o2', 'o3', 'o4']) bounded.enqueue(mk(id, 's1'))
	assert.deepEqual(bounded.list().map((item) => item.id), ['o2', 'o3', 'o4'])
	assert.equal(PERCEPTION_INBOX_LIMIT, 16)
	assert.equal(inbox.clear(), 4)
	assert.equal(inbox.size(), 0)
})

await test('companion 状态桥：只保留休息字段、忽略 letters 正文；remote 结果错误与直返都兼容', () => {
	assert.equal(COMPANION_NAMESPACE, 'ruWoSuShu')
	const normalized = normalizeRestState({
		resting: true, mainSessionId: ' s1 ', since: { date: '2026-12-25', time: '23:30' }, until: { date: '2026-12-26', time: '08:00' },
		window: '23:30–08:00', letters: [{ text: 'secret' }], deliveredCount: 2, limits: { maxChars: 200 },
	})
	assert.deepEqual(normalized, {
		resting: true, mainSessionId: 's1', since: { date: '2026-12-25', time: '23:30' }, until: { date: '2026-12-26', time: '08:00' }, window: '23:30–08:00',
	})
	assert.equal('letters' in normalized, false, '不得把留言正文带进如是我闻状态')
	assert.equal(normalizeRestState(null), null)
	assert.deepEqual(unwrapRemoteResult({ ok: true, value: { resting: false } }), { ok: true, value: { resting: false } })
	assert.deepEqual(unwrapRemoteResult({ ok: false, error: { message: 'boom' } }), { ok: false, error: 'boom' })
	assert.deepEqual(unwrapRemoteResult({ resting: true }), { ok: true, value: { resting: true } })
})

await test('runtime 对接 restState：挂接后拉取、只留公开字段；失败 fail-open；迟到响应不覆盖新状态', async () => {
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 } })
	const stub = makeCompanionStub(true)
	assert.equal(runtime.attachCompanion(stub.service), true)
	await waitUntil(() => runtime.getState().companion.connected, 1000, 'companion connected')
	assert.equal(runtime.getState().companion.attached, true)
	assert.equal(runtime.getState().companion.resting, true)
	assert.equal(runtime.getState().companion.mainSessionId, 's1')
	assert.equal(runtime.getState().companion.window, '23:30–08:00')
	assert.equal('letters' in runtime.getState().companion, false)
	stub.setValue({ resting: false, window: '' })
	await runtime.refreshCompanion()
	assert.equal(runtime.getState().companion.resting, false)
	// 读取失败：保留已挂接但清掉休息/连接标记，避免误把用户扣在收件箱
	stub.service.restState = async () => ({ ok: false, error: '宿主忙' })
	await runtime.refreshCompanion()
	assert.equal(runtime.getState().companion.attached, true)
	assert.equal(runtime.getState().companion.connected, false)
	assert.equal(runtime.getState().companion.resting, false)
	assert.equal(runtime.getState().companion.error, '宿主忙')
	await runtime.dispose()

	// 并发迟到响应：后发的刷新先返回，先发但迟到的休息状态不得覆盖
	const pending = []
	const delayedRuntime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 } })
	const delayedService = { restState: () => new Promise((resolve) => { pending.push(resolve) }) }
	delayedRuntime.attachCompanion(delayedService)
	assert.equal(pending.length, 1, '挂接时立即发起一次刷新')
	const second = delayedRuntime.refreshCompanion()
	assert.equal(pending.length, 2)
	pending[1]({ ok: true, value: { resting: false, mainSessionId: 's1', window: '' } })
	await second
	assert.equal(delayedRuntime.getState().companion.connected, true)
	assert.equal(delayedRuntime.getState().companion.resting, false)
	pending[0]({ ok: true, value: { resting: true, mainSessionId: 's1', window: '23:30–08:00' } })
	await new Promise((resolve) => setTimeout(resolve, 10))
	assert.equal(delayedRuntime.getState().companion.resting, false, '迟到响应不得覆盖更新的状态')
	assert.equal(delayedRuntime.detachCompanion(), true)
	assert.equal(delayedRuntime.getState().companion.attached, false)
	await delayedRuntime.dispose()
})

await test('runtime：挂接/卸载 companion 时轮询按 pollMs 运行并可清理', async () => {
	let tick = null
	let cleared = 0
	let calls = 0
	const env = {
		pollMs: 1000,
		setInterval: (fn, ms) => { tick = { fn, ms }; return { unref() {} } },
		clearInterval: () => { cleared += 1 },
		now: () => 42,
	}
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: env })
	const service = { restState: async () => { calls += 1; return { ok: true, value: { resting: false, mainSessionId: 's1', window: '' } } } }
	runtime.attachCompanion(service)
	await waitUntil(() => runtime.getState().companion.connected, 1000, 'poll connected')
	assert.equal(calls, 1)
	assert.equal(tick.ms, 1000)
	tick.fn()
	await waitUntil(() => calls === 2, 1000, 'poll tick')
	assert.equal(runtime.getState().companion.fetchedAt, 42)
	runtime.detachCompanion()
	assert.equal(cleared, 1)
	await runtime.dispose()
})

await test('runtime 路由：休息中 handleHeard 暂存（附带语调），醒来后按顺序放回输入框且不自动发送', async () => {
	const { env: ttsEnv } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv }, companionEnv: { pollMs: 0 } })
	const input = { draft: '', phase: 'plain' }
	const drafts = []
	let submits = 0
	runtime.registerSession({
		sessionId: 's1',
		inputActions: { setDraft: (text) => { drafts.push(text); input.draft = text }, submit: () => { submits += 1 } },
		getInput: () => ({ ...input }),
	})
	const blocks = makeConversationStub('它在休息（23:30–08:00）。')
	runtime.attachConversation(blocks.conversation)
	await waitUntil(() => runtime.getState().companion.attached === false, 100, 'init')
	const prosody = { f0Median: 190, trend: 'rising', contour: [165, 238], startHz: 165, endHz: 238, rangeSt: 7.1 }
	const first = await runtime.handleHeard({ text: '明天提醒我开会', durationMs: 900, prosody })
	assert.equal(first.action, 'hold')
	assert.equal(first.resting, true)
	assert.equal(submits, 0)
	assert.equal(drafts.length, 0, '休息中不得写入或发送到会话')
	assert.equal(runtime.getState().perception.inboxCount, 1)
	assert.equal(runtime.getState().perception.lastRoute.action, 'hold')
	assert.match(runtime.getState().notice.text, /感知收件箱/)
	const second = await runtime.handleHeard({ text: '还有一件事。', durationMs: 700 })
	assert.equal(second.action, 'hold')
	assert.equal(runtime.getState().perception.inboxCount, 2)
	// 醒来：会话软锁消失 → 自动把两条暂存按原顺序放回输入框，不 submit
	blocks.set('')
	await waitUntil(() => runtime.getState().perception.inboxCount === 0 && drafts.length >= 1, 1000, 'flush inbox')
	assert.equal(submits, 0, '醒来后放回输入框不得自动发送')
	assert.match(input.draft, /^明天提醒我开会/)
	assert.match(input.draft, /还有一件事/)
	assert.match(input.draft, /语调/)
	assert.equal(runtime.getState().perception.lastRoute.action, 'flush')
	assert.equal(runtime.getState().perception.lastRoute.count, 2)
	assert.match(runtime.getState().notice.text, /醒来后已把休息时收下的 2 条放回输入框/)
	// 醒来后再说一句：草稿里已有暂存内容 → 只追加，不自动发送
	const third = await runtime.handleHeard({ text: '现在可以聊了。', durationMs: 600 })
	assert.equal(third.action, 'append')
	assert.equal(submits, 0)
	assert.match(input.draft, /现在可以聊了/)
	await runtime.dispose()
})

await test('runtime 路由：休息策略 discard 不暂存不写草稿；clearInbox 可手动清空', async () => {
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 } })
	const input = { draft: '', phase: 'plain' }
	let submits = 0
	runtime.registerSession({ sessionId: 's1', inputActions: { setDraft: (t) => { input.draft = t }, submit: () => { submits += 1 } }, getInput: () => ({ ...input }) })
	const blocks = makeConversationStub('它在休息')
	runtime.attachConversation(blocks.conversation)
	runtime.updateSettings({ restHeardPolicy: 'discard' })
	const result = await runtime.handleHeard({ text: '这句不要了' })
	assert.equal(result.action, 'discard')
	assert.equal(runtime.getState().perception.inboxCount, 0)
	assert.equal(input.draft, '')
	assert.equal(submits, 0)
	assert.equal(runtime.getState().perception.lastRoute.action, 'discard')
	assert.match(runtime.getState().notice.text, /没有送进会话/)
	// 改回暂存，手动清空
	runtime.updateSettings({ restHeardPolicy: 'hold' })
	await runtime.handleHeard({ text: '先存着' })
	assert.equal(runtime.getState().perception.inboxCount, 1)
	assert.equal(runtime.clearInbox(), 1)
	assert.equal(runtime.getState().perception.inboxCount, 0)
	assert.equal(input.draft, '')
	assert.match(runtime.getState().notice.text, /已清空感知收件箱/)
	await runtime.dispose()
})

await test('runtime 门控：软锁出现立即停读，并拒绝开始聆听/朗读（含旧宿主 companion 回退）', async () => {
	const { env: ttsEnv, synth } = makeTtsEnv()
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv }, companionEnv: { pollMs: 0 } })
	const input = { draft: '', phase: 'plain' }
	runtime.registerSession({ sessionId: 's1', inputActions: { setDraft: (t) => { input.draft = t }, submit: () => {} }, getInput: () => ({ ...input }) })
	const blocks = makeConversationStub('')
	runtime.attachConversation(blocks.conversation)
	const started = runtime.speakReply({ messageId: 'm1', text: '正在说一句话。' })
	assert.equal(started.ok, true)
	assert.equal(runtime.getState().tts.phase, 'speaking')
	blocks.set('它在休息')
	await waitUntil(() => runtime.getState().tts.phase === 'idle', 1000, 'rest stops speech')
	assert.ok(synth.cancelled >= 1)
	assert.equal(runtime.restGateFor('s1').resting, true)
	const speak = runtime.speakReply({ text: '不该朗读' })
	assert.equal(speak.ok, false)
	assert.equal(speak.reason, 'resting')
	const mic = await runtime.startListening()
	assert.equal(mic.ok, false)
	assert.equal(mic.error, 'resting')
	// 没安装/没加载 conversation.blocks 的旧宿主：由 companion.restState 兜底
	const runtime2 = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 } })
	const input2 = { draft: '', phase: 'plain' }
	let submits2 = 0
	runtime2.registerSession({ sessionId: 's1', inputActions: { setDraft: (t) => { input2.draft = t }, submit: () => { submits2 += 1 } }, getInput: () => ({ ...input2 }) })
	const stub = makeCompanionStub(true)
	runtime2.attachCompanion(stub.service)
	await waitUntil(() => runtime2.getState().companion.connected, 1000, 'fallback companion connected')
	assert.deepEqual([runtime2.restGateFor('s1').resting, runtime2.restGateFor('s1').source], [true, 'companion'])
	const held = await runtime2.handleHeard({ text: '休息时旧宿主也暂存' })
	assert.equal(held.action, 'hold')
	assert.equal((await runtime2.startListening()).error, 'resting')
	assert.equal(runtime2.speakReply({ text: 'x' }).reason, 'resting')
	stub.setValue({ resting: false, window: '' })
	await runtime2.refreshCompanion()
	await waitUntil(() => runtime2.getState().perception.inboxCount === 0 && input2.draft !== '', 1000, 'fallback flush on wake')
	assert.match(input2.draft, /休息时旧宿主也暂存/)
	assert.equal(submits2, 0)
	await runtime.dispose()
	await runtime2.dispose()
})

await test('临时醒着：有 conversation.blocks 时清掉软锁即恢复，不因 companion.resting 误扣暂存', async () => {
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 } })
	const input = { draft: '', phase: 'plain' }
	let submits = 0
	runtime.registerSession({ sessionId: 's1', inputActions: { setDraft: (t) => { input.draft = t }, submit: () => { submits += 1 } }, getInput: () => ({ ...input }) })
	const blocks = makeConversationStub('')
	runtime.attachConversation(blocks.conversation)
	const stub = makeCompanionStub(true)
	runtime.attachCompanion(stub.service)
	await waitUntil(() => runtime.getState().companion.connected, 1000, 'companion connected')
	const gate = runtime.restGateFor('s1')
	assert.equal(gate.resting, false, '软锁为空时，休息段中的主桌视为临时醒着')
	assert.equal(gate.temporaryAwake, true)
	assert.equal(gate.companionResting, true)
	const result = await runtime.handleHeard({ text: '临时醒着时说的话' })
	assert.equal(result.action, 'send')
	assert.equal(submits, 1)
	assert.equal(runtime.getState().perception.inboxCount, 0)
	// 真正软锁出现后仍以软锁为准
	blocks.set('它在休息')
	await waitUntil(() => runtime.restGateFor('s1').resting, 1000, 'block gate')
	assert.equal(runtime.restGateFor('s1').source, 'block')
	await runtime.dispose()
})

await test('无 blocks 时 companion 读取失败会 fail-open，不把用户永久扣在收件箱', async () => {
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 } })
	const input = { draft: '', phase: 'plain' }
	runtime.registerSession({ sessionId: 's1', inputActions: { setDraft: (t) => { input.draft = t }, submit: () => {} }, getInput: () => ({ ...input }) })
	const stub = makeCompanionStub(true)
	runtime.attachCompanion(stub.service)
	await waitUntil(() => runtime.getState().companion.connected, 1000, 'connected')
	assert.equal((await runtime.handleHeard({ text: '先暂存' })).action, 'hold')
	stub.service.restState = async () => { throw new Error('网络/服务不可用') }
	await runtime.refreshCompanion()
	assert.equal(runtime.getState().companion.connected, false)
	assert.equal(runtime.restGateFor('s1').resting, false)
	await waitUntil(() => runtime.getState().perception.inboxCount === 0 && input.draft !== '', 1000, 'fail-open flush')
	assert.match(input.draft, /先暂存/)
	await runtime.dispose()
})

await test('器官状态卡文案：读取失败优先于正在读取，五态齐全', async () => {
	const loading = organStatusOf({ ...initialOrganState(), attached: true })
	assert.equal(loading.kind, 'idle')
	assert.equal(loading.title, '正在读取器官运行状态…')

	const failed = organStatusOf({ ...initialOrganState(), attached: true, connected: false, error: 'remote timeout: organStatus 调用超时' })
	assert.equal(failed.kind, 'failed')
	assert.equal(failed.title, '器官运行状态暂时读取失败')
	assert.ok(failed.detail.includes('稍后自动重试'), failed.detail)
	assert.ok(failed.detail.includes('remote timeout'), failed.detail)
	assert.ok(!failed.title.includes('正在读取'), '有错误时不能再显示正在读取')

	const waiting = organStatusOf({ ...initialOrganState(), attached: true, connected: true, registered: true, gate: 'active', activeRecords: 3, dailyCloseCount: 0, lastClose: null })
	assert.equal(waiting.kind, 'ready')
	assert.match(waiting.title, /等待 rofm 日终信号/)

	const closed = organStatusOf({ ...initialOrganState(), attached: true, connected: true, registered: true, dailyCloseCount: 2, lastClose: { day: '2026-12-26', at: '2026-12-26T15:55:00.000Z', flushedRecords: 2, keptRecords: 1 } })
	assert.equal(closed.kind, 'ready')
	assert.match(closed.detail, /落盘 2 条区间运行记录/)
	assert.match(closed.detail, /活跃账本保留 1 条/)

	const detached = organStatusOf(initialOrganState())
	assert.equal(detached.title, '日终收尾跟随基座 rofm')
})

await test('器官状态轮询：远程卡住时不叠加请求，换服务后旧响应作废，失败可自动恢复', async () => {
	const timers = []
	const organEnv = {
		pollMs: 1000,
		setInterval: (fn, ms) => { const id = { fn, ms, cleared: false }; timers.push(id); return id },
		clearInterval: (id) => { id.cleared = true },
		now: () => 1000,
	}
	const runtime = createRuntime({ settingsOptions: { storage: memoryStorage() }, env: { ttsEnv: makeTtsEnv().env }, companionEnv: { pollMs: 0 }, organEnv })
	let resolveHanging
	let calls = 0
	const hanging = { organStatus: () => { calls += 1; return new Promise((resolve) => { resolveHanging = resolve }) } }
	assert.equal(runtime.attachOrgan(hanging), true)
	assert.equal(calls, 1)
	const timer = timers.at(-1)
	assert.equal(timer.ms, 1000)
	timer.fn()
	timer.fn()
	await new Promise((resolve) => setTimeout(resolve, 10))
	assert.equal(calls, 1, '上一次请求仍在途时，定时器不应再叠加请求')

	const serviceB = {
		organStatus: async () => ({ version: '0.1.4', slot: 'ear-mouth', registered: true, gate: 'active', activeRecords: 5, dailyCloseCount: 2, lastClose: null, lastSchedule: null, lastConnection: null }),
	}
	assert.equal(runtime.attachOrgan(serviceB), true)
	await waitUntil(() => runtime.getState().organ.connected === true, 500, 'organ connected')
	assert.equal(runtime.getState().organ.activeRecords, 5)
	resolveHanging({ version: '0.1.4', slot: 'ear-mouth', registered: false, gate: 'paused', activeRecords: 99, dailyCloseCount: 0, lastClose: null })
	await new Promise((resolve) => setTimeout(resolve, 10))
	assert.equal(runtime.getState().organ.activeRecords, 5, '旧服务迟到的响应不能覆盖新状态')
	assert.equal(runtime.getState().organ.gate, 'active')
	assert.equal(runtime.getState().organ.connected, true)

	const serviceC = { organStatus: async () => { throw new Error('remote boom') } }
	runtime.attachOrgan(serviceC)
	await waitUntil(() => runtime.getState().organ.error === 'remote boom', 500, 'organ error state')
	assert.equal(runtime.getState().organ.attached, true)
	assert.equal(runtime.getState().organ.connected, false)
	const statusText = organStatusOf(runtime.getState().organ)
	assert.equal(statusText.kind, 'failed')

	const serviceD = {
		organStatus: async () => ({ version: '0.1.4', slot: 'ear-mouth', registered: true, gate: 'paused', activeRecords: 1, dailyCloseCount: 3, lastClose: null }),
	}
	runtime.attachOrgan(serviceD)
	await waitUntil(() => runtime.getState().organ.connected === true && runtime.getState().organ.error === null && runtime.getState().organ.dailyCloseCount === 3, 500, 'organ recovered')
	assert.equal(organStatusOf(runtime.getState().organ).kind, 'ready')

	// 并发两次手动刷新：先发后到的旧响应不能覆盖最后一次响应
	const pending = []
	const serviceE = { organStatus: () => new Promise((resolve) => { pending.push(resolve) }) }
	runtime.attachOrgan(serviceE)
	const stale = runtime.refreshOrgan()
	const latest = runtime.refreshOrgan()
	assert.equal(pending.length, 3)
	pending[2]({ version: '0.1.4', slot: 'ear-mouth', registered: true, gate: 'active', activeRecords: 7, dailyCloseCount: 4, lastClose: null })
	await latest
	assert.equal(runtime.getState().organ.activeRecords, 7)
	pending[0]({ version: '0.1.4', slot: 'ear-mouth', registered: true, gate: 'paused', activeRecords: 1, dailyCloseCount: 1, lastClose: null })
	pending[1]({ version: '0.1.4', slot: 'ear-mouth', registered: true, gate: 'paused', activeRecords: 2, dailyCloseCount: 2, lastClose: null })
	await stale
	await new Promise((resolve) => setTimeout(resolve, 10))
	assert.equal(runtime.getState().organ.activeRecords, 7, '过期的并发响应不能覆盖最新状态')
	assert.equal(runtime.getState().organ.dailyCloseCount, 4)

	assert.equal(runtime.detachOrgan(), true)
	assert.equal(runtime.getState().organ.attached, false)
	assert.equal(timer.cleared, true)
	assert.equal(runtime.attachOrgan({}), false)
	await runtime.dispose()
})

// ---------- 汇总 ----------
console.log(`\n${passed} passed, ${failures.length} failed`)
if (failures.length > 0) process.exitCode = 1