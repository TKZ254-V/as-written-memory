/**
 * 《如是我闻》设置存储（浏览器 localStorage）。
 *
 * 设置全部是本地偏好，不写宿主配置、不上传。键：ru-shi-wo-wen:settings:v1。
 * 旧版《听说》的 ting-shuo:settings:v1 会在首次读取时自动迁移过来。
 * @module
 */

export const SETTINGS_KEY = 'ru-shi-wo-wen:settings:v1'
/** 旧版《听说》的设置键：仅用于升级迁移，不再写入。 */
export const LEGACY_SETTINGS_KEY = 'ting-shuo:settings:v1'

/** 识别语言候选（SenseVoice 公布的支持集合；最终以宿主 catalog 中 provider.languages 为准）。 */
export const LANGUAGE_CHOICES = ['auto', 'zh', 'en', 'yue', 'ja', 'ko']

export const DEFAULT_SETTINGS = Object.freeze({
	/** 自动朗读智能体新回复 */
	speakEnabled: true,
	/** 浏览器本地音色的 voiceURI；空串 = 自动挑一个中文本地音色 */
	voiceURI: '',
	/** 语速 0.5–2 */
	rate: 1,
	/** 音调 0–2 */
	pitch: 1,
	/** 音量 0–1 */
	volume: 1,
	/** 说：按句型和句子位置为每句话单独调节音高（关闭后所有句子都用上面的 pitch） */
	autoPitch: true,
	/** 说：逐句音调变化幅度 0–2（0 = 不变化，1 = 自然，2 = 更夸张） */
	pitchRange: 1,
	/** 听：从录音中本地分析音高（F0）变化并在任务条展示 */
	prosodyEnabled: true,
	/** 听：把语调描述附在送进会话的文字后面，让智能体也能感知音高变化 */
	prosodyToMessage: true,
	/** 识别到的话在草稿为空且空闲时自动发送 */
	autoSend: true,
	/** 朗读时检测到用户开口立即停读并录音 */
	bargeIn: true,
	/** 休息段（如《如我所书》休息中）听到的话：'hold' 暂存到醒来放回输入框，'discard' 直接丢弃 */
	restHeardPolicy: 'hold',
	/** 识别语言提示 */
	language: 'auto',
	/** VAD 起音阈值（dBFS） */
	vadThresholdDb: -45,
	/** 静音多久算一句说完（ms） */
	silenceMs: 900,
	/** 短于此时长视为噪声丢弃（ms） */
	minSpeechMs: 250,
	/** 单句最长录音（ms），实际还会被宿主 catalog.maxDurationSeconds 限制 */
	maxUtteranceMs: 15000,
	/** 是否列出非本地（云端）系统音色。默认关：只列本地音色，保证离线可用。 */
	showCloudVoices: false,
})

function clampNumber(value, min, max, fallback) {
	const n = typeof value === 'number' ? value : Number(value)
	if (!Number.isFinite(n)) return fallback
	return Math.min(max, Math.max(min, n))
}

function asBool(value, fallback) {
	return typeof value === 'boolean' ? value : fallback
}

/**
 * 把任意来源的对象规范化为合法设置：越界值收敛，未知字段丢弃，缺失字段用默认值。
 * @param {Record<string, any> | null | undefined} raw
 * @returns {typeof DEFAULT_SETTINGS}
 */
export function normalizeSettings(raw) {
	const source = raw && typeof raw === 'object' ? raw : {}
	const language = typeof source.language === 'string' && LANGUAGE_CHOICES.includes(source.language)
		? source.language
		: DEFAULT_SETTINGS.language
	const restHeardPolicy = source.restHeardPolicy === 'discard' ? 'discard' : DEFAULT_SETTINGS.restHeardPolicy
	const d = DEFAULT_SETTINGS
	return {
		speakEnabled: asBool(source.speakEnabled, d.speakEnabled),
		voiceURI: typeof source.voiceURI === 'string' ? source.voiceURI : d.voiceURI,
		rate: clampNumber(source.rate, 0.5, 2, d.rate),
		pitch: clampNumber(source.pitch, 0, 2, d.pitch),
		volume: clampNumber(source.volume, 0, 1, d.volume),
		autoPitch: asBool(source.autoPitch, d.autoPitch),
		pitchRange: clampNumber(source.pitchRange, 0, 2, d.pitchRange),
		prosodyEnabled: asBool(source.prosodyEnabled, d.prosodyEnabled),
		prosodyToMessage: asBool(source.prosodyToMessage, d.prosodyToMessage),
		autoSend: asBool(source.autoSend, d.autoSend),
		bargeIn: asBool(source.bargeIn, d.bargeIn),
		restHeardPolicy,
		language,
		vadThresholdDb: clampNumber(source.vadThresholdDb, -80, -20, d.vadThresholdDb),
		silenceMs: Math.round(clampNumber(source.silenceMs, 300, 3000, d.silenceMs)),
		minSpeechMs: Math.round(clampNumber(source.minSpeechMs, 100, 1500, d.minSpeechMs)),
		maxUtteranceMs: Math.round(clampNumber(source.maxUtteranceMs, 2000, 60000, d.maxUtteranceMs)),
		showCloudVoices: asBool(source.showCloudVoices, d.showCloudVoices),
	}
}

function safeStorage(storage) {
	if (storage) return storage
	try {
		const candidate = globalThis.localStorage
		if (candidate && typeof candidate.getItem === 'function') return candidate
	} catch {
		/* 隐私模式 / 无 localStorage：退化为内存 */
	}
	return null
}

/**
 * @param {{ storage?: Storage | null, key?: string }} [options]
 */
export function createSettingsStore(options = {}) {
	const storage = safeStorage(options.storage)
	const explicitKey = typeof options.key === 'string' && options.key !== '' ? options.key : null
	const key = explicitKey ?? SETTINGS_KEY
	// 旧版键迁移：正式设置键沿用 ting-shuo:settings:v1；预览页键 ru-shi-wo-wen-preview:* 对应旧 ting-shuo-preview:*
	const legacyKey = explicitKey
		? (explicitKey.startsWith('ru-shi-wo-wen') ? explicitKey.replace('ru-shi-wo-wen', 'ting-shuo') : null)
		: LEGACY_SETTINGS_KEY
	let current = DEFAULT_SETTINGS
	if (storage) {
		try {
			let raw = storage.getItem(key)
			let migrated = false
			if (raw == null && legacyKey) {
				raw = storage.getItem(legacyKey)
				migrated = raw != null
			}
			if (raw != null) {
				current = normalizeSettings(JSON.parse(raw))
				if (migrated) {
					try { storage.setItem(key, JSON.stringify(current)) } catch { /* 配额满时保留内存值 */ }
				}
			}
		} catch {
			current = DEFAULT_SETTINGS
		}
	}
	const listeners = new Set()

	const persist = () => {
		if (!storage) return
		try {
			storage.setItem(key, JSON.stringify(current))
		} catch {
			/* 配额满 / 禁用写入：保留内存值 */
		}
	}

	return {
		get() {
			return current
		},
		getSnapshot() {
			return current
		},
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		/**
		 * 合并补丁并持久化；值未变化时不广播。
		 * @param {Partial<typeof DEFAULT_SETTINGS>} patch
		 */
		patch(patch) {
			const next = normalizeSettings({ ...current, ...patch })
			let changed = false
			for (const k of Object.keys(DEFAULT_SETTINGS)) {
				if (next[k] !== current[k]) { changed = true; break }
			}
			if (!changed) return current
			current = next
			persist()
			for (const listener of [...listeners]) {
				try { listener(current) } catch (error) { console.error('[ru-shi-wo-wen] settings listener', error) }
			}
			return current
		},
		reset() {
			current = normalizeSettings({})
			persist()
			for (const listener of [...listeners]) {
				try { listener(current) } catch (error) { console.error('[ru-shi-wo-wen] settings listener', error) }
			}
			return current
		},
	}
}