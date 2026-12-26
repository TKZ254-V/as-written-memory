/**
 * 听：DSH 本地语音识别桥（remote.speech）。
 *
 * 只使用宿主上的本地识别 Provider（优先 sensevoice-local，其次任意 location === 'host-local'），
 * 转写请求显式带 providerId，避免 0.3 的 auto 选到云端通道，保证离线可用。
 * remote 缺失（未启用「语音输入」Bundle）时不抛错，只把状态标为未连接，由 UI 引导。
 * @module
 */

export const LOCAL_PROVIDER_PREFERENCE = 'sensevoice-local'

/**
 * 从 catalog 里选一个本地识别 Provider。
 * @param {any} catalog
 * @returns {any | undefined}
 */
export function pickLocalProvider(catalog) {
	const providers = catalog && Array.isArray(catalog.providers) ? catalog.providers : []
	return providers.find((p) => p && p.id === LOCAL_PROVIDER_PREFERENCE && p.location !== 'cloud')
		?? providers.find((p) => p && p.location === 'host-local')
}

/** 准备阶段里视为「可用」的 phase。 */
const USABLE_PHASES = new Set(['ready', 'standby', 'waking'])
/** 准备阶段里视为「进行中」的 phase。 */
const BUSY_PHASES = new Set(['downloading', 'checking', 'loading', 'waking', 'cancelling'])

/**
 * 把 provider 的准备状态翻译成 UI 可用的描述。
 * @param {any | undefined} provider
 * @param {boolean} connected 是否已连上宿主 speech 服务
 * @returns {{ kind: 'missing'|'disconnected'|'ready'|'unprepared'|'busy'|'failed'|'unavailable', usable: boolean, label: string, percent: number | null, detail: string }}
 */
export function describePreparation(provider, connected = true) {
	if (!connected) {
		return {
			kind: 'disconnected', usable: false, label: '未启用语音输入 Bundle', percent: null,
			detail: '请在 DSH 插件管理中启用「语音输入」Bundle（含本地 SenseVoice 识别），然后刷新或重新打开本页面。',
		}
	}
	if (!provider) {
		return {
			kind: 'missing', usable: false, label: '没有本地识别器', percent: null,
			detail: '当前 DSH 配置里没有 location 为 host-local 的语音识别 Provider。请启用「语音输入」Bundle；0.2.2-rc.5 自带 sensevoice-local，0.3.x 需同时保留 sensevoice-local Provider。',
		}
	}
	const prep = provider.preparation || { phase: 'unprepared' }
	const phase = prep.phase
	if (USABLE_PHASES.has(phase)) {
		return { kind: 'ready', usable: true, label: '本地识别就绪', percent: null, detail: 'SenseVoice 本地模型已就绪，断网也能识别。第一次录音时才唤醒进程，可能需要一两秒。' }
	}
	if (phase === 'downloading') {
		const total = Number(prep.totalBytes) || 0
		const done = Number(prep.completedBytes) || 0
		const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null
		return {
			kind: 'busy', usable: false, percent,
			label: percent == null ? '正在下载离线模型…' : `正在下载离线模型 ${percent}%`,
			detail: total > 0 ? `这是唯一一次联网：下载本地识别模型（约 ${Math.round(total / 1024 / 1024)} MB），完成后即可离线使用。` : '正在下载本地识别模型，完成后即可离线使用。',
		}
	}
	if (BUSY_PHASES.has(phase)) {
		return { kind: 'busy', usable: false, label: '正在准备本地模型…', percent: null, detail: '正在校验并加载本地识别模型。' }
	}
	if (phase === 'failed') {
		return {
			kind: 'failed', usable: false, percent: null, label: '本地模型准备失败',
			detail: prep.message ? `准备失败：${prep.message}` : '准备失败，可重试。若完全离线，请预先放置模型目录。',
		}
	}
	if (phase === 'unavailable') {
		return { kind: 'unavailable', usable: false, label: '本地识别不可用', percent: null, detail: '本地识别 Provider 报告不可用；请检查 DSH 的语音输入配置。' }
	}
	if (phase === 'cancelled') {
		return { kind: 'unprepared', usable: false, label: '模型准备已取消', percent: null, detail: '点击「准备离线模型」可重新开始下载。' }
	}
	return {
		kind: 'unprepared', usable: false, label: '本地模型尚未准备', percent: null,
		detail: '首次使用需要准备一次离线模型（SenseVoiceSmall int8 约 239 MB，只下载一次）。完成后断网也能识别。',
	}
}

export class SpeechBridgeError extends Error {
	constructor(code, message) {
		super(message)
		this.name = 'SpeechBridgeError'
		this.code = code
	}
}

/**
 * 把宿主转写失败翻译为可读中文。
 * @param {any} error RemoteResult.ok === false 时的 error
 */
export function describeTranscribeError(error) {
	if (!error) return '识别失败'
	const code = error.code
	const details = error.details || {}
	if (code === 'speech/invalid-audio') {
		return details.reason === 'too-long'
			? '这段录音超过了识别服务的时长上限，请缩短后再说一次'
			: '录音格式不受支持或超过时长限制'
	}
	if (code === 'speech/transcription-failed') {
		const inner = details.code
		const map = {
			'invalid-audio': '录音格式不受支持或超过时长限制',
			'timeout': '本地识别超时，请再说一次',
			'service-error': '本地识别服务出错，请再说一次',
			'service-unavailable': '本地识别服务暂不可用，请确认模型已准备完成',
			'rate-limited': '识别请求过于频繁，请稍后再试',
			'sign-in-required': '当前识别通道需要登录；本插件只使用本地识别，请确认已启用 sensevoice-local',
			'api-key-invalid': '识别通道凭据无效；本插件只使用本地识别',
			'quota-exceeded': '识别额度已用尽；本插件只使用本地识别',
		}
		if (inner && map[inner]) return map[inner]
	}
	if (typeof error.message === 'string' && error.message.trim() !== '') return `识别失败：${error.message}`
	return '识别失败'
}

/**
 * @param {{ onChange?: (state: any) => void }} [options]
 */
export function createSpeechBridge(options = {}) {
	let remote = null
	let ns = null
	let stream = null
	let streamDisposing = null
	let followGeneration = 0
	let refreshGeneration = 0
	let pollTimer = null
	let state = {
		attached: false,
		connected: false,
		catalog: null,
		error: null,
		preparing: false,
	}

	const emit = (next) => {
		state = next
		try { options.onChange?.(state) } catch (error) { console.error('[ru-shi-wo-wen] speech onChange', error) }
	}
	const patch = (partial) => emit({ ...state, ...partial })

	const stopPolling = () => {
		if (pollTimer != null) { clearInterval(pollTimer); pollTimer = null }
	}

	const maybePoll = () => {
		const provider = pickLocalProvider(state.catalog)
		const phase = provider?.preparation?.phase
		if (BUSY_PHASES.has(phase)) {
			if (pollTimer == null) {
				pollTimer = setInterval(() => { void refresh() }, 1200)
			}
		} else {
			stopPolling()
		}
	}

	/** 主动拉取一次 catalog。 */
	async function refresh() {
		const currentNs = ns
		if (!currentNs) return
		const generation = ++refreshGeneration
		try {
			const result = await currentNs.catalog()
			// 请求返回前已卸载或已发起更新的刷新：丢弃过期结果，避免 detach 后被写回 connected: true。
			if (generation !== refreshGeneration || ns !== currentNs) return
			if (result && result.ok) {
				emit({ ...state, connected: true, catalog: result.value, error: null })
				maybePoll()
			} else if (result && !result.ok) {
				patch({ error: result.error?.message ?? '读取语音识别目录失败' })
			}
		} catch (error) {
			if (generation !== refreshGeneration || ns !== currentNs) return
			patch({ connected: false, error: error instanceof Error ? error.message : String(error) })
		}
	}

	/**
	 * 挂上宿主 remote（由 ctx.inject(['remote', 'remote.speech']) 触发）。
	 * @param {any} remoteService
	 * @param {any} speechNamespace
	 */
	function attach(remoteService, speechNamespace) {
		remote = remoteService
		ns = speechNamespace
		emit({ ...state, attached: true, connected: true, error: null })
		void refresh()
		// 订阅 catalog 流：拿到模型下载进度与 provider 状态变化。
		if (remote && typeof remote.$stream === 'function' && typeof ns.follow === 'function') {
			const generation = ++followGeneration
			try {
				stream = remote.$stream({
					name: 'ru-shi-wo-wen speech readiness',
					open: (signal) => ns.follow(signal),
					ended: () => new Error('speech catalog stream ended'),
					carrierFailed: () => { patch({ connected: false }) },
				})
				streamDisposing = (async () => {
					try {
						for await (const item of stream) {
							if (generation !== followGeneration) break
							const catalog = item && typeof item === 'object' && 'value' in item ? item.value : item
							item?.accept?.()
							emit({ ...state, connected: true, catalog, error: null })
							maybePoll()
						}
					} catch {
						if (generation === followGeneration) patch({ connected: false })
					}
				})()
			} catch {
				stream = null
			}
		}
	}

	/** 卸载宿主 remote。 */
	async function detach() {
		++followGeneration
		stopPolling()
		const disposing = streamDisposing
		const handle = stream
		stream = null
		streamDisposing = null
		remote = null
		ns = null
		try { await handle?.dispose?.() } catch { /* ignore */ }
		try { await disposing } catch { /* ignore */ }
		emit({ attached: false, connected: false, catalog: null, error: null, preparing: false })
	}

	/** 当前本地识别 Provider（读当前 catalog）。 */
	function localProvider() {
		return pickLocalProvider(state.catalog)
	}

	/** 当前可用性描述。 */
	function preparation() {
		return describePreparation(localProvider(), state.connected)
	}

	/** 开始准备本地模型（一次性下载/校验/加载）。 */
	async function prepare() {
		if (!ns) throw new SpeechBridgeError('not-attached', '尚未连接到 DSH 语音识别服务：请先启用「语音输入」Bundle')
		const provider = localProvider()
		if (!provider) throw new SpeechBridgeError('no-local-provider', '没有可用的本地识别 Provider')
		patch({ preparing: true, error: null })
		try {
			// 注意：宿主生成的 client remote 会校验实参个数，prepare(providerId, options?) 必须显式传第二个参数（可为 undefined），
			// 否则会报 “speech/prepare expected 2 argument(s), got 1”。0.2.2-rc.5 与 0.3.x 一致。
			const result = await ns.prepare(provider.id, undefined)
			if (result && !result.ok) {
				throw new SpeechBridgeError(result.error?.code ?? 'prepare-failed', result.error?.message ?? '准备本地模型失败')
			}
			await refresh()
			maybePoll()
		} catch (error) {
			patch({ preparing: false })
			if (error instanceof SpeechBridgeError) throw error
			throw new SpeechBridgeError('prepare-failed', error instanceof Error ? error.message : String(error))
		} finally {
			patch({ preparing: false })
		}
	}

	/** 取消准备。 */
	async function cancelPrepare() {
		if (!ns) return
		const provider = localProvider()
		if (!provider) return
		try { await ns.cancelPreparation?.(provider.id) } catch { /* ignore */ }
		await refresh()
	}

	/**
	 * 转写一段 16k 单声道 PCM16 WAV（base64），强制走本地 Provider。
	 * @param {string} audioBase64
	 * @param {{ language?: string, signal?: AbortSignal }} [opts]
	 * @returns {Promise<{ text: string }>}
	 */
	async function transcribe(audioBase64, opts = {}) {
		if (!ns) throw new SpeechBridgeError('not-attached', '未启用语音输入 Bundle，暂时无法识别')
		const provider = localProvider()
		if (!provider) throw new SpeechBridgeError('no-local-provider', '没有可用的本地识别器')
		const prep = describePreparation(provider, state.connected)
		if (!prep.usable) throw new SpeechBridgeError('not-ready', prep.kind === 'busy' ? '本地模型还在准备中，请稍候' : prep.label)
		const supported = Array.isArray(provider.languages) ? provider.languages : ['auto']
		const want = typeof opts.language === 'string' ? opts.language : 'auto'
		const language = supported.includes(want) ? want : 'auto'
		const request = { audioBase64, providerId: provider.id, language }
		let result
		try {
			result = await ns.transcribe(request, opts.signal)
		} catch (error) {
			if (opts.signal?.aborted) throw error
			throw new SpeechBridgeError('transport', error instanceof Error ? error.message : String(error))
		}
		if (!result || !result.ok) throw new SpeechBridgeError(result?.error?.code ?? 'transcription-failed', describeTranscribeError(result?.error))
		const text = typeof result.value?.text === 'string' ? result.value.text.trim() : ''
		return { text }
	}

	return {
		getState: () => state,
		subscribe(listener) {
			// runtime 通过 options.onChange 接入；这里保留一个轻量订阅口给测试/调试。
			return () => {}
		},
		attach,
		detach,
		refresh,
		localProvider,
		preparation,
		prepare,
		cancelPrepare,
		transcribe,
	}
}