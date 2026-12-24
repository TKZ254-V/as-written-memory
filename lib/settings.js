/**
 * 界面可改的运行期设置。
 *
 * 挂载配置（cordis.patch.yml）是基线；界面改过的设置写在 `<root>/运行/` 下：
 *   - `compaction-settings.json`：压缩设置（阈值、保留轮数、通知文案…）
 *   - `daily-at.json`：日终归档时间
 * 只存被改过的字段，覆盖基线；改完立刻生效，不用重启，也不去动用户的配置文件。
 * @module
 */
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeConfig } from './config.js'
import { withRootLock } from './lock.js'
import { isRecord, readJson, writeJson } from './util.js'

const FILE = 'compaction-settings.json'

/** 界面能改的字段。 */
export const EDITABLE_COMPACTION_KEYS = Object.freeze([
	'enabled',
	'thresholdRatio',
	'keepRounds',
	'contextWindow',
	'fallbackContextWindow',
	'notice',
	'archiveBeforeCompact',
	'wake',
	'cooldownMs',
])

const BOOLEAN_KEYS = new Set(['enabled', 'archiveBeforeCompact', 'wake'])

function checkField(key, value) {
	if (BOOLEAN_KEYS.has(key)) {
		if (typeof value !== 'boolean') throw new Error(`${key} 必须是 true 或 false`)
		return
	}
	if (key === 'notice') {
		if (typeof value !== 'string' || value.trim() === '') throw new Error('notice 不能是空字符串')
		if (value.length > 200) throw new Error('notice 太长（上限 200 字符）')
		return
	}
	if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${key} 必须是数字`)
	if (key === 'thresholdRatio') {
		if (value <= 0 || value >= 1) throw new Error('thresholdRatio 必须在 0 与 1 之间（0.65 = 65%）')
		return
	}
	if (!Number.isInteger(value)) throw new Error(`${key} 必须是整数`)
	const range = {
		keepRounds: [1, 500],
		contextWindow: [0, 100000000],
		fallbackContextWindow: [1000, 100000000],
		cooldownMs: [0, 86400000],
	}[key]
	if (range && (value < range[0] || value > range[1])) {
		throw new Error(`${key} 必须在 ${range[0]} 到 ${range[1]} 之间`)
	}
}

export function compactionSettingsFile(paths) {
	return join(paths.runDir, FILE)
}

/** 覆盖文件里实际写了哪些字段（坏文件当作没有覆盖）。 */
function readOverride(paths) {
	const raw = readJson(compactionSettingsFile(paths), undefined)
	const stored = isRecord(raw) ? raw.compaction : undefined
	if (!isRecord(stored)) return {}
	const out = {}
	for (const key of EDITABLE_COMPACTION_KEYS) {
		if (Object.hasOwn(stored, key) && stored[key] !== undefined && stored[key] !== null) out[key] = stored[key]
	}
	return out
}

/**
 * 当前生效的压缩设置 = 挂载配置 + 覆盖文件。
 * @returns {{ settings: Record<string, unknown>, overridden: string[] }}
 */
export function loadCompactionSettings(paths, config) {
	const override = readOverride(paths)
	if (Object.keys(override).length === 0) return { settings: { ...config.compaction }, overridden: [] }
	const { config: merged } = normalizeConfig({ compaction: { ...config.compaction, ...override } }, {})
	return { settings: { ...merged.compaction }, overridden: Object.keys(override) }
}

/**
 * 改压缩设置：只接受可改字段，写回覆盖文件。
 *
 * - 某个字段传 null = 撤销这一项的覆盖，回到挂载配置的值
 * - patch.reset === true = 清空整个覆盖文件
 * @returns {{ settings: Record<string, unknown>, overridden: string[], reset?: boolean }}
 */
export function saveCompactionSettings(paths, config, patch = {}) {
	if (!isRecord(patch)) throw new Error('参数必须是对象')
	const file = compactionSettingsFile(paths)
	// 覆盖文件是读改写（逐项覆盖），持写锁避免并发保存互相覆盖。
	return withRootLock(paths.root, () => {
		if (patch.reset === true) {
			rmSync(file, { force: true })
			return { ...loadCompactionSettings(paths, config), reset: true }
		}
		const next = { ...readOverride(paths) }
		for (const [key, value] of Object.entries(patch)) {
			if (key === 'reset') continue
			if (!EDITABLE_COMPACTION_KEYS.includes(key)) throw new Error(`不能修改 ${key}`)
			if (value === undefined || value === null) {
				delete next[key]
				continue
			}
			checkField(key, value)
			next[key] = value
		}
		writeJson(file, { version: 1, updatedAt: new Date().toISOString(), compaction: next })
		return { ...loadCompactionSettings(paths, config), reset: false }
	})
}

/** 周回顾时间的覆盖文件（界面可改，立即生效）。 */
const WEEKLY_FILE = 'weekly-review.json'

/** 周回顾覆盖文件。 */
export function weeklyReviewFile(paths) {
	return join(paths.runDir, WEEKLY_FILE)
}

/**
 * 当前生效的周回顾设置 = 挂载配置 + 覆盖文件。
 * @returns {{ enabled: boolean, weekday: number, time: string, overridden: boolean }}
 */
export function loadWeeklyReview(paths, config) {
	const base = config.weeklyReview
	const raw = readJson(weeklyReviewFile(paths), undefined)
	const stored = isRecord(raw) ? raw.weeklyReview : undefined
	if (!isRecord(stored)) return { enabled: base.enabled, weekday: base.weekday, time: base.time, overridden: false }
	const enabled = typeof stored.enabled === 'boolean' ? stored.enabled : base.enabled
	const weekday = Number.isInteger(stored.weekday) && stored.weekday >= 0 && stored.weekday <= 6 ? stored.weekday : base.weekday
	const time = typeof stored.time === 'string' && CLOCK_RE.test(stored.time.trim()) ? stored.time.trim() : base.time
	return {
		enabled,
		weekday,
		time,
		overridden: enabled !== base.enabled || weekday !== base.weekday || time !== base.time,
	}
}

/**
 * 改周回顾设置：只接受 enabled / weekday / time，写覆盖文件，立刻生效。
 * `reset: true` = 恢复成挂载配置里的值。
 * @returns {{ enabled: boolean, weekday: number, time: string, overridden: boolean }}
 */
export function saveWeeklyReview(paths, config, patch = {}) {
	if (!isRecord(patch)) throw new Error('参数必须是对象')
	const file = weeklyReviewFile(paths)
	return withRootLock(paths.root, () => {
		if (patch.reset === true) {
			rmSync(file, { force: true })
			return loadWeeklyReview(paths, config)
		}
		const current = loadWeeklyReview(paths, config)
		const next = { enabled: current.enabled, weekday: current.weekday, time: current.time }
		for (const [key, value] of Object.entries(patch)) {
			if (key === 'reset') continue
			if (!['enabled', 'weekday', 'time'].includes(key)) throw new Error(`不能修改 ${key}`)
			if (value === undefined) continue
			if (key === 'enabled') {
				if (typeof value !== 'boolean') throw new Error('enabled 必须是 true 或 false')
				next.enabled = value
			} else if (key === 'weekday') {
				if (!Number.isInteger(value) || value < 0 || value > 6) throw new Error('weekday 必须是 0（周日）到 6（周六）的整数')
				next.weekday = value
			} else {
				if (typeof value !== 'string' || !CLOCK_RE.test(value.trim())) throw new Error('time 必须是 HH:mm（24 小时制，如 20:00）')
				next.time = value.trim()
			}
		}
		writeJson(file, { version: 1, updatedAt: new Date().toISOString(), weeklyReview: next })
		return loadWeeklyReview(paths, config)
	})
}

/** 日终归档时间的覆盖文件（界面可改，立即生效）。 */
const DAILY_FILE = 'daily-at.json'

const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

/** 日终时间覆盖文件。 */
export function dailyAtFile(paths) {
	return join(paths.runDir, DAILY_FILE)
}

/**
 * 当前生效的日终时间 = 挂载配置 + 覆盖文件。
 * @returns {{ value: string, overridden: boolean }}
 */
export function loadDailyAt(paths, config) {
	const raw = readJson(dailyAtFile(paths), undefined)
	const stored = isRecord(raw) ? raw.dailyAt : undefined
	if (typeof stored !== 'string' || !CLOCK_RE.test(stored)) {
		return { value: config.dailyAt, overridden: false }
	}
	return { value: stored, overridden: stored !== config.dailyAt }
}

/**
 * 改日终时间：写覆盖文件，立刻生效（调度器下一次排程就用新时间）。
 * 传 null = 恢复成挂载配置里的时间。
 * @returns {{ value: string, overridden: boolean }}
 */
export function saveDailyAt(paths, config, value) {
	const file = dailyAtFile(paths)
	return withRootLock(paths.root, () => {
		if (value === undefined || value === null) {
			rmSync(file, { force: true })
			return loadDailyAt(paths, config)
		}
		if (typeof value !== 'string' || !CLOCK_RE.test(value.trim())) {
			throw new Error('dailyAt 必须是 HH:mm（24 小时制，如 23:55）')
		}
		writeJson(file, { version: 1, updatedAt: new Date().toISOString(), dailyAt: value.trim() })
		return loadDailyAt(paths, config)
	})
}
