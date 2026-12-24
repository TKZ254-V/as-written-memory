#!/usr/bin/env node
/**
 * 1.7.2 自检：rofm 日终桌报 + 第二天醒来页里的第一人称桌报。
 *
 *   node scripts/verify-desk-digest.mjs
 *
 * 用临时目录 + 假 sessionQuery 真跑一次 rofm；不碰真实数据。
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRofm } from '../lib/archive.js'
import { createAudit, createState } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import {
	buildDeskDigestForDay,
	formatDeskDigestForWake,
	loadDeskDigest,
	readDeskDigestDay,
	saveDeskDigestDays,
} from '../lib/desk-digest.js'
import { createPaths } from '../lib/paths.js'
import { buildReturningPage } from '../lib/returning.js'
import { localTimeToMs, writeJson } from '../lib/util.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

const TZ = 'Asia/Shanghai'
const DAY = '2026-12-21'
const NEXT = '2026-12-22'
const MAIN = 'session-aaaa1111-0000-4000-8000-000000000001'
const SIDE_A = 'session-bbbb2222-0000-4000-8000-000000000002'
const SIDE_B = 'session-cccc3333-0000-4000-8000-000000000003'
const SUB = 'session-dddd4444-0000-4000-8000-000000000004'
const silentLogger = { info() {}, warn() {}, error() {} }
const roots = []

function at(hour, minute, day = 21) {
	return localTimeToMs({ year: 2026, month: 12, day, hour, minute }, TZ)
}

function userEvent(seq, time, text, source = { kind: 'user' }) {
	return {
		type: 'user/message',
		seq,
		time,
		surfaceOp: 'append',
		data: { id: `u${seq}`, role: 'user', content: [{ type: 'text', text }], source },
	}
}

function assistantEvent(seq, time, text) {
	return {
		type: 'assistant/message',
		seq,
		time,
		surfaceOp: 'append',
		data: { message: { id: `a${seq}`, role: 'assistant', content: [{ type: 'text', text }] } },
	}
}

function headerOf(s) {
	return {
		version: 4,
		id: s.id,
		createdAt: s.createdAt,
		isSeeded: false,
		delegationDepth: s.parentSession ? 1 : 0,
		...(s.parentSession ? { parentSession: s.parentSession, origin: 'subagent' } : {}),
	}
}

function fakeQuery(sessions) {
	const byId = new Map(sessions.map((s) => [s.id, s]))
	return {
		async listSessions() {
			return sessions.map((s) => ({ header: headerOf(s), live: false, persisted: true }))
		},
		async readSession(id) {
			const s = byId.get(id)
			return { session: headerOf(s), events: s.events }
		},
		async listEvents() {
			return []
		},
		async readTitleSnapshots(ids) {
			return ids.map((id) => {
				const s = byId.get(id)
				return {
					sessionId: id,
					status: 'fulfilled',
					value: { session: { id }, title: s.title ? { title: s.title, updatedAt: s.createdAt, eventSeq: 1, messageSeqs: [], source: { kind: 'user' } } : undefined },
				}
			})
		},
	}
}

async function makeRofmWorld() {
	const root = mkdtempSync(join(tmpdir(), 'rws172-digest-'))
	roots.push(root)
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const paths = createPaths(root)
	mkdirSync(paths.root, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	mkdirSync(paths.runDir, { recursive: true })
	mkdirSync(paths.segmentsDir, { recursive: true })
	mkdirSync(paths.sharedDir, { recursive: true })
	mkdirSync(paths.privateDir, { recursive: true })
	writeJson(paths.frontDesk, {
		version: 1,
		current: { sessionId: MAIN, title: '我的主桌', source: 'front-desk', since: iso(DAY, 9) },
		request: null,
		outbox: [],
		history: [],
		updatedAt: iso(DAY, 9),
	})
	const audit = createAudit(paths)
	const state = createState(paths)
	const sessions = [
		{
			id: MAIN,
			title: '我的主桌',
			createdAt: at(9, 0),
			events: [userEvent(1, at(10, 0), '主桌今天的话'), assistantEvent(2, at(10, 1), '主桌今天的回复')],
		},
		{
			id: SIDE_A,
			title: '海边新桌',
			createdAt: at(9, 1),
			events: [
				userEvent(1, at(10, 2), '今天下午海是什么颜色？'),
				assistantEvent(2, at(10, 3), '灰蓝色，我去写一段。'),
				userEvent(3, at(10, 4), '写到纸上'),
				assistantEvent(4, at(10, 20), '写好了，放在海边。'),
			],
		},
		{
			id: SIDE_B,
			title: 'Negative one',
			createdAt: at(9, 2),
			events: [
				userEvent(1, at(10, 5), '〔如我所书·来这边办点事〕……', { kind: 'ru-wo-su-shu' }),
				assistantEvent(2, at(10, 6), 'go-to 到了'),
				userEvent(3, at(10, 7), '再写一句'),
				assistantEvent(4, at(10, 8), '写了。'),
			],
		},
		{
			id: SUB,
			title: '子代理',
			createdAt: at(9, 3),
			parentSession: MAIN,
			events: [userEvent(1, at(10, 9), '子代理的话'), assistantEvent(2, at(10, 10), '子代理的回复')],
		},
	]
	const ctx = { get: (name) => (name === 'sessionQuery' ? fakeQuery(sessions) : undefined) }
	const rofm = createRofm({ ctx, paths, config, audit, logger: silentLogger, state })
	return { root, config, paths, audit, rofm, sessions }
}

function iso(day, hour) {
	return new Date(at(hour, 0, Number(day.slice(8, 10)))).toISOString()
}

console.log('A. rofm 日终生成桌报（真跑一次归档）')
{
	const w = await makeRofmWorld()
	const report = await w.rofm.run({ date: DAY })
	check('rofm 运行无错误，报告里有桌报信息', report.errors.length === 0 && report.deskDigest && report.deskDigest.days.includes(DAY) && report.deskDigest.desks === 2, JSON.stringify(report.deskDigest ?? report.errors))
	const digest = readDeskDigestDay(w.paths, DAY)
	check('桌报只收别桌：当前主桌与子代理都不在', Boolean(digest) && digest.desks.length === 2 && digest.desks.every((d) => d.sessionId !== MAIN && d.sessionId !== SUB), JSON.stringify(digest?.desks?.map((d) => d.sessionId)))
	const a = digest?.desks.find((d) => d.sessionId === SIDE_A)
	const b = digest?.desks.find((d) => d.sessionId === SIDE_B)
	check('桌报：桌名 / 条数 / 起止时间 / 最后一次听到与最后我说都在', a?.title === '海边新桌' && a?.messages === 4 && a?.lastUser === '写到纸上' && a?.lastAssistant === '写好了，放在海边。' && a?.firstAt === new Date(at(10, 2)).toISOString() && a?.lastAt === new Date(at(10, 20)).toISOString(), JSON.stringify(a))
	check('桌报：系统注入的提示不算「听到」，但助手回复算一条', b?.messages === 3 && b?.lastUser === '再写一句' && b?.lastAssistant === '写了。' && b?.userMessages === 1 && b?.assistantMessages === 2, JSON.stringify(b))
	check('桌报按最近活动倒序：海边新桌在 Negative one 前面', digest.desks[0].sessionId === SIDE_A && digest.desks[1].sessionId === SIDE_B)

	const page = buildReturningPage({ paths: w.paths, config: w.config, now: at(10, 0, 22) })
	check('第二天第一次醒来的页面里有第一人称桌报', page.deskDigestDay === DAY && page.deskDigestCount === 2 && page.text.includes('昨天我还在另外 2 张桌留下过记录：') && page.text.includes('我在「海边新桌」') && page.text.includes('我在「Negative one」'), page.text)
	check('桌报文案是第一人称、不写「主桌 / 侧桌 / 托付」', page.text.includes('最后我听到「再写一句」') && page.text.includes('最后我说「写好了，放在海边。」') && !/主桌|侧桌|托付/.test(page.text.split('昨天我还在另外')[1] ?? ''), page.text)
	const pageToday = buildReturningPage({ paths: w.paths, config: w.config, now: at(18, 0, 21) })
	check('当天还没过夜时不会提前显示当天桌报（只看昨天）', pageToday.deskDigestCount === 0 && !pageToday.text.includes('昨天我还在另外'))
	const pageNoDigest = buildReturningPage({ paths: createPaths(join(w.root, 'empty-root')), config: w.config, now: at(10, 0, 22) })
	check('没有桌报时醒来页与旧行为一致：不出现桌报段', pageNoDigest.deskDigestCount === 0 && !pageNoDigest.text.includes('昨天我还在另外'))
}

console.log('B. 桌报的保存 / 只留 7 天 / 文本截断 / 最多列 3 张')
{
	const root = mkdtempSync(join(tmpdir(), 'rws172-digest-save-'))
	roots.push(root)
	const paths = createPaths(root)
	mkdirSync(paths.runDir, { recursive: true })
	const days = []
	for (let d = 1; d <= 8; d += 1) {
		const day = `2026-12-${String(d).padStart(2, '0')}`
		days.push({ day, desks: [{ sessionId: `session-side${d}`, title: `桌${d}`, shortId: `side${d}`, messages: 1, lastAt: `${day}T10:00:00.000Z`, lastAssistant: '嗯' }] })
	}
	const saved = saveDeskDigestDays(paths, days, { now: at(10, 0, 21), runId: 'test-run' })
	const all = loadDeskDigest(paths)
	const kept = Object.keys(all.days)
	check('桌报只留最近 7 天（8 天写入后最早的被丢掉）', saved.days.length === 7 && kept.length === 7 && !kept.includes('2026-12-01') && kept.includes('2026-12-08'), JSON.stringify(kept))
	const cleared = saveDeskDigestDays(paths, [{ day: '2026-12-08', desks: [] }], { now: at(10, 5, 21) })
	check('空桌报会清掉该天旧记录', cleared.changed === true && !loadDeskDigest(paths).days['2026-12-08'])

	const four = {
		day: '2026-12-21',
		desks: [1, 2, 3, 4].map((i) => ({
			sessionId: `session-${i}`,
			title: `桌${i}`,
			shortId: `s${i}`,
			messages: 2,
			firstAt: new Date(at(10, 0)).toISOString(),
			lastAt: new Date(at(10, 10 + i)).toISOString(),
			lastUser: '这是一段很长很长的用户话'.repeat(6),
			lastAssistant: '这是一段很长很长的回复'.repeat(10),
		})),
	}
	const section = formatDeskDigestForWake({ digest: four, timeZone: TZ })
	const lines = section.split('\n').filter((l) => l.startsWith('- '))
	check('醒来页桌报最多列 3 张桌，第 4 张只报数量', lines.length === 4 && lines[3].includes('还有 1 张桌的记录没列在这里') && section.includes('另外 4 张桌'), section)
	check('摘录有截断（用户 50 字 / 回复 100 字）并在超出时带省略号', lines[0].includes('…') && lines[0].length < 260, lines[0])
	check('单桌时说的是「另外一张桌」', formatDeskDigestForWake({ digest: { desks: [four.desks[0]] }, timeZone: TZ }).startsWith('昨天我还在另外一张桌留下过记录：'))
}

console.log('C. 只有主桌 / 只有系统提示：不生成桌报')
{
	const rows = [
		{ sessionId: MAIN, ev: userEvent(1, at(10, 0), '主桌') },
		{ sessionId: SIDE_A, ev: userEvent(2, at(10, 1), '〔如我所书·来这边办点事〕提示', { kind: 'ru-wo-su-shu' }) },
	]
	const digest = buildDeskDigestForDay({
		day: DAY,
		rows,
		sessions: [
			{ id: MAIN, header: headerOf({ id: MAIN, createdAt: at(9, 0) }) },
			{ id: SIDE_A, header: headerOf({ id: SIDE_A, createdAt: at(9, 0) }) },
		],
		titles: new Map([[MAIN, '我的主桌'], [SIDE_A, '海边新桌']]),
		mainSessionId: MAIN,
	})
	check('只有主桌、或只有系统提示的桌，不生成任何桌报条目', digest.desks.length === 0)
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
