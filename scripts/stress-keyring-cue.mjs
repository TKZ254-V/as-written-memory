#!/usr/bin/env node
/**
 * 钥匙扣线索压力测试（Keyring Cue Stress）。
 *
 *   node scripts/stress-keyring-cue.mjs
 *   npm run stress:keyring-cue
 *
 * 真实调用 installHooks 的 agent/pre-step（假 ctx + 临时目录），分四类：
 *   A. 规模与延迟：2000 词 / 5000 段索引、120KB 长消息、单批 500 / 2000 条、无索引只读兜底；
 *   B. 持续流量：同一天 1000 步、10 天跨天节流、45 天状态清理（30 天保留）；
 *   C. 并发：5 张桌 100 条并发、同词并发、同 messageId 并发重放、混合失败归还；
 *   D. 幂等与体量：重放 300 次不重标、改档后冻结、状态文件大小。
 *
 * 断言只卡宽松上界（防止 O(n²) / 死循环 / 超发），延迟数值按实测打印，供回归对比。
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { installHooks } from '../lib/hooks.js'
import { createNotifier } from '../lib/notify.js'
import { createPaths } from '../lib/paths.js'
import { CUE_MARK, eligibleCueKeywords, keyringCueFile, loadKeyringCueState } from '../lib/keyring-cue.js'
import { renderSegmentFile } from '../lib/store.js'
import { localTimeToMs, writeFileAtomic, writeJson } from '../lib/util.js'

const TZ = 'Asia/Shanghai'
const DAY0 = localTimeToMs({ year: 2026, month: 12, day: 25, hour: 11, minute: 0 }, TZ)
const DAY_MS = 86400000
const realNow = Date.now
Date.now = () => DAY0
const silentLogger = { info() {}, warn() {}, error() {} }
const roots = []
let failed = 0

function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}${detail ? `  [${detail}]` : ''}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

function makeWorld({ nKeywords = 1000, nSegments = 2000, dailyLimit = 3, indexFile = true, realSegmentFiles = 0 } = {}) {
	const root = mkdtempSync(join(tmpdir(), 'rws-stress-cue-'))
	roots.push(root)
	const { config } = normalizeConfig({ root, timeZone: TZ, features: { returningPage: false }, keyringCue: { dailyLimit } }, {})
	const paths = createPaths(root)
	for (const dir of [paths.runDir, paths.auditDir, paths.keyringDir, paths.segmentsDir, paths.indexDir, paths.atticDir, paths.atticSegmentsDir, paths.atticOriginalsDir]) {
		mkdirSync(dir, { recursive: true })
	}
	const entries = []
	for (let i = 0; i < nKeywords; i++) {
		entries.push({
			keyword: `词${i}`,
			tier: i % 3 === 0 ? 'warm' : i % 3 === 1 ? 'cold' : 'hot',
			note: '',
			registeredAt: '2026-12-01T00:00:00.000Z',
			updatedAt: '2026-12-01T00:00:00.000Z',
			hits: 0,
			lastHitAt: null,
		})
	}
	writeJson(paths.keyring, { version: 1, entries })
	if (indexFile) {
		const segments = []
		for (let i = 0; i < nSegments; i++) {
			const k = i % nKeywords
			const keywords = [`词${k}`]
			if (i + 1 < nKeywords) keywords.push(`词${(i + 7) % nKeywords}`)
			segments.push({ id: `20260101-${String(i).padStart(4, '0')}`, date: '2026-01-01', seq: i, path: `档案楼/二层/x${i}.md`, keywords, summary: '摘要' })
		}
		writeJson(paths.indexJson, { version: 1, generatedAt: '2026-12-24T00:00:00.000Z', segments, originals: [] })
	} else if (realSegmentFiles > 0) {
		for (let i = 0; i < realSegmentFiles; i++) {
			const k = i % nKeywords
			const seq = String(i).padStart(4, '0')
			const file = join(paths.segmentsDir, `2026年01月15日-${seq}.md`)
			writeFileAtomic(
				file,
				renderSegmentFile({ id: `20260115-${seq}`, date: '2026-01-15', seq: i, keywords: [`词${k}`], writtenAt: '2026-01-15T10:00:00.000Z', body: '一段旧事。' }),
			)
		}
	}
	const audit = createAudit(paths, { timeZone: TZ })
	return { root, config, paths, audit }
}

function attach(world) {
	const handlers = new Map()
	const ctx = { on: (name, fn) => handlers.set(name, fn), get: () => undefined }
	const notifier = createNotifier({ ctx, paths: world.paths, config: world.config, audit: world.audit, logger: silentLogger })
	const frontDesk = { isCurrentMainAgent: () => false, onPreStep() {}, trackActivity() {} }
	const hooks = installHooks({
		ctx,
		paths: world.paths,
		config: world.config,
		audit: world.audit,
		logger: silentLogger,
		guard: { declare: () => ({ rel: '人格/我是谁.md', inside: true }) },
		notifier,
		frontDesk,
	})
	const step = async (messages, { fail = false, delayMs = 0, sessionId = 'desk-main' } = {}) => {
		const next = async () => {
			if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs))
			if (fail) throw new Error('下游进入步骤失败')
			return { kind: 'enter', messages }
		}
		const agent = { id: sessionId, session: { header: {} } }
		return handlers.get('agent/pre-step')({ agent, messages }, next)
	}
	return { hooks, handlers, step }
}

const msg = (id, text) => ({ id, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] })
const textOf = (out, id) => (out?.messages ?? []).find((m) => m?.id === id)?.content?.[0]?.text ?? ''
const cueCount = (out) => (out?.messages ?? []).filter((m) => typeof m?.content?.[0]?.text === 'string' && m.content[0].text.includes(CUE_MARK)).length
/** 记事簿跨月会轮转成 audit-YYYY-MM.jsonl，这里把当前文件与月分片一起数。 */
const auditLines = (world, kind = 'keyring-cue-injected') => {
	if (!existsSync(world.paths.auditDir)) return 0
	let count = 0
	for (const name of readdirSync(world.paths.auditDir)) {
		if (!name.endsWith('.jsonl')) continue
		const text = readFileSync(join(world.paths.auditDir, name), 'utf8')
		for (const line of text.split('\n')) {
			if (!line.trim()) continue
			try {
				if (JSON.parse(line).kind === kind) count += 1
			} catch {
				// 忽略坏行
			}
		}
	}
	return count
}
const fmt = (n, digits = 2) => Number(n).toFixed(digits)

async function timed(fn) {
	const t0 = performance.now()
	const result = await fn()
	return { result, ms: performance.now() - t0 }
}

try {
	// ------------------------------------------------------------ A. 规模与延迟
	console.log('A. 规模与延迟（2000 词 / 5000 段索引）')
	{
		const w = makeWorld({ nKeywords: 2000, nSegments: 5000, dailyLimit: 3 })
		const t0 = performance.now()
		const elig0 = eligibleCueKeywords(w.paths)
		const firstMs = performance.now() - t0
		const t1 = performance.now()
		let eligN = 0
		for (let i = 0; i < 100; i++) eligN = eligibleCueKeywords(w.paths).length
		const cachedMs = (performance.now() - t1) / 100
		check('首次计算资格 < 200ms；缓存命中后平均 < 2ms', firstMs < 200 && cachedMs < 2 && eligN === elig0.length, `资格词 ${elig0.length} 个；首次 ${fmt(firstMs)}ms；缓存 ${fmt(cachedMs, 3)}ms/次`)

		const h = attach(w)
		const warm = await h.step([msg('warm', '预热缓存，不提关键词')])
		check('预热步不挂线索', cueCount(warm) === 0)

		const { ms: noHitMs } = await timed(async () => {
			for (let i = 0; i < 200; i++) await h.step([msg(`n-${i}`, `今天聊点别的，编号 ${i}，没有关键词。`.repeat(3))])
		})
		check('200 步无命中（大索引缓存已热）：平均 < 10ms/步', noHitMs / 200 < 10, `${fmt(noHitMs / 200, 3)}ms/步，合计 ${fmt(noHitMs, 1)}ms`)

		const bigText = '很长的一段话。'.repeat(20000) + '最后提到了词0'
		const { result: bigOut, ms: bigMs } = await timed(() => h.step([msg('big-1', bigText)]))
		check('120KB 长消息命中：只挂 1 句、原话完整保留、< 200ms', textOf(bigOut, 'big-1') === `${bigText}\n\n（钥匙扣线索：这句话提到了钥匙扣上的“词0”，要不要翻由你。）` && bigMs < 200, `${fmt(bigMs)}ms，消息 ${(bigText.length * 3 / 1024).toFixed(0)}KB（UTF-8）`)

		// 这一天的 3 条额度已用 1 条：下一批 500 条命中消息只应再递 2 条
		const batch = Array.from({ length: 500 }, (_, i) => msg(`b-${i}`, `批量消息 ${i} 提到词${(i % 600) * 3}`))
		const { result: batchOut, ms: batchMs } = await timed(() => h.step(batch))
		check('单批 500 条命中消息 < 500ms，且只递到当日上限（再 2 条）', batchMs < 500 && cueCount(batchOut) === 2 && batchOut.messages.length === 500 && loadKeyringCueState(w.paths).count === 3, `${fmt(batchMs)}ms，本批挂 ${cueCount(batchOut)} 条，未挂消息原样 ${textOf(batchOut, 'b-499').startsWith('批量消息 499')}`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 1500, nSegments: 1500, dailyLimit: 3 })
		const h = attach(w)
		const batch = Array.from({ length: 2000 }, (_, i) => msg(`m-${i}`, `第 ${i} 条消息，提到词${(i % 500) * 3}`))
		const { result: out, ms } = await timed(() => h.step(batch))
		check('单批 2000 条消息（1500 词）：< 1500ms，恰好递 3 条，消息数不变', ms < 1500 && cueCount(out) === 3 && out.messages.length === 2000, `${fmt(ms)}ms，挂 ${cueCount(out)} 条`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 600, indexFile: false, realSegmentFiles: 600 })
		const h = attach(w)
		const { result: out, ms } = await timed(() => h.step([msg('fallback-1', '没有索引时说起词0')]))
		check('无索引只读兜底（600 个记忆段文件）：能命中、< 500ms、不写索引', textOf(out, 'fallback-1').includes('（钥匙扣线索：') && ms < 500 && !existsSync(w.paths.indexJson), `${fmt(ms)}ms`)
		rmSync(w.root, { recursive: true, force: true })
	}

	// ------------------------------------------------------------ B. 持续流量
	console.log('B. 持续流量：同日 1000 步、跨天 10 天、状态 45 天清理')
	{
		const w = makeWorld({ nKeywords: 1000, nSegments: 2000, dailyLimit: 3 })
		const h = attach(w)
		let cued = 0
		const { ms } = await timed(async () => {
			for (let i = 0; i < 1000; i++) {
				const out = await h.step([msg(`q-${i}`, `第 ${i} 条，提到词${(i * 3) % 999}`)])
				cued += cueCount(out)
			}
		})
		const state = loadKeyringCueState(w.paths)
		check('同一天 1000 步命中消息：恰好 3 条线索、状态计数 3、< 8000ms', cued === 3 && state.count === 3 && state.words.length === 3 && auditLines(w) === 3 && ms < 8000, `合计 ${fmt(ms, 0)}ms（${fmt(ms / 1000, 3)}ms/步）`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 300, nSegments: 600, dailyLimit: 3 })
		const h = attach(w)
		let perDayOk = 0
		let totalCued = 0
		for (let day = 0; day < 10; day++) {
			Date.now = () => DAY0 + day * DAY_MS
			let dayCued = 0
			for (let i = 0; i < 15; i++) {
				const out = await h.step([msg(`d${day}-${i}`, `第 ${day} 天第 ${i} 条，提到词${(i * 3) % 200}`)])
				dayCued += cueCount(out)
			}
			totalCued += dayCued
			const st = loadKeyringCueState(w.paths)
			if (dayCued === 3 && st.count === 3) perDayOk += 1
		}
		Date.now = () => DAY0
		check('跨天 10 天（每天 15 条命中）：每天恰好 3 条、共 30 条、审计 30 条', perDayOk === 10 && totalCued === 30 && auditLines(w) === 30, `perDayOk=${perDayOk}/10 total=${totalCued} audit=${auditLines(w)}`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 200, nSegments: 400, dailyLimit: 3 })
		const h = attach(w)
		const words = ['词0', '词3', '词6', '词9', '词12', '词15']
		for (let day = 0; day < 45; day++) {
			Date.now = () => DAY0 + day * DAY_MS
			for (let k = 0; k < 3; k++) await h.step([msg(`long-${day}-${k}`, `第${day}天提到${words[k]}`)])
		}
		Date.now = () => DAY0
		const st = loadKeyringCueState(w.paths)
		const ids = Object.keys(st.messages)
		const keptDays = new Set(ids.map((id) => Number(id.split('-')[1])))
		const minKeptDay = Math.min(...keptDays)
		const size = statSync(keyringCueFile(w.paths)).size
		check('45 天 × 3 条后：30 天窗口外的消息已清理（最早保留第 14 天、第 13 天已清，保留 ≤ 93 条，状态文件 < 64KB）', ids.length <= 93 && minKeptDay >= 14 && ids.includes('long-44-2') && ids.includes('long-14-2') && !ids.includes('long-13-2') && size < 65536, `保留 ${ids.length} 条，最早 day=${minKeptDay}，文件 ${(size / 1024).toFixed(1)}KB`)
		check('清理后审计仍完整（135 条）', auditLines(w) === 135, `audit=${auditLines(w)}`)
		rmSync(w.root, { recursive: true, force: true })
	}

	// ------------------------------------------------------------ C. 并发
	console.log('C. 并发：100 条跨桌并发、同词并发、同 messageId、混合失败')
	{
		const w = makeWorld({ nKeywords: 200, nSegments: 400, dailyLimit: 3 })
		const h = attach(w)
		const outs = await Promise.all(
			Array.from({ length: 100 }, (_, i) =>
				h.step([msg(`c-${i}`, `第 ${i} 条并发，提到词${(i % 60) * 3}`)], { delayMs: 5, sessionId: `desk-${i % 5}` }),
			),
		)
		const cued = outs.reduce((n, out) => n + cueCount(out), 0)
		const st = loadKeyringCueState(w.paths)
		check('5 张桌 100 条消息并发（每日上限 3）：恰好递 3 条、计数 3、审计 3', cued === 3 && st.count === 3 && st.words.length === 3 && new Set(st.words).size === 3 && auditLines(w) === 3, `cued=${cued} count=${st.count} words=${JSON.stringify(st.words)}`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 60, nSegments: 120, dailyLimit: 10 })
		const h = attach(w)
		const outs = await Promise.all(Array.from({ length: 50 }, (_, i) => h.step([msg(`s-${i}`, `都说起了词0`)], { delayMs: 5 })))
		const cued = outs.reduce((n, out) => n + cueCount(out), 0)
		const st = loadKeyringCueState(w.paths)
		check('同词 50 条并发（同词每天 1 次）：只递 1 条、计数 1、审计 1', cued === 1 && st.count === 1 && st.words.join(',') === '词0' && auditLines(w) === 1, `cued=${cued} count=${st.count}`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 30, nSegments: 60, dailyLimit: 5 })
		const h = attach(w)
		const outs = await Promise.all(Array.from({ length: 30 }, () => h.step([msg('same-1', '说起词0')], { delayMs: 5 })))
		const cued = outs.reduce((n, out) => n + cueCount(out), 0)
		check('同 messageId 30 路并发重放：只递 1 次、计数 1、审计 1', cued === 1 && loadKeyringCueState(w.paths).count === 1 && auditLines(w) === 1, `cued=${cued}`)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		const w = makeWorld({ nKeywords: 180, nSegments: 360, dailyLimit: 5 })
		const h = attach(w)
		const tasks = Array.from({ length: 30 }, (_, i) =>
			h.step([msg(`mix-${i}`, `混合并发第 ${i} 条，提到词${(i % 50) * 3}`)], { delayMs: i % 4 === 0 ? 15 : 3, fail: i % 5 === 0 }).then(
				(value) => ({ ok: true, value, id: `mix-${i}`, keyword: `词${(i % 50) * 3}` }),
				() => ({ ok: false, id: `mix-${i}`, keyword: `词${(i % 50) * 3}` }),
			),
		)
		const results = await Promise.all(tasks)
		const delivered = results.filter((r) => r.ok && textOf(r.value, r.id).includes(CUE_MARK))
		const failedIds = results.filter((r) => !r.ok).map((r) => r.id)
		const st = loadKeyringCueState(w.paths)
		const deliveredWords = new Set(delivered.map((r) => r.keyword.toLowerCase()))
		const stateOk =
			st.count === delivered.length &&
			auditLines(w) === delivered.length &&
			delivered.length <= 5 &&
			failedIds.every((id) => !st.messages[id]) &&
			st.words.every((word) => deliveredWords.has(word)) &&
			[...deliveredWords].every((word) => st.words.includes(word))
		check('30 路混合并发（6 路失败）：成功数 = 状态计数 = 审计数 ≤ 上限；失败消息未留记录、词表与成功集合一致', stateOk, `成功 ${delivered.length}，失败 ${failedIds.length}，count=${st.count}，words=${JSON.stringify(st.words)}`)
		rmSync(w.root, { recursive: true, force: true })
	}

	// ------------------------------------------------------------ D. 幂等与体量
	console.log('D. 幂等与冻结：重放 300 次、改档后不重算')
	{
		const w = makeWorld({ nKeywords: 100, nSegments: 200, dailyLimit: 3 })
		const h = attach(w)
		const first = await h.step([msg('idem-1', '重放测试，提到词0')])
		const annotated = textOf(first, 'idem-1')
		const before = JSON.stringify(loadKeyringCueState(w.paths))
		let kept = 0
		for (let round = 0; round < 300; round++) {
			const out = await h.step([msg('idem-1', round % 2 === 0 ? '重放测试，提到词0' : annotated)])
			const text = textOf(out, 'idem-1')
			if (round % 2 === 0 ? !text.includes(CUE_MARK) : text === annotated) kept += 1
		}
		check('同一消息重放 300 次（原始 / 已标注交替）：全部幂等跳过，状态与审计不变', kept === 300 && JSON.stringify(loadKeyringCueState(w.paths)) === before && auditLines(w) === 1, `kept=${kept}/300`)

		// 改档 + 改记忆段：已粘上的标注一个字节不变
		const kr = JSON.parse(readFileSync(w.paths.keyring, 'utf8'))
		for (const entry of kr.entries) if (entry.keyword === '词0') entry.tier = 'hot'
		writeJson(w.paths.keyring, kr)
		writeJson(w.paths.indexJson, { version: 1, generatedAt: '2026-12-25T00:00:00.000Z', segments: [], originals: [] })
		const after = await h.step([msg('idem-1', annotated)])
		check('改档 / 清空索引后已标注消息原样通过（冻住），也不再命中新消息', textOf(after, 'idem-1') === annotated && cueCount(await h.step([msg('idem-2', '再说词0')])) === 0)
		rmSync(w.root, { recursive: true, force: true })
	}
	{
		// 极端：同一条 1000 条消息全含关键词，但当日额度为 1 —— 计划不得 O(n×pool) 拖垮
		const w = makeWorld({ nKeywords: 1000, nSegments: 2000, dailyLimit: 1 })
		const h = attach(w)
		const batch = Array.from({ length: 1000 }, (_, i) => msg(`hot-${i}`, `全都提到词0`))
		const { result: out, ms } = await timed(() => h.step(batch))
		check('1000 条全是同词命中（上限 1）：只递 1 条、< 500ms', cueCount(out) === 1 && ms < 500 && loadKeyringCueState(w.paths).count === 1, `${fmt(ms)}ms`)
		rmSync(w.root, { recursive: true, force: true })
	}
	// ------------------------------------------------------------ E. 跨进程并发
	console.log('E. 跨进程并发：8 个 node 进程同时领取（写锁）')
	{
		const w = makeWorld({ nKeywords: 200, nSegments: 400, dailyLimit: 3 })
		const cueUrl = new URL('../lib/keyring-cue.js', import.meta.url).href
		const pathsUrl = new URL('../lib/paths.js', import.meta.url).href
		const worker = join(w.root, 'mp-worker.mjs')
		writeFileSync(
			worker,
			[
				`import { createPaths } from ${JSON.stringify(pathsUrl)}`,
				`import { claimKeyringCues } from ${JSON.stringify(cueUrl)}`,
				'const [root, widRaw, nowRaw] = process.argv.slice(2)',
				'const wid = Number(widRaw)',
				'const paths = createPaths(root)',
				'const items = Array.from({ length: 3 }, (_, k) => ({ id: `mp-${wid}-${k}`, text: `第 ${wid} 个进程提到词${(wid * 3 + k) * 3}` }))',
				"const r = claimKeyringCues(paths, items, { now: Number(nowRaw), timeZone: 'Asia/Shanghai', dailyLimit: 3 })",
				'process.stdout.write(String(r.plans.length))',
				'',
			].join('\n'),
		)
		const t0 = performance.now()
		const runs = await Promise.all(
			Array.from({ length: 8 }, (_, wid) =>
				new Promise((resolve) => {
					const child = spawn(process.execPath, [worker, w.root, String(wid), String(DAY0)])
					let out = ''
					let err = ''
					child.stdout.on('data', (chunk) => (out += chunk))
					child.stderr.on('data', (chunk) => (err += chunk))
					child.on('close', (code) => resolve({ wid, code, out, err }))
				}),
			),
		)
		const ms = performance.now() - t0
		const total = runs.reduce((n, r) => n + Number(r.out || 0), 0)
		const st = loadKeyringCueState(w.paths)
		check(
			'8 个进程 × 3 条同时领取：合计恰好 3 条、计数 3、词互不相同、无进程报错',
			runs.every((r) => r.code === 0 && r.err === '') && total === 3 && st.count === 3 && st.words.length === 3 && new Set(st.words).size === 3 && Object.keys(st.messages).length === 3,
			`合计 ${fmt(ms, 0)}ms（含 8 次 node 启动），进程结果 [${runs.map((r) => r.out || '0').join(',')}]`,
		)
		rmSync(w.root, { recursive: true, force: true })
	}
} finally {
	Date.now = realNow
	for (const root of roots) {
		try {
			rmSync(root, { recursive: true, force: true })
		} catch {
			// 清理失败不影响结论
		}
	}
}

console.log('')
if (failed === 0) console.log('压力测试全部通过')
else {
	console.error(`${failed} 项失败`)
	process.exitCode = 1
}