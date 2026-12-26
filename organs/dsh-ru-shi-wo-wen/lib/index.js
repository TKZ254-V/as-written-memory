/**
 * 《如是我闻》—— DeepSeek Harness 客户端语音插件的宿主（Node）入口。
 *
 * 本插件是纯本地 / 离线链路，能力全部在浏览器端（lib/client.js）：
 *   - 听：麦克风采集 → VAD → 16k WAV → 宿主 speech remote 的本地
 *         sensevoice-local Provider 转写 → 文字送进当前会话；
 *   - 说：浏览器 / 操作系统本地音色（speechSynthesis）朗读智能体回复，
 *         音色、语速、音调、音量可调；
 *   - 反馈：听到的话成为用户消息，智能体回复后被朗读。
 *
 * 宿主侧只需要一个可被 Cordis Loader 挂载的插件条目，让 client-modules 能把
 * 本包的 dsh.client 模块加入启动图；另外把自己登记为基座《如我所书》中枢的
 * ear-mouth（耳朵 + 口）器官：只登记、读 restState、听节律事件，不碰人格 /
 * 记忆 / 作息数据。刻意不 import 任何 `@deepseek-ai/*` 包，不依赖宿主私有 API，
 * 因此兼容 DSH 0.2.2-rc.5 及以上（含 0.3.x / 0.4.x）。
 * @module
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createOrganStatusReader, installOrganRemote, ORGAN_REMOTE_NAMESPACE } from './organ-remote.js'

/** Cordis 插件名（与 package.json 的 dsh 配置、cordis.patch.yml 的 id 对应）。 */
export const name = 'ru-shi-wo-wen'

/** 《如我所书》0.8.0 起由基座自带中枢；服务名与 remote 命名空间都是 shengWuZhong。 */
export const HUB_SERVICE = 'shengWuZhong'

/** 器官槽位：耳朵 + 口。 */
export const hubSlot = 'ear-mouth'

/** 插件版本（与 package.json / package-lock.json 同步；随登记进《如我所书》中枢的模块清单）。 */
export const PACKAGE_VERSION = '0.1.4'

/** 器官只接收中枢的作息 / 节律通道；daily-close 是 rofm 后的日终收尾信号。 */
export const RHYTHM_EVENTS = Object.freeze(['wake', 'sleep', 'rest-start', 'rest-end', 'reminder'])
export const DAILY_CLOSE_EVENT = 'daily-close'

/** 器官自己的运行账文件名；不记录听到的话、回复正文、人格或记忆。 */
export const LEDGER_FILE = '器官运行记录.jsonl'

/** 每次 rofm 区间落盘后的日终账目录。 */
export const LEDGER_DAILY_DIR = '日终运行账'

const LEDGER_DETAIL_FIELDS = Object.freeze([
	'event', 'slot', 'moduleVersion', 'reason', 'day', 'time', 'window', 'source', 'trigger',
	'via', 'firstToday', 'resting', 'runId', 'start', 'end', 'flushedRecords', 'removedRecords',
	'keptRecords', 'archiveFiles', 'clearedCaches', 'resetCounters',
	// 日终压缩后仍要延续的派生状态：累计落盘次数与压缩时的作息门控（paused / active）。
	'dailyCloseCount', 'gate',
])

function pad2(value) {
	return String(value).padStart(2, '0')
}

function dateKeyFromMs(ms) {
	const date = new Date(ms)
	return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function safeFilePart(value, fallback) {
	const cleaned = String(value ?? '').replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '').slice(0, 80)
	return cleaned || fallback
}

export function resolveDataDir(config = {}, env = process.env) {
	const explicit = typeof config.dataDir === 'string' ? config.dataDir.trim() : ''
	if (explicit) return explicit
	const ownEnv = typeof env.RU_SHI_WO_WEN_DATA_DIR === 'string' ? env.RU_SHI_WO_WEN_DATA_DIR.trim() : ''
	if (ownEnv) return ownEnv
	const dshHome = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== ''
		? env.DSH_HOME.trim()
		: join(homedir(), '.dsh')
	return join(dshHome, 'ru-shi-wo-wen')
}

/**
 * 器官私有 JSONL 账本。中枢只保存真实上下线；器官收到作息、暂停 / 恢复和日终落盘结果由这里自记。
 * 写账本失败不能影响语音插件登记和正常运行。
 */
export function createOrganLedger(dataDir, options = {}) {
	const file = join(dataDir, LEDGER_FILE)
	const now = typeof options.now === 'function' ? options.now : () => Date.now()
	const logger = options.logger ?? null

	function append(kind, detail = {}) {
		try {
			mkdirSync(dataDir, { recursive: true })
			const safeDetail = {}
			if (detail && typeof detail === 'object') {
				for (const key of LEDGER_DETAIL_FIELDS) {
					const value = detail[key]
					if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null) {
						safeDetail[key] = value
					}
				}
			}
			const row = {
				version: 1,
				at: new Date(now()).toISOString(),
				kind,
				...safeDetail,
			}
			appendFileSync(file, `${JSON.stringify(row)}\n`, 'utf8')
			return row
		} catch (error) {
			logger?.warn?.(`器官运行账写入失败（不影响语音功能）：${String(error?.message ?? error)}`)
			return null
		}
	}

	function readRows() {
		if (!existsSync(file)) return []
		const text = readFileSync(file, 'utf8')
		const rows = []
		for (const line of text.split(/\r?\n/)) {
			const trimmed = line.trim()
			if (!trimmed) continue
			try {
				const row = JSON.parse(trimmed)
				// 合法 JSON 但不是账本行（缺 kind / 不是对象）同样按损坏行保留原文，不能静默丢掉。
				if (row && typeof row === 'object' && typeof row.kind === 'string') rows.push(row)
				else rows.push({ kind: 'unparsed', raw: trimmed })
			} catch {
				// 损坏行保留在原文件中，归档重写时不丢弃；交由人工排查。
				rows.push({ kind: 'unparsed', raw: trimmed })
			}
		}
		return rows
	}

	/** 重写活跃账本 / 生成归档时：损坏行按原样写回，不包成 JSON。 */
	function serializeLedgerRow(row) {
		if (row && row.kind === 'unparsed' && typeof row.raw === 'string') return row.raw
		return JSON.stringify(row)
	}

	function writeFileAtomic(target, content, tempFile) {
		writeFileSync(tempFile, content, 'utf8')
		renameSync(tempFile, target)
	}

	function closeWindow(options = {}) {
		const day = typeof options.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(options.day)
			? options.day
			: dateKeyFromMs(now())
		const startMs = Date.parse(options.start ?? options.window?.start ?? '')
		const endMs = Date.parse(options.end ?? options.window?.end ?? '')
		const hasRange = Number.isFinite(startMs) && Number.isFinite(endMs) && startMs <= endMs
		const runId = safeFilePart(options.runId, `rofm-${day}-${now()}`)
		const rows = readRows()
		const flushedRows = []
		const keptRows = []
		for (const row of rows) {
			const rowMs = Date.parse(typeof row.at === 'string' ? row.at : '')
			const inWindow = hasRange
				? Number.isFinite(rowMs) && rowMs >= startMs && rowMs <= endMs
				: typeof row.at === 'string' && row.at.slice(0, 10) === day
			// 损坏行无法判断时间，保留在活跃账本中，避免日终清理吞掉排查线索。
			if (row.kind !== 'unparsed' && inWindow) flushedRows.push(row)
			else keptRows.push(row)
		}

		// 累计日终次数与当前作息门控是压缩后仍要保留的派生状态：
		// 区间归档可能把上一天的 daily-closed 标记、最近的 pause / resume 一起移走，
		// 重写活跃账本前先把它们汇总进本次 daily-closed 标记，读数端就不会因为压缩而回退。
		let legacyCloseCount = 0
		let storedCloseCount = 0
		let gate = null
		let previousClose = null
		for (const row of rows) {
			if (!row || typeof row !== 'object') continue
			if (row.kind === 'daily-closed') {
				previousClose = row
				// 新版标记带累计值；旧版标记没有该字段，一条标记至少代表 1 次日终。
				if (typeof row.dailyCloseCount === 'number' && Number.isFinite(row.dailyCloseCount) && row.dailyCloseCount >= 1) {
					storedCloseCount = Math.max(storedCloseCount, Math.floor(row.dailyCloseCount))
				} else {
					legacyCloseCount += 1
				}
				if (row.gate === 'paused' || row.gate === 'active') gate = row.gate
			} else if (row.kind === 'schedule-paused') {
				gate = 'paused'
			} else if (row.kind === 'schedule-resumed') {
				gate = 'active'
			}
		}
		let dailyCloseCount = Math.max(storedCloseCount, legacyCloseCount)

		const rangeFields = hasRange ? { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString() } : {}
		// 同一 runId 重复投递且区间内已无新记录：幂等返回，不重复累计次数、不重复归档。
		if (flushedRows.length === 0 && previousClose && previousClose.day === day && previousClose.runId === runId) {
			return {
				day,
				runId,
				...rangeFields,
				flushedRecords: 0,
				removedRecords: 0,
				keptRecords: keptRows.length,
				archiveFiles: 0,
				clearedCaches: 0,
				resetCounters: 0,
				dailyCloseCount,
				...(gate ? { gate } : {}),
			}
		}
		dailyCloseCount += 1

		let archiveFile = ''
		if (flushedRows.length > 0) {
			const dailyDir = join(dataDir, LEDGER_DAILY_DIR)
			mkdirSync(dailyDir, { recursive: true })
			archiveFile = join(dailyDir, `${day}-${runId}.jsonl`)
			// 同一 runId 再次落盘（窗口内后续又来了新记录）时合并进原归档，不覆盖已有日终账。
			const existing = existsSync(archiveFile) ? readFileSync(archiveFile, 'utf8') : ''
			const prefix = existing && !existing.endsWith('\n') ? `${existing}\n` : existing
			const batch = `${flushedRows.map((row) => JSON.stringify(row)).join('\n')}\n`
			writeFileAtomic(archiveFile, `${prefix}${batch}`, join(dailyDir, `.${day}-${runId}.jsonl.tmp-${process.pid}`))
			writeFileAtomic(
				file,
				keptRows.map(serializeLedgerRow).join('\n') + (keptRows.length ? '\n' : ''),
				join(dataDir, `.${LEDGER_FILE}.tmp-${process.pid}`),
			)
		}

		const result = {
			day,
			runId,
			...rangeFields,
			flushedRecords: flushedRows.length,
			removedRecords: flushedRows.length,
			keptRecords: keptRows.length,
			archiveFiles: archiveFile ? 1 : 0,
			// 浏览器里的未发送草稿 / 休息收件箱属于待处理内容，日终信号不清空；
			// 宿主侧没有额外内存缓存，这里只报告账本压缩结果。
			clearedCaches: 0,
			resetCounters: 0,
			dailyCloseCount,
			...(gate ? { gate } : {}),
		}
		append('daily-closed', result)
		return result
	}

	return { file, dailyDir: join(dataDir, LEDGER_DAILY_DIR), append, closeWindow, readRows }
}

/**
 * 宿主侧没有需要注册的服务：语音读写都发生在浏览器里。
 * 这里保留 apply 供 Cordis Loader 正常挂载；配置项一律可省略。
 * @param {any} ctx 宿主上下文
 * @param {Record<string, any>} [_config] 插件配置（不使用）
 */
export function apply(ctx, _config) {
	const logger = {
		info: (m) => {
			try {
				ctx?.logger?.info?.(`ru-shi-wo-wen: ${m}`)
			} catch {}
		},
		warn: (m) => {
			try {
				ctx?.logger?.warn?.(`ru-shi-wo-wen: ${m}`)
			} catch {}
		},
	}

	const dataDir = resolveDataDir(_config)
	const ledger = createOrganLedger(dataDir, { logger })

	// 器官只登记、读状态、听作息通道；中枢没装或还是旧版（无 registerModule）时安静独立运行。
	// 朗读 / 识别全在浏览器端，休息段状态由客户端读 remote.shengWuZhong（回退 remote.ruWoSuShu）。
	// 中枢比本插件晚加载时（DSH 按 profile 的 bundles 顺序挂载），用 ctx.inject 等服务就绪后补登记。
	let registration = null
	let registeredHub = null
	let watchStop = null
	let warnedError = ''
	const readOrganStatus = createOrganStatusReader({
		ledger,
		version: PACKAGE_VERSION,
		slot: hubSlot,
		isRegistered: () => registration !== null,
	})
	const organRemote = installOrganRemote(ctx, readOrganStatus)
	if (organRemote.mounted) logger.info(`器官状态接口已就绪：${ORGAN_REMOTE_NAMESPACE}.organStatus`)
	const onEvent = async (event, detail) => {
		if (event === DAILY_CLOSE_EVENT) {
			logger.info(`收到《如我所书》日终信号：${detail?.runId || detail?.day || ''}`)
			return ledger.closeWindow(detail && typeof detail === 'object' ? detail : {})
		}
		if (!RHYTHM_EVENTS.includes(event)) return
		const when = typeof detail?.time === 'string' && detail.time !== '' ? `（${detail.time}）` : ''
		logger.info(`收到《如我所书》中枢作息事件：${event}${when}`)
		ledger.append('schedule-received', { event, ...(detail && typeof detail === 'object' ? detail : {}) })
		if (event === 'sleep' || event === 'rest-start') ledger.append('schedule-paused', { event })
		if (event === 'wake' || event === 'rest-end') ledger.append('schedule-resumed', { event })
	}
	const attach = () => {
		let hub = null
		try {
			hub = ctx?.get?.(HUB_SERVICE) ?? null
		} catch {
			hub = null
		}
		if (!hub || typeof hub.registerModule !== 'function') return false
		// 同一个中枢实例且登记还在：不重复登记。
		if (registration && registeredHub === hub) return true
		if (registration) {
			// 中枢实例已更换（DSH 热重载 / 重建基座）：旧登记随旧中枢作废，
			// 在器官自己的账上记一次断开，再到新中枢重新接入。
			const stale = registration
			registration = null
			registeredHub = null
			try {
				stale.dispose?.()
			} catch {
				// 旧中枢可能已经清理过，忽略
			}
			ledger.append('hub-disconnected', { slot: hubSlot, reason: 'hub-reloaded' })
		}
		try {
			const nextRegistration = hub.registerModule({
				slot: hubSlot,
				id: 'ru-shi-wo-wen',
				name: '如是我闻',
				version: PACKAGE_VERSION,
				capabilities: ['listen', 'speak', 'rest-state-reader', 'rhythm-event-listener', 'daily-close-handler'],
				onEvent,
			})
			if (!nextRegistration) throw new Error('中枢未返回登记句柄')
			registration = nextRegistration
			registeredHub = hub
			ledger.append('hub-connected', { slot: hubSlot, moduleVersion: PACKAGE_VERSION })
			warnedError = ''
			logger.info('已接入《如我所书》中枢：槽位 ear-mouth（耳朵 + 口）')
			return true
		} catch (error) {
			registration = null
			registeredHub = null
			const message = String(error?.message ?? error)
			if (message !== warnedError) {
				warnedError = message
				logger.warn(`接入《如我所书》中枢失败：${message}`)
			}
			return false
		}
	}
	// 先立即尝试接入；同时总是挂上后续监听：中枢热重载后同一插件实例要能重新登记。
	attach()
	let watching = false
	try {
		if (typeof ctx?.inject === 'function') {
			const fork = ctx.inject([HUB_SERVICE], () => {
				attach()
			})
			watchStop = () => {
				try {
					fork?.dispose?.()
				} catch {
					// 忽略
				}
			}
			watching = true
		}
	} catch {
		watching = false
	}
	if (!watching) {
		// 没有 ctx.inject 的旧宿主：未登记时 150ms 短轮询补登记；已登记后放慢到 1s 校验中枢实例是否更换。
		let pollTimer = null
		let delay = 150
		const schedulePoll = () => {
			pollTimer = setTimeout(() => {
				pollTimer = null
				const ok = attach()
				delay = ok ? 1000 : 150
				schedulePoll()
			}, delay)
			if (pollTimer && typeof pollTimer.unref === 'function') pollTimer.unref()
		}
		schedulePoll()
		watchStop = () => {
			if (pollTimer) clearTimeout(pollTimer)
			pollTimer = null
		}
	}
	if (typeof ctx?.effect === 'function') {
		ctx.effect(() => () => {
			try {
				organRemote.dispose?.()
			} catch {}
			try {
				watchStop?.()
			} catch {}
			try {
				if (registration) {
					const removed = registration.dispose?.()
					if (removed !== false) ledger.append('hub-disconnected', { slot: hubSlot, reason: 'plugin-disposed' })
				}
			} catch {
				// 忽略
			}
			registration = null
			registeredHub = null
		}, 'ru-shi-wo-wen: hub slot')
	}
}

export default { name, apply }