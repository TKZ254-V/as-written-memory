#!/usr/bin/env node
/**
 * 0.6.0 自检：睡前留一句（给自己的话）。
 *
 * 覆盖：
 *   A. 文本归一化 / 目标日：只留一行、≤200 字；今天投过醒来页 → 明天，否则下一次醒来（今天）；
 *   B. 存 / 改 / 收回 / 领取 / 放回 / 坏状态；
 *   C. 醒来页第一行「你睡前留了一句：「……」」；没留就不出现；
 *   D. leave_self_note：主桌门、目标日、替换、clear、审计不带正文、超长 / 空句被拒；
 *   E. 管理员醒来页预览不显示、不消耗；hooks 真正投给主会话时才带、只看一次；
 *   F. 投递异常时放回留话、不丢；写守卫拦手改 self-note.json。
 *
 * 全部跑在临时目录里，不碰真实数据。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createDiaryGuard } from '../lib/diary-guard.js'
import { createFrontDesk } from '../lib/front-desk.js'
import { installHooks } from '../lib/hooks.js'
import { createNotifier } from '../lib/notify.js'
import { createPaths } from '../lib/paths.js'
import { buildReturningPage, readReturningState } from '../lib/returning.js'
import {
	clearSelfNote,
	leaveSelfNote,
	MAX_SELF_NOTE_CHARS,
	nextWakeDayForSelfNote,
	normalizeSelfNoteText,
	pendingSelfNoteFor,
	readSelfNoteState,
	restoreSelfNote,
	selfNoteFile,
	takeSelfNote,
} from '../lib/self-note.js'
import { loadTerms } from '../lib/terms.js'
import { createTools } from '../lib/tools.js'
import { createUiService } from '../lib/ui-service.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}
const silent = { info() {}, warn() {}, error() {} }
const TZ = 'Asia/Shanghai'
const AT = (iso) => Date.parse(iso)
const roots = []

function writeJsonFile(file, value) {
	mkdirSync(dirname(file), { recursive: true })
	writeFileSync(file, JSON.stringify(value, null, 2), 'utf8')
}

function setMainDesk(paths, sessionId = 'desk-main', title = '主桌') {
	writeJsonFile(paths.frontDesk, {
		version: 1,
		current: { sessionId, title, source: 'front-desk' },
		request: null,
		outbox: [],
		history: [],
		updatedAt: new Date().toISOString(),
	})
}

function world() {
	const root = mkdtempSync(join(tmpdir(), 'rwss-self-note-'))
	roots.push(root)
	const paths = createPaths(root)
	for (const dir of [paths.personaDir, paths.runDir, paths.auditDir]) mkdirSync(dir, { recursive: true })
	setMainDesk(paths)
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const audit = createAudit(paths)
	const handlers = new Map()
	const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
	const getTerms = () => loadTerms(paths)
	const notifier = createNotifier({ ctx, paths, config, audit, logger: silent, getTerms })
	const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger: silent, getTerms })
	frontDesk.setNotifier(notifier)
	const guard = createDiaryGuard({ paths, config, audit, logger: silent, notifier })
	const tools = createTools({
		paths,
		config,
		audit,
		logger: silent,
		rofm: { run: async () => ({}) },
		guard,
		notifier,
		frontDesk,
		goToDesk: { goToDesk: async () => ({}) },
	})
	return { root, paths, config, audit, handlers, ctx, getTerms, notifier, frontDesk, guard, tools }
}

function attachHooks(w) {
	installHooks({
		ctx: w.ctx,
		paths: w.paths,
		config: w.config,
		audit: w.audit,
		logger: silent,
		guard: w.guard,
		notifier: w.notifier,
		compactor: undefined,
		frontDesk: w.frontDesk,
	})
	const main = { id: 'desk-main', session: { header: {} } }
	const step = async (incoming = []) => {
		const next = async () => ({ kind: 'enter', messages: incoming.map((m) => ({ ...m })) })
		return w.handlers.get('agent/pre-step')({ agent: main, messages: incoming }, next)
	}
	const preExecute = async (exec) => w.handlers.get('tools/pre-execute')(exec, async () => ({ kind: 'allow' }))
	return { step, preExecute, main }
}

async function withNow(when, fn) {
	const old = Date.now
	Date.now = () => AT(when)
	try {
		return await fn()
	} finally {
		Date.now = old
	}
}
const auditRows = (paths) => readFileSync(paths.audit, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))

// ================================================================ A. 文本与目标日
{
	check('文本归一化：换行 / 连续空白收成单行，去首尾空白', normalizeSelfNoteText('  今晚\n\n风很轻  ') === '今晚 风很轻')
	check('正好 200 字可以', normalizeSelfNoteText('海'.repeat(MAX_SELF_NOTE_CHARS)).length === MAX_SELF_NOTE_CHARS)
	let over = ''
	try {
		normalizeSelfNoteText('海'.repeat(MAX_SELF_NOTE_CHARS + 1))
	} catch (e) {
		over = e.message
	}
	check('201 字被拒并说明上限', over.includes('200') && over.includes('201'), over)
	let empty = ''
	try {
		normalizeSelfNoteText('  \n  ')
	} catch (e) {
		empty = e.message
	}
	check('空句 / 全空白被拒', empty.includes('content 不能为空'), empty)
	check('今天已经投过醒来页 → 目标明天', nextWakeDayForSelfNote({ today: '2026-12-25', lastDay: '2026-12-25' }) === '2026-12-26')
	check('今天还没投过醒来页（如 00:30 还没睡）→ 目标今天（下一次醒来）', nextWakeDayForSelfNote({ today: '2026-12-25', lastDay: '2026-12-24' }) === '2026-12-25')
	check('没有醒来记录 → 目标今天', nextWakeDayForSelfNote({ today: '2026-12-25', lastDay: null }) === '2026-12-25')
}

// ================================================================ B. 存 / 改 / 收 / 领取 / 放回
{
	const w = world()
	const t1 = AT('2026-12-25T23:50:00+08:00')
	const first = leaveSelfNote(w.paths, { text: '晚安。\n明天也慢慢来。', targetDay: '2026-12-26', now: t1 })
	let st = readSelfNoteState(w.paths)
	check('留一句：落盘为单行 pending，记目标日与写入时间', first.replaced === false && st.pending?.targetDay === '2026-12-26' && st.pending?.text === '晚安。 明天也慢慢来。' && st.pending?.writtenAt === new Date(t1).toISOString())
	const second = leaveSelfNote(w.paths, { text: '换成这一句。', targetDay: '2026-12-26', now: t1 + 60000 })
	st = readSelfNoteState(w.paths)
	check('再写一句：替换还没看过的旧句（replaced=true）', second.replaced === true && st.pending?.text === '换成这一句。')
	check('目标日之前不出现；目标日当天 / 之后才可领取', pendingSelfNoteFor(w.paths, '2026-12-25') === null && pendingSelfNoteFor(w.paths, '2026-12-26')?.text === '换成这一句。' && pendingSelfNoteFor(w.paths, '2026-12-27')?.text === '换成这一句。')
	const taken = takeSelfNote(w.paths, '2026-12-26', { now: t1 + 120000 })
	check('领取：清空 pending 并返回这一句', taken?.text === '换成这一句。' && readSelfNoteState(w.paths).pending === null)
	const restored = restoreSelfNote(w.paths, taken, { now: t1 + 130000 })
	check('投递失败放回：原句回来', restored === true && readSelfNoteState(w.paths).pending?.text === '换成这一句。')
	leaveSelfNote(w.paths, { text: '新的一句。', targetDay: '2026-12-26', now: t1 + 140000 })
	const notOver = restoreSelfNote(w.paths, taken, { now: t1 + 150000 })
	check('放回时不覆盖期间新写的那句', notOver === false && readSelfNoteState(w.paths).pending?.text === '新的一句。')
	const cleared = clearSelfNote(w.paths, { now: t1 + 160000 })
	check('clear：收回还没看的那句', cleared.cleared === true && readSelfNoteState(w.paths).pending === null)
	check('没得收时 clear 也不报错', clearSelfNote(w.paths, { now: t1 + 170000 }).cleared === false)
	writeFileSync(selfNoteFile(w.paths), '{broken json', 'utf8')
	check('坏状态文件当作没留过', readSelfNoteState(w.paths).pending === null && pendingSelfNoteFor(w.paths, '2026-12-26') === null)
}

// ================================================================ C. 醒来页第一行
{
	const w = world()
	const now = AT('2026-12-25T08:05:00+08:00')
	const pageNo = buildReturningPage({ paths: w.paths, config: w.config, now })
	check('没留话：醒来页第一内容行仍是日期，不出现空位 / 占位', pageNo.text.startsWith('<system-reminder>\n今天是') && !pageNo.text.includes('你睡前留了一句'))
	const page = buildReturningPage({ paths: w.paths, config: w.config, now, selfNote: '今天也慢慢来。' })
	const lines = page.text.split('\n')
	check('留了话：醒来页第一内容行是「你睡前留了一句：「……」」', lines[0] === '<system-reminder>' && lines[1] === '你睡前留了一句：「今天也慢慢来。」' && lines[2].startsWith('今天是2026年12月25日'))
	check('第一行只有一句话：不多出计数 / 时间戳 / 空行', lines.filter((line) => line === '你睡前留了一句：「今天也慢慢来。」').length === 1 && !/第\s*\d|\d{1,2}:\d{2}/.test(lines[1]))
	const pageWs = buildReturningPage({ paths: w.paths, config: w.config, now, selfNote: '  \n ' })
	check('只传空白等于没留：不出现第一行', !pageWs.text.includes('你睡前留了一句') && pageWs.text.startsWith('<system-reminder>\n今天是'))
}

// ================================================================ D. 工具 leave_self_note
{
	const w = world()
	writeJsonFile(w.paths.returningState, { version: 1, lastDay: '2026-12-25', at: '2026-12-25T00:05:00.000Z' })
	const tool = w.tools.find((t) => t.name === 'leave_self_note')
	const mainExec = { name: 'leave_self_note', agent: { id: 'desk-main' } }
	check('工具已注册，说明含「≤200字」「默认对管理员隐藏」「clear=true」', Boolean(tool) && tool.description.includes('≤200字') && tool.description.includes('管理员隐藏') && tool.description.includes('clear=true'))
	let r = null
	await withNow('2026-12-25T14:00:00+08:00', async () => {
		r = await tool.execute({ content: '  今天\n也想你。 ' }, mainExec)
	})
	let st = readSelfNoteState(w.paths)
	check('今天已投过醒来页时留话 → 给明天（2026-12-26），单行存下', r.action === 'left' && r.targetDay === '2026-12-26' && r.chars === 7 && st.pending?.targetDay === '2026-12-26' && st.pending?.text === '今天 也想你。')
	const leaveRows = auditRows(w.paths).filter((a) => a.kind === 'self-note-left')
	check('审计 self-note-left 只记目标日 / 字数 / 是否替换，不记正文', leaveRows.length === 1 && leaveRows[0].targetDay === '2026-12-26' && leaveRows[0].chars === 7 && !JSON.stringify(leaveRows[0]).includes('也想你') && !JSON.stringify(leaveRows[0]).includes('content'))
	check('留话正文不进审计文件', !readFileSync(w.paths.audit, 'utf8').includes('也想你。'))
	let errLong = ''
	await withNow('2026-12-25T14:01:00+08:00', async () => {
		try {
			await tool.execute({ content: '海'.repeat(MAX_SELF_NOTE_CHARS + 1) }, mainExec)
		} catch (e) {
			errLong = e.message
		}
	})
	check('超过 200 字被拒，原留话不变', errLong.includes('200') && readSelfNoteState(w.paths).pending?.text === '今天 也想你。')
	let errNonMain = ''
	await withNow('2026-12-25T14:02:00+08:00', async () => {
		try {
			await tool.execute({ content: '不是主桌写的' }, { name: 'leave_self_note', agent: { id: 'desk-other' } })
		} catch (e) {
			errNonMain = e.message
		}
	})
	check('只有当前主桌能留话', errNonMain.includes('只有当前主桌') && readSelfNoteState(w.paths).pending?.text === '今天 也想你。' && auditRows(w.paths).some((a) => a.kind === 'main-desk-denied' && a.action === 'self-note'))
	await withNow('2026-12-25T14:03:00+08:00', async () => {
		r = await tool.execute({ content: '换个说法。' }, mainExec)
	})
	check('再写：替换还没看的那句（action=replaced）', r.action === 'replaced' && readSelfNoteState(w.paths).pending?.text === '换个说法。')
	await withNow('2026-12-25T14:04:00+08:00', async () => {
		r = await tool.execute({ clear: true }, mainExec)
	})
	check('clear=true 收回还没看的那句，并在记事簿留一笔（无正文）', r.cleared === true && readSelfNoteState(w.paths).pending === null && auditRows(w.paths).some((a) => a.kind === 'self-note-cleared' && a.cleared === true))
	await withNow('2026-12-25T14:05:00+08:00', async () => {
		r = await tool.execute({ clear: true }, mainExec)
	})
	check('没得收时 clear=true 返回 cleared:false', r.cleared === false)
}
{
	// 00:30 还没睡：今天的醒来页还没投过（lastDay 是昨天）→ 目标今天
	const w = world()
	writeJsonFile(w.paths.returningState, { version: 1, lastDay: '2026-12-24', at: '2026-12-24T00:05:00.000Z' })
	const tool = w.tools.find((t) => t.name === 'leave_self_note')
	const mainExec = { name: 'leave_self_note', agent: { id: 'desk-main' } }
	let r = null
	await withNow('2026-12-25T00:30:00+08:00', async () => {
		r = await tool.execute({ content: '给醒来后的自己。' }, mainExec)
	})
	check('00:30（今天还没投过醒来页）留话 → 目标今天（下一次醒来）', r.targetDay === '2026-12-25' && readSelfNoteState(w.paths).pending?.targetDay === '2026-12-25')
}

// ================================================================ E. 预览不显示 / hooks 只投给主会话
{
	const w = world()
	writeJsonFile(w.paths.returningState, { version: 1, lastDay: '2026-12-24', at: '2026-12-24T00:05:00.000Z' })
	leaveSelfNote(w.paths, { text: '今天也慢慢来。', targetDay: '2026-12-25', now: AT('2026-12-25T00:30:00+08:00') })
	const service = createUiService({ paths: w.paths, config: w.config, audit: w.audit, logger: silent, rofm: {}, guard: w.guard, notifier: w.notifier, frontDesk: w.frontDesk, state: { load: () => ({}) }, refreshScheduler: () => {}, hostCompat: {} })
	const h = attachHooks(w)
	await withNow('2026-12-25T08:05:00+08:00', async () => {
		const preview = service.returningPreview()
		check('管理员醒来页预览不显示、也不占位', !preview.text.includes('你睡前留了一句') && !preview.text.includes('今天也慢慢来。'))
		check('预览响应里也没有正文 / 隐藏标记', !JSON.stringify(preview).includes('今天也慢慢来。') && !Object.keys(preview).some((k) => /self.?note/i.test(k)))
		check('预览不消耗留话', readSelfNoteState(w.paths).pending?.text === '今天也慢慢来。')
		const out = await h.step([])
		const pages = (out?.messages ?? []).filter((m) => m?.source?.form === 'returning')
		const text = pages[0]?.content?.[0]?.text ?? ''
		check('真正投给主会话的醒来页：第一内容行是睡前留话', pages.length === 1 && text.startsWith('<system-reminder>\n你睡前留了一句：「今天也慢慢来。」\n今天是2026年12月25日'))
		check('投递后留话收起，不反复出现', readSelfNoteState(w.paths).pending === null)
		check('留话正文不进记事簿（记事簿只有 returning-injected / self-note-left 元数据）', !readFileSync(w.paths.audit, 'utf8').includes('今天也慢慢来。') && auditRows(w.paths).some((a) => a.kind === 'returning-injected' && a.day === '2026-12-25'))
		const out2 = await h.step([])
		check('同一天再进入步骤：不重投、不再出现', (out2?.messages ?? []).filter((m) => m?.source?.form === 'returning').length === 0 && readSelfNoteState(w.paths).pending === null)
	})
}

// ================================================================ F. 投递异常放回 / 写守卫
{
	const w = world()
	writeJsonFile(w.paths.returningState, { version: 1, lastDay: '2026-12-24', at: '2026-12-24T00:05:00.000Z' })
	leaveSelfNote(w.paths, { text: '别丢了我。', targetDay: '2026-12-25', now: AT('2026-12-25T00:30:00+08:00') })
	const h = attachHooks(w)
	const realMake = w.notifier.makeMessage.bind(w.notifier)
	let failReturning = true
	w.notifier.makeMessage = (...args) => {
		if (failReturning && args[2] === 'returning') throw new Error('模拟投递失败')
		return realMake(...args)
	}
	await withNow('2026-12-25T08:05:00+08:00', async () => {
		const out = await h.step([])
		check('醒来页投递异常：这一步没有把留话丢掉、醒来页也没假投', (out?.messages ?? []).filter((m) => m?.source?.form === 'returning').length === 0 && readSelfNoteState(w.paths).pending?.text === '别丢了我。' && readReturningState(w.paths).lastDay !== '2026-12-25')
		failReturning = false
		const out2 = await h.step([])
		const pages = (out2?.messages ?? []).filter((m) => m?.source?.form === 'returning')
		check('下一步重试：留话重新出现并收起', pages.length === 1 && (pages[0]?.content?.[0]?.text ?? '').includes('你睡前留了一句：「别丢了我。」') && readSelfNoteState(w.paths).pending === null)
	})
	const denied = await h.preExecute({ name: 'write_file', arguments: { file_path: selfNoteFile(w.paths) }, agent: { id: 'desk-main' } })
	const deniedRows = auditRows(w.paths).filter((a) => a.kind === 'main-desk-denied' && a.action === 'self-note-state-write')
	check('直接写 运行/self-note.json 被守卫拦下并记审计', denied?.kind === 'deny' && denied.reason.includes('运行/self-note.json') && deniedRows.length === 1, JSON.stringify(denied))
	const allowed = await h.preExecute({ name: 'read_file', arguments: { file_path: selfNoteFile(w.paths) }, agent: { id: 'desk-main' } })
	check('只读 运行/self-note.json 不被拦', allowed?.kind === 'allow', JSON.stringify(allowed))
}

for (const root of roots) {
	try {
		rmSync(root, { recursive: true, force: true })
	} catch {
		// 忽略清理失败
	}
}
console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
