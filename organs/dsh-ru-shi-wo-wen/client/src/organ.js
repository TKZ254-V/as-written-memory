/**
 * 《如是我闻》自己的宿主状态桥。
 * 只接收去正文后的账本计数与最近一次日终落盘结果；浏览器草稿 / 收件箱仍由页面自己保留。
 * @module
 */

export const ORGAN_NAMESPACE = 'ruShiWoWen'
export const ORGAN_POLL_MS = 15000

export function initialOrganState() {
	return {
		attached: false,
		connected: false,
		version: '',
		slot: '',
		registered: false,
		gate: 'unknown',
		activeRecords: null,
		dailyCloseCount: 0,
		lastClose: null,
		lastSchedule: null,
		lastConnection: null,
		fetchedAt: 0,
		error: null,
	}
}

function textOrNull(value) {
	return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

function countOrNull(value) {
	return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function normalizeClose(raw) {
	if (!raw || typeof raw !== 'object') return null
	return {
		at: textOrNull(raw.at),
		day: textOrNull(raw.day),
		runId: textOrNull(raw.runId),
		flushedRecords: countOrNull(raw.flushedRecords),
		keptRecords: countOrNull(raw.keptRecords),
		archiveFiles: countOrNull(raw.archiveFiles),
		clearedCaches: countOrNull(raw.clearedCaches),
	}
}

/** @param {any} raw */
export function normalizeOrganStatus(raw) {
	if (!raw || typeof raw !== 'object') return null
	const gate = raw.gate === 'paused' || raw.gate === 'active' ? raw.gate : 'unknown'
	return {
		version: textOrNull(raw.version) ?? '',
		slot: textOrNull(raw.slot) ?? '',
		registered: raw.registered === true,
		gate,
		activeRecords: countOrNull(raw.activeRecords),
		dailyCloseCount: countOrNull(raw.dailyCloseCount) ?? 0,
		lastClose: normalizeClose(raw.lastClose),
		lastSchedule: raw.lastSchedule && typeof raw.lastSchedule === 'object'
			? {
				at: textOrNull(raw.lastSchedule.at),
				event: textOrNull(raw.lastSchedule.event),
				day: textOrNull(raw.lastSchedule.day),
				time: textOrNull(raw.lastSchedule.time),
			}
			: null,
		lastConnection: raw.lastConnection && typeof raw.lastConnection === 'object'
			? { state: textOrNull(raw.lastConnection.state), at: textOrNull(raw.lastConnection.at) }
			: null,
	}
}

/**
 * remote 可能返回 `{ ok, value }`，也可能直接返回状态。
 * @param {any} result
 */
export function unwrapOrganResult(result) {
	if (result && typeof result === 'object' && Object.prototype.hasOwnProperty.call(result, 'ok')) {
		if (result.ok === false) {
			const error = result.error
			return { ok: false, error: typeof error === 'string' ? error : (error?.message || 'organStatus 调用失败') }
		}
		return { ok: true, value: result.value }
	}
	return { ok: true, value: result }
}

export function formatOrganTime(iso) {
	if (!iso) return ''
	const date = new Date(iso)
	if (Number.isNaN(date.getTime())) return ''
	const pad = (n) => String(n).padStart(2, '0')
	return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function briefErrorText(value, max = 28) {
	const text = typeof value === 'string' ? value.trim() : ''
	if (!text) return '未知错误'
	return text.length > max ? `${text.slice(0, max)}…` : text
}

/**
 * 器官状态卡文案：把运行状态归一成 标题 / 说明 / 样式态。
 * 读取失败时 attached=true 且 connected=false 且 error 非空，必须先判 error，
 * 否则会被「正在读取…」的分支吞掉，用户永远看不到失败与自动重试提示。
 */
export function organStatusOf(organ) {
	const close = organ?.lastClose
	if (organ?.connected) {
		if (close?.day) {
			const time = formatOrganTime(close.at)
			const flushed = typeof close.flushedRecords === 'number' ? close.flushedRecords : 0
			const kept = typeof close.keptRecords === 'number' ? close.keptRecords : 0
			return {
				kind: 'ready',
				title: organ.registered ? '器官账本在线 · 已接收日终信号' : '器官账本可读 · 当前未登记到中枢',
				detail: `${close.day}${time ? ` ${time}` : ''} 落盘 ${flushed} 条区间运行记录，活跃账本保留 ${kept} 条；基础设置、未发送草稿和休息收件箱不会被清空。`,
			}
		}
		return {
			kind: 'ready',
			title: organ.registered ? '器官账本在线 · 等待 rofm 日终信号' : '器官账本可读 · 当前未登记到中枢',
			detail: '真实 rofm 成功后，中枢会发送 daily-close；收到后才落盘本次 rofm 区间的运行日志并压缩活跃账本。',
		}
	}
	if (organ?.attached) {
		if (organ?.error) {
			return {
				kind: 'failed',
				title: '器官运行状态暂时读取失败',
				detail: `最近一次读取失败（${briefErrorText(organ.error)}）；日终落盘仍由宿主器官执行，稍后自动重试。`,
			}
		}
		return { kind: 'idle', title: '正在读取器官运行状态…', detail: '日终落盘由 DSH 宿主中的器官插件执行；浏览器只显示去正文后的计数。' }
	}
	return {
		kind: 'idle',
		title: '日终收尾跟随基座 rofm',
		detail: organ?.error
			? `器官状态接口暂不可读（${briefErrorText(organ.error, 24)}）；不影响宿主接收 daily-close 和写私有运行账。`
			: '宿主器官收到 daily-close 后落盘区间运行账；本页草稿与休息暂存按你的确认保留。',
	}
}
