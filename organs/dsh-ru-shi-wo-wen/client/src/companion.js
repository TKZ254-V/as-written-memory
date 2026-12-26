/**
 * 《如我所书》状态桥：只读对方的公开 restState（作息/休息段），
 * 不读取人格、记忆或留言正文。没有安装、版本不提供或调用失败时安静降级，
 * 由 conversation.blocks 软锁继续承担会话级门控。
 * @module
 */

/** 《如我所书》中枢在 DSH remote 上注册的命名空间（0.8.0 起由基座自带；1.3.0 起优先读它）。 */
export const HUB_NAMESPACE = 'shengWuZhong'
/** 旧入口：《如我所书》旧版在 DSH remote 上注册的命名空间（中枢命名空间不可用时回退用它）。 */
export const COMPANION_NAMESPACE = 'ruWoSuShu'
/** 优先顺序：先《如我所书》中枢，再回退《如我所书》旧接口。 */
export const COMPANION_NAMESPACES = [HUB_NAMESPACE, COMPANION_NAMESPACE]
/** 与《如我所书》休息条一致的刷新节奏（毫秒）。 */
export const COMPANION_POLL_MS = 15000

export function initialCompanionState() {
	return {
		attached: false,
		connected: false,
		resting: false,
		mainSessionId: null,
		since: null,
		until: null,
		window: '',
		fetchedAt: 0,
		error: null,
	}
}

function normalizeClockPoint(value) {
	if (!value || typeof value !== 'object') return null
	const date = typeof value.date === 'string' ? value.date.trim() : ''
	const time = typeof value.time === 'string' ? value.time.trim() : ''
	if (date === '' && time === '') return null
	return { date, time }
}

/**
 * 把《如我所书》restState 的公开字段收敛成最小状态；不保留 letters 等正文数据。
 * @param {any} raw
 */
export function normalizeRestState(raw) {
	if (!raw || typeof raw !== 'object') return null
	return {
		resting: raw.resting === true,
		mainSessionId: typeof raw.mainSessionId === 'string' && raw.mainSessionId.trim() !== '' ? raw.mainSessionId.trim() : null,
		since: normalizeClockPoint(raw.since),
		until: normalizeClockPoint(raw.until),
		window: typeof raw.window === 'string' ? raw.window.trim() : '',
	}
}

/**
 * DSH remote 命名空间方法直接返回 `{ ok, value }`；也兼容测试/旧适配器直接返回状态对象。
 * @param {any} result
 * @returns {{ ok: boolean, value?: any, error?: string }}
 */
export function unwrapRemoteResult(result) {
	if (result && typeof result === 'object' && Object.prototype.hasOwnProperty.call(result, 'ok')) {
		if (result.ok === false) {
			const error = result.error
			return { ok: false, error: typeof error === 'string' ? error : (error?.message || 'restState 调用失败') }
		}
		return { ok: true, value: result.value }
	}
	return { ok: true, value: result }
}

export function formatCompanionWindow(companion) {
	if (!companion?.resting) return ''
	if (connectionText(companion.window) !== '') return companion.window
	const start = companion.since?.time
	const end = companion.until?.time
	return start && end ? `${start}–${end}` : ''
}

function connectionText(value) {
	return typeof value === 'string' ? value.trim() : ''
}