#!/usr/bin/env node
/**
 * 0.4.1 自检：rofm 自检（真正的读回对账）。
 *
 * - rofm 每次真实归档后自动自检，结果写进 report.selfCheck；error 会进 report.errors；
 * - 手动 selfCheckRofm 能发现：索引漏段、索引.md 过期、表 / 里缺件、最近报告不见、候选不同步、阁楼有未入册文件；
 * - ui-service.rofmSelfCheck 的待归档探针（dryRun）不新写报告，并能看出上次归档后刚发生的新对话。
 * 用临时目录 + 假 sessionQuery；不碰真实数据。
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createRofm } from '../lib/archive.js'
import { createAudit, createState } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createPaths } from '../lib/paths.js'
import { selfCheckRofm } from '../lib/rofm-check.js'
import { REMOTE_METHODS, REMOTE_WRITE_METHODS } from '../lib/remote-contract.js'
import { loadIndex, renderSegmentFile, summaryOf, upsertSegment } from '../lib/store.js'
import { createUiService } from '../lib/ui-service.js'
import { dateKey, localTimeToMs } from '../lib/util.js'

const TZ = 'Asia/Shanghai'
const DAY = '2026-12-15'
const roots = []
let failed = 0

function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const at = (hour, minute) => localTimeToMs({ year: 2026, month: 12, day: 15, hour, minute }, TZ)

function userEvent(seq, time, text) {
	return {
		type: 'user/message',
		seq,
		time,
		surfaceOp: 'append',
		data: { id: `u${seq}`, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] },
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

function fakeQuery(sessions) {
	const byId = new Map(sessions.map((s) => [s.id, s]))
	return {
		async listSessions() {
			return sessions.map((s) => ({
				header: { version: 4, id: s.id, createdAt: s.createdAt, isSeeded: false, delegationDepth: 0 },
				live: false,
				persisted: true,
			}))
		},
		async readSession(id) {
			const s = byId.get(id)
			return { session: { version: 4, id, createdAt: s.createdAt, isSeeded: false, delegationDepth: 0 }, events: s.events }
		},
		async listEvents(id) {
			return byId.get(id).events.map((ev) => ({ seq: ev.seq, surface: 'current' }))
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

const silentLogger = { info() {}, warn() {}, error() {} }
const root = mkdtempSync(join(tmpdir(), 'rwss-rofm-check-'))
roots.push(root)

try {
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const paths = createPaths(root)
	mkdirSync(paths.root, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	const audit = createAudit(paths)
	const state = createState(paths)
	const sid = 'session-cccc1111-0000-4000-8000-000000000001'
	const sessions = [
		{
			id: sid,
			title: '自检测试桌',
			createdAt: at(9, 0),
			events: [userEvent(1, at(10, 0), '早'), assistantEvent(2, at(10, 1), '早。')],
		},
	]
	const query = fakeQuery(sessions)
	const ctx = { get: (name) => (name === 'sessionQuery' ? query : undefined) }
	const rofm = createRofm({ ctx, paths, config, audit, logger: silentLogger, state })

	// ── 1. 真实归档后自动自检 ──────────────────────────────────────────
	const run = await rofm.run({ date: DAY })
	check('归档成功，且本次报告自动带 selfCheck', run.errors.length === 0 && Boolean(run.selfCheck) && run.selfCheck.ok === true && run.selfCheck.errorCount === 0, JSON.stringify(run.errors))
	check('自动自检检查了 state / 原文成对 / 索引 / 段 / 原文 / md / 候选 / 报告 / 阁楼', ['state', 'originals-pair', 'index', 'segments', 'originals', 'index-md', 'candidates', 'reports', 'attic'].every((id) => run.selfCheck?.checks?.some((c) => c.id === id)), JSON.stringify(run.selfCheck?.checks?.map((c) => c.id)))
	check('自动自检无 error、无 warning', run.selfCheck.warningCount === 0 && run.selfCheck.issues.length === 0, JSON.stringify(run.selfCheck.issues))

	// ── 2. 写记忆段后索引摘要 / 原文关键词也要跟上（自检能验证这一点）────
	const segText = '一段用于自检测试的记忆，记着测试那天的天气和一句话。'
	const segFile = paths.segment(DAY, 1)
	mkdirSync(dirname(segFile), { recursive: true })
	writeFileSync(segFile, renderSegmentFile({ id: '20261215-01', date: DAY, keywords: ['自检测试', '天气'], writtenAt: new Date().toISOString(), body: segText }), 'utf8')
	upsertSegment(paths, { id: '20261215-01', date: DAY, seq: 1, path: '档案楼/二层/2026年12月15日-01.md', keywords: ['自检测试', '天气'], summary: summaryOf(segText) }, Date.now())
	const afterSeg = selfCheckRofm(paths)
	check('写记忆段后：摘要与原文关键词已跟上，自检没有 error', afterSeg.ok === true && afterSeg.errorCount === 0, JSON.stringify(afterSeg.issues.filter((i) => i.level === 'error')))
	check('候选还没重建只算提醒，不算错误', afterSeg.warningCount === 1 && afterSeg.issues.some((i) => i.check === 'candidates' && i.level === 'warning'), JSON.stringify(afterSeg.issues))
	const indexNow = loadIndex(paths)
	const idxSeg = indexNow.segments.find((s) => s.id === '20261215-01')
	const idxOrig = indexNow.originals.find((o) => o.date === DAY)
	check('索引摘要与原文关键词口径和 rebuildIndex 一致', idxSeg?.summary === summaryOf(segText) && JSON.stringify([...idxOrig.keywords].sort()) === JSON.stringify(['自检测试', '天气'].sort()), JSON.stringify({ summary: idxSeg?.summary, keywords: idxOrig?.keywords }))

	// 再跑一次真实归档：索引 / 候选都被重建，自检应回到完全干净
	await sleep(1100)
	const run2 = await rofm.run({ date: DAY })
	check('重建后自检完全干净（含候选）', run2.selfCheck?.ok === true && run2.selfCheck?.warningCount === 0 && run2.errors.length === 0, JSON.stringify(run2.selfCheck?.issues))
	const clean = selfCheckRofm(paths)
	check('手动 selfCheckRofm 全通过', clean.ok === true && clean.errorCount === 0 && clean.warningCount === 0 && clean.checks.every((c) => c.ok), JSON.stringify(clean.issues))

	// ── 3. 注入故障：自检必须能抓出来 ───────────────────────────────────
	const indexJsonBase = readFileSync(paths.indexJson, 'utf8')
	const indexMdBase = readFileSync(paths.indexMd, 'utf8')
	{
		const idx = JSON.parse(indexJsonBase)
		idx.segments = []
		writeFileSync(paths.indexJson, JSON.stringify(idx, null, 2) + '\n', 'utf8')
		const bad = selfCheckRofm(paths)
		check('自检发现：索引.json 少了记忆段', bad.ok === false && bad.issues.some((i) => i.check === 'segments' && i.level === 'error'), JSON.stringify(bad.checks))
		writeFileSync(paths.indexJson, indexJsonBase, 'utf8')
	}
	{
		writeFileSync(paths.indexMd, indexMdBase + '\n多出来的一行\n', 'utf8')
		const bad = selfCheckRofm(paths)
		check('自检发现：索引.md 与索引.json 不一致', bad.ok === false && bad.issues.some((i) => i.check === 'index-md' && i.level === 'error'), JSON.stringify(bad.issues))
		writeFileSync(paths.indexMd, indexMdBase, 'utf8')
	}
	{
		const inner = paths.originalInner(DAY)
		const backup = join(root, 'inner.aside')
		renameSync(inner, backup)
		const bad = selfCheckRofm(paths)
		check('自检发现：一层原文有表无里', bad.ok === false && bad.issues.some((i) => i.check === 'originals-pair' && i.level === 'error'), JSON.stringify(bad.checks))
		renameSync(backup, inner)
	}
	{
		const reportFile = join(paths.runDir, `rofm-${run2.runId}.json`)
		const backup = join(root, 'report.aside')
		renameSync(reportFile, backup)
		const bad = selfCheckRofm(paths)
		check('自检发现：state.lastRunId 对应的运行报告不见了', bad.ok === false && bad.issues.some((i) => i.check === 'state' && i.level === 'error'), JSON.stringify(bad.issues))
		renameSync(backup, reportFile)
	}
	{
		const cand = readFileSync(paths.keyringCandidates, 'utf8')
		writeFileSync(paths.keyringCandidates, JSON.stringify({ version: 1, generatedAt: 'x', candidates: [{ keyword: '凭空来的候选', count: 9, dates: [] }] }), 'utf8')
		const bad = selfCheckRofm(paths)
		check('自检发现：候选与索引不同步（只算提醒）', bad.ok === true && bad.warningCount >= 1 && bad.issues.some((i) => i.check === 'candidates' && i.level === 'warning'), JSON.stringify(bad.issues))
		writeFileSync(paths.keyringCandidates, cand, 'utf8')
	}
	{
		mkdirSync(paths.atticSegmentsDir, { recursive: true })
		const orphan = join(paths.atticSegmentsDir, 'orphan.md')
		writeFileSync(orphan, '未入册', 'utf8')
		const bad = selfCheckRofm(paths)
		check('自检发现：阁楼有未入册文件（只算提醒）', bad.ok === true && bad.issues.some((i) => i.check === 'attic' && i.level === 'warning'), JSON.stringify(bad.issues))
		rmSync(orphan, { force: true })
		rmSync(paths.atticDir, { recursive: true, force: true })
	}
	check('故障注入还原后自检恢复全通过', selfCheckRofm(paths).ok === true && selfCheckRofm(paths).issues.length === 0, JSON.stringify(selfCheckRofm(paths).issues))

	// ── 4. 手动远端自检：待归档探针 + 不新写报告 ───────────────────────
	const svc = createUiService({
		paths,
		config,
		audit,
		logger: silentLogger,
		rofm,
		guard: {},
		notifier: {},
		frontDesk: {},
		state,
		refreshScheduler: () => {},
		hostCompat: {},
		retireHooks: {},
	})
	const reportCount = () => readdirSync(paths.runDir).filter((n) => /^rofm-.*\.json$/.test(n)).length
	const reportsBefore = reportCount()
	const sc0 = await svc.rofmSelfCheck()
	const reportsAfter0 = reportCount()
	check('ui-service.rofmSelfCheck：静态检查通过，待归档探针已运行且为 0', sc0.ok === true && sc0.errorCount === 0 && sc0.pending?.checked === true && sc0.pending.events === 0 && sc0.checks.some((c) => c.id === 'pending' && c.ok === true), JSON.stringify({ issues: sc0.issues, pending: sc0.pending }))
	check('待归档探针不往 运行/ 新写报告', reportsBefore === reportsAfter0 && reportsAfter0 > 0, `${reportsBefore} -> ${reportsAfter0}`)
	// 归档后又来了一句新对话：待归档探针应该看见它；仍是提醒，不是 error
	await sleep(50)
	const newTs = Date.now()
	sessions[0].events.push(userEvent(99, newTs, '归档之后刚说的一句话'))
	const sc1 = await svc.rofmSelfCheck()
	check('归档后新来的对话：待归档探针能看见（events ≥ 1）', sc1.pending?.checked === true && sc1.pending.events >= 1 && sc1.pending.dates.includes(dateKey(newTs, TZ)), JSON.stringify(sc1.pending))
	check('待归档只算提醒：ok 仍为 true、warning 增加、pending 检查标为未通过', sc1.ok === true && sc1.errorCount === 0 && sc1.warningCount >= 1 && sc1.checks.some((c) => c.id === 'pending' && c.ok === false), JSON.stringify({ ok: sc1.ok, errors: sc1.errorCount, warnings: sc1.warningCount, issues: sc1.issues }))

	// ── 5. 远端契约登记（只读，不在写方法表）──────────────────────────
	check('远端契约登记 rofmSelfCheck（只读）', REMOTE_METHODS.some((m) => m.name === 'rofmSelfCheck' && m.params?.pending?.type === 'boolean') && !REMOTE_WRITE_METHODS.includes('rofmSelfCheck'))
} catch (e) {
	failed += 1
	console.error('  FAIL 未捕获异常：', e?.stack ?? e)
} finally {
	for (const r of roots) {
		try {
			rmSync(r, { recursive: true, force: true })
		} catch {
			// 忽略
		}
	}
}

console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exitCode = failed === 0 ? 0 : 1
