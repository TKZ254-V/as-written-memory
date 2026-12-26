/**
 * 《如我所书》中枢接口（基座自带，不是独立插件）。
 *
 * 基座 = 脑 + 脑干：人格、记忆、作息与中枢都由《如我所书》自己持有。
 * 本文件只做「神经」——把基座已有的状态与节律露给器官插件：
 *   - 槽位登记：registerModule / slots / module
 *   - 当前作息：restState（只含休息段与主桌指针，不含留言、人格、记忆）
 *   - 主桌：mainDesk / isCurrentMain
 *   - 事件：wake / sleep / rest-start / rest-end / main-desk-change / state-change …
 *
 * 器官插件（《如是我闻》的 ear-mouth，《所见所得》的 eyes，以后的手 / 脚）只能：
 *   1. 登记一个槽位，说明自己是谁、会听什么事件；
 *   2. 读公开的 restState / mainDesk；
 *   3. 用 on / off 或登记时的 onEvent 听事件。
 * 人格、记忆、作息数据的读写仍归基座，器官模块不能提供 mainDesk / applyText 覆写基座。
 */
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { effectiveEntries } from './schedule.js'
import { relayActive, relayEvents, relayFirstWake, relayRestForDay } from './schedule-relay.js'
import { restNow, restWindowText } from './rest-letters.js'
import { addDays, clockTime, dateKey, ensureDir, isRecord, localTimeToMs, parseDateKey, readJson, writeJson } from './util.js'

export const HUB_SERVICE_KEY = 'shengWuZhong'
export const HUB_NAMESPACE = 'shengWuZhong'
export const HUB_PACKAGE = 'dsh-ru-wo-su-shu'
export const HUB_TITLE = '如我所书 · 中枢'
export const HUB_PROTOCOL = 1
export const HUB_VERSION = '0.9.4'

/** 醒睡接力 / 旧作息表 / 槽位带来的事件。 */
export const HUB_EVENTS = Object.freeze([
	'wake',
	'sleep',
	'rest-start',
	'rest-end',
	'reminder',
	'main-desk-change',
	'state-change',
	'daily-archive-done',
	'module-registered',
	'module-removed',
])

/**
 * 中枢对器官开放的作息通道事件。
 * 主桌、模块上下线、管理状态等基座内部事件不通过器官 onEvent 分发；
 * 器官需要当前主桌时可主动读 mainDesk() / restState()。
 */
export const HUB_SCHEDULE_EVENTS = Object.freeze(['sleep', 'rest-start', 'rest-end', 'wake', 'reminder'])

/**
 * rofm 真实日终（含停机补跑）成功后发给在线器官的日终收尾信号。
 * 它不是作息提醒，因此不受“停止作息传递”和睡眠门控影响。
 */
export const HUB_DAILY_CLOSE_EVENT = 'daily-close'

/**
 * 单个器官处理 daily-close 的最长等待时间（毫秒）。
 * 超过后中枢记一条失败并继续收尾其他器官；卡死的器官不能拖住 rofm 主流程。
 * 可与真机调度对齐用 runDailyClose({ timeoutMs }) 临时覆盖。
 */
export const HUB_DAILY_CLOSE_TIMEOUT_MS = 5000

/** 器官 onEvent 可接收的全部中枢信号。 */
export const HUB_ORGAN_EVENTS = Object.freeze([...HUB_SCHEDULE_EVENTS, HUB_DAILY_CLOSE_EVENT])

/**
 * 睡眠联动期间仍要投给器官的节律边界事件。
 * 先让器官收到睡下 / 休息开始来收尾，再暂停其余事件；醒来时用 rest-end / wake 恢复。
 */
export const HUB_RHYTHM_BOUNDARY_EVENTS = Object.freeze(['sleep', 'rest-start', 'rest-end', 'wake'])

/**
 * 器官槽位。
 *
 * ear-mouth / eyes / hands-feet 是目前能从架构图确认的合体或专用位置；
 * 其余 4 个是不预设器官身份的通用空白槽：不写死耳、口、手、脚，也不预置互斥关系。
 * 器官接入后，槽位卡片再展示该模块自己的名称、版本与能力。
 */
export const SLOTS = Object.freeze({
	'ear-mouth': Object.freeze({
		slot: 'ear-mouth',
		order: 1,
		title: '耳 + 口',
		summary: '听与说（《如是我闻》）',
		reserved: false,
		generic: false,
		overlaps: Object.freeze([]),
	}),
	eyes: Object.freeze({
		slot: 'eyes',
		order: 2,
		title: '眼',
		summary: '看屏幕、页面与画面；与其他槽位不互斥。',
		reserved: true,
		generic: false,
		overlaps: Object.freeze([]),
	}),
	'hands-feet': Object.freeze({
		slot: 'hands-feet',
		order: 3,
		title: '手 + 脚',
		summary: '操作界面、移动与执行；合体槽。',
		reserved: true,
		generic: false,
		overlaps: Object.freeze([]),
	}),
	'blank-1': Object.freeze({
		slot: 'blank-1',
		order: 4,
		title: '空白槽位',
		summary: '通用空位；器官接入后显示其身份。',
		reserved: false,
		generic: true,
		overlaps: Object.freeze([]),
	}),
	'blank-2': Object.freeze({
		slot: 'blank-2',
		order: 5,
		title: '空白槽位',
		summary: '通用空位；器官接入后显示其身份。',
		reserved: false,
		generic: true,
		overlaps: Object.freeze([]),
	}),
	'blank-3': Object.freeze({
		slot: 'blank-3',
		order: 6,
		title: '空白槽位',
		summary: '通用空位；器官接入后显示其身份。',
		reserved: false,
		generic: true,
		overlaps: Object.freeze([]),
	}),
	'blank-4': Object.freeze({
		slot: 'blank-4',
		order: 7,
		title: '空白槽位',
		summary: '通用空位；器官接入后显示其身份。',
		reserved: false,
		generic: true,
		overlaps: Object.freeze([]),
	}),
})

export const SLOT_IDS = Object.freeze(Object.keys(SLOTS))

/** 中枢运行时状态文件（只记已发事件幂等键，不记正文）。 */
export const HUB_STATE_FILE = '中枢事件.json'
/** 管理员对槽位作息通道的开关策略（只记槽位 id，不记器官数据）。 */
export const HUB_SETTINGS_FILE = '中枢设置.json'
/** 器官真实接入 / 断开的追加账本；只记身份与原因，不记器官业务内容。 */
export const HUB_LIFECYCLE_FILE = '器官接入记录.jsonl'
export const HUB_FIRED_KEEP_DAYS = 14
/** 设置页接入记录最多返回条数；JSONL 本身追加保留。 */
export const HUB_LIFECYCLE_VIEW_LIMIT = 50

/** 器官插件不能借 manifest 覆写基座持有的主桌与称呼。 */
const FORBIDDEN_MANIFEST_KEYS = Object.freeze(['mainDesk', 'applyText'])

function trimText(value, max = 80) {
	return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function normalizeCapabilities(value) {
	if (!Array.isArray(value)) return []
	const out = []
	for (const item of value) {
		const text = trimText(item, 40)
		if (text && !out.includes(text)) out.push(text)
		if (out.length >= 16) break
	}
	return out
}

function normalizeManifest(raw) {
	if (!isRecord(raw)) throw new Error('中枢登记需要模块清单对象')
	for (const key of FORBIDDEN_MANIFEST_KEYS) {
		if (raw[key] !== undefined) {
			throw new Error(`中枢由《如我所书》基座持有主桌与称呼，器官模块不能提供 ${key}`)
		}
	}
	const slot = trimText(raw.slot, 40)
	if (!SLOT_IDS.includes(slot)) {
		throw new Error(`中枢没有槽位「${slot || '（空）'}」；可用槽位：${SLOT_IDS.join(' / ')}`)
	}
	const id = trimText(raw.id, 80)
	if (!id) throw new Error('中枢登记需要模块 id')
	const onEvent = raw.onEvent === undefined ? null : raw.onEvent
	if (onEvent !== null && typeof onEvent !== 'function') throw new Error('module.onEvent 必须是函数')
	const wakeContent = raw.wakeContent === undefined ? null : raw.wakeContent
	if (wakeContent !== null && typeof wakeContent !== 'function') throw new Error('module.wakeContent 必须是函数')
	if (raw.describe !== undefined && typeof raw.describe !== 'function') throw new Error('module.describe 必须是函数')
	return {
		slot,
		id,
		name: trimText(raw.name, 80) || id,
		version: trimText(raw.version, 40) || '0.0.0',
		capabilities: normalizeCapabilities(raw.capabilities),
		onEvent,
		wakeContent,
	}
}

function publicModule(record) {
	if (!record) return null
	return {
		slot: record.slot,
		id: record.id,
		name: record.name,
		version: record.version,
		capabilities: [...record.capabilities],
		registeredAt: record.registeredAt,
		hasOnEvent: typeof record.onEvent === 'function',
		hasWakeContent: typeof record.wakeContent === 'function',
	}
}

function stampMsOf(date, time, timeZone) {
	const day = parseDateKey(date)
	const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(typeof time === 'string' ? time : '')
	if (!day || !match) return NaN
	return localTimeToMs({ ...day, hour: Number(match[1]), minute: Number(match[2]) }, timeZone)
}

function relayTimeline(events, timeZone) {
	const out = []
	for (const event of events) {
		const start = stampMsOf(event.date, event.time, timeZone)
		if (Number.isFinite(start)) out.push({ source: 'relay', kind: event.kind, date: event.date, time: event.time, start, event })
	}
	return out.sort((a, b) => a.start - b.start)
}

function scheduleTimeline(paths, fromMs, toMs, timeZone) {
	const out = []
	const endDay = dateKey(toMs, timeZone)
	let day = dateKey(fromMs, timeZone)
	for (let i = 0; i < 14 && day <= endDay; i += 1) {
		const entries = typeof effectiveEntries === 'function' ? effectiveEntries(paths, day) : []
		for (const entry of entries ?? []) {
			if (entry.slot !== 'wake' && entry.slot !== 'sleep') continue
			const start = stampMsOf(day, entry.time, timeZone)
			if (Number.isFinite(start)) out.push({ source: 'schedule', kind: entry.slot, date: day, time: entry.time, start, entry })
		}
		day = addDays(day, 1)
	}
	return out.sort((a, b) => a.start - b.start)
}

function pruneFired(fired, currentMs, keepDays = HUB_FIRED_KEEP_DAYS) {
	const cutoff = currentMs - keepDays * 24 * 60 * 60 * 1000
	const out = {}
	for (const [key, value] of Object.entries(fired ?? {})) {
		const ms = Date.parse(value)
		if (Number.isFinite(ms) && ms >= cutoff) out[key] = value
	}
	return out
}

/**
 * 创建中枢。它只读基座公开状态与节律文件；真正的人格 / 记忆 / 作息写入仍走基座原路径。
 */
export function createHub({
	version = HUB_VERSION,
	paths,
	config = {},
	logger = null,
	frontDesk = null,
	timeZone = config?.timeZone ?? 'Asia/Shanghai',
	now = () => Date.now(),
	autoArm = true,
} = {}) {
	if (!paths || typeof paths !== 'object') throw new Error('createHub 需要 paths')

	const tz = typeof timeZone === 'string' && timeZone ? timeZone : 'Asia/Shanghai'
	const runDir = paths.runDir ?? join(paths.root ?? '.', '运行')
	const hubStateFile = join(runDir, HUB_STATE_FILE)
	const hubSettingsFile = join(runDir, HUB_SETTINGS_FILE)
	const lifecycleFile = join(runDir, HUB_LIFECYCLE_FILE)
	const modules = new Map()
	const listeners = new Map()
	let scheduleOffSlots = new Set()
	let lastResting = false
	let disposed = false
	let boundaryTimer = null

	function loadSlotSettings() {
		try {
			const doc = readJson(hubSettingsFile, null)
			// 0.9.2 前叫 disabledSlots；语义收窄为“只断作息通道”，读取时兼容旧文件。
			const rawList = isRecord(doc) && Array.isArray(doc.scheduleOffSlots)
				? doc.scheduleOffSlots
				: isRecord(doc) && Array.isArray(doc.disabledSlots)
					? doc.disabledSlots
					: []
			return new Set(rawList.map((item) => trimText(item, 40)).filter((id) => SLOT_IDS.includes(id)))
		} catch {
			return new Set()
		}
	}

	function persistSlotSettings(at = now()) {
		ensureDir(runDir)
		const list = [...scheduleOffSlots].sort((a, b) => SLOT_IDS.indexOf(a) - SLOT_IDS.indexOf(b))
		writeJson(hubSettingsFile, {
			version: 2,
			updatedAt: new Date(at).toISOString(),
			scheduleOffSlots: list,
			// 保留旧字段名仅为旧版读取器兼容；新代码以 scheduleOffSlots 为准。
			disabledSlots: list,
		})
		return list
	}

	function appendLifecycle(kind, record, reason = '') {
		try {
			ensureDir(runDir)
			const row = {
				version: 1,
				at: new Date(now()).toISOString(),
				kind,
				slot: record?.slot ?? null,
				moduleId: record?.id ?? null,
				name: record?.name ?? null,
				moduleVersion: record?.version ?? null,
				reason: trimText(reason, 80),
			}
			appendFileSync(lifecycleFile, `${JSON.stringify(row)}\n`, 'utf8')
			return row
		} catch (error) {
			logger?.warn?.(`器官接入记录写入失败（不阻断插件登记）：${String(error?.message ?? error)}`)
			return null
		}
	}

	function readLifecycle(limit = HUB_LIFECYCLE_VIEW_LIMIT) {
		try {
			const text = readFileSync(lifecycleFile, 'utf8')
			const rows = []
			for (const line of text.split(/\r?\n/)) {
				const trimmed = line.trim()
				if (!trimmed) continue
				try {
					const row = JSON.parse(trimmed)
					if (isRecord(row) && (row.kind === 'connected' || row.kind === 'disconnected')) rows.push(row)
				} catch {
					// 跳过损坏行，不影响当前槽位状态。
				}
			}
			return rows.slice(-Math.max(1, Math.min(Number(limit) || HUB_LIFECYCLE_VIEW_LIMIT, 500))).reverse()
		} catch {
			return []
		}
	}

	scheduleOffSlots = loadSlotSettings()
	lastResting = restNow(paths, { now: now(), timeZone: tz }).resting === true

	function loadFired() {
		try {
			const doc = readJson(hubStateFile, null)
			return isRecord(doc) && isRecord(doc.fired) ? { ...doc.fired } : {}
		} catch {
			return {}
		}
	}

	let fired = pruneFired(loadFired(), now())

	function saveFired(at) {
		try {
			fired = pruneFired(fired, at)
			ensureDir(runDir)
			writeJson(hubStateFile, { version: 1, updatedAt: new Date(at).toISOString(), fired })
		} catch (error) {
			logger?.warn?.(`中枢事件状态写入失败（不阻断节律）：${String(error?.message ?? error)}`)
		}
	}

	/**
	 * onEvent / 订阅回调允许是 async。返回 Promise 时把异步失败接住并记告警：
	 * 器官 0.1.2 起 onEvent 是 async，若不接住拒绝，会变成进程级 unhandledRejection。
	 */
	function guardAsyncCallback(label, result) {
		if (!result || typeof result.then !== 'function') return
		Promise.resolve(result).catch((error) => {
			logger?.warn?.(`${label}：${String(error?.message ?? error)}`)
		})
	}

	function emit(event, payload = {}) {
		if (typeof event !== 'string' || event.trim() === '') throw new Error('中枢事件名必须是非空字符串')
		const name = event.trim()
		const payloadAt = isRecord(payload) && typeof payload.at === 'string' && payload.at ? payload.at : null
		const detail = {
			...(isRecord(payload) ? payload : {}),
			event: name,
			at: payloadAt ?? new Date(now()).toISOString(),
			emittedAt: new Date(now()).toISOString(),
		}
		const fnList = [...(listeners.get(name) ?? [])]
		const moduleList = [...modules.values()]
		for (const fn of fnList) {
			try {
				guardAsyncCallback(`中枢订阅者处理 ${name} 失败`, fn(detail))
			} catch (error) {
				logger?.warn?.(`中枢订阅者处理 ${name} 失败：${String(error?.message ?? error)}`)
			}
		}
		for (const record of moduleList) {
			if (typeof record.onEvent !== 'function') continue
			// 中枢对器官只开放作息通道；其余基座内部事件不进入器官回调。
			if (!HUB_SCHEDULE_EVENTS.includes(name)) continue
			// 管理员开关只断开向该器官继续传递作息信息；不是插件断开，也不影响醒来页主动采集。
			if (scheduleOffSlots.has(record.slot)) continue
			// 作息联动：睡眠 / 休息段内只保留睡下、休息开始、休息结束、醒来四个边界事件。
			if (lastResting === true && !HUB_RHYTHM_BOUNDARY_EVENTS.includes(name)) continue
			try {
				guardAsyncCallback(`器官模块 ${record.id} 处理 ${name} 失败`, record.onEvent(name, detail))
			} catch (error) {
				logger?.warn?.(`器官模块 ${record.id} 处理 ${name} 失败：${String(error?.message ?? error)}`)
			}
		}
		return detail
	}

	function on(event, fn) {
		const name = trimText(event, 80)
		if (!name) throw new Error('中枢事件名必须是非空字符串')
		if (typeof fn !== 'function') throw new Error('中枢订阅回调必须是函数')
		const list = listeners.get(name) ?? []
		list.push(fn)
		listeners.set(name, list)
		return () => off(name, fn)
	}

	function off(event, fn) {
		const list = listeners.get(event)
		if (!list) return false
		const next = fn ? list.filter((item) => item !== fn) : []
		if (next.length) listeners.set(event, next)
		else listeners.delete(event)
		return next.length !== list.length
	}

	function slotStatus(slotId) {
		const meta = SLOTS[slotId]
		const record = modules.get(slotId) ?? null
		const blocker = meta.overlaps.find((key) => modules.has(key)) ?? null
		return {
			slot: meta.slot,
			order: meta.order,
			title: meta.title,
			summary: meta.summary,
			reserved: meta.reserved,
			generic: meta.generic === true,
			overlaps: [...meta.overlaps],
			scheduleEnabled: !scheduleOffSlots.has(meta.slot),
			eventEnabled: !scheduleOffSlots.has(meta.slot),
			schedulePaused: lastResting === true,
			deliveryState: !record
				? 'empty'
				: scheduleOffSlots.has(meta.slot)
					? 'schedule-off'
					: lastResting === true
						? 'schedule-paused'
						: 'active',
			filled: Boolean(record),
			available: !record && !blocker,
			blockedBy: blocker,
			module: publicModule(record),
		}
	}

	function slots() {
		return SLOT_IDS.map((slotId) => slotStatus(slotId))
	}

	function module(slotId) {
		return publicModule(modules.get(slotId) ?? null)
	}

	function registerModule(raw) {
		const normalized = normalizeManifest(raw)
		const meta = SLOTS[normalized.slot]
		for (const key of [normalized.slot, ...meta.overlaps]) {
			const existing = modules.get(key)
			if (!existing) continue
			if (key === normalized.slot && existing.id === normalized.id) continue
			throw new Error(
				`槽位「${meta.title}」与已接入的《${existing.name}》（${SLOTS[key].title}）冲突：${existing.id} 已占用`,
			)
		}
		const previous = modules.get(normalized.slot) ?? null
		if (previous && previous.id !== normalized.id) {
			throw new Error(
				`槽位「${meta.title}」与已接入的《${previous.name}》（${meta.title}）冲突：${previous.id} 已占用`,
			)
		}
		if (previous) appendLifecycle('disconnected', previous, 'replaced')
		const record = { ...normalized, registeredAt: new Date(now()).toISOString() }
		modules.set(record.slot, record)
		appendLifecycle('connected', record, previous ? 're-registered' : 'registered')
		emit('module-registered', { slot: record.slot, module: publicModule(record), title: SLOTS[record.slot].title })
		emit('state-change', { reason: 'module-registered', slot: record.slot, moduleId: record.id })
		return {
			slot: record.slot,
			id: record.id,
			dispose() {
				if (modules.get(record.slot) !== record) return false
				modules.delete(record.slot)
				appendLifecycle('disconnected', record, 'disposed')
				emit('module-removed', { slot: record.slot, id: record.id, title: SLOTS[record.slot].title })
				emit('state-change', { reason: 'module-removed', slot: record.slot, moduleId: record.id })
				return true
			},
		}
	}

	function mainDesk() {
		try {
			const snapshot = frontDesk?.readState?.()
			const current = snapshot?.current
			if (current && typeof current.sessionId === 'string' && current.sessionId.trim() !== '') {
				return {
					sessionId: current.sessionId.trim(),
					locked: true,
					title: trimText(current.title, 120) || null,
					source: 'front-desk',
				}
			}
		} catch {
			/* 读取失败时退回配置 / 自动，不拦住中枢 */
		}
		const configured = trimText(config?.mainSessionId, 200)
		if (configured) return { sessionId: configured, locked: false, title: null, source: 'config' }
		return { sessionId: null, locked: false, title: null, source: 'auto' }
	}

	function isCurrentMain(agent) {
		if (typeof frontDesk?.isCurrentMainAgent === 'function') {
			try {
				return frontDesk.isCurrentMainAgent(agent) === true
			} catch {
				/* 退回明确指针比较 */
			}
		}
		const desk = mainDesk()
		const id = agent && typeof agent === 'object' ? agent.id : null
		return Boolean(desk.locked && id && id === desk.sessionId)
	}

	function currentMainSessionId() {
		const desk = mainDesk()
		return desk.locked ? desk.sessionId : null
	}

	function nextRhythmEvent(at = now()) {
		if (relayActive(paths)) {
			const next = relayTimeline(relayEvents(paths), tz).find((item) => item.start > at)
			if (!next) return null
			return { kind: next.kind, date: next.date, time: next.time, at: new Date(next.start).toISOString(), source: 'relay' }
		}
		let day = dateKey(at, tz)
		for (let i = 0; i < 8; i += 1) {
			const entries = effectiveEntries(paths, day) ?? []
			const candidates = []
			for (const entry of entries) {
				if (entry.slot !== 'wake' && entry.slot !== 'sleep') continue
				const start = stampMsOf(day, entry.time, tz)
				if (Number.isFinite(start) && start > at) {
					candidates.push({ kind: entry.slot, date: day, time: entry.time, at: new Date(start).toISOString(), source: 'schedule', start })
				}
			}
			candidates.sort((a, b) => a.start - b.start)
			if (candidates.length) {
				const { start: _start, ...rest } = candidates[0]
				return rest
			}
			day = addDays(day, 1)
		}
		return null
	}

	function restState(at = now()) {
		const rest = restNow(paths, { now: at, timeZone: tz })
		const desk = mainDesk()
		const windowText = restWindowText(rest)
		return {
			resting: rest.resting === true,
			phase: rest.resting === true ? 'rest' : 'awake',
			mainSessionId: desk.locked ? desk.sessionId : null,
			since: rest.since ? { date: rest.since.date, time: rest.since.time } : null,
			until: rest.until ? { date: rest.until.date, time: rest.until.time } : null,
			window: windowText,
			now: new Date(at).toISOString(),
			day: dateKey(at, tz),
			time: clockTime(at, tz).slice(0, 5),
			timeZone: tz,
			relayActive: relayActive(paths),
			next: nextRhythmEvent(at),
		}
	}

	function state(at = now()) {
		const rest = restState(at)
		const first = relayActive(paths) ? relayFirstWake(paths, rest.day) : null
		const restForDay = relayActive(paths) ? relayRestForDay(paths, rest.day) : null
		return {
			now: rest.now,
			day: rest.day,
			time: rest.time,
			timeZone: rest.timeZone,
			phase: rest.phase,
			resting: rest.resting,
			since: rest.since,
			until: rest.until,
			window: rest.window,
			relayActive: rest.relayActive,
			next: rest.next,
			firstWake: first ? { id: first.id, date: first.date, time: first.time } : null,
			restForDay: restForDay
				? {
						minutes: restForDay.minutes,
						enough: restForDay.enough,
						sleep: restForDay.sleep ? { date: restForDay.sleep.date, time: restForDay.sleep.time } : null,
						wake: restForDay.firstWake ? { date: restForDay.firstWake.date, time: restForDay.firstWake.time } : null,
					}
				: null,
			mainDesk: mainDesk(),
			modules: slots().map((item) => ({ slot: item.slot, filled: item.filled, id: item.module?.id ?? null })),
		}
	}

	function meta() {
		return {
			package: HUB_PACKAGE,
			version,
			title: HUB_TITLE,
			role: 'base-hub',
			service: HUB_SERVICE_KEY,
			namespace: HUB_NAMESPACE,
			protocol: HUB_PROTOCOL,
			slots: [...SLOT_IDS],
			events: [...HUB_EVENTS],
			capabilities: Object.freeze({
				slots: true,
				restState: true,
				mainDesk: true,
				events: true,
				wakeContent: true,
			}),
			base: Object.freeze({
				package: HUB_PACKAGE,
				version,
				name: '如我所书',
				owns: Object.freeze(['persona', 'memory', 'schedule', 'main-desk', 'hub']),
			}),
		}
	}

	function status(at = now()) {
		return {
			package: HUB_PACKAGE,
			version,
			title: HUB_TITLE,
			role: 'base-hub',
			service: HUB_SERVICE_KEY,
			namespace: HUB_NAMESPACE,
			protocol: HUB_PROTOCOL,
			base: meta().base,
			slots: slots(),
			state: state(at),
		}
	}

	function collectWakeContent(info = {}) {
		const baseInfo = {
			day: typeof info.day === 'string' && info.day ? info.day : dateKey(now(), tz),
			now: typeof info.now === 'string' && info.now ? info.now : new Date(now()).toISOString(),
			timeZone: typeof info.timeZone === 'string' && info.timeZone ? info.timeZone : tz,
			preview: info.preview === true,
		}
		const sections = []
		const moduleErrors = []
		let totalLines = 0
		for (const slotId of SLOT_IDS) {
			const record = modules.get(slotId)
			if (!record || typeof record.wakeContent !== 'function') continue
			let got
			try {
				got = record.wakeContent({ ...baseInfo })
			} catch (error) {
				moduleErrors.push({ module: record.id, slot: record.slot, error: String(error?.message ?? error) })
				continue
			}
			if (!isRecord(got) || !Array.isArray(got.sections)) continue
			for (const rawSection of got.sections) {
				if (!isRecord(rawSection) || !Array.isArray(rawSection.lines)) continue
				const title = trimText(rawSection.title, 60)
				const lines = []
				for (const rawLine of rawSection.lines) {
					const line = trimText(rawLine, 600)
					if (line) lines.push(line)
					if (lines.length >= 8) break
				}
				if (!lines.length) continue
				const remaining = 40 - totalLines
				if (remaining <= 0 || sections.length >= 8) break
				const clipped = lines.slice(0, remaining)
				totalLines += clipped.length
				sections.push({ ...(title ? { title } : {}), lines: clipped, module: record.id })
			}
		}
		return { sections, moduleErrors }
	}

	function setSlotEnabled(slotId, enabled, reason = '') {
		const id = trimText(slotId, 40)
		if (!SLOT_IDS.includes(id)) throw new Error(`中枢没有槽位「${id || '（空）'}」`)
		if (typeof enabled !== 'boolean') throw new Error('槽位开关必须是布尔值')
		const alreadyOff = scheduleOffSlots.has(id)
		if (enabled === !alreadyOff) return { changed: false, slot: slotStatus(id) }

		const next = new Set(scheduleOffSlots)
		if (enabled) next.delete(id)
		else next.add(id)
		// 先落盘再改内存：设置写失败时界面仍看到旧状态，不产生“界面已断、重启又恢复”。
		const previous = scheduleOffSlots
		scheduleOffSlots = next
		try {
			persistSlotSettings(now())
		} catch (error) {
			scheduleOffSlots = previous
			throw new Error(`中枢作息通道设置保存失败：${String(error?.message ?? error)}`)
		}
		return { changed: true, slot: slotStatus(id), reason: trimText(reason, 120) }
	}

	/** 每个器官拿到独立副本，避免某个器官改动 detail 影响同一轮的其他器官。 */
	function dailyCloseDetailForOrgan(detail) {
		return {
			...detail,
			...(detail.window ? { window: { ...detail.window } } : {}),
			...(detail.dates ? { dates: [...detail.dates] } : {}),
		}
	}

	/** 给单个器官的日终收尾加超时；超时后原 Promise 的迟到结果 / 拒绝都会被接住，不产生未处理拒绝。 */
	function settleDailyClose(value, timeoutMs, message) {
		if (!(timeoutMs > 0) || !value || typeof value.then !== 'function') return Promise.resolve(value)
		return new Promise((resolve, reject) => {
			let settled = false
			const timer = setTimeout(() => {
				if (settled) return
				settled = true
				reject(new Error(message))
			}, timeoutMs)
			// 不 unref：日终信号还在等这个器官，超时计时器要保证等待有上限；settled 后立刻 clearTimeout。
			Promise.resolve(value).then(
				(result) => {
					if (settled) return
					settled = true
					clearTimeout(timer)
					resolve(result)
				},
				(error) => {
					if (settled) return
					settled = true
					clearTimeout(timer)
					reject(error)
				},
			)
		})
	}

	async function runDailyClose(options = {}) {
		const atMs = Number.isFinite(options.nowMs) ? options.nowMs : now()
		const day = typeof options.day === 'string' && parseDateKey(options.day) ? options.day : dateKey(atMs, tz)
		const trigger = trimText(options.trigger, 40) || 'rofm'
		const runId = trimText(options.runId, 100)
		const rawWindow = isRecord(options.window) ? options.window : null
		const window = rawWindow && typeof rawWindow.start === 'string' && typeof rawWindow.end === 'string'
			? { start: rawWindow.start.slice(0, 80), end: rawWindow.end.slice(0, 80) }
			: null
		const dates = Array.isArray(options.dates)
			? options.dates.filter((item) => typeof item === 'string' && parseDateKey(item)).slice(0, 62)
			: []
		const detail = {
			event: HUB_DAILY_CLOSE_EVENT,
			at: new Date(atMs).toISOString(),
			day,
			trigger,
			...(runId ? { runId } : {}),
			...(window ? { window } : {}),
			...(dates.length ? { dates } : {}),
			...(typeof options.finishedAt === 'string' ? { finishedAt: options.finishedAt.slice(0, 80) } : {}),
		}
		if (options.dryRun === true) {
			return { ...detail, dryRun: true, results: [] }
		}
		const requestedTimeout = Number(options.timeoutMs)
		const timeoutMs = Number.isFinite(requestedTimeout) && requestedTimeout > 0
			? requestedTimeout
			: HUB_DAILY_CLOSE_TIMEOUT_MS
		const numericFields = [
			'flushedRecords', 'archivedRecords', 'removedRecords', 'deletedFiles', 'freedBytes',
			'keptDays', 'durationMs', 'archivedFiles', 'archiveFiles', 'keptRecords',
			'clearedCaches', 'resetCounters',
		]
		// 开始时对在线器官做快照：收尾期间有器官断开或新接入，不改变本轮名单，也不会有遗漏 / 重复。
		const moduleList = [...modules.values()]
		// 各器官并行收尾：慢器官只受自己的超时约束，不阻塞下一个器官收到信号，也不让总耗时按器官数累加。
		const results = await Promise.all(moduleList.map(async (record) => {
			const base = { slot: record.slot, moduleId: record.id, name: record.name, version: record.version }
			if (typeof record.onEvent !== 'function') {
				return { ...base, supported: false, ok: true }
			}
			const started = now()
			try {
				const raw = await settleDailyClose(
					record.onEvent(HUB_DAILY_CLOSE_EVENT, dailyCloseDetailForOrgan(detail)),
					timeoutMs,
					`日终收尾超时（超过 ${timeoutMs}ms 未返回）`,
				)
				const counters = {}
				if (isRecord(raw)) {
					for (const key of numericFields) {
						// 计数只接受非负有限数；负数 / NaN / Infinity 不进汇总，避免把界面计数写坏。
						if (Number.isFinite(raw[key]) && Number(raw[key]) >= 0) counters[key] = Number(raw[key])
					}
				}
				return { ...base, supported: true, ok: true, durationMs: now() - started, ...counters }
			} catch (error) {
				const message = String(error?.message ?? error)
				logger?.warn?.(`器官 ${record.id} 日终收尾失败：${message}`)
				return {
					...base,
					supported: true,
					ok: false,
					durationMs: now() - started,
					error: trimText(message, 160),
				}
			}
		}))
		return { ...detail, dryRun: false, results }
	}

	function adminView(at = now()) {
		return {
			available: true,
			management: {
				scheduleToggle: true,
				rhythmRefresh: true,
				lifecycleLog: true,
				lifecycleLimit: HUB_LIFECYCLE_VIEW_LIMIT,
				scheduleGate: true,
				dailyCloseSignal: HUB_DAILY_CLOSE_EVENT,
				scheduleBoundaryEvents: [...HUB_RHYTHM_BOUNDARY_EVENTS],
				scheduleEvents: [...HUB_SCHEDULE_EVENTS],
				organEvents: [...HUB_ORGAN_EVENTS],
				note: '开关只停止继续向该器官传递作息 / 节律信息，不断开插件登记，也不影响醒来页主动采集；作息进入睡眠 / 休息段后，除睡下与醒来边界事件外，其余作息事件也会暂停。真实 rofm 日终（含停机补跑）成功后会另发 daily-close 信号，不受作息断传影响。接入记录只保存器官真实接入与断开；器官自己的运行账由器官插件自行记录。',
			},
			settingsFile: hubSettingsFile,
			lifecycleFile,
			scheduleOffSlots: [...scheduleOffSlots],
			// 兼容旧界面字段：语义同 scheduleOffSlots。
			disabledSlots: [...scheduleOffSlots],
			connections: readLifecycle(),
			...status(at),
		}
	}

	function armBoundary() {
		if (boundaryTimer) {
			clearTimeout(boundaryTimer)
			boundaryTimer = null
		}
		if (!autoArm || disposed) return null
		const at = now()
		const next = nextRhythmEvent(at)
		if (!next) return null
		const target = Date.parse(next.at)
		if (!Number.isFinite(target)) return null
		const delay = Math.min(2147483647, Math.max(40, target - at + 40))
		boundaryTimer = setTimeout(() => {
			boundaryTimer = null
			if (disposed) return
			try {
				refresh(now())
			} catch (error) {
				logger?.warn?.(`中枢节律定时器失败：${String(error?.message ?? error)}`)
			}
		}, delay)
		boundaryTimer.unref?.()
		return next
	}

	let lastTickAt = now()
	let lastMainSessionId = mainDesk().sessionId

	function eventPayload(item, extra = {}) {
		const base = {
			day: item.date,
			date: item.date,
			time: item.time,
			via: item.source,
			mainSessionId: currentMainSessionId(),
			at: new Date(item.start).toISOString(),
		}
		if (item.source === 'relay') base.eventId = item.event?.id ?? null
		if (item.source === 'schedule') base.entryId = item.entry?.id ?? null
		return { ...base, ...extra }
	}

	function tick(at = now()) {
		if (disposed) return { at: new Date(at).toISOString(), resting: lastResting, events: [] }
		const emitted = []
		const fire = (event, payload) => {
			const detail = emit(event, payload)
			emitted.push({ event, detail })
			return detail
		}
		let dirty = false
		const from = lastTickAt

		if (Number.isFinite(at) && at > from) {
			const timeline = relayActive(paths)
				? relayTimeline(relayEvents(paths), tz)
				: scheduleTimeline(paths, from, at, tz)
			for (const item of timeline) {
				if (!(item.start > from && item.start <= at)) continue
				const key =
					item.source === 'relay'
						? `relay:${item.date}:${item.kind}:${item.event?.id ?? ''}:${item.time}`
						: `schedule:${item.date}:${item.kind}`
				if (fired[key]) continue
				if (item.source === 'relay') {
					if (item.kind === 'sleep') {
						fire('sleep', eventPayload(item))
						const afterSleep = restNow(paths, { now: item.start, timeZone: tz })
						if (afterSleep.resting && lastResting !== true) {
							fire('rest-start', {
								...eventPayload(item, { since: afterSleep.since, until: afterSleep.until, window: restWindowText(afterSleep) }),
							})
						}
						lastResting = afterSleep.resting === true
					} else if (item.kind === 'wake') {
						if (lastResting === true) {
							fire('rest-end', eventPayload(item, { window: '' }))
						}
						lastResting = false
						const first = relayFirstWake(paths, item.date)
						fire('wake', eventPayload(item, { firstToday: Boolean(first && first.id === item.event?.id) }))
					} else {
						fire('reminder', eventPayload(item, { kind: item.kind }))
					}
				} else {
					if (item.kind === 'wake') {
						fire('wake', eventPayload(item, { firstToday: true }))
					} else if (item.kind === 'sleep') {
						fire('sleep', eventPayload(item))
					}
				}
				fired[key] = new Date(item.start).toISOString()
				dirty = true
			}
			lastTickAt = at
		}

		const restAt = restNow(paths, { now: Number.isFinite(at) ? at : now(), timeZone: tz })
		if (restAt.resting !== lastResting) {
			const nowAt = Number.isFinite(at) ? at : now()
			if (restAt.resting) {
				fire('rest-start', {
					day: dateKey(nowAt, tz),
					date: dateKey(nowAt, tz),
					since: restAt.since,
					until: restAt.until,
					window: restWindowText(restAt),
					via: 'reconcile',
					mainSessionId: currentMainSessionId(),
					at: new Date(nowAt).toISOString(),
				})
			} else {
				fire('rest-end', {
					day: dateKey(nowAt, tz),
					date: dateKey(nowAt, tz),
					time: clockTime(nowAt, tz).slice(0, 5),
					window: '',
					via: 'reconcile',
					mainSessionId: currentMainSessionId(),
					at: new Date(nowAt).toISOString(),
				})
			}
			lastResting = restAt.resting === true
		}

		const desk = mainDesk()
		if (desk.sessionId !== lastMainSessionId) {
			fire('main-desk-change', {
				sessionId: desk.sessionId,
				previous: lastMainSessionId,
				locked: desk.locked,
				source: desk.source,
				at: new Date(Number.isFinite(at) ? at : now()).toISOString(),
			})
			lastMainSessionId = desk.sessionId
		}

		if (dirty) saveFired(Number.isFinite(at) ? at : now())
		if (autoArm) armBoundary()
		const atMs = Number.isFinite(at) ? at : now()
		return { at: new Date(atMs).toISOString(), resting: lastResting, events: emitted }
	}

	function refresh(at = now()) {
		return tick(at)
	}

	function dispose() {
		disposed = true
		if (boundaryTimer) {
			clearTimeout(boundaryTimer)
			boundaryTimer = null
		}
		for (const record of modules.values()) appendLifecycle('disconnected', record, 'hub-disposed')
		modules.clear()
		listeners.clear()
	}

	const hub = {
		package: HUB_PACKAGE,
		version,
		title: HUB_TITLE,
		serviceKey: HUB_SERVICE_KEY,
		namespace: HUB_NAMESPACE,
		protocol: HUB_PROTOCOL,
		slotIds: SLOT_IDS,
		events: HUB_EVENTS,
		meta,
		registerModule,
		slots,
		slot: (slotId) => slotStatus(slotId),
		module,
		mainDesk,
		isCurrentMain,
		restState,
		state,
		status,
		adminView,
		setSlotEnabled,
		runDailyClose,
		collectWakeContent,
		collect: collectWakeContent,
		on,
		off,
		emit,
		tick,
		refresh,
		armBoundary,
		dispose,
		/** 只给测试 / 基座内部用：当前幂等键，不含任何正文。 */
		_stateFile: hubStateFile,
	}

	if (autoArm) armBoundary()
	return hub
}