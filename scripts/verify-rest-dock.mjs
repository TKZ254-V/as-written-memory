#!/usr/bin/env node
/**
 * 0.3.0 原型自检：休息段 composer dock 的宿主侧。
 *
 *   node scripts/verify-rest-dock.mjs
 *
 * 覆盖：休息段判定、休息时留言的存 / 撤回 / 领取 / 放回、醒来页只提条数与时间、
 * hooks 的休息段标注与投递、ui-service 的 restState / leaveRestLetter / deleteRestLetter，
 * 以及远端契约。全部跑在临时目录里，不碰真实数据。
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { DEFAULT_CONFIG } from '../lib/config.js'
import { createFrontDesk } from '../lib/front-desk.js'
import { installHooks } from '../lib/hooks.js'
import { createNotifier } from '../lib/notify.js'
import { createPaths } from '../lib/paths.js'
import { REMOTE_METHODS, REMOTE_WRITE_METHODS } from '../lib/remote-contract.js'
import { buildReturningPage } from '../lib/returning.js'
import {
	MAX_PENDING_REST_LETTERS,
	MAX_REST_LETTER_CHARS,
	annotateRestUserMessage,
	buildRestLettersMessage,
	deleteRestLetter,
	leaveRestLetter,
	pendingRestLetters,
	restLettersView,
	restNow,
	restoreRestLetters,
	returningRestLettersSection,
	takeRestLetters,
} from '../lib/rest-letters.js'
import { setNextRelayEvent } from '../lib/schedule-relay.js'
import { loadTerms } from '../lib/terms.js'
import { createUiService } from '../lib/ui-service.js'

const TZ = 'Asia/Shanghai'
const NOW = (text) => Date.parse(text)
const T = {
	beforeSleep: '2026-12-23T23:29:00+08:00',
	sleep: '2026-12-23T23:30:00+08:00',
	letter1: '2026-12-23T23:41:00+08:00',
	letter2: '2026-12-23T23:42:00+08:00',
	afterWake: '2026-12-24T08:05:00+08:00',
}

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
	if (ok) {
		passed += 1
		console.log('  ok   ' + name)
	} else {
		failed += 1
		console.error('  FAIL ' + name + (detail ? ' — ' + detail : ''))
	}
}

function writeJsonFile(file, value) {
	mkdirSync(dirname(file), { recursive: true })
	writeFileSync(file, JSON.stringify(value, null, 2), 'utf8')
}

function buildRelay(paths) {
	setNextRelayEvent(paths, { kind: 'wake', time: '08:00', date: '2026-12-23', now: NOW('2026-12-23T00:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(paths, { kind: 'sleep', time: '23:30', date: '2026-12-23', now: NOW('2026-12-23T10:00:00+08:00'), timeZone: TZ })
	setNextRelayEvent(paths, { kind: 'wake', time: '08:00', date: '2026-12-24', now: NOW('2026-12-23T23:31:00+08:00'), timeZone: TZ })
}

function setMainDesk(paths, sessionId, title = '主桌') {
	writeJsonFile(paths.frontDesk, {
		version: 1,
		current: { sessionId, title, source: 'front-desk' },
		request: null,
		outbox: [],
		history: [],
		updatedAt: new Date().toISOString(),
	})
}

async function withNow(when, fn) {
	const old = Date.now
	Date.now = () => NOW(when)
	try {
		return await fn()
	} finally {
		Date.now = old
	}
}

const tempRoots = []
function tempRoot(label) {
	const root = mkdtempSync(join(tmpdir(), 'rws-rest-' + label + '-'))
	tempRoots.push(root)
	return root
}

// ================================================================ 1. 休息段判定
console.log('1. restNow：只看醒睡接力，按分钟边界判断')
{
	const root = tempRoot('restnow')
	const paths = createPaths(root)
	buildRelay(paths)
	const at = (iso) => restNow(paths, { now: NOW(iso), timeZone: TZ })
	const before = at(T.beforeSleep)
	check('睡前（23:29）不在休息段', before.resting === false && before.since === null)
	const start = at(T.sleep)
	check('到点睡下（23:30）进入休息段', start.resting === true && start.since?.time === '23:30' && start.until?.time === '08:00' && start.until?.date === '2026-12-24')
	const middle = at('2026-12-24T03:00:00+08:00')
	check('跨午夜仍在休息段，窗口是 23:30–08:00', middle.resting === true && ` ${middle.since.date} ${middle.since.time}–${middle.until.date} ${middle.until.time}`.trim() === '2026-12-23 23:30–2026-12-24 08:00')
	const wake = at(T.afterWake)
	check('醒来（08:05）后不在休息段', wake.resting === false)
	const again = at('2026-12-24T23:35:00+08:00')
	check('没有新的 sleep 前不再算休息', again.resting === false || again.since?.date !== '2026-12-24')
	rmSync(root, { recursive: true, force: true })
}

// ================================================================ 2. 留话 / 撤回
console.log('2. 留话：只在休息段收，只写文件不叫人')
{
	const root = tempRoot('leave')
	const paths = createPaths(root)
	buildRelay(paths)
	const at1 = NOW(T.letter1)
	const at2 = NOW(T.letter2)
	const first = await withNow(T.letter1, () => leaveRestLetter(paths, { text: '  晚上好，别急着回。  ', now: at1, timeZone: TZ }))
	check('休息段可以留话；首尾空白会被去掉', first.item.text === '晚上好，别急着回。' && first.pendingCount === 1)
	check('留言落在 运行/休息时留言.json，记录所在休息段', existsSync(paths.restLetters) && first.item.restSince === '2026-12-23 23:30' && first.item.restUntil === '2026-12-24 08:00')
	const second = await withNow(T.letter2, () => leaveRestLetter(paths, { text: '还有一句。', now: at2, timeZone: TZ }))
	check('可以连着留第二条', second.pendingCount === 2)
	let emptyErr = ''
	try {
		await withNow(T.letter2, () => leaveRestLetter(paths, { text: '   ', now: at2, timeZone: TZ }))
	} catch (e) {
		emptyErr = e.message
	}
	check('空留言被拒', emptyErr.includes('留言不能为空'))
	let longErr = ''
	try {
		await withNow(T.letter2, () => leaveRestLetter(paths, { text: '字'.repeat(MAX_REST_LETTER_CHARS + 1), now: at2, timeZone: TZ }))
	} catch (e) {
		longErr = e.message
	}
	check(`超过 ${MAX_REST_LETTER_CHARS} 字被拒`, longErr.includes(`最多 ${MAX_REST_LETTER_CHARS} 字`))
	let dayErr = ''
	try {
		await withNow('2026-12-23T20:00:00+08:00', () => leaveRestLetter(paths, { text: '还没到休息段', now: NOW('2026-12-23T20:00:00+08:00'), timeZone: TZ }))
	} catch (e) {
		dayErr = e.message
	}
	check('不在休息段时拒绝留话（不会偷偷叫醒）', dayErr.includes('现在不在休息段'))
	for (let i = 0; i < MAX_PENDING_REST_LETTERS; i += 1) {
		try {
			await withNow(T.letter2, () => leaveRestLetter(paths, { text: `第 ${i + 3} 句`, now: at2, timeZone: TZ }))
		} catch {
			// 到上限后停止
		}
	}
	check(`最多攒 ${MAX_PENDING_REST_LETTERS} 条待领取`, pendingRestLetters(paths).length === MAX_PENDING_REST_LETTERS)
	let capErr = ''
	try {
		await withNow(T.letter2, () => leaveRestLetter(paths, { text: '再来一条', now: at2, timeZone: TZ }))
	} catch (e) {
		capErr = e.message
	}
	check('超过上限再留被拒', capErr.includes(`已经攒了 ${MAX_PENDING_REST_LETTERS} 条`))
	const view = restLettersView(paths, { timeZone: TZ })
	check('界面视图带 HH:mm 时间，不含正文的以外字段', view.pending.length === MAX_PENDING_REST_LETTERS && view.pending[0].time === '23:41' && view.pending[1].time === '23:42')
	check('留话不会写 pending-notices（没有通知 / 唤醒队列）', !existsSync(paths.pending))
	rmSync(root, { recursive: true, force: true })
}

// ================================================================ 3. 醒来页 / 回到主桌提法
console.log('3. 提法：只提条数与时间，不摘正文')
{
	const body = '这句话只应该留在文件里。'
	const item = { id: 'rest-x', text: body, createdAt: new Date(NOW(T.letter1)).toISOString() }
	const section = returningRestLettersSection({ items: [item], timeZone: TZ })
	check('醒来页段落只提 1 条、23:41 留的、文件位置', section.includes('休息时有 1 条管理员留的话') && section.includes('23:41 留的') && section.includes('运行/休息时留言.json'))
	check('不摘留言正文，也不催回', !section.includes(body) && section.includes('不急着回') && section.includes('不是任务'))
	const built = buildRestLettersMessage({ items: [item], timeZone: TZ })
	check('单独合成的小纸条同样只提条数与时间', built?.summary === '休息时留言' && built.text.includes('1 句话') && built.text.includes('23:41') && !built.text.includes(body))
	const annotated = annotateRestUserMessage('你醒着吗？', { resting: true, since: { date: '2026-12-23', time: '23:30' }, until: { date: '2026-12-24', time: '08:00' } })
	check('休息段标注：带休息窗口、保留原话、明确不用马上回', annotated.includes('现在是你的休息段（23:30–08:00）') && annotated.includes('你醒着吗？') && annotated.includes('不用马上回') && annotated.includes('想继续睡就继续睡'))
	check('已标注过的消息不重复标注', annotateRestUserMessage(annotated, { resting: true, since: { date: '2026-12-23', time: '23:30' }, until: null }) === annotated)
	rmSync(tempRoot('nofile'), { recursive: true, force: true })
}

// ================================================================ 4. 领取 / 放回 / 撤回
console.log('4. 领取：带到醒来页后原话保留 7 天，已领取不可撤回')
{
	const root = tempRoot('take')
	const paths = createPaths(root)
	buildRelay(paths)
	await leaveRestLetter(paths, { text: '第一条', now: NOW(T.letter1), timeZone: TZ })
	await leaveRestLetter(paths, { text: '第二条', now: NOW(T.letter2), timeZone: TZ })
	const before = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW(T.afterWake), restLetters: pendingRestLetters(paths) })
	check('buildReturningPage 带休息时留言：只提条数，不摘正文', before.text.includes('休息时有 2 条管理员留的话（23:41、23:42 留的）') && !before.text.includes('第一条') && !before.text.includes('第二条') && before.restLettersCount === 2)
	const taken = takeRestLetters(paths, NOW(T.afterWake))
	check('第一次领取：两条都在，按时间排序', taken.length === 2 && taken[0].text === '第一条' && taken[1].text === '第二条')
	check('领取后 pending 为空，但原话仍在文件里（delivered 记录）', pendingRestLetters(paths).length === 0 && readFileSync(paths.restLetters, 'utf8').includes('第一条') && restLettersView(paths, { timeZone: TZ }).delivered.length === 2)
	check('第二次领取不会重复', takeRestLetters(paths, NOW(T.afterWake)).length === 0)
	let delErr = ''
	try {
		deleteRestLetter(paths, { id: taken[0].id, now: NOW(T.afterWake) })
	} catch (e) {
		delErr = e.message
	}
	check('已经带到醒来页的留言撤不回来', delErr.includes('已经带到醒来页'))
	restoreRestLetters(paths, taken, NOW(T.afterWake))
	check('投递失败放回：两条重新变成待领取', pendingRestLetters(paths).length === 2)
	const removed = deleteRestLetter(paths, { id: taken[0].id, now: NOW(T.afterWake) })
	check('待领取的可以撤回；撤掉一条还剩一条', removed.pendingCount === 1 && pendingRestLetters(paths).length === 1 && !readFileSync(paths.restLetters, 'utf8').includes('第一条'))
	const after = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW(T.afterWake), restLetters: pendingRestLetters(paths) })
	check('撤回后醒来页只数剩下的那条', after.text.includes('休息时有 1 条管理员留的话（23:42 留的）'))
	rmSync(root, { recursive: true, force: true })
}

// ================================================================ 5. ui-service
console.log('5. ui-service：restState / leaveRestLetter / deleteRestLetter / returningPreview')
{
	const root = tempRoot('service')
	const paths = createPaths(root)
	buildRelay(paths)
	setMainDesk(paths, 'desk-main')
	const audit = createAudit(paths, { timeZone: TZ })
	const logger = { info() {}, warn() {} }
	const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
	const handlers = new Map()
	const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
	const getTerms = () => loadTerms(paths)
	const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
	const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
	frontDesk.setNotifier(notifier)
	const svc = createUiService({
		paths,
		config,
		audit,
		logger,
		rofm: {},
		guard: { declare: () => { throw new Error('not used') } },
		notifier,
		frontDesk,
		state: { load: () => ({}) },
		refreshScheduler: () => {},
		hostCompat: {},
	})
	const beforeSleep = await withNow(T.beforeSleep, () => svc.restState())
	check('睡前 restState：不在休息，仍给出主桌 id 与限额', beforeSleep.resting === false && beforeSleep.mainSessionId === 'desk-main' && beforeSleep.limits.maxChars === MAX_REST_LETTER_CHARS && beforeSleep.limits.maxItems === MAX_PENDING_REST_LETTERS)
	const during = await withNow(T.letter1, async () => {
		const left = await svc.leaveRestLetter({ text: '管理员留的。' })
		check('ui-service 留话后返回最新的 restState', left.resting === true && left.mainSessionId === 'desk-main' && left.window === '23:30–08:00' && left.letters.length === 1 && left.letters[0].text === '管理员留的。' && left.letters[0].time === '23:41')
		const preview = svc.returningPreview()
		check('returningPreview 带待领取留言：预览文字提一句，字段里列出原话', preview.text.includes('休息时有 1 条管理员留的话（23:41 留的）') && Array.isArray(preview.restLetters) && preview.restLetters.length === 1)
		return svc.restState()
	})
	check('restState 含 since / until / now', during.since?.time === '23:30' && during.until?.time === '08:00' && typeof during.now === 'string')
	const id = during.letters[0].id
	const afterDelete = await withNow(T.letter2, () => svc.deleteRestLetter({ id }))
	check('ui-service 可撤回待领取留言', afterDelete.letters.length === 0 && afterDelete.deliveredCount === 0)
	const auditText = readFileSync(paths.audit, 'utf8')
	check('留话 / 撤回写进审计', auditText.includes('"rest-letter-left"') && auditText.includes('"rest-letter-retracted"'))
	const afterWake = await withNow(T.afterWake, () => svc.restState())
	check('醒来后 restState 不再在休息段', afterWake.resting === false && afterWake.window === '')
	let wakeErr = ''
	try {
		await withNow(T.afterWake, () => svc.leaveRestLetter({ text: '晚了' }))
	} catch (e) {
		wakeErr = e.message
	}
	check('醒来后 ui-service 留话被拒', wakeErr.includes('现在不在休息段'))
	const previewLeft = await withNow(T.afterWake, () => svc.leaveRestLetter({ text: '预览里留的话', preview: true }))
	check('界面预览（preview=true）允许不在休息段时留话，仍待领取、不标记休息段', previewLeft.resting === false && previewLeft.letters.some((l) => l.text === '预览里留的话' && l.time === '08:05') && readFileSync(paths.restLetters, 'utf8').includes('"restSince": null'))
	const noHubAdmin = svc.hubAdmin()
	check('未传 hub 时管理页返回可展示的不可用状态', noHubAdmin.available === false && typeof noHubAdmin.reason === 'string')
	let hubUpdateErr = ''
	try {
		svc.updateHubSlot({ slot: 'ear-mouth', eventEnabled: false })
	} catch (e) {
		hubUpdateErr = e.message
	}
	check('未传 hub 时槽位写操作明确报错', hubUpdateErr.includes('中枢管理接口'))
	rmSync(root, { recursive: true, force: true })
}

// ================================================================ 6. hooks
console.log('6. hooks：休息段标注 / 留在休息时 / 醒来后带进醒来页')
{
	const root = tempRoot('hooks')
	const paths = createPaths(root)
	buildRelay(paths)
	setMainDesk(paths, 'desk-main')
	writeJsonFile(paths.returningState, { version: 1, lastDay: '2026-12-23', at: new Date(NOW('2026-12-23T08:05:00+08:00')).toISOString() })
	const audit = createAudit(paths, { timeZone: TZ })
	const logger = { info() {}, warn() {} }
	const config = { ...DEFAULT_CONFIG, timeZone: TZ, features: { ...DEFAULT_CONFIG.features, returningPage: true } }
	const handlers = new Map()
	const ctx = { on(event, fn) { handlers.set(event, fn) }, get() { return undefined } }
	const getTerms = () => loadTerms(paths)
	const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
	const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
	frontDesk.setNotifier(notifier)
	installHooks({ ctx, paths, config, audit, logger, guard: { declare: () => { throw new Error('not used') } }, notifier, compactor: undefined, frontDesk })
	const main = { id: 'desk-main', session: { header: {} } }
	const userMessage = (text) => ({
		id: 'u-rest-1',
		role: 'user',
		source: { kind: 'user' },
		content: [{ type: 'text', text }],
	})
	const step = async (agent, incoming = []) => {
		const next = async () => ({ kind: 'enter', messages: incoming.map((m) => ({ ...m })) })
		return handlers.get('agent/pre-step')({ agent, messages: incoming }, next)
	}
	const restMessages = (out) => (out?.messages ?? []).filter((m) => m?.source?.form === 'rest-letters')
	const returningMessages = (out) => (out?.messages ?? []).filter((m) => m?.source?.form === 'returning')

	// 6a. 还在休息段、没有真人消息：不叫、不送留言
	await leaveRestLetter(paths, { text: '先留一句。', now: NOW(T.letter1), timeZone: TZ })
	let out = await withNow('2026-12-23T23:35:00+08:00', () => step(main, []))
	check('休息段里没有真人消息的步骤：不送留言、不标注', restMessages(out).length === 0 && pendingRestLetters(paths).length === 1 && out.messages.length === 0)

	// 6b. 管理员通过其他入口「现在发」：标注休息段 + 补上已留的话（只提条数）
	out = await withNow(T.letter1, () => step(main, [userMessage('你现在方便吗？')]))
	const outText = out.messages.find((m) => m.id === 'u-rest-1')?.content?.[0]?.text ?? ''
	check('管理员在休息段直接发消息：原话前带休息段标注，原话仍在', outText.includes('现在是你的休息段（23:30–08:00）') && outText.includes('你现在方便吗？') && outText.includes('不用马上回'))
	const injected = restMessages(out)
	check('同时把休息时留的话合成一条小纸条（1 条、23:41，不摘正文）', injected.length === 1 && injected[0].content[0].text.includes('1 句话') && injected[0].content[0].text.includes('23:41') && !injected[0].content[0].text.includes('先留一句'))
	check('领取后 pending 清零，回到主桌后不重复送', pendingRestLetters(paths).length === 0)
	out = await withNow(T.letter1, () => step(main, [userMessage('还好吗？')]))
	check('第二次步骤不再重复送留言', restMessages(out).length === 0)

	// 6c. 留到下一次醒来：跨过 08:00 后进醒来页，仍只说条数
	await leaveRestLetter(paths, { text: '醒来再看这句。', now: NOW(T.letter1), timeZone: TZ })
	// 模拟「当天还没投过醒来页」：把 lastDay 拨回前一天。
	writeJsonFile(paths.returningState, { version: 1, lastDay: '2026-12-23', at: null })
	out = await withNow(T.afterWake, () => step(main, [userMessage('早')]))
	const page = returningMessages(out)
	check('醒来后第一次步骤：醒来页只多一句「休息时有 1 条管理员留的话」', page.length === 1 && page[0].content[0].text.includes('休息时有 1 条管理员留的话（23:41 留的）') && !page[0].content[0].text.includes('醒来再看这句'))
	check('醒来后的普通用户消息不再带休息段标注', !(out.messages.find((m) => m.id === 'u-rest-1')?.content?.[0]?.text ?? '').includes('现在是你的休息段'))
	check('带进醒来页后 pending 清零；醒来页投递审计带 restLetters', pendingRestLetters(paths).length === 0 && readFileSync(paths.audit, 'utf8').includes('"restLetters":1'))

	// 预览里留的话带 preview 标记：普通步骤里不提前补送；下一次醒来页仍会提到。
	const previewDay = '2026-12-24T09:00:00+08:00'
	const previewLeft = await withNow(previewDay, () => leaveRestLetter(paths, { text: '预览预约的话', now: NOW(previewDay), timeZone: TZ, allowOutsideRest: true }))
	check('预览（不在休息段）里留的话带 preview 标记', previewLeft.item.preview === true && pendingRestLetters(paths).length === 1)
	let previewOut = await withNow('2026-12-24T09:01:00+08:00', () => step(main, [userMessage('白天的消息')]))
	check('预览里留的话不会在普通步骤里提前补送', restMessages(previewOut).length === 0 && pendingRestLetters(paths).length === 1)
	writeJsonFile(paths.returningState, { version: 1, lastDay: '2026-12-23', at: null })
	previewOut = await withNow('2026-12-24T09:05:00+08:00', () => step(main, [userMessage('早')]))
	check('预览里留的话仍留在下一次醒来页里，且只说条数与时间', returningMessages(previewOut)[0]?.content[0].text.includes('休息时有 1 条管理员留的话（09:00 留的）') === true && !returningMessages(previewOut)[0].content[0].text.includes('预览预约的话'))
	rmSync(root, { recursive: true, force: true })
}

// ================================================================ 7. 契约
console.log('7. 远端契约')
{
	check('REMOTE_METHODS 登记 restState / leaveRestLetter / deleteRestLetter', ['restState', 'leaveRestLetter', 'deleteRestLetter'].every((name) => REMOTE_METHODS.some((m) => m.name === name)))
	check('两个写方法登记在 REMOTE_WRITE_METHODS', REMOTE_WRITE_METHODS.includes('leaveRestLetter') && REMOTE_WRITE_METHODS.includes('deleteRestLetter'))
	check('remote 契约里 restState 无参，leave 需要 text，delete 需要 id', REMOTE_METHODS.find((m) => m.name === 'restState')?.params === null && REMOTE_METHODS.find((m) => m.name === 'leaveRestLetter')?.params?.text?.required === true && REMOTE_METHODS.find((m) => m.name === 'deleteRestLetter')?.params?.id?.required === true)
	check('中枢管理三方法已登记', ['hubAdmin', 'updateHubSlot', 'refreshHub'].every((name) => REMOTE_METHODS.some((m) => m.name === name)))
	check('槽位更新与节律刷新属于写 / 动作方法', REMOTE_WRITE_METHODS.includes('updateHubSlot') && REMOTE_WRITE_METHODS.includes('refreshHub'))
	check('hubAdmin 无参，updateHubSlot 需要 slot/eventEnabled', REMOTE_METHODS.find((m) => m.name === 'hubAdmin')?.params === null && REMOTE_METHODS.find((m) => m.name === 'updateHubSlot')?.params?.slot?.required === true && REMOTE_METHODS.find((m) => m.name === 'updateHubSlot')?.params?.eventEnabled?.type === 'boolean')
}

for (const root of tempRoots) {
	try {
		rmSync(root, { recursive: true, force: true })
	} catch {
		// 已清理
	}
}

console.log(`\n${passed} 项 ok / ${failed} 项 fail`)
if (failed > 0) process.exit(1)
