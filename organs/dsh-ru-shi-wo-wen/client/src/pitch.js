/**
 * 音调 / 音高（F0）分析：纯 JS、本地离线，不依赖 DOM / 网络。
 *
 * 处理流程：
 * 1. 把 16k 单声道 PCM 降采样到约 8k，按 40ms 窗 / 20ms 步进切帧；
 * 2. 每帧去直流后做归一化自相关，取第一个足够强的局部峰，并做抛物线插值；
 * 3. 汇总有声帧的中位音高、10/90 分位（音高范围，半音）、首尾三段走向（升/降/起伏/平）、
 *    尾音方向，以及 16 点轮廓，供任务条 mini 曲线与文字描述使用。
 *
 * 对无声音、纯噪声、直流信号返回 null，不阻塞识别主流程。
 */

const TARGET_RATE = 8000
const FRAME_SECONDS = 0.04
const HOP_SECONDS = 0.02
const MIN_RMS = 0.0035
const VOICED_CORR = 0.5

function round(value, digits = 1) {
	if (!Number.isFinite(value)) return 0
	const factor = 10 ** digits
	return Math.round(value * factor) / factor
}

function median(values) {
	if (!values || values.length === 0) return 0
	const sorted = [...values].sort((a, b) => a - b)
	const mid = Math.floor(sorted.length / 2)
	return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function percentile(sortedValues, p) {
	if (!sortedValues || sortedValues.length === 0) return 0
	if (sortedValues.length === 1) return sortedValues[0]
	const pos = Math.max(0, Math.min(1, p)) * (sortedValues.length - 1)
	const lower = Math.floor(pos)
	const upper = Math.ceil(pos)
	if (lower === upper) return sortedValues[lower]
	return sortedValues[lower] + (sortedValues[upper] - sortedValues[lower]) * (pos - lower)
}

function downmixAndDownsample(input, sampleRate) {
	const factor = Math.max(1, Math.round(sampleRate / TARGET_RATE))
	const rate = sampleRate / factor
	if (factor === 1) return { data: input, rate }
	const outLength = Math.floor(input.length / factor)
	const out = new Float32Array(outLength)
	for (let i = 0; i < outLength; i++) {
		let sum = 0
		const offset = i * factor
		for (let j = 0; j < factor; j++) sum += input[offset + j] || 0
		out[i] = sum / factor
	}
	return { data: out, rate }
}

/**
 * 从单声道 PCM 分析音高变化。
 * @param {Float32Array|number[]} input 采样（-1..1）
 * @param {number} sampleRate 采样率（Hz）
 * @param {{minHz?: number, maxHz?: number, trendThresholdSt?: number, tailThresholdSt?: number}} [options]
 * @returns {null | {f0Median:number, f0Low:number, f0High:number, startHz:number, endHz:number, rangeSt:number, deltaSt:number, tailDeltaSt:number, trend:'rising'|'falling'|'wave'|'flat', tail:'rising'|'falling'|'flat', contour:number[], voicedRatio:number, voicedFrames:number}}
 */
export function analyzePitch(input, sampleRate = 16000, options = {}) {
	if (!input || input.length === 0) return null
	if (!Number.isFinite(sampleRate) || sampleRate < 2000) return null
	const minHz = options.minHz ?? 65
	const maxHz = options.maxHz ?? 500
	if (!(minHz > 20 && maxHz > minHz)) return null
	if (input.length < Math.floor(sampleRate * 0.15)) return null

	const { data, rate } = downmixAndDownsample(input, sampleRate)
	const frameLen = Math.round(rate * FRAME_SECONDS)
	const hop = Math.max(1, Math.round(rate * HOP_SECONDS))
	if (data.length < frameLen) return null
	const minLag = Math.max(2, Math.floor(rate / maxHz))
	const maxLag = Math.min(frameLen - 8, Math.ceil(rate / minHz))
	if (maxLag <= minLag + 1) return null

	const totalFrames = Math.floor((data.length - frameLen) / hop) + 1
	const voiced = []
	const corr = new Float32Array(maxLag + 1)

	for (let f = 0; f < totalFrames; f++) {
		const start = f * hop
		// 去直流：去除帧均值，避免常值 / 低频漂移被误判为周期信号
		let mean = 0
		for (let i = 0; i < frameLen; i++) mean += data[start + i]
		mean /= frameLen
		let energy = 0
		for (let i = 0; i < frameLen; i++) {
			const x = data[start + i] - mean
			energy += x * x
		}
		if (Math.sqrt(energy / frameLen) < MIN_RMS) continue

		let bestLag = -1
		let bestR = 0
		corr.fill(0)
		for (let lag = minLag; lag <= maxLag; lag++) {
			const n = frameLen - lag
			let num = 0
			let s0 = 0
			let s1 = 0
			for (let i = 0; i < n; i++) {
				const a = data[start + i] - mean
				const b = data[start + i + lag] - mean
				num += a * b
				s0 += a * a
				s1 += b * b
			}
			const r = s0 > 0 && s1 > 0 ? num / Math.sqrt(s0 * s1) : 0
			corr[lag] = r
			if (r > bestR) {
				bestR = r
				bestLag = lag
			}
		}
		if (bestR < VOICED_CORR || bestLag < 0) continue

		// 自相关常在周期的整数倍处都有峰；优先取第一个足够强的峰，降低把音高判低八度的概率
		let chosen = bestLag
		const strong = Math.max(0.55, bestR * 0.9)
		for (let lag = minLag + 1; lag < maxLag; lag++) {
			if (corr[lag] >= strong && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
				chosen = lag
				break
			}
		}
		let precise = chosen
		if (chosen > minLag && chosen < maxLag) {
			const a = corr[chosen - 1]
			const b = corr[chosen]
			const c = corr[chosen + 1]
			const denom = a - 2 * b + c
			if (Math.abs(denom) > 1e-9) {
				const delta = 0.5 * (a - c) / denom
				if (Math.abs(delta) < 1) precise = chosen + delta
			}
		}
		const hz = rate / precise
		if (!(hz >= minHz && hz <= maxHz)) continue
		voiced.push({ t: (start + frameLen / 2) / rate, hz })
	}

	if (voiced.length < 5) return null

	// 5 帧中值平滑，去掉个别跳点
	const smoothed = voiced.map((frame, index) => ({
		...frame,
		hz: median(voiced.slice(Math.max(0, index - 2), Math.min(voiced.length, index + 3)).map((item) => item.hz)),
	}))
	const n = smoothed.length
	const sorted = smoothed.map((frame) => frame.hz).sort((a, b) => a - b)
	const f0Median = median(sorted)
	const f0Low = percentile(sorted, 0.1)
	const f0High = percentile(sorted, 0.9)
	const rangeSt = 12 * Math.log2(Math.max(1, f0High) / Math.max(1, f0Low))

	const edgeCount = Math.max(1, Math.floor(n / 3))
	const startHz = median(smoothed.slice(0, edgeCount).map((frame) => frame.hz))
	const endHz = median(smoothed.slice(Math.max(0, n - edgeCount)).map((frame) => frame.hz))
	const deltaSt = 12 * Math.log2(Math.max(1, endHz) / Math.max(1, startHz))

	// 尾音：最后 15% 与前面 25% 比较
	const tailStart = Math.max(0, Math.floor(n * 0.85))
	const tailEnd = Math.max(tailStart + 1, n)
	const prevStart = Math.max(0, Math.floor(n * 0.6))
	const prevEnd = Math.max(prevStart + 1, Math.min(tailStart, n))
	const tailHz = median(smoothed.slice(tailStart, tailEnd).map((frame) => frame.hz))
	const prevHz = median(smoothed.slice(prevStart, prevEnd).map((frame) => frame.hz))
	const tailDeltaSt = 12 * Math.log2(Math.max(1, tailHz) / Math.max(1, prevHz))

	const trendThreshold = options.trendThresholdSt ?? 1.5
	const tailThreshold = options.tailThresholdSt ?? 2.0
	const rangeThreshold = options.rangeThresholdSt ?? 4
	let trend = 'flat'
	// 起伏明显、首尾净变化却相对较小 → 判为「起伏」而不是单向升降
	if (rangeSt >= rangeThreshold && Math.abs(deltaSt) < rangeSt * 0.38) trend = 'wave'
	else if (deltaSt >= trendThreshold) trend = 'rising'
	else if (deltaSt <= -trendThreshold) trend = 'falling'
	else if (rangeSt >= rangeThreshold) trend = 'wave'
	let tail = 'flat'
	if (tailDeltaSt >= tailThreshold) tail = 'rising'
	else if (tailDeltaSt <= -tailThreshold) tail = 'falling'

	const contourPoints = 16
	const contour = []
	for (let i = 0; i < contourPoints; i++) {
		const from = Math.floor(i * n / contourPoints)
		const to = Math.max(from + 1, Math.floor((i + 1) * n / contourPoints))
		contour.push(Math.round(median(smoothed.slice(from, Math.min(n, to)).map((frame) => frame.hz))))
	}

	return {
		f0Median: round(f0Median, 1),
		f0Low: round(f0Low, 1),
		f0High: round(f0High, 1),
		startHz: round(startHz, 1),
		endHz: round(endHz, 1),
		rangeSt: round(rangeSt, 2),
		deltaSt: round(deltaSt, 2),
		tailDeltaSt: round(tailDeltaSt, 2),
		trend,
		tail,
		contour,
		voicedRatio: round(voiced.length / Math.max(1, totalFrames), 2),
		voicedFrames: voiced.length,
	}
}

const TREND_LABELS = {
	rising: '音高上扬',
	falling: '音高下降',
	wave: '音高起伏',
	flat: '音高平缓',
}

/**
 * 把分析结果转成界面 / 给智能体的文字。
 */
export function describeProsody(prosody) {
	if (!prosody || !Number.isFinite(prosody.f0Median) || !Number.isFinite(prosody.rangeSt)) {
		return { label: '', tail: '', summary: '', note: '' }
	}
	const trend = TREND_LABELS[prosody.trend] || '音高变化'
	let tail = ''
	if (prosody.tail === 'rising' && prosody.trend !== 'rising') tail = '尾音上扬'
	else if (prosody.tail === 'falling' && prosody.trend !== 'falling') tail = '尾音下降'
	const tailSuffix = tail ? `，${tail}` : ''
	const hzText = prosody.trend === 'flat'
		? `约 ${Math.round(prosody.f0Median)} Hz`
		: `${Math.round(prosody.startHz)}→${Math.round(prosody.endHz)} Hz`
	const rangeText = Number(prosody.rangeSt).toFixed(1)
	return {
		label: `${trend}${tail ? `·${tail}` : ''}`,
		tail,
		summary: `${trend}${tailSuffix} · ${hzText} · 起伏 ${rangeText} 半音`,
		note: `（语调：${trend}${tailSuffix}，${hzText}，起伏 ${rangeText} 个半音）`,
	}
}

/** 把语调描述追加到听到的话后面，让智能体也能“听出”音高变化。 */
export function withProsodyNote(text, prosody) {
	const clean = String(text ?? '').trim()
	if (!clean) return ''
	const info = describeProsody(prosody)
	if (!info.note) return clean
	return `${clean} ${info.note}`
}

/** 把 16 点音高轮廓映射为 SVG polyline 坐标（0..width / 0..height）。 */
export function contourPolyline(contour, width = 96, height = 18, padding = 2) {
	if (!Array.isArray(contour) || contour.length === 0) return ''
	const values = contour.filter((v) => Number.isFinite(v))
	if (values.length === 0) return ''
	const min = Math.min(...values)
	const max = Math.max(...values)
	const span = max - min
	const innerW = Math.max(1, width - padding * 2)
	const innerH = Math.max(1, height - padding * 2)
	return values.map((value, index) => {
		const x = values.length === 1 ? width / 2 : padding + (index / (values.length - 1)) * innerW
		const ratio = span < 1e-6 ? 0.5 : (value - min) / span
		const y = padding + (1 - ratio) * innerH
		return `${round(x, 1)},${round(y, 1)}`
	}).join(' ')
}