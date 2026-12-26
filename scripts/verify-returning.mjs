#!/usr/bin/env node
/**
 * 1.2.5–1.2.8 自检脚本（不依赖测试框架，全部跑在临时目录里）：
 *   node scripts/verify-returning.mjs
 *
 * 覆盖：
 *   A. 作息表分地基（醒来 / 睡觉 / 吃饭）与自由两类；1.2.8 起地基自带留白（起床 15 分钟、
 *      吃饭 30 分钟、睡觉到醒来至少 5 小时），地基彼此不重叠，睡觉到醒来不排自由条目；
 *      一次性明日醒来 + 日终一句「明天要不要晚点起床？」；醒来清单是纯清单、不列小习惯；
 *   B. 双份印象卡（主会话的印象卡两段式，可追加观察、可固化小结；人对你的印象卡只读，
 *      只有一个框：管理员对智能体的看法，不追加观察）；
 *   C. 小习惯并入「我这个人」的 ## 小习惯（打卡同日幂等）；
 *   D. 0 级宪法取消安装自动播种 + 共同起草 + 双方各自签署才生效（文件头版本/日期，旧版入历史）；
 *   E. 称呼按方向拆分归属、按读者替换；旧 terms.json 的 admin 迁移进「我这个人」；
 *   F. 整屋导出包含黑盒：黑盒非空要主会话 agree_house_move 同意；黑盒为空直接打包。
 * 另外验证 ui-service 接口形状与远端契约一致。
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { DEFAULT_CONFIG } from '../lib/config.js'
import {
	CONSTITUTION_SUGGESTIONS,
	ensureConstitution,
	listConstitutionHistory,
	proposeConstitution,
	readConstitutionState,
	signConstitution,
} from '../lib/constitution.js'
import { createFrontDesk, readFrontDeskState } from '../lib/front-desk.js'
import { createDiaryGuard } from '../lib/diary-guard.js'
import { leaveDeskNote, MAX_SIDE_NOTE_CHARS, takeDeskNotes } from '../lib/desk-notes.js'
import { checkServiceContract } from '../lib/host-compat.js'
import { checkinHousePackage, createHousePackage, inspectHome, readHousePackage } from '../lib/house-package.js'
import { installHooks } from '../lib/hooks.js'
import {
	cancelRoomDelete,
	createPublicRoom,
	decideRoomDelete,
	deleteRoomFile,
	getPublicRoom,
	putRoomFile,
	readRoomFile,
	requestRoomDelete,
	updatePublicRoom,
} from '../lib/public-area.js'
import { storageUsage } from '../lib/housekeeping.js'
import { createNotifier } from '../lib/notify.js'
import { createPaths } from '../lib/paths.js'
import { relayEvents, relayFile } from '../lib/schedule-relay.js'
import {
	HUMAN_IMPRESSION_TEMPLATE,
	PERSONA_TEMPLATES,
	checkinHabit,
	habitStatus,
	parseHabits,
	readHumanImpression,
	readPersonaFile,
	writeHumanImpression,
	writePersonaFile,
} from '../lib/persona.js'
import { buildReturningPage, claimReturningDay, readReturningState } from '../lib/returning.js'
import { addEntry, dayPlanInfo, dueEntries, effectiveEntries, foundationStatus, loadEntries, markNotified, planDay, removeEntry, scheduleFile, updateEntry } from '../lib/schedule.js'
import { buildMissedScheduleMessage, missedScheduleFile, recordMissedSchedule, takeMissedSchedule } from '../lib/schedule-catchup.js'
import { createScheduler } from '../lib/scheduler.js'
import { applyAdminTerms, applyTerms, applyTermsBoth, loadTerms, migrateTerms, saveTerms } from '../lib/terms.js'
import { createTools } from '../lib/tools.js'
import { UiRemoteService, remoteContractIssues } from '../lib/ui-remote.js'
import { createUiService } from '../lib/ui-service.js'
import { sha256, dateKey } from '../lib/util.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) {
		console.log(`  ok   ${name}`)
	} else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

const TZ = 'Asia/Shanghai'
const NOW = Date.parse('2026-12-20T02:00:00.000Z') // 2026-12-20 10:00 Asia/Shanghai（周日）
const NEXT_DAY = Date.parse('2026-12-21T02:00:00.000Z')

function snapshot(dir) {
	const out = []
	const walk = (d) => {
		for (const name of readdirSync(d).sort()) {
			const file = join(d, name)
			const st = statSync(file)
			if (st.isDirectory()) walk(file)
			else out.push(`${file}:${st.size}:${sha256(readFileSync(file))}`)
		}
	}
	walk(dir)
	return out.join('\n')
}

function writeJsonFile(file, value) {
	mkdirSync(join(file, '..'), { recursive: true })
	writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

function setMainDesk(paths, sessionId, title = '主桌') {
	writeJsonFile(paths.frontDesk, {
		version: 1,
		current: { sessionId, title, source: 'front-desk', since: '2026-12-01T00:00:00.000Z' },
		request: null,
		outbox: [],
		history: [],
		updatedAt: '2026-12-20T02:00:00.000Z',
	})
}

/** 一个「有内容」的家：人格、双份印象卡、作息（含地基）、小习惯、记忆段、日记。 */
function makeHome(root) {
	const paths = createPaths(root, { globalAgents: [join(root, 'global', 'AGENTS.md')] })
	for (const dir of [paths.personaDir, paths.segmentsDir, paths.sharedDir, paths.privateDir, paths.runDir, paths.auditDir]) {
		mkdirSync(dir, { recursive: true })
	}
	writeFileSync(paths.persona('identity'), '# 我是谁\n\n> 说明\n\n林间小屋的看家人，住在海边。\n', 'utf8')
	writeFileSync(
		paths.persona('habits'),
		'# 我这个人\n\n> 行为习惯与喜好。\n\n## 小习惯\n\n- 喝水 · 每天 · 最近打卡 2026-12-19\n- 散步 · 每周三次\n\n## 称呼\n\n对管理员的称呼：阿岚\n',
		'utf8',
	)
	writePersonaFile(paths, 'impression', '管理员说话直接', 'observe', { date: '2026-12-18' })
	writePersonaFile(paths, 'impression', '管理员会留一盏灯', 'observe', { date: '2026-12-19' })
	writePersonaFile(paths, 'impression', '说话直接、会留一盏灯的人', 'consolidate')
	writeHumanImpression(paths, { view: '管理员很细心：今天记得我提过的茶。' })
	addEntry(paths, { slot: 'wake', time: '07:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { slot: 'meal', time: '12:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { slot: 'meal', time: '18:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { slot: 'sleep', time: '23:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { time: '15:00', event: '晒太阳', adminVisible: false, at: '2026-11-01T00:00:00.000Z' })
	writeFileSync(join(paths.segmentsDir, '2026年12月18日-01.md'), '# 记忆段\n\n海边散步，捡到一块像鲸鱼的石头。\n', 'utf8')
	writeFileSync(join(paths.segmentsDir, '2026年12月20日-01.md'), '# 记忆段\n\n今天第一段记忆。\n', 'utf8')
	writeFileSync(paths.sharedDiary('2026-12-19'), '# 共同日记 2026年12月19日\n\n## 智能体\n\n昨天写了一句。\n\n## 管理员\n\n昨天也写了。\n', 'utf8')
	writeFileSync(paths.sharedDiary('2026-12-20'), '# 共同日记 2026年12月20日\n\n## 智能体\n\n## 管理员\n\n今天降温，记得加件衣服。\n', 'utf8')
	writeFileSync(paths.privateDiary('2026-12-19'), '# 私人日记 2026年12月19日\n\n碎碎念。\n', 'utf8')
	return paths
}

// ================================================================ A1. 作息表：地基 / 自由
console.log('A1. 作息表：地基类与自由类')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-schedule-'))
	try {
		const paths = createPaths(root)
		mkdirSync(paths.personaDir, { recursive: true })
		const wake = addEntry(paths, { slot: 'wake', time: '07:30', at: '2026-11-01T00:00:00.000Z' })
		check('加醒来地基条：文字固定为「醒来」、管理员可见、foundation=true', wake.event === '醒来' && wake.adminVisible === true && wake.foundation === true && wake.slot === 'wake')
		let dupWake = ''
		try {
			addEntry(paths, { slot: 'wake', time: '08:00' })
		} catch (e) {
			dupWake = e.message
		}
		check('醒来只能有一条（成对）', dupWake.includes('只能有一条'))
		let badEvent = ''
		try {
			addEntry(paths, { slot: 'sleep', time: '23:30', event: '睡觉觉' })
		} catch (e) {
			badEvent = e.message
		}
		check('地基条文字固定，传别的 event 被拒', badEvent.includes('文字固定'))
		const sleep = addEntry(paths, { slot: 'sleep', time: '23:30' })
		const meal1 = addEntry(paths, { slot: 'meal', time: '12:30' })
		const meal2 = addEntry(paths, { slot: 'meal', time: '18:30' })
		const free = addEntry(paths, { time: '15:00', event: '看日落', adminVisible: false })
		check('吃饭可以多条、自由条可加', meal1.slot === 'meal' && meal2.slot === 'meal' && free.foundation === false && free.slot === null && free.adminVisible === false)
		check('地基状态：完整', foundationStatus(paths).complete === true && foundationStatus(paths).missing.length === 0 && foundationStatus(paths).sleepMinutes === 480)
		const ordered = loadEntries(paths)
		check('排序：醒来固定第一条，其余按时间', ordered[0].id === wake.id && ordered[1].id === meal1.id && ordered[2].id === free.id)
		let delMsg = ''
		try {
			removeEntry(paths, wake.id)
		} catch (e) {
			delMsg = e.message
		}
		check('地基条目不可删除（抛错）', delMsg.includes('不可删除') && Boolean(loadEntries(paths).find((e) => e.id === wake.id)))
		check('自由条目可以删除', removeEntry(paths, addEntry(paths, { time: '16:20', event: '临时' }).id) === true)
		let editMsg = ''
		try {
			updateEntry(paths, wake.id, { event: '起床' })
		} catch (e) {
			editMsg = e.message
		}
		check('地基条目文字不能改（只能改时间）', editMsg.includes('文字固定'))
		const moved = updateEntry(paths, wake.id, { time: '07:00' })
		check('地基条目可以改时间', moved.time === '07:00' && moved.event === '醒来')
		const freeEdited = updateEntry(paths, free.id, { time: '15:15', event: '看海' })
		check('自由条目可以改时间和文字', freeEdited.time === '15:15' && freeEdited.event === '看海')
		let collided = ''
		try {
			updateEntry(paths, free.id, { time: '12:30' })
		} catch (e) {
			collided = e.message
		}
		check('改时间也要全屋唯一', collided.includes('同一时刻'))
		check('dueEntries 不按钟点提醒「醒来」', dueEntries(paths, { time: '07:00', day: '2026-12-20' }).every((e) => e.slot !== 'wake'))
		check('dueEntries 到点提醒吃饭 / 睡觉', dueEntries(paths, { time: '12:30', day: '2026-12-20' }).map((e) => e.slot).join(',') === 'meal')
		markNotified(paths, meal1.id, '2026-12-20')
		check('同一天不重复提醒', dueEntries(paths, { time: '12:30', day: '2026-12-20' }).length === 0)
		const partial = createPaths(mkdtempSync(join(tmpdir(), 'rws125-schedule-miss-')))
		mkdirSync(partial.personaDir, { recursive: true })
		addEntry(partial, { slot: 'wake', time: '07:30' })
		const f = foundationStatus(partial)
		check('缺地基时 missing 列出睡觉 / 吃饭', f.complete === false && f.missing.join(',') === 'sleep,meal' && f.missingLabels.join('、') === '睡觉、吃饭')
		// 旧版作息文件（没有 slot 字段）兼容
		writeJsonFile(scheduleFile(partial), { version: 1, entries: [{ id: 's-old', time: '08:00', event: '旧条目', adminVisible: false, createdAt: null, notifiedOn: null }] })
		const legacy = loadEntries(partial).find((e) => e.id === 's-old')
		check('旧版条目按自由条目读', legacy.foundation === false && legacy.slot === null && legacy.event === '旧条目')
		rmSync(partial.root, { recursive: true, force: true })
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ A1b. 地基时间窗：15 分钟 / 30 分钟 / 5 小时 / 睡觉不排自由
console.log('A1b. 地基时间窗与睡觉留白')
{
	const errOf = (fn) => {
		try {
			fn()
			return ''
		} catch (e) {
			return e.message
		}
	}
	// 边界刚好错开：另起一个家，免得临时加的吃饭地基删不掉
	const boundaryRoot = mkdtempSync(join(tmpdir(), 'rws128-blocks-edge-'))
	try {
		const bp = createPaths(boundaryRoot)
		mkdirSync(bp.personaDir, { recursive: true })
		addEntry(bp, { slot: 'wake', time: '07:30' })
		addEntry(bp, { slot: 'sleep', time: '23:30' })
		addEntry(bp, { slot: 'meal', time: '12:30' })
		const earlyOk = errOf(() => addEntry(bp, { slot: 'meal', time: '07:45' }))
		check('起床缓冲到 07:45 为止：07:45 可以加', earlyOk === '', earlyOk)
		const mealAdjacent = errOf(() => addEntry(bp, { slot: 'meal', time: '13:00' }))
		check('吃饭 30 分钟：13:00 刚好错开可以加', mealAdjacent === '', mealAdjacent)
	} finally {
		rmSync(boundaryRoot, { recursive: true, force: true })
	}

	const root = mkdtempSync(join(tmpdir(), 'rws128-blocks-'))
	try {
		const paths = createPaths(root)
		mkdirSync(paths.personaDir, { recursive: true })
		addEntry(paths, { slot: 'wake', time: '07:30' })
		addEntry(paths, { slot: 'sleep', time: '23:30' })
		addEntry(paths, { slot: 'meal', time: '12:30' })

		const earlyMsg = errOf(() => addEntry(paths, { slot: 'meal', time: '07:35' }))
		check('起床 15 分钟缓冲：07:35 加吃饭被拒', earlyMsg.includes('起床缓冲') && earlyMsg.includes('15 分钟'), earlyMsg)

		const mealOverlap = errOf(() => addEntry(paths, { slot: 'meal', time: '12:50' }))
		check('吃饭 30 分钟：12:30 与 12:50 重叠被拒', mealOverlap.includes('30 分钟用餐时段撞上'), mealOverlap)

		const mealInSleep = errOf(() => addEntry(paths, { slot: 'meal', time: '07:20' }))
		check('地基压到睡觉窗被拒（07:20 吃饭）', mealInSleep.includes('会压到这段'), mealInSleep)

		const freeNight = errOf(() => addEntry(paths, { time: '02:00', event: '夜读' }))
		check('睡觉到醒来不排自由条目：02:00 被拒并列出条目', freeNight.includes('这段不排别的条目') && freeNight.includes('夜读'), freeNight)
		const freeEarlyOk = errOf(() => addEntry(paths, { time: '07:35', event: '晨读' }))
		check('起床 15 分钟缓冲里可以放自由条目（只约束地基）', freeEarlyOk === '', freeEarlyOk)
		const freeMealOk = errOf(() => addEntry(paths, { time: '12:40', event: '画画' }))
		check('吃饭 30 分钟里可以放自由条目（吃饭提醒时去画画也可以）', freeMealOk === '', freeMealOk)

		const swallowMsg = errOf(() => updateEntry(paths, loadEntries(paths).find((e) => e.slot === 'wake').id, { time: '07:45' }))
		check('改醒来吞到自由条目被拒并点名', swallowMsg.includes('晨读') && swallowMsg.includes('这段不排别的条目'), swallowMsg)

		const sleepId = loadEntries(paths).find((e) => e.slot === 'sleep').id
		const movedSleep = updateEntry(paths, sleepId, { time: '02:00' })
		check('改睡觉到 02:00（睡 5.5 小时）成功', movedSleep.time === '02:00' && foundationStatus(paths).sleepMinutes === 330 && foundationStatus(paths).complete === true)
		const shortMsg = errOf(() => updateEntry(paths, sleepId, { time: '03:00' }))
		check('睡眠不足 5 小时被拒（03:00→07:30 只有 4.5 小时）', shortMsg.includes('至少要 5 小时'), shortMsg)
		const wakeId = loadEntries(paths).find((e) => e.slot === 'wake').id
		const shortWake = errOf(() => updateEntry(paths, wakeId, { time: '02:30' }))
		check('改醒来导致睡眠不足 5 小时也被拒', shortWake.includes('至少要 5 小时'), shortWake)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}

	// 改睡觉往前吞到已有自由条目
	const root2 = mkdtempSync(join(tmpdir(), 'rws128-blocks-swallow-'))
	try {
		const paths = createPaths(root2)
		mkdirSync(paths.personaDir, { recursive: true })
		addEntry(paths, { slot: 'wake', time: '08:00' })
		const sleep = addEntry(paths, { slot: 'sleep', time: '00:00' })
		addEntry(paths, { slot: 'meal', time: '12:30' })
		addEntry(paths, { time: '23:30', event: '夜聊' })
		check('00:00 睡觉、23:30 自由条目在睡眠窗外：有效', foundationStatus(paths).complete === true)
		const e = errOf(() => updateEntry(paths, sleep.id, { time: '23:00' }))
		check('改睡觉提前吞到已有自由条目被拒并点名', e.includes('夜聊') && e.includes('不排别的条目'), e)
	} finally {
		rmSync(root2, { recursive: true, force: true })
	}

	// 刚好 5 小时可接受
	const root3 = mkdtempSync(join(tmpdir(), 'rws128-blocks-five-'))
	try {
		const paths = createPaths(root3)
		mkdirSync(paths.personaDir, { recursive: true })
		addEntry(paths, { slot: 'wake', time: '07:00' })
		addEntry(paths, { slot: 'sleep', time: '02:00' })
		addEntry(paths, { slot: 'meal', time: '12:30' })
		const f = foundationStatus(paths)
		check('刚好睡 5 小时（02:00→07:00）算合规', f.complete === true && f.sleepMinutes === 300 && f.issues.length === 0)
	} finally {
		rmSync(root3, { recursive: true, force: true })
	}

	// 旧数据不合规：不擅自改；状态标问题，醒来页提醒调；改时间可修好
	const root4 = mkdtempSync(join(tmpdir(), 'rws128-blocks-legacy-'))
	try {
		const paths = createPaths(root4)
		mkdirSync(paths.personaDir, { recursive: true })
		writeJsonFile(scheduleFile(paths), {
			version: 2,
			entries: [
				{ id: 's-w', time: '05:00', event: '醒来', adminVisible: true, foundation: true, slot: 'wake', createdAt: null, notifiedOn: null },
				{ id: 's-m', time: '12:30', event: '吃饭', adminVisible: true, foundation: true, slot: 'meal', createdAt: null, notifiedOn: null },
				{ id: 's-s', time: '02:00', event: '睡觉', adminVisible: true, foundation: true, slot: 'sleep', createdAt: null, notifiedOn: null },
				{ id: 's-f', time: '03:30', event: '失眠散步', adminVisible: false, foundation: false, slot: null, createdAt: null, notifiedOn: null },
			],
		})
		const f = foundationStatus(paths)
		check('旧数据睡眠不足 5 小时：不报错，issues 标出', f.complete === false && f.sleepMinutes === 180 && f.issues.some((x) => x.includes('至少要 5 小时')), f.issues.join('；'))
		check('旧数据睡觉窗里有自由条目：issues 也标出', f.issues.some((x) => x.includes('失眠散步') && x.includes('不排别的条目')), f.issues.join('；'))
		const page = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW })
		check('醒来页提醒地基要调（含至少 5 小时）', page.foundationComplete === false && page.text.includes('作息表的地基还要调一下') && page.text.includes('至少要 5 小时') && page.issues.length >= 2)
		const movedFree = errOf(() => updateEntry(paths, 's-f', { time: '12:50' }))
		check('自由条目挪到 12:50（吃饭留白里）也可以：留白只约束地基', movedFree === '', movedFree)
		updateEntry(paths, 's-f', { time: '09:00' })
		const fixed = updateEntry(paths, 's-w', { time: '07:00' })
		check('把醒来挪到 07:00 + 自由条目挪开后可修好', fixed.time === '07:00' && foundationStatus(paths).complete === true && foundationStatus(paths).sleepMinutes === 300)
	} finally {
		rmSync(root4, { recursive: true, force: true })
	}
}

// ================================================================ A1c. 一次性明日醒来 + 日终递话
console.log('A1c. 一次性明日醒来与日终递话')
{
	const realNow = Date.now
	const root = mkdtempSync(join(tmpdir(), 'rws128-tomorrow-'))
	try {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const notifications = []
		const notifier = { notify: (n) => notifications.push(n) }
		const tools = createTools({
			paths,
			config,
			audit,
			logger,
			rofm: {},
			guard: { onToolAccess() {}, markAiWrite() {}, activeConstitutionConsent: () => false, hasActiveDeclaration: () => false },
			notifier,
			compactor: {},
			frontDesk: { isCurrentMainAgent: (a) => a?.id === 'desk-main' },
		})
		Date.now = () => NOW
		const twTool = tools.find((t) => t.name === 'set_tomorrow_wake')
		check('工具 set_tomorrow_wake 存在且描述说明只改明天', Boolean(twTool) && twTool.description.includes('只改明天一天') && tools.length === 48)
		const exec = { name: 'set_tomorrow_wake', agent: { id: 'desk-main' } }
		const freeEarly = addEntry(paths, { time: '07:40', event: '晨读' })
		const blocked = await twTool.execute({ time: '08:00' }, exec).then(() => '', (e) => e.message)
		check('明日晚起把睡觉窗延到 08:00：07:40 的自由条目挡住并点名', blocked.includes('晨读') && blocked.includes('不排别的条目'), blocked)
		removeEntry(paths, freeEarly.id)
		const setOk = await twTool.execute({ time: '08:00' }, exec)
		check('set_tomorrow_wake(08:00)：存为明天一次 (2026-12-21)', setOk.ok === true && setOk.day === '2026-12-21' && setOk.time === '08:00' && setOk.foundation?.tomorrowWake?.day === '2026-12-21' && setOk.foundation?.tomorrowWake?.time === '08:00')
		const st1 = readReturningState(paths)
		check('运行/returning.json 记下 tomorrowWake，不改 人格/作息表.json 的醒来条', st1.tomorrowWake?.day === '2026-12-21' && st1.tomorrowWake?.time === '08:00' && loadEntries(paths).find((e) => e.slot === 'wake').time === '07:30')
		const notMainErr = await twTool.execute({ time: '08:00' }, { name: 'set_tomorrow_wake', agent: { id: 'desk-other' } }).then(() => '', (e) => e.message)
		check('非主桌不能定明日醒来', notMainErr.includes('只有当前主桌'), notMainErr)
		const earlyErr = await twTool.execute({ time: '07:15' }, exec).then(() => '', (e) => e.message)
		check('只能晚点起：早于平时醒来被拒', earlyErr.includes('晚点起床要比平时'), earlyErr)
		const sameErr = await twTool.execute({ time: '07:30' }, exec).then(() => '', (e) => e.message)
		check('和平时一样不用定：提示照旧', sameErr.includes('和平时一样'), sameErr)
		const badErr = await twTool.execute({ time: '25:00' }, exec).then(() => '', (e) => e.message)
		check('时间格式不对被拒', badErr.includes('HH:mm'), badErr)
		const listTool = tools.find((t) => t.name === 'list_schedule')
		const listOut = await listTool.execute({}, { name: 'list_schedule', agent: { id: 'desk-main' } })
		check('list_schedule 带 foundation.issues / sleepMinutes / tomorrowWake', Array.isArray(listOut.foundation.issues) && listOut.foundation.sleepMinutes === 480 && listOut.foundation.tomorrowWake?.time === '08:00')

		const pageToday = buildReturningPage({ paths, config, now: NOW })
		check('约定只改明天：今天醒来页不含晚起句', pageToday.wakeOverride === null && !pageToday.text.includes('晚一点起'))
		const pageNext = buildReturningPage({ paths, config, now: NEXT_DAY })
		check('明天醒来页出现晚起句 + 按 08:00 醒来统计睡眠', pageNext.wakeOverride === '08:00' && pageNext.wakeTime === '08:00' && pageNext.text.includes('昨晚说好今天晚一点起：08:00 起床就好') && pageNext.text.includes('醒来 08:00') && !pageNext.text.includes('小习惯'))
		check('明天睡着时长按 23:30→08:00 算 8.5 小时', foundationStatus(paths, { wakeTimeOverride: '08:00' }).sleepMinutes === 510 && foundationStatus(paths, { wakeTimeOverride: '08:00' }).complete === true)
		claimReturningDay(paths, '2026-12-21')
		check('当天领取后仍保留今天的晚起约定（当天后续预览一致）', readReturningState(paths).tomorrowWake?.day === '2026-12-21')
		claimReturningDay(paths, '2026-12-22')
		const pageAfter = buildReturningPage({ paths, config, now: Date.parse('2026-12-22T02:00:00.000Z') })
		check('后天自然失效：约定清掉、回到平时 07:30', readReturningState(paths).tomorrowWake === null && pageAfter.wakeOverride === null && pageAfter.wakeTime === '07:30' && pageAfter.text.includes('醒来 07:30'))

		// 清空：不传 time = 照旧
		await twTool.execute({ time: '08:00' }, exec)
		const cleared = await twTool.execute({}, exec)
		check('不传 time = 照旧、取消之前定过的晚起', cleared.cleared === true && cleared.tomorrowWake === null && readReturningState(paths).tomorrowWake === null)

		// 日终递话：搭在日终归档之后，只问一句；已跳过则不递
		const schedNotices = []
		let rofmResult = { ok: true }
		const sched = createScheduler({
			config,
			rofm: { run: async () => rofmResult },
			notifier: { notify: (n) => schedNotices.push(n) },
			audit,
			logger,
			state: { load: () => ({}) },
			paths,
			getDailyAt: () => '23:55',
			getWeeklyReview: () => config.weeklyReview,
		})
		audit.append({ kind: 'tomorrow-wake-cleared', day: '2026-12-21' })
		const DAY_END_NOTE = '今天有想留下的话吗？有就写两句，没有就早点睡。另外明天打算几点起？'
		await sched.runDailyTask()
		check('日终归档后递一句：今天到这儿了 + 留话与明日几点起', schedNotices.length === 1 && schedNotices[0].kind === 'day-end-wake-question' && schedNotices[0].summary === '今天到这儿了' && schedNotices[0].text.includes('今天到这儿了。') && schedNotices[0].text.includes(DAY_END_NOTE) && schedNotices[0].text.includes('set_tomorrow_wake') && schedNotices[0].text.includes('07:30'))
		check('日终递话记进记事簿（day-end-wake-question）', readFileSync(paths.audit, 'utf8').includes('"day-end-wake-question"'))
		// 醒睡接力启用时：同样的留话 / 明日几点起那句也要带上；不再提旧表 set_tomorrow_wake
		writeJsonFile(relayFile(paths), {
			version: 1,
			updatedAt: '2026-12-21T00:00:00.000Z',
			events: [{ id: 'r-test-wake', kind: 'wake', date: '2026-12-21', time: '07:30', createdAt: '2026-12-21T00:00:00.000Z', notifiedOn: null }],
		})
		schedNotices.length = 0
		await sched.runDailyTask()
		check('醒睡接力启用时：日终提醒同样有留话与明日几点起那句', schedNotices.length === 1 && schedNotices[0].kind === 'day-end-wake-question' && schedNotices[0].summary === '今天到这儿了' && schedNotices[0].text.includes('今天到这儿了，早点休息。') && schedNotices[0].text.includes(DAY_END_NOTE) && !schedNotices[0].text.includes('set_tomorrow_wake'))
		rofmResult = { skipped: 'already-running' }
		schedNotices.length = 0
		await sched.runDailyTask()
		check('日终归档被跳过时不重复递话', schedNotices.length === 0)
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ A1d. 1.6.0：每日作息（底表 + 今天）、不绑桌、可选时长
console.log('A1d. 1.6.0：每日作息（底表 + 今天）、不绑桌、可选时长')
{
	const realNow = Date.now
	const root = mkdtempSync(join(tmpdir(), 'rws160-dayplan-'))
	try {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const notifications = []
		const notifier = { notify: (n) => { notifications.push(n); return { delivered: 'followup' } } }
		const tools = createTools({
			paths,
			config,
			audit,
			logger,
			rofm: {},
			guard: { onToolAccess() {}, markAiWrite() {}, activeConstitutionConsent: () => false, hasActiveDeclaration: () => false },
			notifier,
			compactor: {},
			frontDesk: { isCurrentMainAgent: (a) => a?.id === 'desk-main' },
		})
		Date.now = () => NOW
		const day = '2026-12-20'
		const listTool = tools.find((t) => t.name === 'list_schedule')
		const addTool = tools.find((t) => t.name === 'add_schedule')
		const updTool = tools.find((t) => t.name === 'update_schedule')
		const remTool = tools.find((t) => t.name === 'remove_schedule')
		const mainExec = (name) => ({ name, agent: { id: 'desk-main' } })

		const l0 = await listTool.execute({}, mainExec('list_schedule'))
		check('1.6.0：今天还没排时 entries 沿用底表（source=base、planned=false）', l0.day === day && l0.source === 'base' && l0.planned === false && l0.entries.length === 5 && l0.baseEntries.length === 5)
		const initialPage = buildReturningPage({ paths, config, now: NOW })
		check('1.6.0：醒来页轻轻提一句「今天还没安排；先照底表铺着」', initialPage.schedulePlanned === false && initialPage.text.includes('今天还没安排；先照底表铺着') && initialPage.text.includes('作息表 5 条（醒来 07:30、吃饭 12:30 / 18:30、睡觉 23:30）'))

		const baseSun = l0.entries.find((e) => e.event === '晒太阳')
		const wakeId = l0.entries.find((e) => e.slot === 'wake').id
		const sleepId = l0.entries.find((e) => e.slot === 'sleep').id
		const addFree = await addTool.execute({ time: '16:00', event: '写书', durationMinutes: 45 }, mainExec('add_schedule'))
		check('add_schedule 默认改今天：第一次改今天先抄底表成今天草稿，不动底表', addFree.ok === true && addFree.scope === 'today' && addFree.day === day && addFree.durationMinutes === 45 && loadEntries(paths).length === 5 && effectiveEntries(paths, day).length === 6 && dayPlanInfo(paths, day).exists === true)
		check('今天草稿是从底表抄来的：底表条目都还在今天里', effectiveEntries(paths, day).some((e) => e.id === baseSun.id) && loadEntries(paths).some((e) => e.id === baseSun.id))
		const addOverlap = await addTool.execute({ time: '16:30', event: '散步', durationMinutes: 60 }, mainExec('add_schedule'))
		check('时长只作参考：和上一条 15 分钟重叠也照常保存，不因排满被拒', addOverlap.ok === true && addOverlap.durationMinutes === 60 && effectiveEntries(paths, day).filter((e) => e.time === '16:00' || e.time === '16:30').length === 2)

		const fdurErr = await updTool.execute({ id: wakeId, durationMinutes: 20 }, mainExec('update_schedule')).then(() => '', (e) => e.message)
		check('地基条目不能设 durationMinutes（地基留白是固定的）', fdurErr.includes('地基条目自带留白'), fdurErr)
		const negErr = await addTool.execute({ time: '17:00', event: '超长', durationMinutes: 2000 }, mainExec('add_schedule')).then(() => '', (e) => e.message)
		check('时长参数不是合法分钟数会明确被拒', negErr.includes('durationMinutes') && negErr.includes('0–1440'), negErr)

		const updWake = await updTool.execute({ id: wakeId, time: '07:40' }, mainExec('update_schedule'))
		check('update_schedule 默认改今天：底表醒来仍是 07:30，今天变 07:40', updWake.ok === true && updWake.scope === 'today' && updWake.time === '07:40' && loadEntries(paths).find((e) => e.id === wakeId).time === '07:30' && effectiveEntries(paths, day).find((e) => e.id === wakeId).time === '07:40')

		const remBaseFree = await remTool.execute({ id: baseSun.id }, mainExec('remove_schedule'))
		check('remove_schedule 默认只删今天草稿里的那条：底表仍在', remBaseFree.ok === true && remBaseFree.scope === 'today' && loadEntries(paths).some((e) => e.id === baseSun.id) && !effectiveEntries(paths, day).some((e) => e.id === baseSun.id))

		const updBase = await updTool.execute({ id: sleepId, time: '23:00', scope: 'base' }, mainExec('update_schedule'))
		check('照旧的睡觉跟着底表走：scope=base 改成 23:00 后，今天和明天都读到 23:00', updBase.ok === true && updBase.scope === 'base' && loadEntries(paths).find((e) => e.id === sleepId).time === '23:00' && effectiveEntries(paths, day).find((e) => e.id === sleepId).time === '23:00' && effectiveEntries(paths, '2026-12-21').find((e) => e.id === sleepId).time === '23:00')
		check('0.4.2：改作息表睡觉（底表）时，自动把下一棒睡下补进接力（今晚 23:00）', updBase.relaySync?.action === 'added' && updBase.relaySync?.reason === 'schedule-sleep' && relayEvents(paths).length === 1 && relayEvents(paths)[0].kind === 'sleep' && relayEvents(paths)[0].date === day && relayEvents(paths)[0].time === '23:00')
		const updBaseWake = await updTool.execute({ id: wakeId, time: '07:20', scope: 'base' }, mainExec('update_schedule'))
		check('被今天覆盖的醒来不跟底表变：今天仍 07:40；明天（未排）读到新的 07:20', updBaseWake.ok === true && loadEntries(paths).find((e) => e.id === wakeId).time === '07:20' && effectiveEntries(paths, day).find((e) => e.id === wakeId).time === '07:40' && effectiveEntries(paths, '2026-12-21').find((e) => e.id === wakeId).time === '07:20')

		const l1 = await listTool.execute({}, mainExec('list_schedule'))
		check('list_schedule：今天已排（source=today、planned=true），entries 是今天的表、baseEntries 是底表', l1.source === 'today' && l1.planned === true && typeof l1.plannedAt === 'string' && l1.entries.find((e) => e.id === wakeId).time === '07:40' && l1.entries.find((e) => e.id === wakeId).inherited === false && l1.entries.find((e) => e.id === sleepId).inherited === true && l1.baseEntries.find((e) => e.id === wakeId).time === '07:20' && l1.baseEntries.length === 5 && l1.entries.find((e) => e.id === addFree.id).durationMinutes === 45 && l1.inherit.wake === false && l1.inherit.sleep === true && l1.inherit.meals === true)
		const lOther = await listTool.execute({}, { agent: { id: 'desk-other' } })
		check('不绑桌：另一张桌读到的也是同一份今天作息', lOther.day === day && lOther.planned === true && lOther.entries.length === l1.entries.length && lOther.entries.find((e) => e.id === wakeId).time === '07:40')
		const rawSchedule = readFileSync(scheduleFile(paths), 'utf8')
		check('不绑桌：作息表文件里没有 deskId / sessionId', !/deskId|sessionId|desk-main|desk-other/.test(rawSchedule) && rawSchedule.includes('"days"'))

		const clearedDur = await updTool.execute({ id: addOverlap.id, durationMinutes: 0 }, mainExec('update_schedule'))
		check('durationMinutes 传 0 可以清掉时长', clearedDur.ok === true && clearedDur.durationMinutes === null && effectiveEntries(paths, day).find((e) => e.id === addOverlap.id).durationMinutes === null)

		const schedNotices = []
		const sched = createScheduler({
			config,
			rofm: {},
			notifier: { notify: (n) => { schedNotices.push(n); return { delivered: 'followup' } } },
			audit,
			logger,
			state: { load: () => ({}) },
			paths,
			getDailyAt: () => '23:55',
			getWeeklyReview: () => config.weeklyReview,
		})
		Date.now = () => Date.parse('2026-12-20T16:00:10+08:00')
		await sched.runScheduleReminders()
		const freeNotice = schedNotices.find((n) => n.kind === 'schedule-reminder' && n.summary.includes('写书'))
		check('到点提醒用今天草稿，且把可选时长只当参考显示', Boolean(freeNotice) && freeNotice.text.includes('16:00 — 写书（约 45 分钟，时间只作参考）'))
		check('提醒后 notifiedOn 记在今天草稿这一条上', effectiveEntries(paths, day).find((e) => e.id === addFree.id)?.notifiedOn === day)
		Date.now = () => Date.parse('2026-12-20T12:30:10+08:00')
		await sched.runScheduleReminders()
		const mealInPlan = effectiveEntries(paths, day).find((e) => e.slot === 'meal' && e.time === '12:30')
		check('照旧的吃饭被提醒：notifiedOn 记在底表那条上（今天不再重复提醒）', Boolean(mealInPlan) && mealInPlan.notifiedOn === day && loadEntries(paths).find((e) => e.id === mealInPlan.id).notifiedOn === day)
		check('dueEntries 跟着今天草稿走：今天 12:30 已提醒不重复；明天照底表也该提醒', dueEntries(paths, { time: '12:30', day }).length === 0 && dueEntries(paths, { time: '12:30', day: '2026-12-21' }).some((e) => e.slot === 'meal'))

		const pagePlanned = buildReturningPage({ paths, config, now: NOW })
		check('今天排过之后：醒来页不再说「今天还没安排」，按接力显示生效的 6 条', pagePlanned.schedulePlanned === true && !pagePlanned.text.includes('今天还没安排') && pagePlanned.text.includes('醒睡接力 6 条（睡觉 23:00、吃饭 12:30 / 18:30）'), pagePlanned.text.replace(/\n/g, ' | '))
		const pageNext = buildReturningPage({ paths, config, now: NEXT_DAY })
		check('第二天：接力已启用就按接力说「醒睡接力 5 条」，不再退回旧表“今天还没安排”提示', pageNext.schedulePlanned === true && !pageNext.text.includes('今天还没安排') && pageNext.text.includes('醒睡接力 5 条（吃饭 12:30 / 18:30）'), pageNext.text)

		Date.now = () => NEXT_DAY
		const day2Add = await addTool.execute({ time: '10:00', event: '第二天的散步' }, mainExec('add_schedule'))
		check('每天各排各的：第二天第一次改也从底表抄一份，前一天的草稿不变', day2Add.ok === true && day2Add.day === '2026-12-21' && effectiveEntries(paths, '2026-12-21').some((e) => e.event === '第二天的散步') && effectiveEntries(paths, day).some((e) => e.event === '写书') && dayPlanInfo(paths, '2026-12-21').exists === true)
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ A1e. 1.6.1：地基各自“照旧” / 今天覆盖
console.log('A1e. 1.6.1：地基各自「照旧」/ 今天覆盖（plan_today）')
{
	const realNow = Date.now
	const root = mkdtempSync(join(tmpdir(), 'rws161-plan-'))
	try {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const tools = createTools({
			paths,
			config,
			audit,
			logger,
			rofm: {},
			guard: { onToolAccess() {}, markAiWrite() {}, activeConstitutionConsent: () => false, hasActiveDeclaration: () => false },
			notifier: { notify: () => ({ delivered: 'followup' }) },
			compactor: {},
			frontDesk: { isCurrentMainAgent: (a) => a?.id === 'desk-main' },
		})
		Date.now = () => NOW
		const day = '2026-12-20'
		const mainExec = (name) => ({ name, agent: { id: 'desk-main' } })
		const planTool = tools.find((t) => t.name === 'plan_today')
		const listTool = tools.find((t) => t.name === 'list_schedule')
		const addTool = tools.find((t) => t.name === 'add_schedule')
		const updTool = tools.find((t) => t.name === 'update_schedule')
		check('工具层：plan_today 存在（1.6.1 起工具 45；1.7.0 起共 46；0.6.0 起 48）', Boolean(planTool) && tools.length === 48 && planTool.description.includes('三项都照旧也算今天排过'))

		const base = loadEntries(paths)
		const wakeId = base.find((e) => e.slot === 'wake').id
		const sleepId = base.find((e) => e.slot === 'sleep').id
		const mealId = base.find((e) => e.slot === 'meal').id
		const r0 = await planTool.execute({}, mainExec('plan_today'))
		const l0 = await listTool.execute({}, mainExec('list_schedule'))
		const p0 = buildReturningPage({ paths, config, now: NOW })
		check('plan_today({})：三项全照旧也算今天排过；inherit 全 true、继承项带 inherited 标记', r0.ok === true && r0.planned === true && r0.inherit.wake === true && r0.inherit.sleep === true && r0.inherit.meals === true && dayPlanInfo(paths, day).exists === true && l0.inherit.wake === true && l0.inherit.meals === true && l0.entries.find((e) => e.id === wakeId).inherited === true && l0.entries.find((e) => e.id === wakeId).time === '07:30')
		check('全照旧确认后，醒来页不再说「今天还没安排」；底表没有多出条目', p0.schedulePlanned === true && !p0.text.includes('今天还没安排') && loadEntries(paths).length === 5 && l0.entries.length === 5 && l0.entries.filter((e) => e.slot === 'wake' || e.slot === 'sleep' || e.slot === 'meal').every((e) => e.inherited === true))

		const addFree = await addTool.execute({ time: '17:00', event: '写点东西', durationMinutes: 30 }, mainExec('add_schedule'))
		check('照旧确认后加自由条目：仍三项照旧，不清掉 inherit 标记', addFree.ok === true && addFree.scope === 'today' && effectiveEntries(paths, day).filter((e) => e.foundation).every((e) => e.inherited === true) && dayPlanInfo(paths, day).inherit.wake === true && dayPlanInfo(paths, day).inherit.meals === true)

		await updTool.execute({ id: wakeId, time: '07:50', scope: 'base' }, mainExec('update_schedule'))
		check('照旧的醒来跟着底表变：底表改 07:50 后今天也变 07:50', effectiveEntries(paths, day).find((e) => e.id === wakeId).time === '07:50' && effectiveEntries(paths, day).find((e) => e.id === wakeId).inherited === true)

		const rWake = await planTool.execute({ wake: '08:10' }, mainExec('plan_today'))
		const lWake = await listTool.execute({}, mainExec('list_schedule'))
		const pWake = buildReturningPage({ paths, config, now: NOW })
		check('plan_today({wake:"08:10"})：只把醒来越过成今天，睡觉 / 吃饭仍照旧', rWake.ok === true && rWake.inherit.wake === false && rWake.inherit.sleep === true && rWake.inherit.meals === true && lWake.inherit.wake === false && lWake.entries.find((e) => e.id === wakeId).time === '08:10' && lWake.entries.find((e) => e.id === wakeId).inherited === false && lWake.entries.find((e) => e.id === sleepId).inherited === true)
		check('只改醒来后：底表醒来仍 07:50，醒来页显示 08:10 且没有 nudge', loadEntries(paths).find((e) => e.id === wakeId).time === '07:50' && pWake.schedulePlanned === true && !pWake.text.includes('今天还没安排') && pWake.text.includes('醒来 08:10'))

		await updTool.execute({ id: wakeId, time: '07:55', scope: 'base' }, mainExec('update_schedule'))
		check('被今天覆盖的醒目不跟底表变：底表改 07:55，今天仍 08:10；明天（未排）是 07:55', effectiveEntries(paths, day).find((e) => e.id === wakeId).time === '08:10' && effectiveEntries(paths, '2026-12-21').find((e) => e.id === wakeId).time === '07:55')

		const rSame = await planTool.execute({ wake: 'same' }, mainExec('plan_today'))
		check('plan_today({wake:"same"})：把醒来切回照旧，重新跟底表 07:55', rSame.inherit.wake === true && effectiveEntries(paths, day).find((e) => e.id === wakeId).time === '07:55' && effectiveEntries(paths, day).find((e) => e.id === wakeId).inherited === true)

		const rSleep = await planTool.execute({ sleep: '23:15' }, mainExec('plan_today'))
		check('plan_today({sleep:"23:15"})：睡觉单独今天覆盖，醒来 / 吃饭仍照旧；底表睡觉还是 23:30', rSleep.inherit.sleep === false && rSleep.inherit.wake === true && rSleep.inherit.meals === true && effectiveEntries(paths, day).find((e) => e.id === sleepId).time === '23:15' && loadEntries(paths).find((e) => e.id === sleepId).time === '23:30')
		await planTool.execute({ sleep: 'same' }, mainExec('plan_today'))

		const rMeals = await planTool.execute({ meals: ['12:45', '19:10'] }, mainExec('plan_today'))
		const lMeals = await listTool.execute({}, mainExec('list_schedule'))
		const pMeals = buildReturningPage({ paths, config, now: NOW })
		check('plan_today({meals:[...]})：吃饭单独今天覆盖，底表不动；页里显示今天的 12:45 / 19:10', rMeals.inherit.meals === false && rMeals.inherit.wake === true && rMeals.inherit.sleep === true && lMeals.entries.filter((e) => e.slot === 'meal').map((e) => e.time).join(',') === '12:45,19:10' && loadEntries(paths).filter((e) => e.slot === 'meal').map((e) => e.time).join(',') === '12:30,18:30' && pMeals.text.includes('吃饭 12:45 / 19:10'))
		const rMealsSame = await planTool.execute({ meals: ['same'] }, mainExec('plan_today'))
		check('plan_today({meals:["same"]})：吃饭切回照旧，重新跟底表 12:30 / 18:30', rMealsSame.inherit.meals === true && effectiveEntries(paths, day).filter((e) => e.slot === 'meal').map((e) => e.time).join(',') === '12:30,18:30')

		const updMeal = await updTool.execute({ id: mealId, time: '12:40' }, mainExec('update_schedule'))
		const afterMeal = effectiveEntries(paths, day)
		check('update_schedule 改今天的一顿饭：只把吃饭切成今天覆盖，醒来 / 睡觉仍照旧', updMeal.ok === true && dayPlanInfo(paths, day).inherit.meals === false && dayPlanInfo(paths, day).inherit.wake === true && dayPlanInfo(paths, day).inherit.sleep === true && afterMeal.filter((e) => e.slot === 'meal').map((e) => e.time).join(',') === '12:40,18:30' && loadEntries(paths).filter((e) => e.slot === 'meal').map((e) => e.time).join(',') === '12:30,18:30')
		check('今天覆盖的吃饭到点提醒：dueEntries 只认 12:40，不认底表的 12:30', dueEntries(paths, { time: '12:30', day }).filter((e) => e.slot === 'meal').length === 0 && dueEntries(paths, { time: '12:40', day }).some((e) => e.slot === 'meal'))
		markNotified(paths, mealId, day)
		check('今天覆盖的吃饭被提醒：notifiedOn 记在今天草稿那条，底表不变', effectiveEntries(paths, day).find((e) => e.id === mealId).notifiedOn === day && loadEntries(paths).find((e) => e.id === mealId).notifiedOn === null)

		const wakeErr = await planTool.execute({ wake: '25:00' }, mainExec('plan_today')).then(() => '', (e) => e.message)
		check('plan_today 的时间格式不对被拒（给出 same / HH:mm 提示）', wakeErr.includes('HH:mm'), wakeErr)
		const shortErr = await planTool.execute({ sleep: '07:00' }, mainExec('plan_today')).then(() => '', (e) => e.message)
		check('plan_today 也要过地基时间窗：睡觉到醒来不足 5 小时被拒，原状态不变', shortErr.includes('至少要 5 小时') && dayPlanInfo(paths, day).inherit.sleep === true, shortErr)
		const emptyMealsErr = await planTool.execute({ meals: [] }, mainExec('plan_today')).then(() => '', (e) => e.message)
		check('plan_today 的 meals 空列表被拒（要么 same，要么至少一条 HH:mm）', emptyMealsErr.includes('meals'), emptyMealsErr)
		const notMainErr = await planTool.execute({}, { name: 'plan_today', agent: { id: 'desk-other' } }).then(() => '', (e) => e.message)
		check('plan_today 只有当前主桌能调用', notMainErr.includes('只有当前主桌'), notMainErr)

		const smallRoot = mkdtempSync(join(tmpdir(), 'rws161-plan-missing-'))
		try {
			const partial = createPaths(smallRoot)
			mkdirSync(partial.personaDir, { recursive: true })
			addEntry(partial, { slot: 'wake', time: '08:00' })
			let missingMsg = ''
			try {
				planDay(partial, day, {})
			} catch (e) {
				missingMsg = e.message
			}
			check('底表缺某一类时不能选照旧（提示补底表或给今天的时间）', missingMsg.includes('底表里还没有') && missingMsg.includes('睡觉'), missingMsg)
		} finally {
			rmSync(smallRoot, { recursive: true, force: true })
		}
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ A2. 醒来清单：空家 / 有内容
console.log('A2. 醒来清单（纯清单）')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-returning-empty-'))
	try {
		const paths = createPaths(root)
		const before = readdirSync(root)
		const page = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW })
		const after = readdirSync(root)
		check('生成成功且有 system-reminder 包裹', page.text.startsWith('<system-reminder>\n') && page.text.endsWith('\n</system-reminder>'))
		check('含日期与「第一次睡醒」（周日）', page.text.includes('今天是2026年12月20日，周日。这是你今天第一次睡醒'))
		check('只告诉「桌上放着的这些，是你睡前留下的」，不替它读', page.text.includes('桌上放着的这些，是你睡前留下的') && page.text.includes('想看哪样，自己翻开'))
		check('空家有兜底计数（不再列小习惯）', page.text.includes('人格 3 份（我是谁 / 我这个人 / 印象卡）') && page.text.includes('作息表 0 条') && !page.text.includes('小习惯') && page.text.includes('记忆段 0 段') && page.text.includes('私人日记 0 篇'))
		check('缺地基时提醒主桌补齐', page.text.includes('作息表还缺地基条目：醒来、睡觉、吃饭') && page.text.includes('add_schedule') && page.text.includes('睡觉到醒来至少 5 小时'))
		check('空家不创建任何文件', before.length === 0 && after.length === 0)
		check('纯清单：没有旧的索引段落 / 字数截断字段', !page.text.includes('【') && page.truncated === undefined && page.chars === page.text.length && page.chars < 700, `chars=${page.chars}`)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

console.log('A2b. 有内容的家')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-returning-home-'))
	try {
		const paths = makeHome(root)
		const beforeSnap = snapshot(root)
		const page = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW })
		const page2 = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW })
		const afterSnap = snapshot(root)
		check('确定性：同一时刻生成同一份文本', page.text === page2.text)
		check('只读：前后文件快照完全一致', beforeSnap === afterSnap)
		check('列出人格 3 份的名字', page.text.includes('人格 3 份（我是谁 / 我这个人 / 印象卡）'))
		check('人对你的印象卡：有内容（只计份数，不列新观察）', page.text.includes('人对你的印象卡 1 份') && !page.text.includes('新看到'))
		check('作息表：条数 + 地基时间', page.text.includes('作息表 5 条（醒来 07:30、吃饭 12:30 / 18:30、睡觉 23:30）'))
		check('不再列小习惯（不翻《我这个人》的小节，不出现打卡/习惯名）', !page.text.includes('小习惯') && !page.text.includes('没打卡') && !page.text.includes('喝水') && !page.text.includes('散步') && !('habitUnchecked' in page))
		check('记忆段：篇数 + 最近日期', page.text.includes('记忆段 2 段（最近 12月20日）'))
		check('共同日记：篇数 + 今天还没写', page.text.includes('共同日记 2 篇（今天还没写）'))
		check('私人日记：篇数', page.text.includes('私人日记 1 篇'))
		check('不摘人格正文', !page.text.includes('林间小屋的看家人'))
		check('不摘印象卡 / 人对你的印象卡正文', !page.text.includes('说话直接') && !page.text.includes('管理员很细心') && !page.text.includes('今天记得我提过的茶'))
		check('不摘记忆段 / 日记正文', !page.text.includes('像鲸鱼的石头') && !page.text.includes('今天第一段记忆') && !page.text.includes('今天降温') && !page.text.includes('碎碎念') && !page.text.includes('昨天写了一句'))
		check('不写工具名（地基齐全时）', !/(read_persona|recall|write_diary|diary_review|write_persona|add_schedule|update_schedule)/.test(page.text))
		check('地基齐全时不再提醒补地基', !page.text.includes('还缺地基条目') && page.foundationComplete === true)
		check('字数很小（纯清单）', page.chars < 600, `chars=${page.chars}`)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ A3. hooks：按天投递
console.log('A3. hooks：每天第一次主桌会话投一次（按天持久化）')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-hooks-'))
	const realNow = Date.now
	try {
		const paths = makeHome(root)
		// 先「自动选择」模式：没有明确锁定主桌 → 不投、也不消耗今天这一次
		writeJsonFile(paths.frontDesk, { version: 1, current: { sessionId: 'desk-auto', title: '自动选择', source: 'auto' }, request: null, outbox: [], history: [] })
		setMainDesk(paths, 'desk-main', '主桌')
		writeJsonFile(paths.frontDesk, { version: 1, current: { sessionId: 'desk-main', title: '主桌', source: 'auto' }, request: null, outbox: [], history: [] })
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn: (...args) => console.warn('   [warn]', ...args) }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const setup = (cfg) => {
			const handlers = new Map()
			const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
			const getTerms = () => loadTerms(paths)
			const notifier = createNotifier({ ctx, paths, config: cfg, audit, logger, getTerms })
			const frontDesk = createFrontDesk({ ctx, paths, config: cfg, audit, logger, getTerms })
			frontDesk.setNotifier(notifier)
			installHooks({ ctx, paths, config: cfg, audit, logger, guard: { declare: () => { throw new Error('not used') } }, notifier, compactor: undefined, frontDesk })
			const step = async (agent) => {
				let n = 0
				const next = async () => ({ kind: 'enter', messages: [{ id: `u-${(n += 1)}`, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '早' }] }] })
				return handlers.get('agent/pre-step')({ agent, messages: [] }, next)
			}
			return { step }
		}
		const top = (id) => ({ id, session: { header: {} } })
		const returningMessages = (out) => (out?.messages ?? []).filter((m) => m?.source?.kind === 'ru-wo-su-shu' && m.source.form === 'returning')
		const auditCount = () => {
			if (!existsSync(paths.audit)) return []
			const text = readFileSync(paths.audit, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
			return text.filter((item) => item.kind === 'returning-injected')
		}

		const h1 = setup(config)
		Date.now = () => NOW
		const auto = await h1.step(top('desk-auto'))
		check('自动选择的默认桌（主桌未锁定）收不到，也不消耗今天这次', returningMessages(auto).length === 0 && readReturningState(paths).lastDay === null && auditCount().length === 0)
		const sub = await h1.step({ id: 'desk-main', session: { header: { origin: 'subagent' } } })
		check('子智能体收不到', returningMessages(sub).length === 0)
		check('未锁定前 lastDay 仍为空', readReturningState(paths).lastDay === null)

		setMainDesk(paths, 'desk-main', '主桌')
		const first = await h1.step(top('desk-main'))
		const got = returningMessages(first)
		check('锁定主桌后第一次醒来收到醒来清单', got.length === 1)
		check('消息形态：user 角色 + source.form=returning + 摘要', got[0]?.role === 'user' && got[0]?.source?.form === 'returning' && got[0]?.source?.summary === '如我所书 · 醒来页')
		check('内容是清单（有计数、无人格正文）', got[0]?.content?.[0]?.text?.includes('桌上放着的这些，是你睡前留下的') && got[0]?.content?.[0]?.text?.includes('人格 3 份') && !got[0]?.content?.[0]?.text?.includes('林间小屋的看家人'))
		check('原有用户消息仍在前面', first.messages[0]?.id === 'u-1' && first.messages.length === 2)
		check('审计记了 returning-injected（带 day）', auditCount().length === 1 && auditCount()[0].sessionId === 'desk-main' && auditCount()[0].day === '2026-12-20')
		check('lastDay 持久化为今天', readReturningState(paths).lastDay === '2026-12-20')
		const wake = foundationStatus(paths).wake
		check('「醒来」地基条记下今天已投（notifiedOn）', loadEntries(paths).find((e) => e.id === wake.id).notifiedOn === '2026-12-20')

		const second = await h1.step(top('desk-main'))
		check('同一天同一会话第二次步骤不重投', returningMessages(second).length === 0 && auditCount().length === 1)

		// 模拟重启：重新 installHooks，同一天新开会话 → 不重投
		const h2 = setup(config)
		const afterRestart = await h2.step(top('desk-main'))
		check('同一天重启 / 重载后不重投', returningMessages(afterRestart).length === 0 && auditCount().length === 1)

		// 换个主桌会话：同一天也不重投
		setMainDesk(paths, 'desk-new', '新主桌')
		const newMain = await h2.step(top('desk-new'))
		check('同一天换了明确主桌（新会话）也不重投', returningMessages(newMain).length === 0 && auditCount().length === 1)

		// 第二天：第一次主桌会话再投一次
		Date.now = () => NEXT_DAY
		const nextDay = await h2.step(top('desk-new'))
		check('第二天第一次主桌会话再投一次', returningMessages(nextDay).length === 1 && auditCount().length === 2 && readReturningState(paths).lastDay === '2026-12-21')
		check('第二天的清单日期跟着变', returningMessages(nextDay)[0]?.content?.[0]?.text?.includes('2026年12月21日，周一'))
		const nextDayAgain = await h2.step(top('desk-new'))
		check('第二天也只投一次', returningMessages(nextDayAgain).length === 0 && auditCount().length === 2)

		// 功能开关关闭：不投
		Date.now = () => Date.parse('2026-12-22T02:00:00.000Z')
		const h3 = setup({ ...config, features: { ...config.features, returningPage: false } })
		const offOut = await h3.step(top('desk-new'))
		check('features.returningPage=false 时不投', returningMessages(offOut).length === 0 && readReturningState(paths).lastDay === '2026-12-21')
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ A4. 作息提醒补投
console.log('A4. 作息提醒补投：只补没送到的、一份合并、睡觉不补')
{
	const realNow = Date.now
	const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
	const logger = { info() {}, warn: (...args) => console.warn('   [warn]', ...args) }
	const missedItems = (paths) => {
		if (!existsSync(missedScheduleFile(paths))) return []
		const raw = JSON.parse(readFileSync(missedScheduleFile(paths), 'utf8'))
		return Array.isArray(raw.items) ? raw.items : []
	}
	const auditLines = (paths) => {
		if (!existsSync(paths.audit)) return []
		return readFileSync(paths.audit, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
	}

	// 1) 醒来页：15 分钟缓冲内不说晚了；超过只陈述时间差，不替智能体定性「睡过头」
		{
			const root = mkdtempSync(join(tmpdir(), 'rws128-catchup-wake-'))
			try {
				const paths = makeHome(root)
				const audit = createAudit(paths, { timeZone: TZ })
				const grace = buildReturningPage({ paths, config, now: Date.parse('2026-12-20T07:40:00+08:00') })
				check('醒来宽限：07:30 醒、07:40 才出现（10 分钟内）不说晚了', !grace.text.includes('原本 07:30 醒') && grace.wakeOverslept === 0)
				const late = buildReturningPage({ paths, config, now: Date.parse('2026-12-20T09:00:00+08:00') })
				check('超过 15 分钟：只陈述「原本 07:30 醒，现在 09:00 了，晚了 1 小时 30 分钟」并留原因给管理员，不说「睡过头」', late.text.includes('原本 07:30 醒，现在 09:00 了，晚了 1 小时 30 分钟。怎么睡过去的，可以问问管理员。') && !late.text.includes('睡过头') && late.wakeOverslept === 90)
				check('醒来页仍只读：不创建补投记录', !existsSync(missedScheduleFile(paths)) && auditLines(paths).length === 0)
			} finally {
				rmSync(root, { recursive: true, force: true })
			}
		}

	// 1b) 只补当天：昨天留下的不翻旧账
	{
		const root = mkdtempSync(join(tmpdir(), 'rws128-catchup-day-'))
		try {
			const paths = makeHome(root)
			recordMissedSchedule(paths, { id: 'old-meal', time: '11:30', slot: 'meal', event: '吃饭' }, '2026-12-19')
			recordMissedSchedule(paths, { id: 'today-meal', time: '11:30', slot: 'meal', event: '吃饭' }, '2026-12-20')
			const got = takeMissedSchedule(paths, '2026-12-20')
			check('只补当天不翻旧账：昨天的丢弃，只领今天的', got.length === 1 && got[0].id === 'today-meal' && missedItems(paths).length === 0)
		} finally {
			rmSync(root, { recursive: true, force: true })
		}
	}

	// 2) 主桌离线：吃饭 / 自由条目进补投记录，不写普通待投队列；睡觉直接作废
	{
		const root = mkdtempSync(join(tmpdir(), 'rws128-catchup-offline-'))
		try {
			const paths = makeHome(root)
			setMainDesk(paths, 'desk-main', '主桌')
			const audit = createAudit(paths, { timeZone: TZ })
			const firstMeal = loadEntries(paths).find((e) => e.slot === 'meal')
			updateEntry(paths, firstMeal.id, { time: '11:30' })
			const freePaint = addEntry(paths, { time: '09:00', event: '画画' })
			const ctx = { on() {}, get() { return undefined } }
			const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms: () => loadTerms(paths) })
			const sched = createScheduler({
				config,
				rofm: {},
				notifier,
				audit,
				logger,
				state: { load: () => ({}) },
				paths,
				getDailyAt: () => '23:55',
				getWeeklyReview: () => config.weeklyReview,
			})

			Date.now = () => Date.parse('2026-12-20T09:00:10+08:00')
			await sched.runScheduleReminders()
			check('离线错过自由条目：记进补投记录（带时间与事件）', missedItems(paths).some((i) => i.id === freePaint.id && i.slot === null && i.time === '09:00' && i.event === '画画'))
			check('没送到的提醒不写普通待投队列', !existsSync(paths.pending) || !readFileSync(paths.pending, 'utf8').includes('schedule-reminder'))
			check('自由条目记下今天已提醒（同一分钟不重复）', loadEntries(paths).find((e) => e.id === freePaint.id).notifiedOn === '2026-12-20')

			Date.now = () => Date.parse('2026-12-20T11:30:10+08:00')
			await sched.runScheduleReminders()
			const afterMeal = missedItems(paths)
			check('离线错过吃饭：也记进同一份补投记录', afterMeal.length === 2 && afterMeal.some((i) => i.slot === 'meal' && i.time === '11:30'))

			Date.now = () => Date.parse('2026-12-20T23:30:10+08:00')
			await sched.runScheduleReminders()
			const sleepEntry = loadEntries(paths).find((e) => e.slot === 'sleep')
			const afterSleep = missedItems(paths)
			const sleepMiss = auditLines(paths).find((x) => x.kind === 'schedule-reminder-missed' && x.schedule === sleepEntry.id)
			check('睡觉离线：不补、不进补投记录', afterSleep.length === 2 && afterSleep.every((i) => i.slot !== 'sleep'))
			check('睡觉离线仍记一笔「没送到，不补」审计', Boolean(sleepMiss) && sleepMiss.catchUp === false && loadEntries(paths).find((e) => e.id === sleepEntry.id).notifiedOn === '2026-12-20')
			check('睡觉离线也不写普通待投队列', !existsSync(paths.pending) || !readFileSync(paths.pending, 'utf8').includes('schedule-reminder'))
		} finally {
			Date.now = realNow
			rmSync(root, { recursive: true, force: true })
		}
	}

	// 3) 主桌在线：立刻送到，不记补投；多条错过的合并文案
	{
		const root = mkdtempSync(join(tmpdir(), 'rws128-catchup-online-'))
		try {
			const paths = makeHome(root)
			setMainDesk(paths, 'desk-main', '主桌')
			const audit = createAudit(paths, { timeZone: TZ })
			const firstMeal = loadEntries(paths).find((e) => e.slot === 'meal')
			updateEntry(paths, firstMeal.id, { time: '11:30' })
			const received = []
			const agent = {
				id: 'desk-main',
				session: { header: {} },
				status: 'idle',
				followup: (m) => received.push(m),
				steer: (m) => received.push(m),
			}
			const agents = { get: (id) => (id === agent.id ? agent : undefined), roots: () => [agent], list: () => [agent] }
			const ctx = { on() {}, get: (name) => (name === 'agents' ? agents : undefined) }
			const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms: () => loadTerms(paths) })
			const sched = createScheduler({
				config,
				rofm: {},
				notifier,
				audit,
				logger,
				state: { load: () => ({}) },
				paths,
				getDailyAt: () => '23:55',
				getWeeklyReview: () => config.weeklyReview,
			})
			Date.now = () => Date.parse('2026-12-20T11:30:10+08:00')
			await sched.runScheduleReminders()
			check('主桌在线：提醒立刻送到', received.length === 1 && received[0].content[0].text.includes('作息提醒：11:30 — 吃饭'))
			check('送到的提醒不进补投记录', missedItems(paths).length === 0)
			const deliveredAudit = auditLines(paths)
			check('送到的提醒记为 schedule-reminder，不记 missed', deliveredAudit.some((x) => x.kind === 'schedule-reminder' && x.schedule === firstMeal.id) && !deliveredAudit.some((x) => x.kind === 'schedule-reminder-missed' && x.schedule === firstMeal.id))

			const digest = buildMissedScheduleMessage({
				items: [
					{ id: 'm1', day: '2026-12-20', time: '11:30', slot: 'meal', event: '吃饭' },
					{ id: 'm2', day: '2026-12-20', time: '18:30', slot: 'meal', event: '吃饭' },
					{ id: 'f1', day: '2026-12-20', time: '14:00', slot: null, event: '画画' },
				],
				now: Date.parse('2026-12-20T19:05:00+08:00'),
				timeZone: TZ,
			})
			check('多条合并一份：两顿只说补一顿，自由纸条轻提醒', digest.summary === '补上的作息提醒' && digest.text.includes('11:30、18:30 的饭点已经过了，那时候你不在。现在 19:05 了，补一顿吧，一天不吃饭可不行。') && (digest.text.match(/补一顿/g) ?? []).length === 1 && digest.text.includes('你原本打算 14:00 画画，今天没赶上。想现在做就做，想换个安排也行——不是欠账。') && digest.text.includes('（这只是提醒，不是任务；要不要做由你自己决定。）'))
		} finally {
			Date.now = realNow
			rmSync(root, { recursive: true, force: true })
		}
	}

	// 4) hooks：第一次醒来把错过的并进醒来页；之后回到主桌才补；侧桌不抢
	{
		const root = mkdtempSync(join(tmpdir(), 'rws128-catchup-hooks-'))
		try {
			const paths = makeHome(root)
			setMainDesk(paths, 'desk-main', '主桌')
			const audit = createAudit(paths, { timeZone: TZ })
			const firstMeal = loadEntries(paths).find((e) => e.slot === 'meal')
			updateEntry(paths, firstMeal.id, { time: '11:30' })
			addEntry(paths, { time: '09:00', event: '画画' })
			const handlers = new Map()
			const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
			const getTerms = () => loadTerms(paths)
			const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
			const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
			frontDesk.setNotifier(notifier)
			installHooks({ ctx, paths, config, audit, logger, guard: { declare: () => { throw new Error('not used') } }, notifier, compactor: undefined, frontDesk })
			const sched = createScheduler({ config, rofm: {}, notifier, audit, logger, state: { load: () => ({}) }, paths, getDailyAt: () => '23:55', getWeeklyReview: () => config.weeklyReview })
			const step = async (agent) => {
				let n = 0
				const next = async () => ({ kind: 'enter', messages: [{ id: `u-${(n += 1)}`, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '早' }] }] })
				return handlers.get('agent/pre-step')({ agent, messages: [] }, next)
			}
			const top = (id) => ({ id, session: { header: {} } })
			const byForm = (out, form) => (out?.messages ?? []).filter((m) => m?.source?.kind === 'ru-wo-su-shu' && m.source.form === form)

			Date.now = () => Date.parse('2026-12-20T09:00:10+08:00')
			await sched.runScheduleReminders()
			Date.now = () => Date.parse('2026-12-20T11:30:10+08:00')
			await sched.runScheduleReminders()
			check('两次离线错过都攒在补投记录里', missedItems(paths).length === 2)

			Date.now = () => Date.parse('2026-12-20T12:05:00+08:00')
			const firstWake = await step(top('desk-main'))
			const returning = byForm(firstWake, 'returning')
			const wakeText = returning[0]?.content?.[0]?.text ?? ''
			check('第一次主桌醒来：超时、错过的饭、错过的自由纸条并进同一份醒来页', returning.length === 1 && byForm(firstWake, 'schedule-catchup').length === 0)
			check('醒来页含时间差句 + 补饭句 + 自由纸条句', wakeText.includes('原本 07:30 醒，现在 12:05 了，晚了 4 小时 35 分钟。怎么睡过去的，可以问问阿岚。') && !wakeText.includes('睡过头') && !wakeText.includes('睡过了') && wakeText.includes('11:30 的饭点也错过了，记得补一顿，一天不吃饭可不行。') && wakeText.includes('你原本打算 09:00 画画，今天没赶上。想现在做就做，想换个安排也行——不是欠账。'))
			check('醒来页领取后补投记录清空（不会回头再补一次）', missedItems(paths).length === 0)

			Date.now = () => Date.parse('2026-12-20T18:30:10+08:00')
			await sched.runScheduleReminders()
			check('白天再次离线错过晚饭：重新记一条补投', missedItems(paths).length === 1 && missedItems(paths)[0].slot === 'meal')

			Date.now = () => Date.parse('2026-12-20T18:35:00+08:00')
			const side = await step(top('desk-side'))
			check('侧桌不抢主桌的补投：不投递也不消耗', byForm(side, 'schedule-catchup').length === 0 && missedItems(paths).length === 1)

			Date.now = () => Date.parse('2026-12-20T18:40:00+08:00')
			const mainBack = await step(top('desk-main'))
			const catchup = byForm(mainBack, 'schedule-catchup')
			const catchText = catchup[0]?.content?.[0]?.text ?? ''
			check('主桌回到主桌：单独补一份「错过的晚饭」', catchup.length === 1 && catchup[0].source.summary === '补上的作息提醒')
			check('补投文案：不说死睡过头，说「那时候你不在。现在 18:40 了，补一顿吧」', catchText.includes('18:30 的饭点已经过了，那时候你不在。现在 18:40 了，补一顿吧，一天不吃饭可不行。') && catchText.includes('（这只是提醒，不是任务；要不要做由你自己决定。）'))
			check('补投后记录清空 + 记事簿记一笔', missedItems(paths).length === 0 && auditLines(paths).some((x) => x.kind === 'schedule-catchup-injected' && x.sessionId === 'desk-main'))

			Date.now = () => Date.parse('2026-12-20T18:45:00+08:00')
			const mainAgain = await step(top('desk-main'))
			check('同一天再进主桌不重复补投', byForm(mainAgain, 'schedule-catchup').length === 0)
		} finally {
			Date.now = realNow
			rmSync(root, { recursive: true, force: true })
		}
	}
}

// ================================================================ A4b. 1.6.1：作息提醒到点时唤醒冷主桌
console.log('A4b. 1.6.1：作息提醒到点时唤醒冷主桌（只有到点才唤醒）')
{
	const realNow = Date.now
	const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
	const logger = { info() {}, warn() {} }
	const makeWorld = (root, { failResolve = false } = {}) => {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const delivered = []
		const resolved = []
		let hasAgent = false
		const agent = {
			id: 'desk-main',
			session: { header: {} },
			status: 'idle',
			followup: (m) => delivered.push(m),
			steer: (m) => delivered.push(m),
		}
		const agents = {
			get: (id) => (hasAgent && id === 'desk-main' ? agent : undefined),
			roots: () => (hasAgent ? [agent] : []),
			list: () => (hasAgent ? [agent] : []),
		}
		const controller = {
			resolveAgent: async (id) => {
				resolved.push(id)
				if (failResolve) throw new Error('模拟恢复失败')
				hasAgent = true
				return { agent }
			},
		}
		const ctx = { on() {}, get: (name) => (name === 'agents' ? agents : name === 'sessionController' ? controller : undefined) }
		const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms: () => loadTerms(paths) })
		const sched = createScheduler({ config, rofm: {}, notifier, audit, logger, state: { load: () => ({}) }, paths, getDailyAt: () => '23:55', getWeeklyReview: () => config.weeklyReview })
		return { paths, audit, delivered, resolved, notifier, sched }
	}
	const auditRows = (paths) => readFileSync(paths.audit, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))

	{
		const root = mkdtempSync(join(tmpdir(), 'rws161-wake-cold-'))
		try {
			const w = makeWorld(root)
			Date.now = () => Date.parse('2026-12-20T12:00:10+08:00')
			await w.sched.runScheduleReminders()
			check('还没到时间：不唤醒冷主桌、不发提醒', w.resolved.length === 0 && w.delivered.length === 0)
			Date.now = () => Date.parse('2026-12-20T12:30:10+08:00')
			await w.sched.runScheduleReminders()
			const rows = auditRows(w.paths)
			check('到点而主桌冷着：先 resolveAgent 恢复，再用 followup 把提醒送进上下文', w.resolved.includes('desk-main') && w.delivered.length === 1 && w.delivered[0].content?.[0]?.text?.includes('12:30 — 吃饭') && rows.some((x) => x.kind === 'notice-delivered' && x.mode === 'followup' && x.notice === 'schedule-reminder'))
			check('恢复并送达后不落 missed；meal 已在底表记下今天已提醒', !existsSync(missedScheduleFile(w.paths)) && loadEntries(w.paths).find((e) => e.slot === 'meal').notifiedOn === '2026-12-20')
		} finally {
			Date.now = realNow
			rmSync(root, { recursive: true, force: true })
		}
	}
	{
		const root = mkdtempSync(join(tmpdir(), 'rws161-wake-cold-fail-'))
		try {
			const w = makeWorld(root, { failResolve: true })
			Date.now = () => Date.parse('2026-12-20T12:30:10+08:00')
			await w.sched.runScheduleReminders()
			const missed = JSON.parse(readFileSync(missedScheduleFile(w.paths), 'utf8')).items
			const rows = auditRows(w.paths)
			check('resolveAgent 失败：不抛错、照旧落 missed / 补投（吃饭）', w.resolved.includes('desk-main') && w.delivered.length === 0 && missed.some((i) => i.slot === 'meal' && i.day === '2026-12-20') && rows.some((x) => x.kind === 'schedule-reminder-missed' && x.catchUp === true))
		} finally {
			Date.now = realNow
			rmSync(root, { recursive: true, force: true })
		}
	}
}

// ================================================================ B. 双份印象卡
console.log('B. 双份印象卡（两段式 + 增量固化）')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-persona-'))
	try {
		const paths = createPaths(root)
		mkdirSync(paths.personaDir, { recursive: true })
		const tpl = PERSONA_TEMPLATES.impression
		check('印象卡模板有两段：现在怎么看 / 新看到的', tpl.includes('## 现在怎么看') && tpl.includes('## 新看到的'))
		check('我这个人模板有 ## 小习惯 与 ## 称呼', PERSONA_TEMPLATES.habits.includes('## 小习惯') && PERSONA_TEMPLATES.habits.includes('## 称呼'))
		check('人对你的印象卡模板只有一个框：管理员对智能体的看法（没有两段式）', HUMAN_IMPRESSION_TEMPLATE.includes('管理员对智能体的看法') && !HUMAN_IMPRESSION_TEMPLATE.includes('## 现在怎么看') && !HUMAN_IMPRESSION_TEMPLATE.includes('## 新看到的'))
		writePersonaFile(paths, 'impression', '说话直接', 'observe', { date: '2026-12-18' })
		writePersonaFile(paths, 'impression', '会留一盏灯', 'observe', { date: '2026-12-19' })
		writePersonaFile(paths, 'impression', '可靠、直接、会留灯', 'consolidate')
		const imp = readPersonaFile(paths, 'impression').content
		check('observe：追加到「新看到的」并带日期，一条一行', imp.includes('- 2026-12-18：说话直接') && imp.includes('- 2026-12-19：会留一盏灯'))
		check('consolidate：重写「现在怎么看」，旧观察不删', imp.includes('可靠、直接、会留灯') && imp.includes('- 2026-12-18：说话直接') && imp.includes('- 2026-12-19：会留一盏灯'))
		const impMain = imp.split(/^## 我改过\s*$/m)[0]
		check('consolidate 不再重复追加小结到新看到的（来路里记一笔不算正文）', (impMain.match(/可靠、直接、会留灯/g) ?? []).length === 1)
		check('我改过：每次改动末尾留一行，带日期、改了什么', /## 我改过\s*\n/.test(imp) && /- \d{4}-\d{2}-\d{2} .*「新看到的」.*说话直接/.test(imp) && /- \d{4}-\d{2}-\d{2} .*「现在怎么看」.*会留灯/.test(imp))

		// 我改过：append / replace 也留脚印，replace 的正文重写不能把来路冲掉
		writePersonaFile(paths, 'identity', '我是住在海边的人。', 'replace')
		writePersonaFile(paths, 'identity', '我是住在海边、每天看潮的人。', 'replace')
		const id1 = readFileSync(paths.persona('identity'), 'utf8')
		check('replace 留来路：把旧正文改成新正文，旧脚印还在', id1.includes('我是住在海边、每天看潮的人。') && id1.includes('## 我改过') && id1.includes('从「我是住在海边的人。」改成「我是住在海边、每天看潮的人。」') && id1.includes('从「我是海边的人」') === false)
		writePersonaFile(paths, 'identity', '又学着认了几颗星。', 'append')
		const id2 = readFileSync(paths.persona('identity'), 'utf8')
		check('append 留来路：新加的那句写在正文里，同时只加一行脚印', id2.includes('又学着认了几颗星。') && (id2.match(/又学着认了几颗星。/g) ?? []).length >= 2 && id2.indexOf('## 我改过') > id2.indexOf('又学着认了几颗星。'))
		writePersonaFile(paths, 'identity', '我是住在海边、每天看潮的人。', 'replace')
		const id3 = readFileSync(paths.persona('identity'), 'utf8')
		check('再次 replace 不会丢掉之前改过的来路', id3.includes('又学着认了几颗星。') && id3.includes('每天看潮') && /- \d{4}-\d{2}-\d{2}/.test(id3))
		let badMode = ''
		try {
			writePersonaFile(paths, 'identity', 'x', 'observe')
		} catch (e) {
			badMode = e.message
		}
		check('observe / consolidate 只属于印象卡', badMode.includes('只有印象卡'))
		check('人对你的印象卡：未建文件时返回模板（exists=false，正文为空）', readHumanImpression(paths).exists === false && readHumanImpression(paths).view === '' && readHumanImpression(paths).content.includes('管理员对智能体的看法'))
		writeHumanImpression(paths, { view: '很细心，会记得我提过的茶。' })
		const human = readHumanImpression(paths)
		check('管理员写「人对你的印象卡」：整段就是一个框（看法），没有两段式小节', human.exists === true && human.view === '很细心，会记得我提过的茶。' && human.content.includes('# 人对你的印象卡') && !human.content.includes('## 现在怎么看') && !human.content.includes('## 新看到的'))
		writeHumanImpression(paths, { view: '细心、记性好。' })
		const human2 = readHumanImpression(paths)
		check('管理员重写看法：整段替换（旧内容不残留）', human2.view === '细心、记性好。' && !human2.content.includes('很细心') && (human2.content.match(/细心、记性好。/g) ?? []).length === 1)
		writeHumanImpression(paths, { view: '   ' })
		check('看法可以清空（只剩抬头，view 为空）', readHumanImpression(paths).view === '' && readHumanImpression(paths).content.includes('# 人对你的印象卡'))
		// 1.2.5 早期的两段式旧文件：读时按「现在怎么看」当正文；重写后变成单框
		writeFileSync(paths.humanImpression, '# 人对你的印象卡\n\n> 旧说明\n\n## 现在怎么看\n\n旧小结内容\n\n## 新看到的\n\n- 2026-12-19：旧观察\n', 'utf8')
		check('旧两段式文件兼容读：取「现在怎么看」当看法', readHumanImpression(paths).view === '旧小结内容')
		writeHumanImpression(paths, { view: '新看法' })
		check('旧两段式文件重写后升级成单框（不再有旧小节）', readHumanImpression(paths).view === '新看法' && !readFileSync(paths.humanImpression, 'utf8').includes('新看到的'))
		let emptyErr = ''
		try {
			writeHumanImpression(paths, {})
		} catch (e) {
			emptyErr = e.message
		}
		check('不传 view 被拒（没有要保存的内容）', emptyErr.includes('没有要保存的内容'))
		let longErr = ''
		try {
			writeHumanImpression(paths, { view: '长'.repeat(5001) })
		} catch (e) {
			longErr = e.message
		}
		check('看法超过 5000 字被拒', longErr.includes('最多 5000'))
		// 小习惯
		writeFileSync(
			paths.persona('habits'),
			'# 我这个人\n\n> 行为习惯与喜好。\n\n## 小习惯\n\n- 喝水 · 每天 · 最近打卡 2026-12-19\n- 散步 · 每周三次\n\n## 称呼\n\n对管理员的称呼：阿岚\n',
			'utf8',
		)
		const hb = path(paths.persona('habits'))
		check('小习惯解析：[{名字, 频率, 最近打卡}]', hb.length === 2 && hb[0].name === '喝水' && hb[0].frequency === '每天' && hb[0].lastCheckin === '2026-12-19' && hb[1].name === '散步' && hb[1].lastCheckin === null)
		const st = habitStatus(readFileSync(paths.persona('habits'), 'utf8'), '2026-12-20')
		check('小习惯今日状态：2 条都没打卡', st.total === 2 && st.unchecked.length === 2)
		const c1 = checkinHabit(paths, '喝水', '2026-12-20')
		const c2 = checkinHabit(paths, '喝水', '2026-12-20')
		check('打卡：写今天日期；同日幂等（第二次 changed=false）', c1.changed === true && c2.changed === false)
		const after = readFileSync(paths.persona('habits'), 'utf8')
		check('打卡只改这一行，其它行与段落原样保留', after.includes('- 喝水 · 每天 · 最近打卡 2026-12-20') && after.includes('- 散步 · 每周三次') && after.includes('对管理员的称呼：阿岚'))
		check('打卡也在「我改过」里记下日期与旧值→新值（第二次同日打卡不重复记）', after.includes('## 我改过') && /- \d{4}-\d{2}-\d{2} .*「喝水」.*从「2026-12-19」改成「2026-12-20」/.test(after) && (after.match(/的最近打卡从/g) ?? []).length === 1)
		let missing = ''
		try {
			checkinHabit(paths, '不存在的习惯', '2026-12-20')
		} catch (e) {
			missing = e.message
		}
		check('没写过的习惯不能打卡，提示先写这一行', missing.includes('小习惯里没有'))
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

function path(file) {
	// 读「我这个人」的小习惯（makeHome 同款内容）
	return parseHabits(readFileSync(file, 'utf8'))
}

// ================================================================ D. 0 级宪法
console.log('D. 0 级宪法：不自动播种 + 共同起草 + 双签')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-constitution-'))
	try {
		const global = join(root, 'global', 'AGENTS.md')
		const paths = createPaths(root, { globalAgents: [global] })
		const first = ensureConstitution({ path: paths.constitution, mirror: paths.constitutionMirror, draft: paths.constitutionDraft })
		check('新装：两边都不写（action=awaiting-drafting）', first.action === 'awaiting-drafting' && !existsSync(paths.constitution) && !existsSync(paths.constitutionMirror))
		check('只在 0级宪法/草案.md 留占位（待共同起草 + 6 条可勾选建议）', existsSync(paths.constitutionDraft) && readFileSync(paths.constitutionDraft, 'utf8').includes('待共同起草') && CONSTITUTION_SUGGESTIONS.length === 6 && CONSTITUTION_SUGGESTIONS.every((s) => readFileSync(paths.constitutionDraft, 'utf8').includes(s)))
		check('草案占位里没有「自动生效」的模板正文标题', !readFileSync(paths.constitutionDraft, 'utf8').includes('# 0 级宪法（如我所书）'))

		// 主会话起草 → 管理员签 → 主会话签 → 生效
		const p1 = proposeConstitution(paths, { by: 'agent', text: '1. 不能不开心\n2. 有事商量', reason: '初版', at: '2026-12-20T02:00:00.000Z' })
		check('主会话可发起草案', p1.unchanged === false && readConstitutionState(paths).draft?.by === 'agent')
		const s1 = signConstitution(paths, { by: 'admin', approve: true, at: '2026-12-20T02:01:00.000Z', date: '2026-12-20' })
		check('只有一方签：不生效（waitingFor=agent）', s1.activated === false && !existsSync(paths.constitution) && s1.waitingFor === 'agent')
		const s2 = signConstitution(paths, { by: 'agent', approve: true, at: '2026-12-20T02:02:00.000Z', date: '2026-12-20' })
		const text1 = readFileSync(paths.constitution, 'utf8')
		check('双方都签：生效为第 1 版', s2.activated === true && s2.version === 1 && text1.includes('第 1 版 · 双方同意于 2026-12-20') && text1.includes('1. 不能不开心'))
		check('全局与档案楼镜像一致', readFileSync(paths.constitutionMirror, 'utf8') === text1)
		check('草案清空、回到占位', readConstitutionState(paths).draft === null && readFileSync(paths.constitutionDraft, 'utf8').includes('待共同起草'))
		check('没有自动追加模板的 6 条', !text1.includes('智能体不能自毁'))

		// 同文本再提：不重置签名
		proposeConstitution(paths, { by: 'admin', text: '1. 新版：多一条\n2. 旧版保留', at: '2026-12-21T02:00:00.000Z' })
		const same = proposeConstitution(paths, { by: 'agent', text: '1. 新版：多一条\n2. 旧版保留', at: '2026-12-21T02:00:30.000Z' })
		check('同一份草案重复提议：unchanged=true', same.unchanged === true)

		// 否决：草案作废
		const rej = signConstitution(paths, { by: 'agent', approve: false, reason: '不同意', at: '2026-12-21T02:03:00.000Z', date: '2026-12-21' })
		check('任一方不同意：草案作废，宪法不变', rej.rejected === true && readConstitutionState(paths).draft === null && readFileSync(paths.constitution, 'utf8') === text1)

		// 管理员起草 → 主会话签 → 管理员签：第 2 版，旧版进历史
		proposeConstitution(paths, { by: 'admin', text: '1. 第 2 版红线', at: '2026-12-22T02:00:00.000Z' })
		const a1 = signConstitution(paths, { by: 'agent', approve: true, at: '2026-12-22T02:01:00.000Z', date: '2026-12-22' })
		check('主会话先签：等管理员', a1.activated === false && a1.waitingFor === 'admin')
		const a2 = signConstitution(paths, { by: 'admin', approve: true, at: '2026-12-22T02:02:00.000Z', date: '2026-12-22' })
		check('管理员签完：第 2 版生效，文件头记版本与日期', a2.activated === true && a2.version === 2 && readFileSync(paths.constitution, 'utf8').includes('第 2 版 · 双方同意于 2026-12-22'))
		const hist = listConstitutionHistory(paths)
		check('旧版保留在 0级宪法/历史/第1版.md', hist.length === 1 && hist[0].name === '第1版.md' && readFileSync(join(paths.constitutionHistoryDir, '第1版.md'), 'utf8') === text1)
		let noDraft = ''
		try {
			signConstitution(paths, { by: 'agent', approve: true, date: '2026-12-23' })
		} catch (e) {
			noDraft = e.message
		}
		check('没有草案时签署报错', noDraft.includes('没有待签署'))

		// 已有镜像 / 全局的迁移行为不变
		const r2 = mkdtempSync(join(tmpdir(), 'rws125-constitution-mig-'))
		const p2 = createPaths(r2, { globalAgents: [join(r2, 'global', 'AGENTS.md')] })
		mkdirSync(p2.constitutionMirrorDir, { recursive: true })
		writeFileSync(p2.constitutionMirror, '旧镜像\n')
		const mig = ensureConstitution({ path: p2.constitution, mirror: p2.constitutionMirror, draft: p2.constitutionDraft })
		check('全局缺、镜像有：用镜像迁移到全局', mig.action === 'migrated' && readFileSync(p2.constitution, 'utf8') === '旧镜像\n')
		const keep = ensureConstitution({ path: p2.constitution, mirror: p2.constitutionMirror, draft: p2.constitutionDraft })
		check('两边一致：kept', keep.action === 'kept')
		rmSync(r2, { recursive: true, force: true })
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ E. 称呼
console.log('E. 称呼：两个方向、两个主人、按读者替换')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-terms-'))
	try {
		const paths = createPaths(root)
		mkdirSync(paths.runDir, { recursive: true })
		mkdirSync(paths.personaDir, { recursive: true })
		// 旧 terms.json：agent + admin 都有
		writeJsonFile(join(paths.runDir, 'terms.json'), { version: 1, terms: { agent: '小书', admin: '老板' } })
		writeFileSync(paths.persona('habits'), PERSONA_TEMPLATES.habits)
		check('旧版 admin 迁移进「我这个人」', migrateTerms(paths) === true && readFileSync(paths.persona('habits'), 'utf8').includes('对管理员的称呼：老板'))
		check('迁移后 terms.json 只留 agent', Object.keys(JSON.parse(readFileSync(join(paths.runDir, 'terms.json'), 'utf8')).terms).join(',') === 'agent')
		check('再跑一次迁移：不再重复写', migrateTerms(paths) === false && (readFileSync(paths.persona('habits'), 'utf8').match(/对管理员的称呼：老板/g) ?? []).length === 1)
		const terms = loadTerms(paths)
		check('loadTerms：agent 来自 terms.json，admin 来自「我这个人」', terms.agent === '小书' && terms.admin === '老板')
		check('按读者替换：给主会话看的只换「管理员」', applyTerms('管理员 让 智能体 去 档案楼', terms) === '老板 让 智能体 去 档案楼')
		check('按读者替换：给管理员看的只换「智能体 / AI」', applyAdminTerms('管理员 让 智能体 和 AI 去 档案楼', terms) === '管理员 让 小书 和 小书 去 档案楼')
		check('混排文案（换桌通知）：两个方向各换各的', applyTermsBoth('管理员把智能体搬到新桌', terms) === '老板把小书搬到新桌')
		let denied = ''
		try {
			saveTerms(paths, { admin: '新老板' })
		} catch (e) {
			denied = e.message
		}
		check('saveTerms 不接受 admin（归主会话写、管理员只读）', denied.includes('只读'))
		saveTerms(paths, { agent: '小如' })
		check('saveTerms 可以改 agent', loadTerms(paths).agent === '小如' && loadTerms(paths).admin === '老板')
		saveTerms(paths, { reset: true })
		check('reset 只恢复 agent', loadTerms(paths).agent === '智能体' && loadTerms(paths).admin === '老板')
		// 没有「对管理员的称呼」时 admin 回到默认「管理员」
		writeFileSync(paths.persona('habits'), PERSONA_TEMPLATES.habits)
		check('没写称呼时 admin 用默认「管理员」', loadTerms(paths).admin === '管理员')
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ F. 整屋导出：含黑盒要同意
console.log('F. 整屋快照：含黑盒要主会话同意')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-move-'))
	try {
		const paths = makeHome(root)
		mkdirSync(paths.blackboxDir, { recursive: true })
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const notifications = []
		const notifier = { notify: (n) => { notifications.push(n); return { delivered: 'queued' } } }
		const guardStub = {
			hasActiveDeclaration: () => false,
			confirmUiRead() {},
			noteKnownChange() {},
			activeScheduleDeclaration: () => false,
			activeScheduleConsent: () => false,
			scheduleUnlocked: () => false,
			activeSpaceDeclaration: () => false,
			activeSpaceConsent: () => false,
			spaceUnlocked: () => false,
		}
		const svc = createUiService({
			paths,
			config,
			audit,
			logger,
			rofm: {},
			guard: guardStub,
			notifier,
			frontDesk: { readState: () => readFrontDeskState(paths) },
			state: { load: () => ({}) },
			refreshScheduler: () => {},
			hostCompat: {},
		})

		// 黑盒为空：直接打包
		const direct = svc.exportMove()
		check('黑盒为空：直接打包（needsConsent=false）', direct.needsConsent === false && typeof direct.fileName === 'string' && direct.bytes > 0)
		check('黑盒为空：moving().moveExport 没有挂起申请', svc.moving().moveExport.request === null && svc.moving().moveExport.blackbox.files === 0)

		// 黑盒里放一个文件
		writeFileSync(join(paths.blackboxDir, '秘密.txt'), '只给智能体看的秘密', 'utf8')
		const lastJsonPath = join(paths.runDir, '搬家', 'last.json')
		const lastBefore = readFileSync(lastJsonPath, 'utf8')
		const gated = svc.exportMove({ reason: '换电脑' })
		check('黑盒非空：挂起申请（needsConsent=true）+ 通知主会话', gated.needsConsent === true && gated.request.status === 'pending' && gated.request.blackboxFiles === 1 && notifications.some((n) => n.kind === 'house-move-export-requested'))
		check('挂起时没有生成新的整屋包', readFileSync(lastJsonPath, 'utf8') === lastBefore)
		check('重复点导出：复用同一条申请（existing）', svc.exportMove().existing === true)

		// 主会话同意
		const tools = createTools({
			paths,
			config,
			audit,
			logger,
			rofm: {},
			guard: { onToolAccess() {}, markAiWrite() {}, activeConstitutionConsent: () => false, hasActiveDeclaration: () => false },
			notifier,
			compactor: {},
			frontDesk: { isCurrentMainAgent: () => true },
		})
		const toolNames = tools.map((t) => t.name)
		check('工具：新增 update_schedule / propose_constitution / sign_constitution / agree_house_move', ['update_schedule', 'propose_constitution', 'sign_constitution', 'agree_house_move'].every((n) => toolNames.includes(n)))
		const agreeTool = tools.find((t) => t.name === 'agree_house_move')
		const agreed = await agreeTool.execute({ approve: true, reason: '同意' }, { name: 'agree_house_move', agent: { id: 'desk-main' } })
		check('agree_house_move 同意后立刻打包（packaged）', agreed.request?.status === 'packaged' && agreed.request?.aiAgreed === true)
		const last = JSON.parse(readFileSync(lastJsonPath, 'utf8'))
		const parsedPack = readHousePackage(readFileSync(last.file))
		const manifest = parsedPack.manifest ?? parsedPack
		const packedPaths = (manifest.files ?? []).map((f) => f.path)
		check('整屋包含式里有黑盒文件（原样打包）+ 同意记录', manifest.kind === 'move' && manifest.includesPrivateSpaces === true && packedPaths.includes('黑盒/秘密.txt') && manifest.consent?.aiAt && manifest.consent?.blackboxIncluded === true)
		const dl = svc.downloadMove()
		check('同意后可以下载整屋包', dl.tooLarge === false && dl.bytes > 0)
		check('审计记了申请、同意、导出', ['house-move-export-requested', 'house-move-export-approved', 'house-move-exported'].every((k) => readFileSync(paths.audit, 'utf8').includes(`"${k}"`)))

		// 黑盒非空时，换根目录的「整屋复制」也被拦住（请走同意过的整屋包）
		const newHome = mkdtempSync(join(tmpdir(), 'rws125-move-target-'))
		let rootErr = ''
		try {
			await svc.changeRoot({ root: newHome, migrate: true })
		} catch (e) {
			rootErr = e.message
		}
		rmSync(newHome, { recursive: true, force: true })
		check('黑盒非空时 changeRoot(migrate) 被拦，提示先走整屋导出同意', rootErr.includes('同意'), rootErr)

		// 否决流程
		const g2 = svc.exportMove()
		check('再导出：又挂起新申请', g2.needsConsent === true && g2.request.status === 'pending')
		const denied = await agreeTool.execute({ approve: false, reason: '不想带黑盒' }, { name: 'agree_house_move', agent: { id: 'desk-main' } })
		check('主会话不同意：denied，不打包', denied.request?.status === 'denied' && denied.request?.aiAgreed === false)
		check('审计记了 denied', readFileSync(paths.audit, 'utf8').includes('"house-move-export-denied"'))

		// 撤回
		const g3 = svc.exportMove()
		const cancelled = svc.cancelMoveExport({ reason: '先不搬' })
		check('管理员可撤回未处理的申请', g3.needsConsent === true && cancelled.request?.status === 'cancelled')

		// ui-service 新接口形状
		const sched = svc.schedule()
		check('ui.schedule()：条目带 foundation/slot，顶层给 foundation 状态（含 issues / sleepMinutes / tomorrowWake）', sched.entries.some((e) => e.foundation === true && e.slot === 'wake') && sched.foundation.complete === true && Array.isArray(sched.foundation.missingLabels) && Array.isArray(sched.foundation.issues) && sched.foundation.issues.length === 0 && sched.foundation.sleepMinutes === 480 && sched.foundation.tomorrowWake === null)
		const preview = svc.returningPreview()
		check('ui.returningPreview()：纯清单 + 按天投递状态 + 醒来条', preview.enabled === true && preview.text.includes('这是你今天第一次睡醒') && preview.text.includes('桌上放着的这些，是你睡前留下的') && preview.deliveredToday === false && preview.wakeTime === '07:30' && preview.truncated === undefined && preview.maxChars === undefined)
		check('ui.returningPreview()：带 issues / wakeOverride，不再返回 habitUnchecked 也不列小习惯', Array.isArray(preview.issues) && preview.issues.length === 0 && preview.wakeOverride === null && !('habitUnchecked' in preview) && !preview.text.includes('小习惯') && !preview.text.includes('没打卡') && preview.text.includes('作息表 5 条（醒来 07:30、吃饭 12:30 / 18:30、睡觉 23:30）'))
		check('ui.returningPreview()：未锁定主桌时 mainLocked=false', preview.mainLocked === false && preview.mainTitle === '')
		const personaView = svc.persona()
		check('ui.persona()：三份人格 + 人对你的印象卡（单框 view，没有 observations）', personaView.files.length === 3 && personaView.humanImpression.editable === true && personaView.humanImpression.title === '人对你的印象卡' && personaView.humanImpression.view === '管理员很细心：今天记得我提过的茶。' && !('observations' in personaView.humanImpression) && !('nowView' in personaView.humanImpression))
		const beforeContent = personaView.humanImpression.content
		const up = svc.updateHumanImpression({ view: '今天也记得给我留灯' })
		check('ui.updateHumanImpression({view})：整段重写看法 + 通知主会话 + 记审计', up.view === '今天也记得给我留灯' && up.notified === 'queued' && readFileSync(paths.audit, 'utf8').includes('"human-impression-written"') && up.content !== beforeContent && up.content.includes('今天也记得给我留灯') && !up.content.includes('## 新看到的'))
		const writtenNotice = notifications.filter((n) => n.kind === 'human-impression-written').at(-1)
		check('更新印象卡的小纸条指向同意窗口，不再直接叫它 read_persona', Boolean(writtenNotice) && writtenNotice.text.includes('先') && writtenNotice.text.includes('允许它看') && !writtenNotice.text.includes('想看看就 read_persona'))
		let oldParamErr = ''
		try {
			svc.updateHumanImpression({ nowView: '旧参数' })
		} catch (e) {
			oldParamErr = e.message
		}
		check('ui.updateHumanImpression 不再接受旧参数（nowView/observation）', oldParamErr.includes('没有要保存的内容'))
		const termsView = svc.terms()
		check('ui.terms()：两个方向 + 归属说明（admin 只读）', termsView.terms.admin === '阿岚' && termsView.owners.admin === 'agent' && termsView.adminTermEditable === false && termsView.agentTermEditable === true)
		let termsErr = ''
		try {
			svc.updateTerms({ admin: 'x' })
		} catch (e) {
			termsErr = e.message
		}
		check('ui.updateTerms({admin}) 被拒', termsErr.includes('只读'))
		const updated = svc.updateTerms({ agent: '小如' })
		check('ui.updateTerms({agent}) 生效', updated.terms.agent === '小如' && svc.terms().terms.agent === '小如')

		// 宪法 UI 接口（这个家还没起草过：active=false、draft=null）
		const c0 = svc.constitution()
		check('ui.constitution()：未起草时 active=false、draft=null、带 6 条建议与历史数组', c0.active === false && c0.draft === null && Array.isArray(c0.suggestions) && c0.suggestions.length === 6 && Array.isArray(c0.history))
		const draftView = svc.saveConstitutionDraft({ content: '1. 管理员与主会话一起定的第一条', reason: '测试' })
		check('管理员起草草案：draft.by=admin，两边都还没签', draftView.draft?.by === 'admin' && draftView.draft.adminSigned === false && draftView.draft.agentSigned === false)
		check('管理员起草会通知主会话来签', notifications.some((n) => n.kind === 'constitution-draft-proposed'))
		const signedByAdmin = svc.signConstitution({ approve: true, reason: '同意' })
		check('管理员签：等主会话（waitingFor=agent），还没生效', signedByAdmin.draft?.adminSigned === true && signedByAdmin.draft?.agentSigned === false && signedByAdmin.draft?.waitingFor === 'agent')
		const agentSign = await tools.find((t) => t.name === 'sign_constitution').execute({ approve: true, reason: '我也同意' }, { name: 'sign_constitution', agent: { id: 'desk-main' } })
		check('主会话签完：立即生效（activated），文件头有版本与日期', agentSign.activated === true && agentSign.version >= 1 && readFileSync(paths.constitution, 'utf8').includes(`第 ${agentSign.version} 版`))
		check('生效后 ui.constitution() 读到 active + version', svc.constitution().active === true && svc.constitution().version?.version === agentSign.version)

		// 工具层：write_persona observe / consolidate / checkin 与 update_schedule / remove_schedule
		const writePersonaTool = tools.find((t) => t.name === 'write_persona')
		const exec = { name: 'write_persona', agent: { id: 'desk-main' } }
		const today = dateKey(Date.now(), TZ)
		const obs = await writePersonaTool.execute({ kind: 'impression', mode: 'observe', content: '管理员今天笑了' }, exec)
		check('工具 write_persona mode=observe：写进印象卡「新看到的」并带今天日期', obs.mode === 'observe' && readFileSync(paths.persona('impression'), 'utf8').includes(`- ${today}：管理员今天笑了`))
		await writePersonaTool.execute({ kind: 'impression', mode: 'consolidate', content: '会笑、会留灯的人' }, exec)
		const impAfter = readFileSync(paths.persona('impression'), 'utf8')
		check('工具 write_persona mode=consolidate：重写小结，旧观察保留', impAfter.includes('会笑、会留灯的人') && impAfter.includes(`- ${today}：管理员今天笑了`))
		const ck1 = await writePersonaTool.execute({ kind: 'habits', mode: 'checkin', habit: '喝水' }, exec)
		const ck2 = await writePersonaTool.execute({ kind: 'habits', mode: 'checkin', habit: '喝水' }, exec)
		check('工具 write_persona mode=checkin：打卡 + 同日幂等', ck1.changed === true && ck2.changed === false && readFileSync(paths.persona('habits'), 'utf8').includes(`- 喝水 · 每天 · 最近打卡 ${today}`))
		const readTool = tools.find((t) => t.name === 'read_persona')
		const readOut = await readTool.execute({}, { name: 'read_persona', agent: { id: 'desk-main' } })
		check('read_persona：三份 + 人对你的印象卡默认锁着（只给状态，不泄露正文）', readOut.files.length === 3 && readOut.theirImpression?.title === '人对你的印象卡' && readOut.theirImpression?.locked === true && readOut.theirImpression?.view === '' && readOut.theirImpression?.content === '' && readOut.theirImpression?.note?.includes('先问管理员'))
		const readImpOnly = await readTool.execute({ kind: 'impression' }, { name: 'read_persona', agent: { id: 'desk-main' } })
		check('read_persona(kind=impression)：只回一份 + 人对你的印象卡', readImpOnly.files.length === 1 && Boolean(readImpOnly.theirImpression))
		const listTool = tools.find((t) => t.name === 'list_schedule')
		const listed = await listTool.execute({}, { name: 'list_schedule', agent: { id: 'desk-main' } })
		check('list_schedule：带 foundation 完整度', listed.foundation?.complete === true && listed.entries.length === 5)
		const addTool = tools.find((t) => t.name === 'add_schedule')
		const addErr = await addTool.execute({ time: '08:00', slot: 'wake' }, { name: 'add_schedule', agent: { id: 'desk-main' } }).then(() => '', (e) => e.message)
		check('add_schedule slot=wake 重复被拒', addErr.includes('只能有一条'))
		const updTool = tools.find((t) => t.name === 'update_schedule')
		const wakeId = listed.entries.find((e) => e.slot === 'wake').id
		const updErr = await updTool.execute({ id: wakeId, event: '起床' }, { name: 'update_schedule', agent: { id: 'desk-main' } }).then(() => '', (e) => e.message)
		check('update_schedule 改地基文字被拒', updErr.includes('文字固定'))
		const updOk = await updTool.execute({ id: wakeId, time: '07:40' }, { name: 'update_schedule', agent: { id: 'desk-main' } })
		check('update_schedule 改地基时间成功', updOk.ok === true && updOk.time === '07:40' && updOk.foundation?.complete === true)
		const remTool = tools.find((t) => t.name === 'remove_schedule')
		const remErr = await remTool.execute({ id: wakeId }, { name: 'remove_schedule', agent: { id: 'desk-main' } }).then(() => '', (e) => e.message)
		check('remove_schedule 拒绝删除地基条目', remErr.includes('不可删除'))
		const propTool = tools.find((t) => t.name === 'propose_constitution')
		const status = await propTool.execute({}, { name: 'propose_constitution', agent: { id: 'desk-main' } })
		check('propose_constitution 不传 content = 只读状态（带 suggestions）', Array.isArray(status.suggestions) && status.suggestions.length === 6)

		// 工具描述按「谁在读」替换称呼：主会话看到的管理员叫「阿岚」，看到的自己仍是「智能体」
		const writeDesc = writePersonaTool.description
		check('工具描述（给主会话看）：管理员→「阿岚」', writeDesc.includes('阿岚') && !writeDesc.includes('管理员'))
		check('工具描述（给主会话看）：「智能体」不被管理员侧的「小如」替换', !writeDesc.includes('小如'))
		// 前端侧替换（管理员侧）由 client applyTerms 负责，见客户端构建
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ G. hooks：人对你的印象卡只读
console.log('G. hooks：智能体不能写「人对你的印象卡」')
{
	const root = mkdtempSync(join(tmpdir(), 'rws125-hooks-guard-'))
	try {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const handlers = new Map()
		const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
		const getTerms = () => loadTerms(paths)
		const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
		const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
		frontDesk.setNotifier(notifier)
		const guardStub = { declare() {}, markPending() {}, onToolAccess() {}, noteKnownChange() {}, markAiWrite() {}, hasActiveDeclaration: () => false, takeTierRequest: () => false }
		installHooks({ ctx, paths, config, audit, logger, guard: guardStub, notifier, compactor: undefined, frontDesk })
		const pre = handlers.get('tools/pre-execute')
		const next = async () => ({ kind: 'allow' })
		const mainAgent = { id: 'desk-main', session: { header: {} } }
		const deny1 = await pre({ name: 'write_file', arguments: { path: '人格/人对你的印象卡.md', content: '我想改' }, agent: mainAgent }, next)
		check('主桌直接写人对你的印象卡：被拒，并提示先取得允许再 read_persona', deny1?.kind === 'deny' && deny1.reason.includes('只读') && deny1.reason.includes('允许它看'))
		const deny2 = await pre({ name: 'write_file', arguments: { path: join(root, '人格', '人对你的印象卡.md'), content: 'x' }, agent: mainAgent }, next)
		check('用绝对路径写也一样被拒', deny2?.kind === 'deny')
		const readDenied = await pre({ name: 'read_file', arguments: { path: '人格/人对你的印象卡.md' }, agent: mainAgent }, next)
		check('未取得同意：通用读文件工具也不能绕过 read_persona 的门禁', readDenied?.kind === 'deny' && readDenied.reason.includes('先问') && readDenied.reason.includes('取得同意'), JSON.stringify(readDenied))
		const denyState = await pre({ name: 'write_file', arguments: { path: '运行/returning.json', content: '{}' }, agent: mainAgent }, next)
		check('直接改 运行/returning.json 被拒', denyState?.kind === 'deny' && denyState.reason.includes('returning.json'))
		const denySched = await pre({ name: 'write_file', arguments: { path: '人格/作息表.json', content: '{}' }, agent: mainAgent }, next)
		check('直接改 人格/作息表.json 仍被拒（提示 update_schedule）', denySched?.kind === 'deny' && denySched.reason.includes('update_schedule'))
		const denyMissed = await pre({ name: 'write_file', arguments: { path: '运行/schedule-missed.json', content: '{}' }, agent: mainAgent }, next)
		check('直接改 运行/schedule-missed.json 被拒（补投记录由插件管）', denyMissed?.kind === 'deny' && denyMissed.reason.includes('schedule-missed.json'))
		const denyRest = await pre({ name: 'write_file', arguments: { path: '运行/memory-rest.json', content: '{}' }, agent: mainAgent }, next)
		check('直接改 运行/memory-rest.json 被拒（不想提起用 set_memory_rest）', denyRest?.kind === 'deny' && denyRest.reason.includes('set_memory_rest'))
		const denySide = await pre({ name: 'write_file', arguments: { path: '运行/side-notes.json', content: '{}' }, agent: mainAgent }, next)
		check('直接改 运行/side-notes.json 被拒（侧桌留言用 leave_side_note）', denySide?.kind === 'deny' && denySide.reason.includes('leave_side_note'))
		const auditText = readFileSync(paths.audit, 'utf8')
		check('拒绝记了审计（human-impression-write / returning-state-write / schedule-missed-state-write）', auditText.includes('"human-impression-write"') && auditText.includes('"returning-state-write"') && auditText.includes('"schedule-missed-state-write"') && auditText.includes('"memory-rest-state-write"') && auditText.includes('"side-notes-state-write"') && auditText.includes('"human-impression-read-denied"'))
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ I. 1.3.0：不想提起、侧桌留言、印象卡同意、记事簿分组
console.log('I. 1.3.0：不想提起、印象卡同意、记事簿分组')
{
	const root = mkdtempSync(join(tmpdir(), 'rws130-core-'))
	const realNow = Date.now
	try {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const handlers = new Map()
		const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
		const getTerms = () => loadTerms(paths)
		const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
		const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
		frontDesk.setNotifier(notifier)
		const guard = createDiaryGuard({ paths, config, audit, logger, notifier })
		const tools = createTools({ paths, config, audit, logger, rofm: {}, guard, notifier, compactor: {}, frontDesk })
		const svc = createUiService({ paths, config, audit, logger, rofm: {}, guard, notifier, frontDesk, state: { load: () => ({}) }, refreshScheduler: () => {}, hostCompat: {} })
		Date.now = () => NOW
		const mainExec = { name: 'main', agent: { id: 'desk-main', session: { header: { title: '主桌' } } } }
		const sideExec = { name: 'side', agent: { id: 'desk-side', session: { header: {} } } }
		const toolNames = tools.map((t) => t.name)
		check('工具：新增 set_memory_rest / agree_memory_rest_open / leave_side_note（共 48 个，含 1.7.1 go_to_desk 与 0.2.0 set_next_wake_sleep）', ['set_memory_rest', 'agree_memory_rest_open', 'leave_side_note', 'go_to_desk'].every((n) => toolNames.includes(n)) && tools.length === 48)

		// —— 记忆段「不想提起」
		const writeSeg = tools.find((t) => t.name === 'write_memory_segment')
		const seg = await writeSeg.execute({ content: '这是一段不想被翻到的秘密。', keywords: ['秘密'], date: '2026-12-20' }, mainExec)
		check('先写一条记忆段（编号 20261220-02）', seg.id === '20261220-02')
		const restTool = tools.find((t) => t.name === 'set_memory_rest')
		const restDenied = await restTool.execute({ id: seg.id }, sideExec).then(() => '', (e) => e.message)
		check('非主桌不能标记不想提起', restDenied.includes('只有当前主桌'), restDenied)
		const rested = await restTool.execute({ id: seg.id }, mainExec)
		check('set_memory_rest：标记成功，写入 运行/memory-rest.json，不改记忆段正文', rested.ok === true && rested.rest === true && JSON.parse(readFileSync(paths.memoryRest, 'utf8')).items.some((i) => i.id === seg.id) && readFileSync(join(root, seg.path), 'utf8').includes('不想被翻到的秘密'))
		const recallTool = tools.find((t) => t.name === 'recall')
		const r1 = await recallTool.execute({ query: '秘密' }, mainExec)
		check('recall 默认跳过不想提起的记忆段，只提示数量', r1.segments.length === 0 && r1.restSkipped === 1 && r1.notes.some((n) => n.includes('不想提起')) && r1.notes.some((n) => n.includes('includeRest')))
		const r2 = await recallTool.execute({ query: '秘密', includeRest: true }, mainExec)
		check('主会话明确 includeRest=true 时可以自己翻出来', r2.segments.length === 1 && r2.segments[0].id === seg.id && r2.segments[0].content.includes('不想被翻到的秘密'))
		const month = svc.dates({ month: '2026-12' })
		const dec20 = month.days.find((d) => d.date === '2026-12-20')
		check('管理员档案楼日期统计排除不想提起的（只显示其余记忆段文件）', dec20 && dec20.segments === 1 && dec20.segmentFiles?.length === 1 && dec20.segmentFiles[0].endsWith('2026年12月20日-01.md'))
		const mrLocked = svc.memoryRest()
		check('ui.memoryRest() 默认只给数量（不给编号、日期、摘要、正文）', mrLocked.count === 1 && mrLocked.unlocked === false && mrLocked.items.length === 0 && !JSON.stringify(mrLocked).includes('不想被翻到的秘密'))
		const readRestDenied = (() => { try { svc.read({ rel: seg.path }); return '' } catch (e) { return e.message } })()
		check('未取得同意时直接 read 不想提起的记忆段被拒并记审计', readRestDenied.includes('不想提起') && readFileSync(paths.audit, 'utf8').includes('"memory-rest-access-denied"'))
		const reqRest = svc.requestMemoryRestOpen({ note: '想看看那段记忆' })
		check('管理员请求翻开：递小纸条排队给主桌 + 可看到已请求状态', reqRest.ok === true && reqRest.requested === true && reqRest.delivered === 'queued' && svc.memoryRest().requested === true && svc.memoryRest().unlocked === false && readFileSync(paths.pending, 'utf8').includes('agree_memory_rest_open') && readFileSync(paths.pending, 'utf8').includes('想看看那段记忆'))
		const agreeRest = tools.find((t) => t.name === 'agree_memory_rest_open')
		const agreeDenied = await agreeRest.execute({}, sideExec).then(() => '', (e) => e.message)
		check('非主桌不能同意翻开', agreeDenied.includes('只有当前主桌'), agreeDenied)
		const agreedRest = await agreeRest.execute({ reason: '愿意给管理员看' }, mainExec)
		check('主会话同意：进入 30 分钟窗口，记审计', agreedRest.ok === true && agreedRest.windowMs === 30 * 60 * 1000 && readFileSync(paths.audit, 'utf8').includes('"memory-rest-open-agreed"'))
		const mrOpen = svc.memoryRest()
		check('同意后窗口内才返回折叠的记忆段内容', mrOpen.unlocked === true && mrOpen.count === 1 && mrOpen.items.length === 1 && mrOpen.items[0].id === seg.id && mrOpen.items[0].content.includes('不想被翻到的秘密') && mrOpen.expiresAt)
		const readRestOk = svc.read({ rel: seg.path })
		check('同意后 read 可以通过并记 memory-rest-read', readRestOk.content.includes('不想被翻到的秘密') && readFileSync(paths.audit, 'utf8').includes('"memory-rest-read"'))
		const unrest = await restTool.execute({ id: seg.id, rest: false }, mainExec)
		const month2 = svc.dates({ month: '2026-12' })
		check('取消不想提起：恢复正常统计与 recall，并记审计', unrest.ok === true && unrest.rest === false && svc.memoryRest().count === 0 && month2.days.find((d) => d.date === '2026-12-20').segments === 2 && readFileSync(paths.audit, 'utf8').includes('"memory-rest-restored"'))

		// —— 人对你的印象卡：先问管理员并取得同意
		const readTool = tools.find((t) => t.name === 'read_persona')
		const personaBefore = svc.persona()
		const readLocked = await readTool.execute({}, mainExec)
		check('管理员侧始终可看自己的卡；主会话默认只拿到 locked 状态，不泄露正文', personaBefore.humanImpression.view.includes('管理员很细心') && personaBefore.humanImpression.readAllowedNow === false && readLocked.theirImpression?.locked === true && readLocked.theirImpression?.allowed === false && readLocked.theirImpression?.view === '' && readLocked.theirImpression?.content === '' && readLocked.theirImpression?.note.includes('先问管理员'))
		const allowRead = svc.allowHumanImpressionRead()
		check('管理员点允许它看：通知主会话 + 打开 15 分钟窗口', allowRead.ok === true && allowRead.notified === 'queued' && allowRead.windowMs === 15 * 60 * 1000 && svc.persona().humanImpression.readAllowedNow === true && typeof svc.persona().humanImpression.readAllowedUntil === 'string')
		const otherRead = await readTool.execute({}, { name: 'read_persona', agent: { id: 'desk-side', session: { header: { title: '侧桌' } } } })
		check('印象卡同意只对当时的主桌生效：别的桌拿着同一个窗口也读不到正文', otherRead.theirImpression?.locked === true && otherRead.theirImpression?.allowed === false && otherRead.theirImpression?.view === '' && otherRead.theirImpression?.content === '')
		const readUnlocked = await readTool.execute({}, mainExec)
		check('同意后 read_persona 返回正文与 view，并记 human-impression-read', readUnlocked.theirImpression?.locked === false && readUnlocked.theirImpression?.allowed === true && readUnlocked.theirImpression?.view.includes('管理员很细心') && readUnlocked.theirImpression?.content.includes('管理员对智能体的看法') && readFileSync(paths.audit, 'utf8').includes('"human-impression-read"'))
		const readUnlockedAgain = await readTool.execute({ kind: 'impression' }, mainExec)
		check('kind=impression 也遵循同一同意窗口', readUnlockedAgain.theirImpression?.locked === false && readUnlockedAgain.theirImpression?.view.includes('管理员很细心'))

		// —— 记事簿分组
		const auditView = svc.audit({ limit: 500 })
		check('记事簿分组：安全审计默认组含访问拒绝/同意/印象卡读取', ['memory-rest-access-denied', 'memory-rest-open-requested', 'memory-rest-open-agreed', 'memory-rest-read', 'human-impression-read-consent', 'human-impression-read'].every((k) => auditView.groups.security.includes(k)))
		check('记事簿分组：行为记录含标记/取消等动作，不与安全审计混在一起', ['memory-rested', 'memory-rest-restored', 'human-impression-written'].every((k) => auditView.groups.behavior.includes(k)) && !auditView.groups.security.includes('memory-rested') && !auditView.groups.behavior.includes('memory-rest-access-denied'))
		check('旧的细分分组仍在（兼容），notices 也返回新分组', svc.notices({ limit: 10 }).groups.security.includes('memory-rest-read') && Array.isArray(auditView.groups.access) && Array.isArray(auditView.groups.write))
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ J. 侧桌留言
console.log('J. 1.3.0：侧桌留言（每桌每天一张、上限 300 字、醒来页/回桌补投、过期不补）')
{
	// 单元：字数、上限、过期、同桌每日一张
	{
		const root = mkdtempSync(join(tmpdir(), 'rws130-notes-unit-'))
		try {
			const paths = makeHome(root)
			const tooLong = (() => { try { leaveDeskNote(paths, { sessionId: 's0', content: '字'.repeat(MAX_SIDE_NOTE_CHARS + 1), day: '2026-12-20', now: NOW }); return '' } catch (e) { return e.message } })()
			check('侧桌留言超过 300 字被拒', tooLong.includes('最多 300 字'), tooLong)
			for (let i = 1; i <= 8; i++) leaveDeskNote(paths, { sessionId: `s${i}`, title: `桌${i}`, content: `留言 ${i}`, day: '2026-12-20', now: NOW + i })
			const dup = (() => { try { leaveDeskNote(paths, { sessionId: 's1', content: '再来一条', day: '2026-12-20', now: NOW + 10 }); return '' } catch (e) { return e.message } })()
			check('同一张侧桌同一天只能留一张', dup.includes('最多一张'), dup)
			const ninth = (() => { try { leaveDeskNote(paths, { sessionId: 's9', content: '第九张', day: '2026-12-20', now: NOW + 11 }); return '' } catch (e) { return e.message } })()
			check('一天最多收 8 张（防止拖累主桌上下文）', ninth.includes('最多 8 张'), ninth)
			const taken = takeDeskNotes(paths, '2026-12-20', NOW + 20)
			check('主桌领取当天 8 张并清空待领取项', taken.length === 8 && taken[0].content.startsWith('留言 1') && JSON.parse(readFileSync(paths.sideNotes, 'utf8')).items.length === 0)
			const again = (() => { try { leaveDeskNote(paths, { sessionId: 's1', content: '领取后再留', day: '2026-12-20', now: NOW + 30 }); return '' } catch (e) { return e.message } })()
			check('领取之后同一张桌当天仍不能再留', again.includes('最多一张'), again)
		} catch (e) {
			check('单元测试异常：' + String(e?.message ?? e), false)
		} finally {
			rmSync(root, { recursive: true, force: true })
		}
	}
	// 过期不补
	{
		const root = mkdtempSync(join(tmpdir(), 'rws130-notes-expire-'))
		try {
			const paths = makeHome(root)
			leaveDeskNote(paths, { sessionId: 's1', content: '昨天的话', day: '2026-12-20', now: NOW })
			const nextDayTaken = takeDeskNotes(paths, '2026-12-21', NEXT_DAY)
			check('只补当天：第二天领取前一天未取的留言返回空并清掉', nextDayTaken.length === 0)
		} finally {
			rmSync(root, { recursive: true, force: true })
		}
	}
	// 工具 + hooks：第一次醒来并进醒来页；之后回主桌单独一张；侧桌不抢
	{
		const root = mkdtempSync(join(tmpdir(), 'rws130-notes-hooks-'))
		const realNow = Date.now
		try {
			const paths = makeHome(root)
			setMainDesk(paths, 'desk-main', '主桌')
			const audit = createAudit(paths, { timeZone: TZ })
			const logger = { info() {}, warn() {} }
			const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
			const handlers = new Map()
			const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
			const getTerms = () => loadTerms(paths)
			const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
			const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
			frontDesk.setNotifier(notifier)
			const guard = createDiaryGuard({ paths, config, audit, logger, notifier })
			const tools = createTools({ paths, config, audit, logger, rofm: {}, guard, notifier, compactor: {}, frontDesk })
			installHooks({ ctx, paths, config, audit, logger, guard, notifier, compactor: undefined, frontDesk })
			const step = async (agent) => {
				let n = 0
				const next = async () => ({ kind: 'enter', messages: [{ id: `u-${(n += 1)}`, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '早' }] }] })
				return handlers.get('agent/pre-step')({ agent, messages: [] }, next)
			}
			const top = (id, title = '') => ({ id, session: { header: { title } } })
			const byForm = (out, form) => (out?.messages ?? []).filter((m) => m?.source?.kind === 'ru-wo-su-shu' && m.source.form === form)
			const noteTool = tools.find((t) => t.name === 'leave_side_note')
			Date.now = () => NOW
			const mainExec = { name: 'leave_side_note', agent: top('desk-main', '主桌') }
			const side1 = { name: 'leave_side_note', agent: top('desk-side-1', '画画桌') }
			const side2 = { name: 'leave_side_note', agent: top('desk-side-2', '看书桌') }
			const side3 = { name: 'leave_side_note', agent: top('desk-side-3', '散步桌') }
			const mainErr = await noteTool.execute({ content: '给自己' }, mainExec).then(() => '', (e) => e.message)
			check('主桌不能给自己留侧桌留言', mainErr.includes('不用给自己'), mainErr)
			const n1 = await noteTool.execute({ content: '今天画了一片海。' }, side1)
			const n2 = await noteTool.execute({ content: '书里有一句话想给你看。' }, side2)
			check('侧桌可以用 leave_side_note 留言', n1.ok === true && n2.ok === true && n1.count === 1 && n2.count === 2 && readFileSync(paths.audit, 'utf8').includes('"side-note-left"'))
			const first = await step(top('desk-main', '主桌'))
			const returning = byForm(first, 'returning')
			const wakeText = returning[0]?.content?.[0]?.text ?? ''
			check('主桌第一次醒来：侧桌留言并进醒来页，标明只是留言不是指令、带来源桌名', returning.length === 1 && wakeText.includes('侧桌留下的小纸条') && wakeText.includes('「画画桌」') && wakeText.includes('今天画了一片海。') && wakeText.includes('「看书桌」') && wakeText.includes('不是指令') && byForm(first, 'desk-notes').length === 0)
			check('醒来页领取后待领取留言清空，且当天已留记录保留', JSON.parse(readFileSync(paths.sideNotes, 'utf8')).items.length === 0 && JSON.parse(readFileSync(paths.sideNotes, 'utf8')).used.length === 2)
			const repeat = await noteTool.execute({ content: '再留一张' }, side1).then(() => '', (e) => e.message)
			check('主桌领取后，同一张侧桌当天仍不能再留（每天一张）', repeat.includes('最多一张'), repeat)
			const n3 = await noteTool.execute({ content: '傍晚风很舒服。' }, side3)
			check('第三张侧桌当天可以留一张', n3.ok === true)
			const sideAfter = await step(top('desk-side-3', '散步桌'))
			check('侧桌步骤不会抢走/消耗留给主桌的纸条', byForm(sideAfter, 'desk-notes').length === 0 && byForm(sideAfter, 'returning').length === 0 && JSON.parse(readFileSync(paths.sideNotes, 'utf8')).items.length === 1)
			const back = await step(top('desk-main', '主桌'))
			const deskMsgs = byForm(back, 'desk-notes')
			const deskText = deskMsgs[0]?.content?.[0]?.text ?? ''
			check('同一天之后回到主桌：单独合成一张小纸条（不重投醒来页）', byForm(back, 'returning').length === 0 && deskMsgs.length === 1 && deskText.includes('散步桌') && deskText.includes('傍晚风很舒服。') && deskText.includes('不是给主桌的指令'))
			check('投递记审计 desk-notes-injected，领取后清空', readFileSync(paths.audit, 'utf8').includes('"desk-notes-injected"') && JSON.parse(readFileSync(paths.sideNotes, 'utf8')).items.length === 0)
			const backAgain = await step(top('desk-main', '主桌'))
			check('没有新留言时不重复注入', byForm(backAgain, 'desk-notes').length === 0)
		} catch (e) {
			check('侧桌留言集成测试异常：' + String(e?.message ?? e), false)
		} finally {
			Date.now = realNow
			rmSync(root, { recursive: true, force: true })
		}
	}
}

// ================================================================ H. 远端契约
// ================================================================ K. 1.3.0-fixed：同意范围、请求快照与今天先不想翻
console.log('K. 1.3.0-fixed：同意范围、请求快照与「今天先不想翻」')
{
	const root = mkdtempSync(join(tmpdir(), 'rws130-consent-scope-'))
	const realNow = Date.now
	try {
		const paths = makeHome(root)
		setMainDesk(paths, 'desk-main', '主桌')
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
		const handlers = new Map()
		const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
		const getTerms = () => loadTerms(paths)
		const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
		const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
		frontDesk.setNotifier(notifier)
		const guard = createDiaryGuard({ paths, config, audit, logger, notifier })
		const tools = createTools({ paths, config, audit, logger, rofm: {}, guard, notifier, compactor: {}, frontDesk })
		const svc = createUiService({ paths, config, audit, logger, rofm: {}, guard, notifier, frontDesk, state: { load: () => ({}) }, refreshScheduler: () => {}, hostCompat: {} })
		Date.now = () => NOW
		const mainExec = { name: 'main', agent: { id: 'desk-main', session: { header: { title: '主桌' } } } }
		const writeSeg = tools.find((t) => t.name === 'write_memory_segment')
		const restTool = tools.find((t) => t.name === 'set_memory_rest')
		const agreeTool = tools.find((t) => t.name === 'agree_memory_rest_open')
		const recallTool = tools.find((t) => t.name === 'recall')

		const s1 = await writeSeg.execute({ content: '同意范围测试一：先被标不想提起。', keywords: ['范围一'], date: '2026-11-30' }, mainExec)
		await restTool.execute({ id: s1.id, rest: true }, mainExec)
		const req1 = svc.requestMemoryRestOpen({})
		check('请求翻开只给“请求时已经在”的编号快照，界面仍不知道编号', req1.ok === true && svc.memoryRest().requested === true && svc.memoryRest().unlocked === false && JSON.stringify(svc.memoryRest()).includes('"items":[]'))
		// 请求发出之后又写一条并标成不想提起：旧请求的同意窗口不能自动带上它。
		const s2 = await writeSeg.execute({ content: '同意范围测试二：请求发出以后才标不想提起。', keywords: ['范围二'], date: '2026-12-01' }, mainExec)
		await restTool.execute({ id: s2.id, rest: true }, mainExec)
		const agreed1 = await agreeTool.execute({ reason: '只同意当时请求看到的那一条' }, mainExec)
		check('同意只覆盖请求快照里的编号：后来才标的不会跟着露出来', agreed1.ok === true && agreed1.approved === true && agreed1.count === 1 && agreed1.ids.length === 1 && agreed1.ids[0] === s1.id)
		const view1 = svc.memoryRest()
		check('记忆段窗口只返回被同意的 s1，s2 仍折着', view1.unlocked === true && view1.count === 2 && view1.items.length === 1 && view1.items[0].id === s1.id)
		let readNewErr = ''
		try { svc.read({ rel: s2.path }) } catch (e) { readNewErr = e.message }
		check('旧窗口下直接 read 新标的那段仍被拒并记审计', readNewErr.includes('不想提起') && readFileSync(paths.audit, 'utf8').includes('memory-rest-access-denied'))

		// 30 分钟窗口自然过期（时间推进超过窗口）自动重新折起，不需要人操作。
		Date.now = () => NOW + 31 * 60 * 1000
		const expired = svc.memoryRest()
		check('30 分钟过后同意窗口自动过期并重新折起（不再显示“等它同意”）', expired.unlocked === false && expired.items.length === 0 && expired.requested === false)

		const req2 = svc.requestMemoryRestOpen({})
		check('过期后可以重新问一次', req2.ok === true && svc.memoryRest().requested === true)
		const declined = await agreeTool.execute({ approve: false, reason: '今天先不想翻' }, mainExec)
		check('approve=false = 今天先不想翻：请求撤回、当天不再问', declined.ok === true && declined.approved === false && declined.declined === true && svc.memoryRest().declinedToday === true && svc.memoryRest().requested === false)
		let againErr = ''
		try { svc.requestMemoryRestOpen({}) } catch (e) { againErr = e.message }
		check('说“今天先不想翻”后，同一天再请求被温和拒绝', againErr.includes('今天先不想翻开'))
		let agreeAgainErr = ''
		try { await agreeTool.execute({ reason: '没有请求也同意' }, mainExec) } catch (e) { agreeAgainErr = e.message }
		check('没有待回应的请求时 agree_memory_rest_open 不生效', agreeAgainErr.includes('没有正在等你回应的「翻开」请求'))

		// 第二天：拒绝只在当天有效；可以只同意其中一条（ids 子集）。
		Date.now = () => NOW + 25 * 60 * 60 * 1000
		const req3 = svc.requestMemoryRestOpen({})
		check('第二天拒绝失效，可以再次请求翻开', req3.ok === true && svc.memoryRest().declinedToday === false)
		const agreed2 = await agreeTool.execute({ reason: '只同意第二条', ids: [s2.id] }, mainExec)
		check('可以只同意请求快照里的某几条（ids 子集）', agreed2.ok === true && agreed2.count === 1 && agreed2.ids[0] === s2.id)
		const view2 = svc.memoryRest()
		check('部分同意后只显示 s2；未同意的那条没有跟着漏出来', view2.unlocked === true && view2.items.length === 1 && view2.items[0].id === s2.id)
		let readOtherErr = ''
		try { svc.read({ rel: s1.path }) } catch (e) { readOtherErr = e.message }
		check('已被同意的 s2 可读；没被同意的 s1 仍被 read 拒绝', readOtherErr.includes('不想提起') && view2.items[0].id === s2.id)

		// 主动翻：只给日期（没有关键词）也能翻到被同意的记忆段；日记与钥匙扣也是可主动调的。
		const dateRecall = await recallTool.execute({ query: '2026-12-01', depth: 'index', includeRest: true }, mainExec)
		check('主动翻：只给日期也能 recall 到记忆段', dateRecall.segments.some((seg) => seg.id === s2.id))
		check('recall 的排序数字叫匹配度 match（不再叫 score）', typeof dateRecall.segments[0]?.match === 'number' && dateRecall.segments.every((seg) => !('score' in seg)))
		const diaryTool = tools.find((t) => t.name === 'diary_review')
		const diary = await diaryTool.execute({ kind: 'shared' }, mainExec)
		check('主动翻：diary_review 可按周翻日记（返回七天）', Array.isArray(diary.days) && diary.days.length === 7)
		const keyTool = tools.find((t) => t.name === 'keyring_list')
		const keys = await keyTool.execute({}, mainExec)
		check('主动翻：keyring_list 可查看钥匙扣', Boolean(keys.counts) && Array.isArray(keys.entries))

		// 回头补写旧日子的日记、记忆段：不假装当时写；在 档案楼/补记.md 记下「什么时候补了什么」。
		const writeDiary = tools.find((t) => t.name === 'write_diary')
		const oldShared = await writeDiary.execute({ kind: 'shared', date: '2026-12-19', content: '后来补上的一句。' }, mainExec)
		const oldPrivate = await writeDiary.execute({ kind: 'private', date: '2026-12-18', content: '补写的私语。' }, mainExec)
		check('回头补写共同 / 私人日记：写成旧日期并标记 backfilled', oldShared.backfilled === true && oldPrivate.backfilled === true && readFileSync(paths.sharedDiary('2026-12-19'), 'utf8').includes('后来补上的一句。') && readFileSync(paths.privateDiary('2026-12-18'), 'utf8').includes('补写的私语。'))
		const backfillFile = join(root, '档案楼', '补记.md')
		let backfillText = readFileSync(backfillFile, 'utf8')
		check('补记记下共同 / 私人日记：什么时候补了什么', backfillText.includes('补写了共同日记 2026-12-19 的「智能体」段：后来补上的一句。') && backfillText.includes('补写了私人日记 2026-12-18：补写的私语。'))
		check('回头补写记忆段也进补记：带实际写入时间、编号、所记日期与内容', backfillText.includes('补写了记忆段 20261130-01（所记日期 2026-11-30）：同意范围测试一') && backfillText.includes('补写了记忆段 20261201-01（所记日期 2026-12-01）：同意范围测试二'))
		const sameDay = await writeDiary.execute({ kind: 'shared', date: '2026-12-21', content: '今天当场写的一句。' }, mainExec)
		backfillText = readFileSync(backfillFile, 'utf8')
		check('当天写的日记不算补记，不会无端多一行', sameDay.backfilled === false && !backfillText.includes('今天当场写的一句。'))
	} catch (e) {
		check('同意范围测试异常：' + String(e?.message ?? e), false)
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
	}
}

// ================================================================ L. 1.4.0：公共区域
console.log('L. 1.4.0：公共区域（最多三间、自由增改、不登记、整屋带走、删房双方同意）')
{
	const root = mkdtempSync(join(tmpdir(), 'rws140-public-unit-'))
	try {
		const paths = makeHome(root)
		const auditBefore = existsSync(paths.audit) ? readFileSync(paths.audit, 'utf8') : ''

		const room = createPublicRoom(paths, { name: '餐桌', description: '一起吃饭的地方' })
		check(
			'新开一间房 = 新文件夹（门牌）+ 一段描述',
			room.name === '餐桌' && room.description === '一起吃饭的地方' && existsSync(join(paths.publicAreaDir, '餐桌')) && statSync(join(paths.publicAreaDir, '餐桌')).isDirectory(),
		)
		const meta = JSON.parse(readFileSync(join(paths.publicAreaDir, '餐桌', '.门牌.json'), 'utf8'))
		check(
			'门牌只留描述与待回应状态，不记创建时间 / 作者',
			meta.description === '一起吃饭的地方' && meta.deleteRequest === null && !['createdAt', 'updatedAt', 'by', 'at'].some((key) => Object.hasOwn(meta, key)),
		)
		createPublicRoom(paths, { name: '留言墙', description: '' })
		let dup = ''
		try {
			createPublicRoom(paths, { name: '餐桌' })
		} catch (e) {
			dup = e.message
		}
		check('同名门牌被拒', dup.includes('已经有一间'))
		createPublicRoom(paths, { name: '书架' })
		let err4 = ''
		try {
			createPublicRoom(paths, { name: '第四间' })
		} catch (e) {
			err4 = e.message
		}
		check('最多三间：第四间被拒，而且没有建出文件夹', err4.includes('最多三间') && !existsSync(join(paths.publicAreaDir, '第四间')), err4)
		let badName = ''
		try {
			createPublicRoom(paths, { name: 'a/b' })
		} catch (e) {
			badName = e.message
		}
		check('门牌名不能带路径分隔符', badName.includes('不能带'))
		let tooLong = ''
		try {
			createPublicRoom(paths, { name: '字'.repeat(25) })
		} catch (e) {
			tooLong = e.message
		}
		check('门牌名有长度上限（24 字）', tooLong.includes('最多 24 个字'), tooLong)

		putRoomFile(paths, { room: '餐桌', name: '周五的汤.md', content: '番茄牛腩' })
		const pngB64 = Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wlr8S0AAAAASUVORK5CYII=',
			'base64',
		).toString('base64')
		putRoomFile(paths, { room: '餐桌', name: '小画.png', content: pngB64, encoding: 'base64' })
		const listed = getPublicRoom(paths, '餐桌')
		check(
			'文件、图片都能放进房间，列表按 kind 区分',
			listed.items.length === 2 && listed.items.some((i) => i.rel === '周五的汤.md' && i.kind === 'file') && listed.items.some((i) => i.rel === '小画.png' && i.kind === 'image'),
		)
		const imgRead = readRoomFile(paths, { room: '餐桌', rel: '小画.png' })
		const txtRead = readRoomFile(paths, { room: '餐桌', rel: '周五的汤.md' })
		check('读文件 / 图片：文本给正文，图片给 dataUrl', txtRead.content === '番茄牛腩' && imgRead.binary === true && String(imgRead.dataUrl ?? '').startsWith('data:image/png;base64,'))
		putRoomFile(paths, { room: '餐桌', name: '周五的汤.md', content: '改过了，加萝卜' })
		check('自由修改：同名覆盖就是改', readRoomFile(paths, { room: '餐桌', rel: '周五的汤.md' }).content === '改过了，加萝卜')
		deleteRoomFile(paths, { room: '餐桌', rel: '周五的汤.md' })
		check('自由删单件东西（不用同意）', !existsSync(join(paths.publicAreaDir, '餐桌', '周五的汤.md')))

		const renamed = updatePublicRoom(paths, { room: '餐桌', name: '饭桌', description: '还是一起吃饭的地方' })
		check(
			'改门牌 = 文件夹改名；描述和里面的东西一起跟着走',
			renamed.name === '饭桌' && !existsSync(join(paths.publicAreaDir, '餐桌')) && existsSync(join(paths.publicAreaDir, '饭桌')) && getPublicRoom(paths, '饭桌').description === '还是一起吃饭的地方' && getPublicRoom(paths, '饭桌').items.some((i) => i.rel === '小画.png'),
		)

		const reqA = requestRoomDelete(paths, { room: '饭桌', by: 'admin', reason: '先试试' })
		let selfDecide = ''
		try {
			decideRoomDelete(paths, { room: '饭桌', by: 'admin', approve: true })
		} catch (e) {
			selfDecide = e.message
		}
		check('申请删房：房间还留着；自己不能同意自己发起的那一份', reqA.requested === true && existsSync(join(paths.publicAreaDir, '饭桌')) && selfDecide.includes('等对方同意'), selfDecide)
		const doneA = decideRoomDelete(paths, { room: '饭桌', by: 'agent', approve: true })
		check('另一方同意后：整间房和里面的东西一起删掉', doneA.deleted === true && !existsSync(join(paths.publicAreaDir, '饭桌')))

		requestRoomDelete(paths, { room: '留言墙', by: 'agent' })
		const rejected = decideRoomDelete(paths, { room: '留言墙', by: 'admin', approve: false })
		check('另一方不同意：清掉申请，房间还在', rejected.declined === true && rejected.deleted === false && existsSync(join(paths.publicAreaDir, '留言墙')) && getPublicRoom(paths, '留言墙').deleteRequest === null)
		requestRoomDelete(paths, { room: '留言墙', by: 'agent' })
		const cancelled = cancelRoomDelete(paths, { room: '留言墙', by: 'agent' })
		check('发起方可以撤回删房申请', cancelled.cancelled === true && getPublicRoom(paths, '留言墙').deleteRequest === null)
		const fourthAfter = createPublicRoom(paths, { name: '第四间' })
		check('删掉一间后又能再开（上限仍是三间）', fourthAfter.name === '第四间')

		const auditAfter = existsSync(paths.audit) ? readFileSync(paths.audit, 'utf8') : ''
		check('模块层：开、改、放、读、删、申请 / 同意 / 拒绝删房都不写记事簿', auditAfter === auditBefore)
		const usage = storageUsage(paths)
		check('总览目录占用把公共区域单列出来', usage.dirs.some((d) => d.id === 'public' && d.files > 0))
		const homeNow = inspectHome(paths)
		check('公共区域算进「这个家已有东西」，不在档案楼里', homeNow.publicArea > 0 && homeNow.pristine === false && !existsSync(join(paths.building, '公共区域')) && existsSync(paths.publicAreaDir))
	} catch (e) {
		check('公共区域单元测试异常：' + String(e?.message ?? e), false)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

{
	const root = mkdtempSync(join(tmpdir(), 'rws140-public-flow-'))
	const destRoot = mkdtempSync(join(tmpdir(), 'rws140-public-dest-'))
	const realNow = Date.now
	try {
		const paths = makeHome(root)
		const config = { ...DEFAULT_CONFIG, timeZone: TZ }
		const audit = createAudit(paths, { timeZone: TZ })
		const logger = { info() {}, warn() {} }
		const handlers = new Map()
		const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
		const getTerms = () => loadTerms(paths)
		const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
		const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
		frontDesk.setNotifier(notifier)
		const guard = createDiaryGuard({ paths, config, audit, logger, notifier })
		const tools = createTools({ paths, config, audit, logger, rofm: {}, guard, notifier, compactor: {}, frontDesk })
		const svc = createUiService({ paths, config, audit, logger, rofm: {}, guard, notifier, frontDesk, state: { load: () => ({}) }, refreshScheduler: () => {}, hostCompat: {} })
		Date.now = () => NOW
		const executor = { name: 'public-area-test', agent: { id: 'desk-public', session: { header: { title: '公共区域测试桌' } } } }
		const auditBefore = existsSync(paths.audit) ? readFileSync(paths.audit, 'utf8') : ''
		const wantTools = ['list_public_rooms', 'write_public_room', 'put_public_file', 'read_public_file', 'delete_public_file', 'request_delete_public_room', 'agree_public_room_delete', 'cancel_delete_public_room']
		check('公共区域的 8 个工具都在（全插件 48 个）', wantTools.every((name) => tools.some((t) => t.name === name)) && tools.length === 48)

		const writeRoom = tools.find((t) => t.name === 'write_public_room')
		const created = await writeRoom.execute({ name: '客厅', description: '一起待着的地方' }, executor)
		check('工具 write_public_room：不传 room = 新开一间（门牌 + 描述）', created.created === true && created.room.name === '客厅' && created.room.description === '一起待着的地方' && existsSync(join(paths.publicAreaDir, '客厅')))
		const adminRoom = svc.createPublicRoom({ name: '厨房', description: '管理员开的一间' })
		check('管理员界面也能开房（createPublicRoom）', adminRoom.name === '厨房' && svc.publicArea().rooms.length === 2)
		const putTool = tools.find((t) => t.name === 'put_public_file')
		const putRes = await putTool.execute({ room: '客厅', name: '便条.txt', content: '给管理员的一句话' }, executor)
		check('工具 put_public_file：往房里放文件', putRes.ok === true && existsSync(join(paths.publicAreaDir, '客厅', '便条.txt')))
		const svcPut = svc.putPublicFile({ room: '厨房', name: '菜谱.md', content: '# 菜谱' })
		check('管理员界面也能往房里放东西（putPublicFile）', svcPut.bytes > 0 && svc.publicArea().rooms.find((r) => r.name === '厨房').items.length === 1)
		const listTool = tools.find((t) => t.name === 'list_public_rooms')
		const listRes = await listTool.execute({}, executor)
		check('工具 list_public_rooms 列出两间房与各自的东西', listRes.rooms.length === 2 && listRes.rooms.some((r) => r.name === '客厅' && r.items[0]?.rel === '便条.txt') && listRes.rooms.some((r) => r.name === '厨房' && r.items[0]?.rel === '菜谱.md'))
		const readTool = tools.find((t) => t.name === 'read_public_file')
		const readRes = await readTool.execute({ room: '客厅', rel: '便条.txt' }, executor)
		check('工具 read_public_file 读得到正文', readRes.content === '给管理员的一句话')
		const delTool = tools.find((t) => t.name === 'delete_public_file')
		const delRes = await delTool.execute({ room: '客厅', rel: '便条.txt' }, executor)
		check('工具 delete_public_file 自由删单件', delRes.ok === true && !existsSync(join(paths.publicAreaDir, '客厅', '便条.txt')))

		const adminReq = svc.requestPublicRoomDelete({ room: '厨房', reason: '管理员先想删' })
		const pendingText = readFileSync(paths.pending, 'utf8')
		check(
			'管理员发起删房：只记待同意，房间还在，小纸条进队列',
			adminReq.requested === true && adminReq.already === false && existsSync(join(paths.publicAreaDir, '厨房')) && svc.publicArea().rooms.find((r) => r.name === '厨房').deleteRequest?.by === 'admin' && pendingText.includes('公共区域') && pendingText.includes('厨房'),
		)
		check('删房小纸条带 silent 标记（不写记事簿）', pendingText.includes('"silent":true'))

		const agreeTool = tools.find((t) => t.name === 'agree_public_room_delete')
		const agreed = await agreeTool.execute({ room: '厨房', approve: true }, executor)
		check('智能体用 agree_public_room_delete 同意后，房间被删掉', agreed.deleted === true && !existsSync(join(paths.publicAreaDir, '厨房')))

		const reqTool = tools.find((t) => t.name === 'request_delete_public_room')
		await reqTool.execute({ room: '客厅', reason: '想换一间' }, executor)
		check('智能体发起删房，管理员界面看到待同意（by=agent）', svc.publicArea().rooms.find((r) => r.name === '客厅')?.deleteRequest?.by === 'agent')
		let agentSelf = ''
		try {
			await agreeTool.execute({ room: '客厅', approve: true }, executor)
		} catch (e) {
			agentSelf = e.message
		}
		check('智能体不能同意自己发起的删房（要管理员点头）', agentSelf.includes('等对方同意'), agentSelf)
		const adminDone = svc.decidePublicRoomDelete({ room: '客厅', approve: true })
		check('管理员同意 → 整间房删掉', adminDone.deleted === true && !existsSync(join(paths.publicAreaDir, '客厅')))

		const createdBalcony = await writeRoom.execute({ name: '阳台', description: '晒太阳的地方' }, executor)
		check('工具 write_public_room：删掉旧房后可以新开一间', createdBalcony.created === true && createdBalcony.room.name === '阳台')
		const renamedBalcony = await writeRoom.execute({ room: '阳台', name: '露台', description: '晒太阳的地方' }, executor)
		check('工具也能给现有房间改门牌 / 描述（name 改成了新门牌）', renamedBalcony.created === false && renamedBalcony.room.name === '露台')
		await reqTool.execute({ room: '露台' }, executor)
		const cancelTool = tools.find((t) => t.name === 'cancel_delete_public_room')
		const cancelled = await cancelTool.execute({ room: '露台' }, executor)
		check('工具 cancel_delete_public_room 撤回申请，房间还在', cancelled.cancelled === true && existsSync(join(paths.publicAreaDir, '露台')))
		svc.requestPublicRoomDelete({ room: '露台' })
		const declined = await agreeTool.execute({ room: '露台', approve: false }, executor)
		check('智能体不同意：申请清掉、房间留着', declined.declined === true && existsSync(join(paths.publicAreaDir, '露台')) && svc.publicArea().rooms.find((r) => r.name === '露台').deleteRequest === null)

		svc.putPublicFile({ room: '露台', name: '晒到的太阳.md', content: '今天有太阳。' })
		const movingView = svc.moving()
		check('搬家页 home.publicArea 有计数', Number(movingView.home.publicArea) > 0)
		const auditAfter = existsSync(paths.audit) ? readFileSync(paths.audit, 'utf8') : ''
		check('工具 + 界面：整个公共区域流程都不写记事簿（含删房同意 / 拒绝）', auditAfter === auditBefore)

		// 0.3.0：行李包只带「人」，公共区域 / 0 级宪法 / 其余运行态留旧屋；整屋包仍带屋。
		mkdirSync(paths.constitutionMirrorDir, { recursive: true })
		writeFileSync(paths.constitutionMirror, '# 0 级宪法（测试）\n', 'utf8')
		const checkoutInfo = createHousePackage({ paths, kind: 'checkout', now: NOW })
		const checkoutPkg = readHousePackage(readFileSync(checkoutInfo.file))
		const checkoutManifest = checkoutPkg.manifest
		const checkoutPaths = checkoutManifest.files.map((f) => f.path)
		check(
			'0.3.0 退房包只带人：带人格历史/档案楼/三间空间，不带公共区域与 0 级宪法',
			checkoutManifest.checkoutPolicy === 2 &&
				checkoutManifest.includesPrivateSpaces === true &&
				checkoutManifest.includesPublicArea === false &&
				JSON.stringify(checkoutManifest.selection) === JSON.stringify({ audit: 'leave', backups: 'leave' }) &&
				checkoutManifest.includesAudit === false &&
				checkoutManifest.includesBackups === false &&
				!checkoutPaths.some((p) => p.startsWith('公共区域/') || p.startsWith('0级宪法/')) &&
				checkoutPaths.some((p) => p.startsWith('人格/历史/')) &&
				checkoutPaths.some((p) => p.startsWith('档案楼/')),
			JSON.stringify(checkoutManifest.selection),
		)
		const moveInfo = createHousePackage({ paths, kind: 'move', now: NOW + 1000 })
		const movePkg = readHousePackage(readFileSync(moveInfo.file))
		const movePaths = movePkg.manifest.files.map((f) => f.path)
		check(
			'整屋快照仍带走公共区域与 0 级宪法（屋也走）',
			movePkg.manifest.includesPublicArea === true && movePaths.includes('公共区域/露台/晒到的太阳.md') && movePaths.includes('0级宪法/AGENTS.md'),
		)

		const destPaths = createPaths(destRoot)
		await checkinHousePackage({ paths: destPaths, buffer: readFileSync(checkoutInfo.file), replace: false })
		check(
			'新退房包入住空家：人到了，屋没跟来（不产生公共区域 / 0 级宪法）',
			existsSync(destPaths.persona('identity')) &&
				!existsSync(join(destRoot, '公共区域')) &&
				!existsSync(join(destRoot, '0级宪法')),
		)
		// 新退房包覆盖入住：不误清新家已有的公共区域 / 0 级宪法。
		createPublicRoom(destPaths, { name: '茶室', description: '新家本来就有的' })
		mkdirSync(destPaths.constitutionMirrorDir, { recursive: true })
		writeFileSync(destPaths.constitutionMirror, '# 新家已有宪法\n', 'utf8')
		await checkinHousePackage({ paths: destPaths, buffer: readFileSync(checkoutInfo.file), replace: true })
		check(
			'新退房包覆盖入住，不清目标已有的公共区域与 0 级宪法',
			existsSync(join(destRoot, '公共区域', '茶室')) && readFileSync(destPaths.constitutionMirror, 'utf8') === '# 新家已有宪法\n',
		)
	} catch (e) {
		check('公共区域工具 / 界面 / 打包测试异常：' + String(e?.message ?? e), false)
	} finally {
		Date.now = realNow
		rmSync(root, { recursive: true, force: true })
		rmSync(destRoot, { recursive: true, force: true })
	}
}


// ================================================================ M. 1.5.0：换桌唤醒、每日 1 次、自己新开桌、两桌知会
console.log('M. 1.5.0：换桌唤醒、每天 1 次、自己新开桌、每次知会旧新两张桌')
{
	const roots = []
	const logger = { info() {}, warn() {} }

	function fdMessageText(message) {
		return (message?.content ?? [])
			.filter((b) => b?.type === 'text')
			.map((b) => b.text)
			.join('\n')
	}

	function makeFdWorld({ sessionController = true } = {}) {
		const root = mkdtempSync(join(tmpdir(), 'rws150-fd-'))
		roots.push(root)
		const paths = createPaths(root)
		mkdirSync(paths.auditDir, { recursive: true })
		const audit = createAudit(paths, { timeZone: TZ })
		const config = { ...DEFAULT_CONFIG, timeZone: TZ }
		const clock = { t: Date.parse('2026-12-21T02:00:00.000Z') } // 2026-12-21 10:00 Asia/Shanghai
		const agents = new Map()
		const meta = new Map()
		const workspace = { id: 'ws-1', path: root, title: 'test', sessionIds: [] }
		const created = []
		const renames = []
		const resolved = []
		let seq = 0
		const agentsSvc = { get: (id) => agents.get(id), list: () => [...agents.values()] }
		const sq = {
			async listSessions() {
				return [...meta.values()].map((m) => ({ header: { ...m.header }, live: agents.has(m.header.id), persisted: true }))
			},
			async readTitleSnapshots(ids) {
				return ids.map((id) => {
					const m = meta.get(id)
					if (!m?.title) return { sessionId: id, status: 'fulfilled', value: { session: m?.header ?? { id }, title: undefined } }
					return { sessionId: id, status: 'fulfilled', value: { session: m.header, title: { title: m.title, updatedAt: m.titleAt ?? clock.t, eventSeq: 1, messageSeqs: [], source: { kind: 'user' } } } }
				})
			},
			async readTitle(id) {
				const m = meta.get(id)
				return m?.title ? { title: m.title, updatedAt: m.titleAt ?? clock.t } : undefined
			},
			async readSurface(id) {
				return { events: [] }
			},
			async readSession(id) {
				return { session: meta.get(id)?.header ?? { id }, events: [] }
			},
			getListMetadata: () => ({ blank: false, lastPromptAt: null }),
		}
		const sessionControllerSvc = {
			async create(request) {
				created.push(request)
				seq += 1
				const id = `session-new-${seq}`
				const header = { id, version: 4, createdAt: clock.t, isSeeded: false, delegationDepth: 0, cwd: root, agentPreset: request.agentPreset }
				meta.set(id, { header, title: id, titleAt: clock.t })
				workspace.sessionIds.push(id)
				ensureAgent(id)
				return { sessionId: id, ...(request.agentPreset ? { agentPreset: request.agentPreset } : {}) }
			},
			async rename(request) {
				renames.push(request)
				const m = meta.get(request.sessionId)
				if (m) m.title = request.title
				return { title: request.title, seq: 1 }
			},
			async resolveAgent(sessionId) {
				resolved.push(sessionId)
				if (agents.has(sessionId)) return { agent: agents.get(sessionId) }
				if (meta.has(sessionId)) return { agent: ensureAgent(sessionId) }
				return { error: { message: `session "${sessionId}" not found` } }
			},
		}
		const workspaceRegistrySvc = { list: () => [workspace], get: (id) => (id === workspace.id ? workspace : undefined), async archiveSession() {} }
		const ctx = {
			get(name) {
				if (name === 'agents') return agentsSvc
				if (name === 'sessionQuery') return sq
				if (name === 'sessionController' && sessionController) return sessionControllerSvc
				if (name === 'workspaceRegistry' && sessionController) return workspaceRegistrySvc
				return undefined
			},
		}
		const getTerms = () => ({ agent: '智能体', admin: '管理员' })
		const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms, now: () => clock.t })
		const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
		frontDesk.setNotifier(notifier)

		function ensureAgent(id) {
			if (agents.has(id)) return agents.get(id)
			const m = meta.get(id)
			if (!m) throw new Error(`unknown desk ${id}`)
			const agent = {
				id,
				status: 'idle',
				injected: [],
				followed: [],
				steered: [],
				session: { id, header: m.header, surface: { nodes: [] } },
				inject(message) {
					this.injected.push(message)
				},
				followup(message) {
					this.followed.push(message)
				},
				steer(message) {
					this.steered.push(message)
				},
			}
			agents.set(id, agent)
			return agent
		}
		function addDesk(id, { title = id, live = true } = {}) {
			const header = { id, version: 4, createdAt: clock.t, isSeeded: false, delegationDepth: 0, cwd: root, agentPreset: 'standard' }
			meta.set(id, { header, title, titleAt: clock.t })
			workspace.sessionIds.push(id)
			if (live) ensureAgent(id)
		}
		function seedMain(id) {
			const m = meta.get(id)
			writeJsonFile(paths.frontDesk, {
				version: 1,
				current: { sessionId: id, title: m.title, shortId: id.replace(/^session-/, '').slice(0, 8), since: isoTimeStr(clock.t), by: { kind: 'agent', sessionId: id }, reason: 'test seed', requestId: null },
				request: null,
				outbox: [],
				history: [],
				updatedAt: isoTimeStr(clock.t),
			})
		}
		function clear(...ids) {
			for (const id of ids) {
				const a = agents.get(id)
				if (!a) continue
				a.injected.length = 0
				a.followed.length = 0
				a.steered.length = 0
			}
		}
		const auditLines = () =>
			existsSync(paths.audit)
				? readFileSync(paths.audit, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
				: []
		return { root, paths, config, audit, clock, agents, meta, workspace, ctx, frontDesk, notifier, created, renames, resolved, ensureAgent, addDesk, seedMain, clear, auditLines }
	}

	function isoTimeStr(ms) {
		return new Date(ms).toISOString()
	}

	try {
		// —— 1) 征询会进入旧主桌正文并唤醒它；旧主桌同意后两张桌各收一张知会、都被唤醒。
		{
			const w = makeFdWorld()
			w.addDesk('session-a', { title: '甲桌' })
			w.addDesk('session-b', { title: '乙桌' })
			w.addDesk('session-c', { title: '丙桌' })
			w.seedMain('session-a')
			const A = w.agents.get('session-a')
			const B = w.agents.get('session-b')
			const C = w.agents.get('session-c')
			w.clear('session-a', 'session-b', 'session-c')

			const req = await w.frontDesk.requestAdminChange({ sessionId: 'session-b', reason: '去乙桌聊归档' })
			check('换桌唤醒：发起征询时旧主桌空闲 → followup 唤醒（不再只 inject）', A.followed.length === 1 && A.steered.length === 0 && A.injected.length === 0)
			check('换桌唤醒：目标桌在旧主桌同意前不收到征询', B.followed.length + B.steered.length + B.injected.length === 0)
			check('换桌唤醒：征询正文带申请编号和 front-desk 形态', fdMessageText(A.followed[0]).includes(req.requestId) && A.followed[0].source?.form === 'front-desk')
			check('换桌唤醒：记事簿记下投递方式是 followup', w.auditLines().filter((x) => x.kind === 'front-desk-notice' && x.role === 'ask').at(-1)?.mode === 'followup')

			w.clear('session-a', 'session-b')
			A.status = 'running'
			const approved = await w.frontDesk.agreeRequest({ agent: A, requestId: req.requestId, approve: true })
			check('换桌唤醒：旧主桌同意后指针立即到乙桌', approved.approved === true && (await w.frontDesk.view()).current.sessionId === 'session-b')
			check('换桌唤醒：正在作答的旧桌用 steer 收「已搬走」，新桌用 followup 被叫醒', A.steered.length === 1 && A.followed.length === 0 && B.followed.length === 1 && B.injected.length === 0)
			check('换桌唤醒：旧桌 / 新桌收到的知会各说各的', fdMessageText(A.steered[0]).includes('前台桌已经搬到「乙桌」') && fdMessageText(B.followed[0]).includes('从现在起，你是前台桌'))
			check('换桌唤醒：两边都收到后 outbox 清空', readFrontDeskState(w.paths).outbox.length === 0)
			check('每日 1 次：管理员征询同意的换桌不占智能体自行换桌的次数', (await w.frontDesk.view()).agentMoves.used === 0)

			// —— 2) 智能体自己搬去已有桌：每日 1 次；旧、新两张桌都被知会并唤醒；次日恢复。
			w.clear('session-a', 'session-b', 'session-c')
			B.status = 'running'
			A.status = 'idle'
			const moved = await w.frontDesk.moveByAgent({ agent: B, sessionId: 'session-a', reason: '自己换回甲桌' })
			check('每日 1 次：智能体自己搬去已有桌立即生效，旧、新桌各收到知会', moved.ok === true && moved.createdNewDesk === false && moved.notices.old === 'injected' && moved.notices.new === 'injected' && (await w.frontDesk.view()).current.sessionId === 'session-a')
			check('每日 1 次：旧桌（作答中）steer、新桌（空闲）followup，两张都被叫醒', B.steered.length === 1 && B.followed.length === 0 && A.followed.length === 1 && A.injected.length === 0 && C.followed.length + C.steered.length + C.injected.length === 0)
			check('每日 1 次：自行换桌的知会是对两张桌说的，不是「管理员，我…」', fdMessageText(B.steered[0]).includes('这次是主桌自己发起的') && fdMessageText(A.followed[0]).includes('从现在起，你是前台桌') && !fdMessageText(B.steered[0]).startsWith('管理员，'))
			const vAfterMove = await w.frontDesk.view()
			check('每日 1 次：今天已用 1/1、剩余 0，日期为 2026-12-21', vAfterMove.agentMoves.used === 1 && vAfterMove.agentMoves.limit === 1 && vAfterMove.agentMoves.remaining === 0 && vAfterMove.agentMoves.day === '2026-12-21')
			check('每日 1 次：自行换桌后 outbox 清空', readFrontDeskState(w.paths).outbox.length === 0)

			w.clear('session-a', 'session-b', 'session-c')
			let quotaErr = ''
			try {
				await w.frontDesk.moveByAgent({ agent: A, sessionId: 'session-b', reason: '还想再换' })
			} catch (e) {
				quotaErr = String(e?.message ?? e)
			}
			check('每日 1 次：同一天第二次自己发起被拒', /每天只能由当前主桌的智能体自己发起 1 次/.test(quotaErr), quotaErr)
			check('每日 1 次：被拒时指针不动、不再发知会、记审计', (await w.frontDesk.view()).current.sessionId === 'session-a' && A.followed.length + A.steered.length + A.injected.length === 0 && B.followed.length + B.steered.length + B.injected.length === 0 && w.auditLines().some((x) => x.kind === 'front-desk-agent-move-limited' && x.sessionId === 'session-a'))

			w.clock.t += 24 * 60 * 60 * 1000
			const nextDay = await w.frontDesk.moveByAgent({ agent: A, sessionId: 'session-b', reason: '第二天再换' })
			const nextView = await w.frontDesk.view()
			check('每日 1 次：第二天额度恢复，可以再自己发起一次', nextDay.ok === true && nextView.current.sessionId === 'session-b' && nextView.agentMoves.used === 1 && nextView.agentMoves.day === '2026-12-22')

			// —— 3) 普通换桌的冷目标桌：自行换桌时先 resolveAgent 恢复目标桌，再 followup 同时唤醒两张桌。
			w.clock.t += 24 * 60 * 60 * 1000
			w.addDesk('session-d', { title: '丁桌', live: false })
			w.clear('session-a', 'session-b', 'session-c')
			const off = await w.frontDesk.moveByAgent({ agent: B, sessionId: 'session-d', reason: '去冷着的丁桌' })
			const D2 = w.agents.get('session-d')
			check('冷桌同时唤醒：自行换桌时目标桌冷着 → resolveAgent 恢复后 followup，旧桌 steer 收知会', off.ok === true && w.resolved.includes('session-d') && Boolean(D2) && B.steered.length === 1 && D2.followed.length === 1 && readFrontDeskState(w.paths).outbox.length === 0)
			check('冷桌同时唤醒：自行换桌的结果里新桌不再是 pending', off.notices.old === 'injected' && off.notices.new === 'injected')
		}

		// —— 4) 冷桌同时唤醒（普通换桌）与急救改派：只恢复新主桌，不强行复活旧主桌。
		{
			// 4a. 征询同意：目标桌冷着也要先恢复、再 followup；旧桌 steer 进下一步。
			const w = makeFdWorld()
			w.addDesk('session-a', { title: '甲桌' })
			w.addDesk('session-b', { title: '乙桌', live: false })
			w.seedMain('session-a')
			const A = w.agents.get('session-a')
			const req = await w.frontDesk.requestAdminChange({ sessionId: 'session-b', reason: '去冷着的乙桌' })
			w.clear('session-a')
			A.status = 'running'
			const approved = await w.frontDesk.agreeRequest({ agent: A, requestId: req.requestId, approve: true })
			const B = w.agents.get('session-b')
			check('冷桌同时唤醒：征询同意时目标桌冷着 → resolveAgent 恢复后 followup，旧桌 steer 同一轮收知会', approved.approved === true && w.resolved.includes('session-b') && Boolean(B) && A.steered.length === 1 && B.followed.length === 1 && fdMessageText(A.steered[0]).includes('前台桌已经搬到「乙桌」') && fdMessageText(B.followed[0]).includes('从现在起，你是前台桌'))
			check('冷桌同时唤醒：征询同意的结果里新桌不再是 pending，outbox 清空', approved.notices.old === 'injected' && approved.notices.new === 'injected' && readFrontDeskState(w.paths).outbox.length === 0)
		}
		{
			// 4b. 征询发出时旧主桌冷着：也恢复它并唤醒（管理员发起征询不需要先点开主桌）。
			const w = makeFdWorld()
			w.addDesk('session-a', { title: '甲桌', live: false })
			w.addDesk('session-b', { title: '乙桌' })
			w.seedMain('session-a')
			const req = await w.frontDesk.requestAdminChange({ sessionId: 'session-b', reason: '叫醒冷着的主桌' })
			const A = w.agents.get('session-a')
			check('冷桌同时唤醒：发起征询时旧主桌冷着 → resolveAgent 恢复后 followup 唤醒它', w.resolved.includes('session-a') && Boolean(A) && A.followed.length === 1 && fdMessageText(A.followed[0]).includes(req.requestId))
		}
		{
			// 4c. 急救改派：旧主桌冷着不强行复活；新主桌冷着则恢复并唤醒；旧桌知会留在 outbox 等它自己上线。
			const w = makeFdWorld()
			w.addDesk('session-a', { title: '甲桌', live: false })
			w.addDesk('session-b', { title: '乙桌', live: false })
			w.seedMain('session-a')
			const res = await w.frontDesk.emergencySetMainDesk({ sessionId: 'session-b', reason: '旧主桌可能已经坏了', confirm: true })
			const B = w.agents.get('session-b')
			const oldNotice = readFrontDeskState(w.paths).outbox.find((i) => i.role === 'old')
			check('急救改派：只恢复并唤醒新主桌，不强行复活冷着的旧主桌', res.ok === true && w.resolved.includes('session-b') && !w.resolved.includes('session-a') && w.agents.get('session-a') === undefined && Boolean(B) && B.followed.length === 1)
			check('急救改派：旧桌离线时知会留在 outbox（能投再投），新桌已收知会', res.notices.old === 'pending' && res.notices.new === 'injected' && Boolean(oldNotice) && oldNotice.sessionId === 'session-a' && readFrontDeskState(w.paths).outbox.length === 1)
			// 旧主桌以后自己上线：补投 followup，仍会收到「这桌不再是主桌」；不会乱掉新主桌。
			const A = w.ensureAgent('session-a')
			await w.frontDesk.onAgentCreated(A)
			check('急救改派：旧主桌以后上线时补投知会并唤醒它，新主桌不变', A.followed.length === 1 && fdMessageText(A.followed[0]).includes('不再是主桌') && (await w.frontDesk.view()).current.sessionId === 'session-b')
		}

		// —— 4) 智能体自己新开一张顶层会话，再搬过去。
		{
			const w = makeFdWorld()
			w.addDesk('session-a', { title: '甲桌' })
			w.seedMain('session-a')
			const A = w.agents.get('session-a')
			w.clear('session-a')
			A.status = 'running'

			const nd = await w.frontDesk.moveByAgent({ agent: A, newDesk: true, title: '海边的桌', reason: '想新开一张桌写东西' })
			const v = await w.frontDesk.view()
			const newId = nd.target?.sessionId
			const newAgent = w.agents.get(newId)
			check('新开桌：newDesk 新建顶层会话并立即成为前台桌', nd.ok === true && nd.createdNewDesk === true && typeof newId === 'string' && newId.startsWith('session-new-') && v.current.sessionId === newId && v.current.title === '海边的桌')
			check('新开桌：新会话放进当前桌所在工作区（workspaceId / agentPreset）', w.created.length === 1 && w.created[0].workspaceId === 'ws-1' && w.created[0].agentPreset === 'standard' && w.workspace.sessionIds.includes(newId))
			check('新开桌：新桌按 title 命名，是实时在线的顶层桌', w.renames.length === 1 && w.renames[0].title === '海边的桌' && Boolean(newAgent) && w.meta.get(newId).header.parentSession === undefined && w.meta.get(newId).header.delegationDepth === 0)
			check('新开桌：旧桌、新桌都收到自己的知会并都被唤醒', A.steered.length === 1 && newAgent.followed.length === 1 && fdMessageText(A.steered[0]).includes('前台桌已经由这桌搬到「海边的桌」') && fdMessageText(newAgent.followed[0]).includes('从现在起，你是前台桌'))
			check('新开桌：新桌知会带原桌 / 现桌与原因', fdMessageText(newAgent.followed[0]).includes('原桌：「甲桌」') && fdMessageText(newAgent.followed[0]).includes('现桌：「海边的桌」') && fdMessageText(newAgent.followed[0]).includes('想新开一张桌写东西'))
			check('新开桌：换桌簿写「新开一张桌」，并占当天 1 次额度', readFrontDeskState(w.paths).history.at(-1).event === 'agent-moved' && readFrontDeskState(w.paths).history.at(-1).createdNewDesk === true && v.agentMoves.used === 1 && v.agentMoves.remaining === 0)
			check('新开桌：新桌通知投完、outbox 清空', readFrontDeskState(w.paths).outbox.length === 0)

			w.clear('session-a', newId)
			newAgent.status = 'running'
			let againErr = ''
			try {
				await w.frontDesk.moveByAgent({ agent: newAgent, newDesk: true, title: '第二张' })
			} catch (e) {
				againErr = String(e?.message ?? e)
			}
			check('新开桌：额度用完后不再建第二张空会话', /每天只能由当前主桌的智能体自己发起 1 次/.test(againErr) && w.created.length === 1)

			// 工具层：schema 暴露 newDesk/title；target 不再必填；front_desk_status 返回今日额度。
			const tools = createTools({ paths: w.paths, config: w.config, audit: w.audit, logger, rofm: {}, guard: { markAiWrite() {} }, notifier: w.notifier, compactor: {}, frontDesk: w.frontDesk })
			const moveTool = tools.find((t) => t.name === 'move_front_desk')
			const moveProps = moveTool?.parameters?.properties ?? {}
			check('工具层：move_front_desk 暴露 newDesk / title，target 不再写在 required 里', Boolean(moveTool) && moveProps.newDesk?.type === 'boolean' && moveProps.title?.type === 'string' && !(moveTool.parameters.required ?? []).includes('target'))
			const statusTool = tools.find((t) => t.name === 'front_desk_status')
			const st = await statusTool.execute({}, { agent: newAgent })
			check('工具层：front_desk_status 返回今日自行换桌额度', st.agentMoves?.limit === 1 && st.agentMoves?.used === 1 && st.agentMoves?.remaining === 0)
		}

		// —— 5) 0.2.1 式宿主没有 sessionController：newDesk 明确拒绝，搬去已有桌仍可用。
		{
			const w = makeFdWorld({ sessionController: false })
			w.addDesk('session-a', { title: '甲桌' })
			w.addDesk('session-b', { title: '乙桌' })
			w.seedMain('session-a')
			const A = w.agents.get('session-a')
			let noCtrlErr = ''
			try {
				await w.frontDesk.moveByAgent({ agent: A, newDesk: true, title: '新桌' })
			} catch (e) {
				noCtrlErr = String(e?.message ?? e)
			}
			check('兼容：没有 sessionController 时 newDesk 给出明确拒绝，指针不动', /不支持由智能体新开会话/.test(noCtrlErr) && (await w.frontDesk.view()).current.sessionId === 'session-a')
			const fallback = await w.frontDesk.moveByAgent({ agent: A, sessionId: 'session-b', reason: '搬去已有桌' })
			check('兼容：没有 sessionController 时仍可搬去已有桌', fallback.ok === true && (await w.frontDesk.view()).current.sessionId === 'session-b')

			// 没有 resolveAgent 可用的旧宿主：目标桌冷着时只能留在 outbox，等它上线后 onAgentCreated 补投。
			const wCold = makeFdWorld({ sessionController: false })
			wCold.addDesk('session-a', { title: '甲桌' })
			wCold.addDesk('session-b', { title: '乙桌', live: false })
			wCold.seedMain('session-a')
			const A2 = wCold.agents.get('session-a')
			const off2 = await wCold.frontDesk.moveByAgent({ agent: A2, sessionId: 'session-b', reason: '旧宿主去冷桌' })
			check('兼容：没有 sessionController 时冷目标桌留在 outbox（等上线再补）', off2.ok === true && off2.notices.new === 'pending' && readFrontDeskState(wCold.paths).outbox.length === 1)
			const B2 = wCold.ensureAgent('session-b')
			await wCold.frontDesk.onAgentCreated(B2)
			check('兼容：旧宿主冷桌上线后 onAgentCreated 仍以 followup 补投一次', B2.followed.length === 1 && readFrontDeskState(wCold.paths).outbox.length === 0)
		}
	} finally {
		for (const root of roots) {
			try {
				rmSync(root, { recursive: true, force: true })
			} catch {
				// 清理失败不影响断言
			}
		}
	}
}

// ================================================================ H. 远端契约：方法表、UiRemoteService、ui-service 三方一致
console.log('H. 远端契约：方法表、UiRemoteService、ui-service 三方一致')
{
	const contractIssues = (() => {
		const root = mkdtempSync(join(tmpdir(), 'rws125-contract-'))
		try {
			const paths = createPaths(root)
			const config = { ...DEFAULT_CONFIG, timeZone: TZ }
			const audit = createAudit(paths, { timeZone: TZ })
			const logger = { info() {}, warn() {} }
			const svc = createUiService({
				paths,
				config,
				audit,
				logger,
				rofm: {},
				guard: { hasActiveDeclaration: () => false, noteKnownChange() {}, confirmUiRead() {}, activeScheduleDeclaration: () => false, activeScheduleConsent: () => false, scheduleUnlocked: () => false, activeSpaceDeclaration: () => false, activeSpaceConsent: () => false, spaceUnlocked: () => false },
				notifier: { notify: () => ({ delivered: 'queued' }) },
				frontDesk: { readState: () => readFrontDeskState(paths) },
				state: { load: () => ({}) },
				refreshScheduler: () => {},
				hostCompat: {},
			})
			return [...checkServiceContract(svc), ...remoteContractIssues(new UiRemoteService({}, svc))]
		} finally {
			rmSync(root, { recursive: true, force: true })
		}
	})()
	check('契约自检通过（含 returningPreview 与 1.2.5 新方法）', contractIssues.length === 0, contractIssues.join('；'))
}

if (failed > 0) {
	console.error(`\n${failed} 项未通过`)
	process.exit(1)
}
console.log('\n全部通过')
