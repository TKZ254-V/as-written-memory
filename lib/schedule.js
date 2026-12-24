/**
 * 作息表（人格模块的一部分）。
 *
 * 分两类：
 *   - 地基类（slot = wake / sleep / meal）：醒来、睡觉、吃饭。不可删除、文字固定，只能改时间；
 *     醒来和睡觉各一条、成对；吃饭至少一条、可以多添（一天吃十顿也行）。
 *   - 自由类（slot = null）：和原来一样，时间 + 事件，可增删改。
 *
 * 地基自带留白（1.2.8 起）：
 *   - 醒来：醒来后 15 分钟起床缓冲；
 *   - 吃饭：每顿占 30 分钟；
 *   - 睡觉：从睡觉到次日醒来，至少 5 小时。
 * 地基条目彼此之间不能重叠；睡觉到醒来这一整段不排自由条目（只是表上留白，不是强制立刻睡）。
 * 吃饭 / 起床的留白只约束地基彼此，自由条目仍可落在里面（它们只是提醒，不是任务）。
 *
 * 条目由当前主桌创建/修改（工具 `add_schedule` / `update_schedule` / `remove_schedule` /
 * `set_tomorrow_wake`）。时间到了由插件提醒主会话——只是提醒，不是任务，也不会变成待办。
 * 旧表里的「醒来」不按钟点提醒：它是作息表第一条，也是醒来清单的投递口（每天第一次主桌醒来时投一次）；
 * 接力里的醒来自有到点提醒（见 schedule-relay.js），醒来页也仍只在第一次实际醒来时投。
 * 全屋共用一张作息表：同一个 HH:mm 只能有一条（一个人同一时刻只做一件事）。
 *
 * 1.6.0 起分「底表」与「当天」：
 *   - `entries` 是底表（长期默认节奏，也是没单独排当天时的兜底）；
 *   - `days[YYYY-MM-DD]` 是当天自己排的作息：第一次醒来后想改今天，就用
 *     add_schedule / update_schedule / remove_schedule（默认 scope='today'）；
 *     第一次改今天时会把底表抄一份成当天的草稿，再改今天，不会动到底表。
 *   - 1.6.1 起地基三类（醒来 / 睡觉 / 吃饭）还可以各自选「照旧」：
 *     `days[day].inherit = { wake, sleep, meals }`；为 true 的那一类直接沿用底表
 *     当前的值（不冻结），为 false 才用当天自己的地基时间。`plan_today` 用来
 *     选这三项（都照旧也算今天排过），未改过的旧当天草稿缺少 inherit 时按旧快照读。
 *   - 作息表不绑桌：没有 deskId / sessionId；全屋同一份，谁当主桌谁改，各桌都可读。
 *   - 自由条目可以选填 durationMinutes（1–1440，0=清掉）：只作参考，
 *     不参与地基判定、不催结束、不会因为排满或重叠而被拒绝保存。
 *
 * 管理员可见的条目，界面直接列出；管理员不可见的条目要先声明、再由主会话同意，
 * 才能在界面里打开（两把钥匙，和百宝箱 / 住处一个规矩）。地基类条目天然管理员可见。
 *
 * 存 `<root>/人格/作息表.json`。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { isRecord, readJson, randomId, writeJson } from './util.js'

/** 作息表文件名（放在人格模块目录里）。 */
export const SCHEDULE_FILE = '作息表.json'

/** 地基类的三个槽位 => 固定文字。 */
export const SLOT_LABELS = Object.freeze({ wake: '醒来', sleep: '睡觉', meal: '吃饭' })

/** 地基类槽位顺序。 */
export const SLOT_ORDER = Object.freeze(['wake', 'sleep', 'meal'])

/** 地基自带留白（分钟）：起床缓冲 15 分钟、每顿吃饭 30 分钟、睡觉到醒来至少 5 小时。 */
export const WAKE_BUFFER_MINUTES = 15
export const MEAL_BLOCK_MINUTES = 30
export const MIN_SLEEP_MINUTES = 300

/** 1.6.0：可选时长只允许自由条目；只作参考，不进入地基判定。 */
export const MAX_DURATION_MINUTES = 1440
/** 每天的表按日期存在同一个文件里；只留最近这么多天，免得无限长大。 */
export const DAY_RETENTION = 31
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 是不是有效的地基槽位。 */
export function isSlot(value) {
	return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SLOT_LABELS, value)
}

/** 作息表文件。 */
export function scheduleFile(paths) {
	return join(paths.personaDir, SCHEDULE_FILE)
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

/** 时间格式校验：HH:mm。 */
export function isScheduleTime(value) {
	return typeof value === 'string' && TIME_RE.test(value)
}

/** HH:mm → 当天第几分钟。 */
export function minutesOfTime(value) {
	if (!isScheduleTime(value)) return null
	const m = TIME_RE.exec(value)
	return Number(m[1]) * 60 + Number(m[2])
}

/** 当天第几分钟 → HH:mm（按 24 小时循环）。 */
export function timeOfMinutes(minutes) {
	const m = ((Math.round(minutes) % 1440) + 1440) % 1440
	return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

function durationText(minutes) {
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	if (h > 0 && m > 0) return `${h} 小时 ${m} 分钟`
	if (h > 0) return `${h} 小时`
	return `${m} 分钟`
}

/** 一段从 start 开始、长 duration 分钟的循环区间（24 小时制），拆成 [0,1440) 内的线性段。 */
function intervalSegments(start, duration) {
	const end = start + duration
	if (end <= 1440) return [[start, end]]
	return [
		[start, 1440],
		[0, end - 1440],
	]
}

/** 两段循环区间是否有重叠（端点相接不算重叠）。 */
function intervalsOverlap(aStart, aDuration, bStart, bDuration) {
	const a = intervalSegments(aStart, aDuration)
	const b = intervalSegments(bStart, bDuration)
	return a.some(([as, ae]) => b.some(([bs, be]) => as < be && bs < ae))
}

function normalizeDuration(value) {
	if (typeof value !== 'number' || !Number.isInteger(value)) return null
	if (value < 1 || value > MAX_DURATION_MINUTES) return null
	return value
}

function normalizeEntry(item) {
	if (!isRecord(item) || typeof item.id !== 'string') return null
	const slot = isSlot(item.slot) ? item.slot : null
	return {
		id: item.id,
		time: typeof item.time === 'string' ? item.time : '00:00',
		event: slot ? SLOT_LABELS[slot] : typeof item.event === 'string' ? item.event : '',
		adminVisible: slot ? true : item.adminVisible === true,
		foundation: slot !== null,
		slot,
		durationMinutes: slot ? null : normalizeDuration(item.durationMinutes),
		createdAt: typeof item.createdAt === 'string' ? item.createdAt : null,
		notifiedOn: typeof item.notifiedOn === 'string' ? item.notifiedOn : null,
	}
}

function normalizeEntries(list) {
	return Array.isArray(list) ? list.map(normalizeEntry).filter(Boolean) : []
}

function slotCategory(slot) {
	if (slot === 'wake') return 'wake'
	if (slot === 'sleep') return 'sleep'
	if (slot === 'meal') return 'meals'
	return null
}

/** 读旧的当天草稿（1.6.0 没有 inherit）时，按「当时的快照」读，不擅自改成照旧。 */
function normalizeInherit(raw) {
	if (!isRecord(raw)) return { wake: false, sleep: false, meals: false }
	return { wake: raw.wake === true, sleep: raw.sleep === true, meals: raw.meals === true }
}

const ALL_INHERIT = Object.freeze({ wake: true, sleep: true, meals: true })

function readDoc(paths) {
	const raw = readJson(scheduleFile(paths), undefined)
	if (!isRecord(raw)) return { entries: [], days: {} }
	const entries = normalizeEntries(raw.entries)
	const days = {}
	if (isRecord(raw.days)) {
		for (const [key, value] of Object.entries(raw.days)) {
			if (!DAY_RE.test(key) || !isRecord(value)) continue
			days[key] = {
				day: key,
				entries: normalizeEntries(value.entries),
				inherit: normalizeInherit(value.inherit),
				seededFrom: typeof value.seededFrom === 'string' ? value.seededFrom : null,
				plannedAt: typeof value.plannedAt === 'string' ? value.plannedAt : null,
				updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : null,
			}
		}
	}
	return { entries, days }
}

function writeDoc(paths, doc) {
	const days = {}
	for (const key of Object.keys(doc.days).sort().slice(-DAY_RETENTION)) days[key] = doc.days[key]
	writeJson(scheduleFile(paths), { version: 3, updatedAt: new Date().toISOString(), entries: doc.entries, days })
}

function readAll(paths) {
	return readDoc(paths).entries
}

function normalizeScope(scope) {
	if (scope === undefined || scope === null) return 'base'
	if (scope !== 'base' && scope !== 'today') throw new Error("scope 只能是 'today'（今天）或 'base'（底表）")
	return scope
}

function assertScopeDay(scope, day) {
	if (scope === 'today' && (typeof day !== 'string' || !DAY_RE.test(day))) throw new Error('改今天的作息需要 day（YYYY-MM-DD）')
}

/** 新建当天草稿：从底表抄一份，默认三类地基都「照旧」（之后改到哪类才把哪类关掉）。 */
function ensureDaySnapshot(doc, day, atIso) {
	if (!doc.days[day]) {
		doc.days[day] = {
			day,
			entries: doc.entries.map((item) => ({ ...item })),
			inherit: { ...ALL_INHERIT },
			seededFrom: 'base',
			plannedAt: atIso,
			updatedAt: atIso,
		}
	}
	if (!isRecord(doc.days[day].inherit)) doc.days[day].inherit = { wake: false, sleep: false, meals: false }
	return doc.days[day]
}

/**
 * 把当前生效的某一类地基（可能还是从底表照旧来的）落成今天的明确条目，并关闭该类的照旧。
 * 用于「今天改一下」的第一次读写；这样以后底表再变也不会影响到已改的这一类。
 */
function materializeCategory(doc, day, category, atIso) {
	const plan = ensureDaySnapshot(doc, day, atIso)
	if (plan.inherit[category] !== true) return plan
	const current = mergeEffectiveEntries(doc, day).filter((item) => slotCategory(item.slot) === category)
	plan.entries = plan.entries.filter((item) => slotCategory(item.slot) !== category)
	for (const item of current) {
		const { inherited, ...rest } = item
		plan.entries.push({ ...rest })
	}
	plan.inherit[category] = false
	return plan
}

/** 今天实际生效的条目（带 inherited 标记：true=沿用底表，false=今天自己的），内部用。 */
function mergeEffectiveEntries(doc, day) {
	const plan = typeof day === 'string' && DAY_RE.test(day) ? doc.days[day] : undefined
	if (!plan) return sorted(doc.entries.map((item) => ({ ...item, inherited: true })))
	const flags = plan.inherit ?? { wake: false, sleep: false, meals: false }
	const out = []
	for (const item of plan.entries) {
		const cat = slotCategory(item.slot)
		if (cat && flags[cat] === true) continue
		out.push({ ...item, inherited: false })
	}
	for (const category of ['wake', 'sleep', 'meals']) {
		if (flags[category] !== true) continue
		for (const item of doc.entries) {
			if (slotCategory(item.slot) === category) out.push({ ...item, inherited: true })
		}
	}
	return sorted(out)
}

function inputDuration(value, foundation) {
	if (value === undefined) return undefined
	if (value === null || value === 0) return null
	if (foundation) throw new Error('地基条目自带留白，不能设置 durationMinutes；自由条目才可选时长')
	if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_DURATION_MINUTES) {
		throw new Error(`durationMinutes 必须是 1–${MAX_DURATION_MINUTES} 的整数（0 = 不设时长）`)
	}
	return value
}

/** 排序：醒来固定第一条，其余按时间。 */
function sorted(entries) {
	return entries.sort((a, b) => {
		const wa = a.slot === 'wake' ? 0 : 1
		const wb = b.slot === 'wake' ? 0 : 1
		return wa - wb || a.time.localeCompare(b.time) || a.id.localeCompare(b.id)
	})
}

/** 全部条目（醒来第一条，其余按时间排序）。 */
export function loadEntries(paths) {
	return sorted(readAll(paths))
}

/** 某一天自己的作息（没有单独排过就返回 null）。 */
export function loadDayEntries(paths, day) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) return null
	const plan = readDoc(paths).days[day]
	return plan ? sorted(plan.entries.map((item) => ({ ...item }))) : null
}

/**
 * 今天实际生效的作息：当天排过就用当天的，否则沿用底表。
 * 不绑桌——只按日期取，不看是哪张桌。
 */
export function effectiveEntries(paths, day) {
	return mergeEffectiveEntries(readDoc(paths), day)
}

/** 某天的安排状态：有没有单独排过、何时排的、三类地基是不是照旧。 */
export function dayPlanInfo(paths, day) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) {
		return { day: null, exists: false, source: 'base', plannedAt: null, updatedAt: null, inherit: { ...ALL_INHERIT } }
	}
	const plan = readDoc(paths).days[day]
	return {
		day,
		exists: Boolean(plan),
		source: plan ? 'today' : 'base',
		plannedAt: plan?.plannedAt ?? null,
		updatedAt: plan?.updatedAt ?? null,
		inherit: plan ? { ...plan.inherit } : { ...ALL_INHERIT },
	}
}

/** 按 id 找一条。默认找底表；传 scoped 时找今天实际生效的。 */
export function findEntry(paths, id, { scope = 'base', day } = {}) {
	if (typeof id !== 'string' || id === '') return undefined
	const useScope = normalizeScope(scope)
	const entries = useScope === 'today' && typeof day === 'string' && DAY_RE.test(day) ? effectiveEntries(paths, day) : readAll(paths)
	return entries.find((item) => item.id === id)
}

/**
 * 检查一组条目的地基时间窗，返回带 ids 的问题清单（供增改拒绝与状态展示共用）。
 * @param {any[]} entries
 * @param {{ wakeTimeOverride?: string | null }} [options] 一次性晚起的醒来时刻（只用于当天判定）
 */
function collectFoundationIssues(entries, { wakeTimeOverride = null } = {}) {
	const wakeBase = entries.find((item) => item.slot === 'wake') ?? null
	const sleep = entries.find((item) => item.slot === 'sleep') ?? null
	const meals = entries.filter((item) => item.slot === 'meal').sort((a, b) => a.time.localeCompare(b.time))
	const frees = entries.filter((item) => item.slot === null)
	const wake = wakeBase && isScheduleTime(wakeTimeOverride) ? { ...wakeBase, time: wakeTimeOverride } : wakeBase
	const missing = []
	if (!wakeBase) missing.push('wake')
	if (!sleep) missing.push('sleep')
	if (meals.length === 0) missing.push('meal')

	const issues = []
	const wakeStart = wake ? minutesOfTime(wake.time) : null
	const sleepStart = sleep ? minutesOfTime(sleep.time) : null
	let sleepDuration = null

	if (sleep && wake) {
		sleepDuration = (minutesOfTime(wake.time) - sleepStart + 1440) % 1440
		if (sleepDuration < MIN_SLEEP_MINUTES) {
			issues.push({
				code: 'sleep-short',
				ids: [sleep.id, wake.id],
				message: `睡觉 ${sleep.time} 到醒来 ${wake.time} 只有 ${durationText(sleepDuration)}，至少要 5 小时——把睡觉提前一点，或把醒来往后挪一点就好`,
			})
		}
	}

	const mealBlocks = meals
		.map((meal) => ({ meal, start: minutesOfTime(meal.time) }))
		.filter((item) => item.start !== null)
	const mealInSleep = new Set()

	// 睡觉窗（含不足 5 小时的窗也检查重叠，免得叠在一起看不出来）与地基条目、自由条目
	if (sleep && wake) {
		for (const block of mealBlocks) {
			if (intervalsOverlap(sleepStart, sleepDuration, block.start, MEAL_BLOCK_MINUTES)) {
				mealInSleep.add(block.meal.id)
				issues.push({
					code: 'meal-in-sleep',
					ids: [sleep.id, wake.id, block.meal.id],
					message: `睡觉 ${sleep.time} 到醒来 ${wake.time} 是睡觉时间，「${block.meal.event}」${block.meal.time} 会压到这段，把它排到醒来以后吧`,
				})
			}
		}
		const inside = frees.filter((item) => {
			const t = minutesOfTime(item.time)
			if (t === null) return false
			return (t - sleepStart + 1440) % 1440 < sleepDuration
		})
		if (inside.length > 0) {
			const names = inside.map((item) => `「${item.event}」${item.time}`).join('、')
			issues.push({
				code: 'free-in-sleep',
				ids: [sleep.id, wake.id, ...inside.map((item) => item.id)],
				message: `睡觉 ${sleep.time} 到醒来 ${wake.time} 是睡觉时间，这段不排别的条目（${names}现在在里面）。先挪到醒来以后，或删掉它们再改`,
			})
		}
	}

	// 醒来后的 15 分钟起床缓冲：只约束其它地基条目（自由条目可以落在里面）
	if (wake && wakeStart !== null) {
		for (const block of mealBlocks) {
			if (mealInSleep.has(block.meal.id)) continue
			if (intervalsOverlap(wakeStart, WAKE_BUFFER_MINUTES, block.start, MEAL_BLOCK_MINUTES)) {
				issues.push({
					code: 'wake-meal-overlap',
					ids: [wake.id, block.meal.id],
					message: `醒来 ${wake.time} 后有 15 分钟起床缓冲（到 ${timeOfMinutes(wakeStart + WAKE_BUFFER_MINUTES)}），「${block.meal.event}」${block.meal.time} 会和它撞上，往后挪一点吧`,
				})
			}
		}
	}

	// 吃饭每顿 30 分钟，彼此不重叠
	for (let i = 0; i < mealBlocks.length; i += 1) {
		for (let j = i + 1; j < mealBlocks.length; j += 1) {
			const a = mealBlocks[i]
			const b = mealBlocks[j]
			if (intervalsOverlap(a.start, MEAL_BLOCK_MINUTES, b.start, MEAL_BLOCK_MINUTES)) {
				issues.push({
					code: 'meal-overlap',
					ids: [a.meal.id, b.meal.id],
					message: `「${a.meal.event}」${a.meal.time} 和「${b.meal.event}」${b.meal.time} 的 30 分钟用餐时段撞上了，隔开一点吧`,
				})
			}
		}
	}

	return { wake, sleep, meals, missing, issues, sleepDuration }
}

/** 地基条目的状态：有什么、缺什么、哪些地方还要调。 */
export function foundationStatus(paths, options = {}) {
	const entries = typeof options.day === 'string' && DAY_RE.test(options.day) ? effectiveEntries(paths, options.day) : readAll(paths)
	const checked = collectFoundationIssues(entries, options)
	return {
		wake: checked.wake,
		sleep: checked.sleep,
		meals: checked.meals,
		missing: checked.missing,
		missingLabels: checked.missing.map((slot) => SLOT_LABELS[slot]),
		issues: checked.issues.map((issue) => issue.message),
		sleepMinutes: checked.sleepDuration,
		complete: checked.missing.length === 0 && checked.issues.length === 0,
	}
}

/**
 * 加一条作息。
 *
 * - 传 `slot`（wake / sleep / meal）= 地基条目：文字固定为「醒来 / 睡觉 / 吃饭」，管理员可见，只能之后改时间。
 *   醒来、睡觉各只能有一条；吃饭可以多条。传了和固定文字不一样的 event 会被拒绝。
 * - 不传 `slot` = 自由条目：和原来一样，需要非空的 event。
 * - 地基自带留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时；地基之间不重叠，
 *   睡觉这段不排自由条目。
 * - `scope` 默认 'base'（底表；低层 API 兼容旧用法）；工具层默认 'today'（改今天的草稿）。
 *   改今天时若还没有当天表，会先把底表抄一份成今天，再改今天。
 * - 自由条目可选 `durationMinutes`（1–1440；0 = 不设）；只作参考，不参与地基判定。
 *
 * @param {{ time: string, event?: string, adminVisible?: boolean, slot?: string | null, at?: string, durationMinutes?: number, scope?: 'base' | 'today', day?: string }} input
 */
export function addEntry(paths, { time, event, adminVisible = false, slot = null, at, durationMinutes, scope = 'base', day } = {}) {
	const useScope = normalizeScope(scope)
	assertScopeDay(useScope, day)
	if (!isScheduleTime(time)) throw new Error('time 必须是 HH:mm（24 小时制，如 07:30）')
	const useSlot = slot === null || slot === undefined ? null : slot
	if (useSlot !== null && !isSlot(useSlot)) {
		throw new Error('slot 只能是 wake（醒来）/ sleep（睡觉）/ meal（吃饭），或者不传（自由条目）')
	}
	let text
	if (useSlot) {
		text = SLOT_LABELS[useSlot]
		if (typeof event === 'string' && event.trim() !== '' && event.trim() !== text) {
			throw new Error(`地基条目的文字固定为「${text}」，不能改成别的；只能改时间`)
		}
	} else {
		if (typeof event !== 'string' || event.trim() === '') throw new Error('event 不能是空字符串')
		text = event.trim()
		if (text.length > 200) throw new Error('event 太长（上限 200 个字）')
	}
	const dur = inputDuration(durationMinutes, useSlot !== null)
	// 作息表是整文件读改写：与钥匙扣/人格一样持写锁，否则并发添加会互相覆盖丢条目。
	return withRootLock(paths.root, () => {
		const doc = readDoc(paths)
		const atIso = at ?? new Date().toISOString()
		const entries = useScope === 'today' ? mergeEffectiveEntries(doc, day) : doc.entries
		// 全屋唯一：同一个 HH:mm 只允许一条。跨桌也没有第二张表；所有桌共用这同一份文件。
		const collisions = entries.filter((item) => item.time === time)
		if (collisions.length > 0) {
			const existing = collisions[0]
			const more = collisions.length > 1 ? `（以及另外 ${collisions.length - 1} 条）` : ''
			throw new Error(
				`同一时刻（${time}）全屋只能有一条作息：已有「${existing.event}」（${existing.id}）${more}。请换个时间，或先 remove_schedule 旧的再添加。`,
			)
		}
		if (useSlot === 'wake' || useSlot === 'sleep') {
			const existing = entries.find((item) => item.slot === useSlot)
			if (existing) {
				throw new Error(`${text}是成对的地基条目，只能有一条（已有 ${existing.time}「${existing.event}」，${existing.id}）；要换时间请用 update_schedule`)
			}
		}
		const entry = {
			id: `s-${randomId().slice(0, 8)}`,
			time,
			event: text,
			adminVisible: useSlot ? true : adminVisible === true,
			foundation: useSlot !== null,
			slot: useSlot,
			durationMinutes: dur ?? null,
			createdAt: atIso,
			notifiedOn: null,
		}
		if (useScope === 'today') {
			const plan = ensureDaySnapshot(doc, day, atIso)
			if (useSlot) materializeCategory(doc, day, slotCategory(useSlot), atIso)
			plan.entries.push(entry)
			const after = mergeEffectiveEntries(doc, day)
			const relevant = collectFoundationIssues(after).issues.find((issue) => issue.ids.includes(entry.id))
			if (relevant) throw new Error(relevant.message)
			plan.plannedAt = atIso
			plan.updatedAt = atIso
		} else {
			const candidate = [...doc.entries, entry]
			const relevant = collectFoundationIssues(candidate).issues.find((issue) => issue.ids.includes(entry.id))
			if (relevant) throw new Error(relevant.message)
			doc.entries.push(entry)
		}
		writeDoc(paths, doc)
		return entry
	})
}

/**
 * 改一条作息。
 *
 * - 地基条目：只能改时间；event 传了和固定文字不一样的就拒绝。
 * - 自由条目：时间和事件都能改。
 * - 改时间同样要过地基时间窗检查（重叠 / 睡眠不足 5 小时 / 自由条目落在睡觉时段都会被拒）。
 *
 * - 自由条目可以选填 `durationMinutes`（1–1440；0 清除）；地基条目不能设。
 * - `scope` / `day` 通过第四个参数传，默认 'base'。工具层默认 'today'。
 *
 * @param {{ time?: string, event?: string, durationMinutes?: number | null }} patch
 */
function buildUpdatedEntry(current, patch) {
	const next = { ...current }
	let touchedTime = false
	if (patch.time !== undefined) {
		if (!isScheduleTime(patch.time)) throw new Error('time 必须是 HH:mm（24 小时制，如 07:30）')
		if (patch.time !== current.time) {
			next.time = patch.time
			touchedTime = true
		}
	}
	if (patch.event !== undefined) {
		if (current.foundation) {
			if (patch.event.trim() !== current.event) {
				throw new Error(`地基条目（${current.event}）的文字固定，不能修改；只能改时间`)
			}
		} else {
			if (typeof patch.event !== 'string' || patch.event.trim() === '') throw new Error('event 不能是空字符串')
			const text = patch.event.trim()
			if (text.length > 200) throw new Error('event 太长（上限 200 个字）')
			next.event = text
		}
	}
	if (Object.prototype.hasOwnProperty.call(patch, 'durationMinutes') && patch.durationMinutes !== undefined) {
		if (current.foundation) {
			if (patch.durationMinutes !== null && patch.durationMinutes !== 0) {
				throw new Error('地基条目自带留白，不能设置 durationMinutes；自由条目才可选时长')
			}
			next.durationMinutes = null
		} else {
			const dur = inputDuration(patch.durationMinutes, false)
			next.durationMinutes = dur ?? null
		}
	}
	if (touchedTime) next.notifiedOn = null
	return { next, touchedTime }
}

export function updateEntry(paths, id, patch = {}, { scope = 'base', day, at } = {}) {
	if (typeof id !== 'string' || id === '') throw new Error('id 不能是空字符串')
	const useScope = normalizeScope(scope)
	assertScopeDay(useScope, day)
	return withRootLock(paths.root, () => {
		const doc = readDoc(paths)
		const atIso = at ?? new Date().toISOString()
		if (useScope === 'today') {
			const before = mergeEffectiveEntries(doc, day)
			const target = before.find((item) => item.id === id)
			if (!target) throw new Error(`没有这条作息：${id}`)
			const plan = ensureDaySnapshot(doc, day, atIso)
			const category = slotCategory(target.slot)
			if (category) materializeCategory(doc, day, category, atIso)
			const index = plan.entries.findIndex((item) => item.id === id)
			if (index < 0) throw new Error(`没有这条作息：${id}`)
			const current = plan.entries[index]
			const { next, touchedTime } = buildUpdatedEntry(current, patch)
			plan.entries[index] = next
			if (touchedTime) {
				const after = mergeEffectiveEntries(doc, day)
				const collision = after.find((item) => item.id !== id && item.time === next.time)
				if (collision) {
					throw new Error(`同一时刻（${next.time}）全屋只能有一条作息：已有「${collision.event}」（${collision.id}）。请换个时间。`)
				}
				const relevant = collectFoundationIssues(after).issues.find((issue) => issue.ids.includes(id))
				if (relevant) throw new Error(relevant.message)
			}
			plan.plannedAt = atIso
			plan.updatedAt = atIso
			writeDoc(paths, doc)
			return next
		}
		const index = doc.entries.findIndex((item) => item.id === id)
		if (index < 0) throw new Error(`没有这条作息：${id}`)
		const { next, touchedTime } = buildUpdatedEntry(doc.entries[index], patch)
		if (touchedTime) {
			const candidate = doc.entries.map((item, i) => (i === index ? next : item))
			const collision = candidate.find((item) => item.id !== id && item.time === next.time)
			if (collision) {
				throw new Error(`同一时刻（${next.time}）全屋只能有一条作息：已有「${collision.event}」（${collision.id}）。请换个时间。`)
			}
			const relevant = collectFoundationIssues(candidate).issues.find((issue) => issue.ids.includes(id))
			if (relevant) throw new Error(relevant.message)
		}
		doc.entries[index] = next
		writeDoc(paths, doc)
		return next
	})
}

/** 删一条；不存在返回 false。地基条目不可删除（抛错）。 */
export function removeEntry(paths, id, { scope = 'base', day, at } = {}) {
	const useScope = normalizeScope(scope)
	assertScopeDay(useScope, day)
	return withRootLock(paths.root, () => {
		const doc = readDoc(paths)
		const entries = useScope === 'today' && doc.days[day] ? doc.days[day].entries : doc.entries
		const target = entries.find((item) => item.id === id)
		if (!target) return false
		if (target.foundation) {
			throw new Error(`「${target.event}」是地基条目（醒来 / 睡觉 / 吃饭），不可删除，只能改时间`)
		}
		if (useScope === 'today') {
			const atIso = at ?? new Date().toISOString()
			const plan = ensureDaySnapshot(doc, day, atIso)
			plan.entries = plan.entries.filter((item) => item.id !== id)
			plan.plannedAt = atIso
			plan.updatedAt = atIso
		} else {
			doc.entries = doc.entries.filter((item) => item.id !== id)
		}
		writeDoc(paths, doc)
		return true
	})
}

function parsePlanChoice(value, label) {
	if (value === undefined || value === null || value === '') return { same: true, time: null }
	if (typeof value !== 'string') throw new Error(`${label} 只能是 "same"（照旧）或 HH:mm`)
	const text = value.trim()
	if (text === 'same' || text === '照旧') return { same: true, time: null }
	if (!isScheduleTime(text)) throw new Error(`${label} 只能是 "same"（照旧）或 HH:mm（24 小时制）`)
	return { same: false, time: text }
}

function parseMealsChoice(value) {
	if (value === undefined || value === null) return { same: true, times: [] }
	if (typeof value === 'string') {
		const text = value.trim()
		if (text === '' || text === 'same' || text === '照旧') return { same: true, times: [] }
		throw new Error('meals 传 ["same"]（照旧）或 HH:mm 列表（至少一条），或者省略=照旧')
	}
	if (!Array.isArray(value) || value.length === 0) throw new Error('meals 传 ["same"]（照旧）或 HH:mm 列表（至少一条），或者省略=照旧')
	const texts = value.map((item) => (typeof item === 'string' ? item.trim() : null))
	if (texts.every((item) => item === 'same' || item === '照旧')) return { same: true, times: [] }
	if (texts.some((item) => item === 'same' || item === '照旧')) {
		throw new Error('meals 要么全部照旧（["same"]），要么全是 HH:mm；不能混在一起')
	}
	for (const item of texts) {
		if (!isScheduleTime(item)) throw new Error('meals 里的时间必须是 HH:mm（24 小时制），如 12:30')
	}
	return { same: false, times: texts }
}

/**
 * 1.6.1：给今天选地基 —— 醒来 / 睡觉 / 吃饭可以各自选「照旧」（跟底表当前值走）或今天的时间。
 *
 * - 不传某一项 = 照旧；传 HH:mm 或 HH:mm 列表 = 今天覆盖。
 * - 三项都照旧也算今天排过（plannedAt 落盘），之后醒来页不再说「今天还没安排」。
 * - 只影响今天，不动底表；自由条目仍用 add_schedule / update_schedule。
 *
 * @param {{ wake?: string, sleep?: string, meals?: string[] | string, at?: string }} choices
 */
export function planDay(paths, day, { wake, sleep, meals, at } = {}) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) throw new Error('day 必须是 YYYY-MM-DD')
	const wakeChoice = parsePlanChoice(wake, 'wake')
	const sleepChoice = parsePlanChoice(sleep, 'sleep')
	const mealsChoice = parseMealsChoice(meals)
	const atIso = at ?? new Date().toISOString()
	return withRootLock(paths.root, () => {
		const doc = readDoc(paths)
		const baseWake = doc.entries.find((item) => item.slot === 'wake')
		const baseSleep = doc.entries.find((item) => item.slot === 'sleep')
		const baseMeals = doc.entries.filter((item) => item.slot === 'meal')
		if (wakeChoice.same && !baseWake) throw new Error('底表里还没有「醒来」，选不了照旧；请传 wake:"HH:mm"（或先补底表）')
		if (sleepChoice.same && !baseSleep) throw new Error('底表里还没有「睡觉」，选不了照旧；请传 sleep:"HH:mm"（或先补底表）')
		if (mealsChoice.same && baseMeals.length === 0) throw new Error('底表里还没有「吃饭」，选不了照旧；请传 meals:["HH:mm", …]（或先补底表）')

		const plan = ensureDaySnapshot(doc, day, atIso)
		plan.inherit = { wake: wakeChoice.same, sleep: sleepChoice.same, meals: mealsChoice.same }

		const setSingle = (slot, time) => {
			const existing = plan.entries.find((item) => item.slot === slot)
			if (existing) {
				existing.time = time
				existing.notifiedOn = null
				existing.adminVisible = true
				existing.foundation = true
				existing.event = SLOT_LABELS[slot]
				existing.durationMinutes = null
			} else {
				plan.entries.push({
					id: `s-${randomId().slice(0, 8)}`,
					time,
					event: SLOT_LABELS[slot],
					adminVisible: true,
					foundation: true,
					slot,
					durationMinutes: null,
					createdAt: atIso,
					notifiedOn: null,
				})
			}
		}
		if (!wakeChoice.same) setSingle('wake', wakeChoice.time)
		if (!sleepChoice.same) setSingle('sleep', sleepChoice.time)
		if (!mealsChoice.same) {
			plan.entries = plan.entries.filter((item) => item.slot !== 'meal')
			for (const time of mealsChoice.times) {
				plan.entries.push({
					id: `s-${randomId().slice(0, 8)}`,
					time,
					event: SLOT_LABELS.meal,
					adminVisible: true,
					foundation: true,
					slot: 'meal',
					durationMinutes: null,
					createdAt: atIso,
					notifiedOn: null,
				})
			}
		}
		plan.plannedAt = atIso
		plan.updatedAt = atIso

		const candidate = mergeEffectiveEntries(doc, day)
		const seen = new Map()
		for (const item of candidate) {
			if (seen.has(item.time)) {
				const other = seen.get(item.time)
				throw new Error(`同一时刻（${item.time}）全屋只能有一条作息：已有「${other.event}」（${other.id}）。请换个时间。`)
			}
			seen.set(item.time, item)
		}
		const issue = collectFoundationIssues(candidate).issues[0]
		if (issue) throw new Error(issue.message)
		writeDoc(paths, doc)
		return { day, inherit: { ...plan.inherit }, plannedAt: plan.plannedAt, updatedAt: plan.updatedAt }
	})
}

/** 标记某条今天已经提醒过（避免同一分钟重复提醒）。 */
export function markNotified(paths, id, day) {
	return withRootLock(paths.root, () => {
		const doc = readDoc(paths)
		let changed = false
		const plan = typeof day === 'string' ? doc.days[day] : undefined
		const planned = plan?.entries.find((item) => item.id === id)
		const base = doc.entries.find((item) => item.id === id)
		const slot = planned?.slot ?? base?.slot ?? null
		const category = slotCategory(slot)
		const inherited = Boolean(plan && category && plan.inherit[category] === true)
		const target = inherited ? base ?? planned : planned ?? base
		if (target && target.notifiedOn !== day) {
			target.notifiedOn = day
			changed = true
		}
		if (changed) writeDoc(paths, doc)
		return changed
	})
}

/**
 * 现在这一刻该提醒的条目：时间吻合、今天还没提醒过。
 * 「醒来」不按钟点提醒（它由醒来清单的投递负责），所以排除在外。
 *
 * @param {{ time: string, day: string }} now 当前本地时间（HH:mm）与日期（YYYY-MM-DD）。
 */
export function dueEntries(paths, { time, day }) {
	if (!isScheduleTime(time)) return []
	return effectiveEntries(paths, day).filter((item) => item.slot !== 'wake' && item.time === time && item.notifiedOn !== day)
}
