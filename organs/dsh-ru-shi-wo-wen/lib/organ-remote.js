/**
 * 《如是我闻》器官自己的只读状态面。
 *
 * 浏览器不直接读 Node 文件；通过独立 remote 命名空间 `ruShiWoWen` 暴露去正文后的
 * 接入、作息门控和最近一次 daily-close 计数。这里不提供手动清理 / 补跑按钮：
 * 日终节奏只跟随基座 rofm，避免器官另建调度。
 * @module
 */

import { statSync } from 'node:fs'

export const ORGAN_REMOTE_SERVICE = 'ruShiWoWen'
export const ORGAN_REMOTE_NAMESPACE = 'ruShiWoWen'
export const ORGAN_REMOTE_VERSION = '0.1.4'
export const ORGAN_REMOTE_PROTOCOL = 1
export const ORGAN_METHOD_DESCRIPTOR = '@deepseek-ai/dsh-typert-protocol/remote-methods'

export const ORGAN_REMOTE_METHODS = Object.freeze([
	Object.freeze({ name: 'organStatus', params: null }),
])

function latestRow(rows, predicate) {
	for (let i = rows.length - 1; i >= 0; i -= 1) {
		const row = rows[i]
		if (row && typeof row === 'object' && predicate(row)) return row
	}
	return null
}

function publicClose(row) {
	if (!row) return null
	const numberOrNull = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
	return {
		at: typeof row.at === 'string' ? row.at : null,
		day: typeof row.day === 'string' ? row.day : null,
		runId: typeof row.runId === 'string' ? row.runId : null,
		flushedRecords: numberOrNull(row.flushedRecords),
		keptRecords: numberOrNull(row.keptRecords),
		archiveFiles: numberOrNull(row.archiveFiles),
		clearedCaches: numberOrNull(row.clearedCaches),
	}
}

/**
 * 把私有 JSONL 行汇总成 UI 可展示的最小状态；不返回原始行，避免后续误带语音正文。
 * @param {Array<any>} rows
 * @param {{ version?: string, slot?: string, registered?: boolean }} [meta]
 */
export function summarizeOrganLedger(rows, meta = {}) {
	const list = Array.isArray(rows) ? rows : []
	const connected = latestRow(list, (row) => row.kind === 'hub-connected')
	const disconnected = latestRow(list, (row) => row.kind === 'hub-disconnected')
	const schedule = latestRow(list, (row) => row.kind === 'schedule-received')
	const closed = latestRow(list, (row) => row.kind === 'daily-closed')
	// 按账本先后顺序还原门控与累计日终次数：
	// daily-close 压缩时会把区间内旧的 daily-closed 标记一起移走，所以累计值和当时的门控
	// 会写进新的 daily-closed 标记里继续往后带；旧版本没有这些字段的标记按 1 次计数。
	let gate = 'active'
	let legacyCloseCount = 0
	let storedCloseCount = 0
	for (const row of list) {
		if (!row || typeof row !== 'object') continue
		if (row.kind === 'schedule-paused') gate = 'paused'
		else if (row.kind === 'schedule-resumed') gate = 'active'
		else if (row.kind === 'daily-closed') {
			if (row.gate === 'paused' || row.gate === 'active') gate = row.gate
			if (typeof row.dailyCloseCount === 'number' && Number.isFinite(row.dailyCloseCount) && row.dailyCloseCount >= 1) {
				storedCloseCount = Math.max(storedCloseCount, Math.floor(row.dailyCloseCount))
			} else {
				legacyCloseCount += 1
			}
		}
	}
	const dailyCloseCount = Math.max(storedCloseCount, legacyCloseCount)
	let lastConnection = connected && (!disconnected || String(connected.at ?? '') >= String(disconnected.at ?? ''))
		? { state: 'connected', at: connected.at ?? null, slot: connected.slot ?? meta.slot ?? null }
		: disconnected
			? { state: 'disconnected', at: disconnected.at ?? null, reason: disconnected.reason ?? null }
			: { state: 'never', at: null }
	// 压缩可能把 hub-connected 行归档走；当前仍登记在中枢时按已连接报告。
	if (lastConnection.state === 'never' && meta.registered === true) {
		lastConnection = { state: 'connected', at: null, slot: meta.slot ?? null }
	}

	return {
		version: typeof meta.version === 'string' ? meta.version : '',
		slot: typeof meta.slot === 'string' ? meta.slot : '',
		registered: meta.registered === true,
		ledgerFile: '器官运行记录.jsonl',
		dailyDirName: '日终运行账',
		activeRecords: list.length,
		dailyCloseCount,
		gate,
		lastConnection,
		lastSchedule: schedule
			? { at: schedule.at ?? null, event: schedule.event ?? null, day: schedule.day ?? null, time: schedule.time ?? null }
			: null,
		lastClose: publicClose(closed),
	}
}

export function createOrganStatusReader(options = {}) {
	const { ledger, version, slot, isRegistered } = options
	// 状态轮询（客户端默认 15s）不修改账本：用文件 mtime + 大小做缓存键，
	// 账本没变时直接复用上次汇总，避免每次轮询都重新解析整本 JSONL。
	let cachedKey = null
	let cachedBody = null
	return async function readOrganStatus() {
		let key = null
		try {
			if (typeof ledger?.file === 'string') {
				// bigint stat：ino 能区分原子重写后的新文件，size + mtimeNs 能区分同一文件内的追写。
				const stat = statSync(ledger.file, { bigint: true })
				key = `${stat.dev}:${stat.ino}:${stat.size}:${stat.mtimeNs}`
			}
		} catch {
			key = null
		}
		let body = null
		if (key !== null && key === cachedKey && cachedBody) {
			body = cachedBody
		} else {
			const rows = typeof ledger?.readRows === 'function' ? ledger.readRows() : []
			body = summarizeOrganLedger(rows, { version, slot, registered: false })
			if (key !== null) {
				cachedKey = key
				cachedBody = body
			}
		}
		const registered = typeof isRegistered === 'function' ? isRegistered() : false
		if (registered && body.lastConnection.state !== 'connected') {
			// 压缩可能把 hub-connected 行归档走；当前仍登记在中枢时按已连接报告。
			return {
				...body,
				registered,
				lastConnection: { state: 'connected', at: null, slot: body.slot ?? null },
			}
		}
		return { ...body, registered }
	}
}

export class OrganRemoteService {
	constructor(readStatus) {
		this.readStatus = readStatus
		this.typertRemote = Object.freeze({
			service: this,
			serviceKey: ORGAN_REMOTE_SERVICE,
			namespace: ORGAN_REMOTE_NAMESPACE,
		})
	}

	async organStatus() {
		return this.readStatus()
	}
}

Object.defineProperty(OrganRemoteService.prototype, ORGAN_METHOD_DESCRIPTOR, {
	value: Object.freeze({
		version: ORGAN_REMOTE_PROTOCOL,
		methods: Object.freeze(
			ORGAN_REMOTE_METHODS.map((method) =>
				Object.freeze({ method: method.name, invocation: Object.freeze({ kind: 'direct' }) }),
			),
		),
	}),
	enumerable: false,
	writable: false,
	configurable: false,
})

/**
 * @param {any} ctx
 * @param {() => Promise<any>|any} readStatus
 */
export function installOrganRemote(ctx, readStatus) {
	const instance = new OrganRemoteService(readStatus)
	let dispose = null
	let mounted = false
	// Cordis 4.2 起直接读未 inject 的服务属性可能抛错：先走 ctx.get('reflect')，读不到再回退直接属性。
	// 两段分别 try，避免直接属性访问抛错时把原本可用的 ctx.get 结果一起吞掉。
	let reflect = null
	try {
		if (typeof ctx?.get === 'function') {
			const got = ctx.get('reflect')
			if (got && typeof got.provide === 'function') reflect = got
		}
	} catch {
		reflect = null
	}
	if (!reflect) {
		try {
			if (ctx?.reflect && typeof ctx.reflect.provide === 'function') reflect = ctx.reflect
		} catch {
			reflect = null
		}
	}
	try {
		if (reflect) {
			dispose = reflect.provide(ORGAN_REMOTE_SERVICE, instance)
			mounted = true
		}
	} catch {
		mounted = false
		dispose = null
	}
	return { instance, dispose, mounted }
}
