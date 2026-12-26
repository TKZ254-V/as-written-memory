/**
 * 极简语音活动检测（VAD）状态机 —— 纯逻辑、可单测。
 *
 * 输入：每帧的 dBFS（约 50 ms 一帧）与时间戳。
 * 输出事件：speech-start / speech-end / speech-discard。
 * 起音需要连续 startFrames 帧超过阈值（防单帧尖峰）；静音持续 silenceMs 收句；
 * 满 maxUtteranceMs 强制收句；短于 minSpeechMs 的片段按噪声丢弃。
 * @module
 */

export class VadMachine {
	/**
	 * @param {{
	 *   thresholdDb?: number,
	 *   silenceMs?: number,
	 *   minSpeechMs?: number,
	 *   maxUtteranceMs?: number,
	 *   frameMs?: number,
	 *   startFrames?: number,
	 *   releaseHysteresisDb?: number,
	 * }} [options]
	 */
	constructor(options = {}) {
		this.frameMs = options.frameMs ?? 50
		this.cfg = {
			thresholdDb: options.thresholdDb ?? -45,
			silenceMs: options.silenceMs ?? 900,
			minSpeechMs: options.minSpeechMs ?? 250,
			maxUtteranceMs: options.maxUtteranceMs ?? 15000,
			startFrames: Math.max(1, options.startFrames ?? 2),
			releaseHysteresisDb: options.releaseHysteresisDb ?? 6,
		}
		this.inSpeech = false
		this.aboveCount = 0
		this.startAt = 0
		this.lastVoiceAt = 0
		this.silenceSince = null
		this.peakDb = -Infinity
	}

	/** 更新阈值 / 时长参数（正在说话时生效于当前句）。 */
	configure(partial) {
		Object.assign(this.cfg, partial)
		if (this.cfg.startFrames < 1) this.cfg.startFrames = 1
	}

	/** 回到静默状态（取消当前句）。 */
	reset() {
		this.inSpeech = false
		this.aboveCount = 0
		this.startAt = 0
		this.lastVoiceAt = 0
		this.silenceSince = null
		this.peakDb = -Infinity
	}

	/**
	 * @param {number} db 当前帧 dBFS（静音约 -80，正常说话 -35 ~ -10）
	 * @param {number} nowMs 单调时间戳（ms）
	 * @returns {Array<{type:'speech-start'}|{type:'speech-end',durationMs:number,peakDb:number,truncated?:boolean}|{type:'speech-discard',durationMs:number,reason:'too-short'}>}
	 */
	push(db, nowMs) {
		const events = []
		const cfg = this.cfg
		if (!this.inSpeech) {
			if (db >= cfg.thresholdDb) {
				this.aboveCount += 1
				if (this.aboveCount >= cfg.startFrames) {
					this.inSpeech = true
					this.startAt = nowMs - (cfg.startFrames - 1) * this.frameMs
					this.lastVoiceAt = nowMs
					this.silenceSince = null
					this.peakDb = db
					events.push({ type: 'speech-start' })
				}
			} else {
				this.aboveCount = 0
			}
			return events
		}

		if (db > this.peakDb) this.peakDb = db
		if (db >= cfg.thresholdDb - cfg.releaseHysteresisDb) {
			this.lastVoiceAt = nowMs
			this.silenceSince = null
		} else if (this.silenceSince == null) {
			this.silenceSince = nowMs
		}

		const elapsed = nowMs - this.startAt
		if (this.silenceSince != null && nowMs - this.silenceSince >= cfg.silenceMs) {
			this.finish(elapsed, nowMs, false, events)
		} else if (elapsed >= cfg.maxUtteranceMs) {
			this.finish(elapsed, nowMs, true, events)
		}
		return events
	}

	finish(elapsed, nowMs, truncated, events) {
		const voiceDuration = Math.max(0, this.lastVoiceAt - this.startAt)
		if (voiceDuration >= this.cfg.minSpeechMs) {
			events.push({
				type: 'speech-end',
				durationMs: Math.min(elapsed, nowMs - this.startAt),
				peakDb: Number.isFinite(this.peakDb) ? this.peakDb : -80,
				...(truncated ? { truncated: true } : {}),
			})
		} else {
			events.push({ type: 'speech-discard', durationMs: voiceDuration, reason: 'too-short' })
		}
		this.reset()
	}
}

/**
 * 计算一帧浮点采样的 dBFS 与 RMS。
 * @param {Float32Array} samples
 * @returns {{ db: number, rms: number }}
 */
export function frameLevel(samples) {
	let sum = 0
	for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
	const rms = Math.sqrt(sum / Math.max(1, samples.length))
	const db = rms <= 1e-7 ? -100 : 20 * Math.log10(rms)
	return { db, rms }
}