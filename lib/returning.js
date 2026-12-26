/**
 * 醒来页 = 每天第一次主桌会话醒来时投递的一页**清单**。
 *
 * 它只告诉主会话「今天是几号，这是你今天第一次睡醒；桌上放着的这些，是你睡前留下的」——
 * 有哪些东西、各有多少——不摘正文、不替它决定把什么塞进脑子，也不写工具名（除了提醒修补地基作息那一条）。
 * 想看什么，由主会话自己翻开。
 *
 * 1.7.2 起：如果 rofm 昨天留下了桌报（别的桌的短记录），会在清单后面附一小段第一人称桌报：
 * 「昨天我还在另外 N 张桌留下过记录……最后我听到……最后我说……」；最多列 3 张桌，只取短摘录，
 * 全文仍在档案楼一层。没有桌报就完全和以前一样。
 *
 * 1.2.8 起：不列「小习惯」（那是《我这个人》里的可选小节，属于智能体的私密文件，不往外报）；
 * 如果昨晚说好今天晚点起，会多一句「昨晚说好今天晚一点起：HH:mm 起床就好」。
 *
 * 挂靠：作息表的第一条「醒来」地基条（slot=wake）。它的名义时刻只是一个格子，
 * 旧的「醒来」地基条不按钟点提醒；接力里的醒来到点会提醒（0.2.3 起）。
 * 醒来页的投递只绑定「当天第一次主桌会话」——不管是不是被醒来提醒叫起来的：
 *   - 只有当前锁定的主桌（frontDesk.isCurrentMainAgent）才会收到；
 *   - 按天持久化（`运行/returning.json` 的 lastDay）：同一天内重启 / 重载 / 新开主桌会话都不重投；
 *   - 第二天主桌会话醒来时再投一次（同时把「醒来」条的 notifiedOn 记成当天）。
 *
 * `运行/returning.json` 里也存一次性的「明日醒来时刻」（tomorrowWake：{ day, time, setAt }），
 * 只影响那个 day 的睡眠窗、醒来页措辞与地基判定；过后自然失效，不改 `人格/作息表.json`。
 *
 * 这一页没有字数上限也不需要截断：只有数字和名字，最长也就几百字。
 * @module
 */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { formatDeskDigestForWake, readDeskDigestDay } from './desk-digest.js'
import { getSectionBody, PERSONA_TITLES, readHumanImpression } from './persona.js'
import { dayPlanInfo, effectiveEntries, foundationStatus, isScheduleTime, SLOT_LABELS } from './schedule.js'
import { relayActive, relayEventsOnDay, relayFirstWake, relayRestForDay } from './schedule-relay.js'
import { returningDeskNotesSection } from './desk-notes.js'
import { formatMissedCatchup, wakeOversleepInfo } from './schedule-catchup.js'
import { returningRestLettersSection } from './rest-letters.js'
import { withRootLock } from './lock.js'
import { addDays, cnDate, dateKey, ensureDir, isRecord, readJson, readTextIfExists, writeJson } from './util.js'

export const RETURNING_FORM = 'returning'
export const RETURNING_SUMMARY = '如我所书 · 醒来页'

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 投递记录文件：`运行/returning.json`。 */
export function returningStateFile(paths) {
	return paths.returningState ?? join(paths.runDir, 'returning.json')
}

/** 当前投递记录：{ lastDay, at, tomorrowWake }。 */
export function readReturningState(paths) {
	const raw = readJson(returningStateFile(paths), undefined)
	if (!isRecord(raw)) return { lastDay: null, at: null, tomorrowWake: null }
	const tw = isRecord(raw.tomorrowWake) && typeof raw.tomorrowWake.day === 'string' && DAY_RE.test(raw.tomorrowWake.day) && isScheduleTime(raw.tomorrowWake.time)
		? {
				day: raw.tomorrowWake.day,
				time: raw.tomorrowWake.time,
				setAt: typeof raw.tomorrowWake.setAt === 'string' ? raw.tomorrowWake.setAt : null,
			}
		: null
	return {
		lastDay: typeof raw.lastDay === 'string' && DAY_RE.test(raw.lastDay) ? raw.lastDay : null,
		at: typeof raw.at === 'string' ? raw.at : null,
		tomorrowWake: tw,
	}
}

function writeReturningState(paths, { lastDay = null, at = null, tomorrowWake = null }) {
	ensureDir(paths.runDir)
	const payload = { version: 1, lastDay, at }
	if (tomorrowWake) payload.tomorrowWake = tomorrowWake
	writeJson(returningStateFile(paths), payload)
}

/** 某一天生效的一次性醒来时刻（只在 day 当天有效；返回 null 表示照常）。 */
export function wakeOverrideOn(paths, day) {
	const state = readReturningState(paths)
	return state.tomorrowWake && state.tomorrowWake.day === day ? state.tomorrowWake : null
}

/**
 * 定「明天几点醒来」（只改一天，不动作息表）。存储前由调用方校验过时间与冲突。
 * @param {{ day: string, time: string, setAt?: string | null }} override
 */
export function setTomorrowWake(paths, { day, time, setAt = null } = {}) {
	if (typeof day !== 'string' || !DAY_RE.test(day)) throw new Error('day 必须是 YYYY-MM-DD')
	if (!isScheduleTime(time)) throw new Error('time 必须是 HH:mm（24 小时制，如 08:30）')
	return withRootLock(paths.root, () => {
		const state = readReturningState(paths)
		const tomorrowWake = { day, time, setAt: typeof setAt === 'string' ? setAt : null }
		writeReturningState(paths, { lastDay: state.lastDay, at: state.at, tomorrowWake })
		return tomorrowWake
	})
}

/** 取消之前定下的「明天晚点起」，回到照常。返回是否有东西被取消。 */
export function clearTomorrowWake(paths) {
	return withRootLock(paths.root, () => {
		const state = readReturningState(paths)
		if (!state.tomorrowWake) return false
		writeReturningState(paths, { lastDay: state.lastDay, at: state.at, tomorrowWake: null })
		return true
	})
}

/**
 * 原子领取「今天这一次」：同一个 day 只成功一次（跨会话、跨重启都认）。
 * 过期的 tomorrowWake（day 早于今天）顺手清掉；今天的保留，好让当天后续预览看到同一句晚起提示。
 * @returns {boolean} true = 领到了（之前没投过）；false = 今天已经投过。
 */
export function claimReturningDay(paths, day, at = new Date().toISOString()) {
	return withRootLock(paths.root, () => {
		const state = readReturningState(paths)
		if (state.lastDay === day) return false
		const keepWake = state.tomorrowWake && state.tomorrowWake.day >= day ? state.tomorrowWake : null
		writeReturningState(paths, { lastDay: day, at, tomorrowWake: keepWake })
		return true
	})
}

/** 撤销今天的领取（投递失败时回滚，免得今天再也不投）。tomorrowWake 保留。 */
export function releaseReturningDay(paths, day) {
	return withRootLock(paths.root, () => {
		const state = readReturningState(paths)
		if (state.lastDay !== day) return false
		try {
			writeReturningState(paths, { lastDay: null, at: null, tomorrowWake: state.tomorrowWake })
		} catch {
			// 回滚失败也只能作罢，不掩盖原始错误
		}
		return true
	})
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 星期几（按 YYYY-MM-DD 算，纯日历）。 */
export function weekdayOf(day) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
	if (!m) return ''
	return WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)).getUTCDay()] ?? ''
}

function listMd(dir) {
	try {
		return readdirSync(dir).filter((name) => /\.md$/i.test(name))
	} catch {
		return []
	}
}

/** 记忆段：篇数 + 最近一篇的日期（YYYY年MM月DD日-NN.md）。 */
function segmentStats(dir) {
	let count = 0
	let latest = ''
	for (const name of listMd(dir)) {
		count += 1
		const m = /^(\d{4})年(\d{2})月(\d{2})日/.exec(name)
		if (m) {
			const key = `${m[1]}-${m[2]}-${m[3]}`
			if (key > latest) latest = key
		}
	}
	const label = latest ? `${Number(latest.slice(5, 7))}月${Number(latest.slice(8, 10))}日` : ''
	return { count, latestKey: latest || null, latestLabel: label }
}

/** 共同日记：篇数 + 今天主会话自己那一段写没写。 */
function sharedDiaryStats(paths, today) {
	const count = listMd(paths.sharedDir).length
	const todayText = readTextIfExists(paths.sharedDiary(today))
	const todayWritten = todayText !== undefined && getSectionBody(todayText, '智能体').trim() !== ''
	return { count, todayWritten }
}

function privateDiaryCount(paths) {
	return listMd(paths.privateDir).length
}

/**
 * 作息表摘要：今天实际生效的那张表（今天排过就用今天的，没排过就沿用底表）。
 * 地基的时间怎么排（当天有晚起约定时，醒来用约定的时刻）。
 */
function scheduleStats(paths, day, wakeTimeOverride = null) {
	const entries = effectiveEntries(paths, day)
	const foundation = foundationStatus(paths, { day, ...(wakeTimeOverride ? { wakeTimeOverride } : {}) })
	const info = dayPlanInfo(paths, day)
	if (relayActive(paths)) {
		const events = relayEventsOnDay(paths, day)
		const firstWake = relayFirstWake(paths, day)
		const rest = relayRestForDay(paths, day)
		return {
			total: entries.length,
			foundation,
			wake: firstWake ? `${SLOT_LABELS.wake} ${firstWake.time}` : null,
			sleep: null,
			meals: foundation.meals.map((item) => item.time),
			planned: true,
			source: info.source,
			plannedAt: info.plannedAt,
			relay: { active: true, events, firstWake, rest },
		}
	}
	const wake = foundation.wake ? `${SLOT_LABELS.wake} ${foundation.wake.time}` : null
	const sleep = foundation.sleep ? `${SLOT_LABELS.sleep} ${foundation.sleep.time}` : null
	const meals = foundation.meals.map((item) => item.time)
	return { total: entries.length, foundation, wake, sleep, meals, planned: info.exists, source: info.source, plannedAt: info.plannedAt, relay: { active: false } }
}

/**
 * 构建醒来清单（只读，不改任何状态）。
 *
 * `missed` 是 scheduler 记下的「没送到」的吃饭 / 自由条目（由 hooks 领取后传入）：
 * 醒来超时与它们一并写进同一页，醒来后不会再单独补一张。
 *
 * `selfNote` 是昨天睡前的自己留给今天的一句话（只有真正投给的醒来页才传；管理员预览不传，所以预览里没有它）。
 *
 * `hub` 是基座自带中枢：器官插件可经 wakeContent 贡献只读段落；preview=true 时不消耗任何一次性内容。
 *
 * @param {{ paths: any, config?: any, now?: number, missed?: any[], notes?: any[], restLetters?: any[], selfNote?: string | null, hub?: any, preview?: boolean }} input
 * @returns {{ summary: string, text: string, chars: number, day: string, missing: string[], issues: string[], foundationComplete: boolean, wakeTime: string | null, wakeOverride: string | null, wakeOverslept: number, missedCount: number }}
 */
export function buildReturningPage({ paths, config, now = Date.now(), missed = [], notes = [], restLetters = [], selfNote = null, hub = null, preview = false } = {}) {
	const timeZone = config?.timeZone
	const today = dateKey(now, timeZone)
	const dateLabel = `${cnDate(today)}，${weekdayOf(today)}`.trim()
	const override = wakeOverrideOn(paths, today)
	const selfNoteLine = typeof selfNote === 'string' ? selfNote.replace(/\s+/g, ' ').trim() : ''

	// 人格 3 份 + 人对你的印象卡（管理员对智能体的看法）；「我这个人」只算一份，不翻里面任何小节
	const personaNames = Object.keys(PERSONA_TITLES).map((kind) => PERSONA_TITLES[kind]).join(' / ')
	const human = readHumanImpression(paths)
	const humanPart = human.exists ? '人对你的印象卡 1 份' : '人对你的印象卡 0 份'

	// 作息表
	const sched = scheduleStats(paths, today, override?.time ?? null)
	const schedBits = []
	const relayMode = sched.relay?.active === true
	if (relayMode) {
		for (const event of sched.relay.events) schedBits.push(`${event.kind === 'wake' ? SLOT_LABELS.wake : SLOT_LABELS.sleep} ${event.time}`)
	} else if (sched.wake) schedBits.push(sched.wake)
	if (sched.meals.length > 0) schedBits.push(`${SLOT_LABELS.meal} ${sched.meals.join(' / ')}`)
	if (!relayMode && sched.sleep) schedBits.push(sched.sleep)
	const schedDetail = schedBits.length > 0 ? `（${schedBits.join('、')}）` : ''
	const schedPart = `${relayMode ? '醒睡接力' : '作息表'} ${sched.total} 条${schedDetail}`

	// 记忆段 / 共同日记 / 私人日记
	const segs = segmentStats(paths.segmentsDir)
	const segPart = segs.count === 0 ? '记忆段 0 段' : `记忆段 ${segs.count} 段（最近 ${segs.latestLabel}）`
	const shared = sharedDiaryStats(paths, today)
	const sharedPart = `共同日记 ${shared.count} 篇（今天${shared.todayWritten ? '已经写了' : '还没写'}）`
	const privateCount = privateDiaryCount(paths)
	const privatePart = `私人日记 ${privateCount} 篇`

	const wakeBase = relayMode ? sched.relay.firstWake : sched.foundation.wake
	const oversleep = wakeBase ? wakeOversleepInfo({ wakeTime: wakeBase.time, now, timeZone }) : null
	const missedItems = Array.isArray(missed) ? missed : []
	const noteItems = Array.isArray(notes) ? notes : []
	const restItems = Array.isArray(restLetters) ? restLetters : []

	const lines = ['<system-reminder>']
	if (selfNoteLine !== '') lines.push(`你睡前留了一句：「${selfNoteLine}」`)
	lines.push(`今天是${dateLabel}。这是你今天第一次睡醒。`)
	if (override) lines.push(`昨晚说好今天晚一点起：${override.time} 起床就好。`)
	if (oversleep) lines.push(oversleep.text)
	lines.push(
		`桌上放着的这些，是你睡前留下的：人格 3 份（${personaNames}）、${humanPart}、${schedPart}、${segPart}、${sharedPart}、${privatePart}。`,
	)
	if (!relayMode && !sched.planned) {
		lines.push(sched.total > 0 ? '今天还没安排；先照底表铺着。想改哪一段，随时改今天；想全部照旧，也可以确认一下。' : '今天还没安排。')
	}
	// 昨天的桌报：我在别的桌留下的短记录（rofm 日终写好）。没有就完全不出现。
	const digestDay = addDays(today, -1)
	let digest = null
	try {
		digest = readDeskDigestDay(paths, digestDay)
	} catch {
		digest = null
	}
	const digestSection = digest ? formatDeskDigestForWake({ digest, timeZone }) : ''
	if (digestSection) lines.push(digestSection)
	lines.push('想看哪样，自己翻开。')
	const catchup = formatMissedCatchup({
		items: missedItems,
		now,
		timeZone,
		mode: 'wake',
		wakeOverslept: Boolean(oversleep),
	})
	if (catchup) lines.push(catchup)
	const restSection = returningRestLettersSection({ items: restItems, timeZone })
	if (restSection) lines.push(restSection)
	if (noteItems.length > 0) lines.push(returningDeskNotesSection({ items: noteItems, timeZone }))
	// 0.8.0：器官插件经中枢贡献的只读段落（如耳朵 / 口、以后的眼睛）。失败只收进 moduleErrors，不拦醒来页。
	let organSections = []
	let moduleErrors = []
	if (hub && typeof hub.collectWakeContent === 'function') {
		try {
			const collected = hub.collectWakeContent({ day: today, now: new Date(now).toISOString(), timeZone, preview: preview === true })
			organSections = Array.isArray(collected?.sections) ? collected.sections : []
			moduleErrors = Array.isArray(collected?.moduleErrors) ? collected.moduleErrors : []
		} catch (e) {
			moduleErrors = [{ module: 'hub', slot: null, error: String(e?.message ?? e) }]
		}
	}
	for (const section of organSections) {
		if (section?.title) lines.push(`【${section.title}】`)
		for (const line of section?.lines ?? []) {
			if (typeof line === 'string' && line.trim() !== '') lines.push(line.trim())
		}
	}
	const foundation = sched.foundation
	if (!relayMode && !foundation.complete) {
		if (foundation.missing.length > 0) {
			const missingLabels = foundation.missingLabels.join('、')
			lines.push(
				`作息表还缺地基条目：${missingLabels}。请用 add_schedule 补上（slot 传 ${foundation.missing.join(' / ')}）：醒来和睡觉各一条、吃饭至少一条；它们不可删，只能改时间。地基自带留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时，睡觉这段不排自由条目。`,
			)
		}
		if (foundation.issues.length > 0) {
			lines.push(`作息表的地基还要调一下：${foundation.issues.join('；')}。`)
		}
	}
	lines.push('</system-reminder>')

	const text = lines.join('\n')
	return {
		summary: RETURNING_SUMMARY,
		text,
		chars: text.length,
		day: today,
		missing: [...foundation.missingLabels],
		issues: [...foundation.issues],
		foundationComplete: foundation.complete,
		wakeTime: relayMode ? (sched.relay.firstWake?.time ?? null) : (foundation.wake?.time ?? null),
		wakeOverride: override ? override.time : null,
		wakeOverslept: oversleep?.lateMinutes ?? 0,
		missedCount: missedItems.length,
		notesCount: noteItems.length,
		restLettersCount: restItems.length,
		schedulePlanned: Boolean(sched.planned),
		scheduleSource: sched.source,
		deskDigestDay: digest ? digestDay : null,
		deskDigestCount: digest ? digest.desks.length : 0,
		organModules: [...new Set(organSections.map((section) => section?.module).filter(Boolean))],
		moduleErrors,
	}
}
