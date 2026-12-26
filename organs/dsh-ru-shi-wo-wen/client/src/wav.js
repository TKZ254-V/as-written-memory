/**
 * 16 kHz 单声道 PCM16 WAV 编码与 base64（DSH speech remote 的接收格式）。
 * 不依赖 DOM，可单测。
 * @module
 */

export const TARGET_SAMPLE_RATE = 16000

/**
 * 把 -1..1 的浮点单声道采样编码为规范 WAV（little-endian，PCM16）。
 * @param {Float32Array} samples
 * @param {number} [sampleRate]
 * @returns {Uint8Array}
 */
export function encodeWave(samples, sampleRate = TARGET_SAMPLE_RATE) {
	const bytes = new Uint8Array(44 + samples.length * 2)
	const view = new DataView(bytes.buffer)
	const writeAscii = (at, value) => {
		for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i)
	}
	writeAscii(0, 'RIFF')
	view.setUint32(4, bytes.length - 8, true)
	writeAscii(8, 'WAVE')
	writeAscii(12, 'fmt ')
	view.setUint32(16, 16, true) // fmt chunk size
	view.setUint16(20, 1, true) // PCM
	view.setUint16(22, 1, true) // mono
	view.setUint32(24, sampleRate, true)
	view.setUint32(28, sampleRate * 2, true) // byte rate
	view.setUint16(32, 2, true) // block align
	view.setUint16(34, 16, true) // bits per sample
	writeAscii(36, 'data')
	view.setUint32(40, samples.length * 2, true)
	for (let i = 0; i < samples.length; i++) {
		const clamped = Math.max(-1, Math.min(1, samples[i]))
		view.setInt16(44 + i * 2, Math.round(clamped * (clamped < 0 ? 32768 : 32767)), true)
	}
	return bytes
}

/**
 * @param {Uint8Array} bytes
 * @returns {string} 无 data URL 前缀的 base64
 */
export function bytesToBase64(bytes) {
	let binary = ''
	const step = 8192
	for (let i = 0; i < bytes.length; i += step) {
		binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step))
	}
	return btoa(binary)
}

/**
 * 计算一段 WAV 字节对应的时长（毫秒），用于 UI 展示。
 * @param {Uint8Array} bytes
 * @returns {number}
 */
export function waveDurationMs(bytes) {
	if (!bytes || bytes.length < 44) return 0
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	const byteRate = view.getUint32(28, true)
	const dataBytes = view.getUint32(40, true)
	if (byteRate <= 0) return 0
	return Math.round((dataBytes / byteRate) * 1000)
}

/**
 * 将 AudioBuffer 重采样为 16 kHz 单声道采样（用 OfflineAudioContext）。
 * @param {AudioBuffer} decoded
 * @param {BaseAudioContext} context 用于解码的 AudioContext（拿 sampleRate 与离线渲染）
 * @param {number} [maxSeconds]
 * @returns {Promise<Float32Array>}
 */
export async function resampleTo16kMono(decoded, context, maxSeconds = 30) {
	const seconds = Math.min(decoded.duration, maxSeconds)
	const frames = Math.max(1, Math.floor(seconds * TARGET_SAMPLE_RATE))
	const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext
	if (!OfflineCtor) throw new Error('当前浏览器不支持离线重采样（OfflineAudioContext）')
	const offline = new OfflineCtor(1, frames, TARGET_SAMPLE_RATE)
	const source = offline.createBufferSource()
	source.buffer = decoded
	source.connect(offline.destination)
	source.start(0)
	const rendered = await offline.startRendering()
	return rendered.getChannelData(0)
}