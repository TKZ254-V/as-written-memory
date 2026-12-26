#!/usr/bin/env node
/**
 * 0.4.2 自检：钥匙扣线索（Keyring Cue）。
 *
 *   node scripts/verify-keyring-cue.mjs
 *
 * 用临时目录 + 假 ctx 真跑 installHooks 的 agent/pre-step / tools/pre-execute；不碰真实数据。
 * 覆盖：
 *   A. 温 / 冷档关键词命中：一句话线索挂在真人消息后面，原话不动，不带计数 / 时间戳；
 *   B. 热 / 沉档、无记忆段、只想不提起、已入阁楼、系统消息都不触发；
 *   C. 同词每天一次 + 每日上限 + 跨天重置 + dailyLimit 配置；
 *   D. 幂等与冻结：同一条消息只标一次；重载 / 重放 / 文内标记都不重算；下游失败不记账、重试可挂；
 *   E. features.keyringCue=false 完全静默；审计 keyring-cue-injected 字段；写守卫拦手改状态文件；
 *   F. 配置归一化（features.keyringCue / keyringCue.dailyLimit）。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { DEFAULT_CONFIG, normalizeConfig } from '../lib/config.js'
import { createNotifier } from '../lib/notify.js'
import { installHooks } from '../lib/hooks.js'
import {
	buildCueAnnotation,
	buildCueLine,
	CUE_MARK,
	eligibleCueKeywords,
	keyringCueFile,
	KEYRING_CUE_AUDIT_KIND,
	loadKeyringCueState,
} from '../lib/keyring-cue.js'
import { createPaths } from '../lib/paths.js'
import { rebuildIndex, renderSegmentFile } from '../lib/store.js'
import { dateKey, localTimeToMs, writeFileAtomic, writeJson } from '../lib/util.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

const TZ = 'Asia/Shanghai'
const NOW = localTimeToMs({ year: 2026, month: 12, day: 25, hour: 11, minute: 0 }, TZ)
const NEXT_DAY = localTimeToMs({ year: 2026, month: 12, day: 26, hour: 9, minute: 0 }, TZ)
const silentLogger = { info() {}, warn() {}, error() {} }
const roots = []
const realNow = Date.now

function makeRoot() {
	const root = mkdtempSync(join(tmpdir(), 'rws-keyring-cue-'))
	roots.push(root)
	return root
}

function msg(id, text, { source = { kind: 'user' }, role = 'user' } = {}) {
	const m = { id, role, content: [{ type: 'text', text }] }
	if (source !== null) m.source = source
	return m
}

function putSegment(paths, date, seq, keywords, body = '一段旧事。') {
	const [y, m, d] = date.split('-')
	const id = `${y}${m}${d}-${String(seq).padStart(2, '0')}`
	const file = paths.segment(date, seq)
	writeFileAtomic(file, renderSegmentFile({ id, date, keywords, writtenAt: `${date}T10:00:00.000Z`, body }))
	return id
}

function putKeyring(paths, entries) {
	writeJson(paths.keyring, {
		version: 1,
		entries: entries.map(([keyword, tier]) => ({ keyword, tier, note: '', registeredAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', hits: 0, lastHitAt: null })),
	})
}

function makeWorld({ configPatch = {}, keyring = [], segments = [], rebuild = true, files = (paths) => {} } = {}) {
	const root = makeRoot()
	const { config } = normalizeConfig({ root, timeZone: TZ, features: { returningPage: false }, ...configPatch }, {})
	const paths = createPaths(root)
	for (const dir of [paths.runDir, paths.auditDir, paths.keyringDir, paths.segmentsDir, paths.indexDir, paths.atticDir, paths.atticSegmentsDir, paths.atticOriginalsDir]) {
		mkdirSync(dir, { recursive: true })
	}
	if (keyring.length > 0) putKeyring(paths, keyring)
	const restIds = []
	for (const seg of segments) {
		const id = putSegment(paths, seg.date ?? '2026-12-01', seg.seq ?? 1, seg.keywords)
		if (seg.rest) restIds.push({ id, at: '2026-12-20T00:00:00.000Z' })
	}
	if (restIds.length > 0) writeJson(paths.memoryRest, { version: 1, items: restIds })
	if (files) files(paths)
	if (rebuild) rebuildIndex(paths, { now: NOW })
	const audit = createAudit(paths, { timeZone: TZ })
	return { root, config, paths, audit }
}

function attachHooks(world) {
	const handlers = new Map()
	const ctx = {
		on(name, fn) {
			handlers.set(name, fn)
		},
		get() {
			return undefined
		},
	}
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
	const step = async (messages, { fail = false, agent = { id: 'desk-main', session: { header: {} } }, delayMs = 0, nextKind = 'enter' } = {}) => {
		const next = async () => {
			if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs))
			if (fail) throw new Error('下游进入步骤失败')
			return { kind: nextKind, messages }
		}
		return handlers.get('agent/pre-step')({ agent, messages }, next)
	}
	const preExecute = async (exec) => handlers.get('tools/pre-execute')(exec, async () => ({ kind: 'allow' }))
	return { hooks, handlers, step, preExecute }
}

function textOf(out, id) {
	const m = (out?.messages ?? []).find((x) => x?.id === id)
	return m?.content?.[0]?.text
}

function auditOf(world, kind = KEYRING_CUE_AUDIT_KIND) {
	if (!existsSync(world.paths.audit)) return []
	return readFileSync(world.paths.audit, 'utf8')
		.trim()
		.split('\n')
		.filter(Boolean)
		.map((line) => JSON.parse(line))
		.filter((item) => item.kind === kind)
}

Date.now = () => NOW

try {
	// ---------------------------------------------------------------- A
	console.log('A. 温 / 冷档命中：一句话线索挂在真人消息后面，原话不动')
	{
		const w = makeWorld({
			keyring: [
				['海边', 'warm'],
				['灯塔', 'cold'],
			],
			segments: [
				{ date: '2026-12-01', seq: 1, keywords: ['海边'] },
				{ date: '2026-12-02', seq: 1, keywords: ['灯塔'] },
			],
		})
		const h = attachHooks(w)
		const out = await h.step([msg('u-1', '周末想再去一次海边')])
		const text = textOf(out, 'u-1')
		const cue = buildCueLine('海边')
		check('温档关键词命中：消息后面挂了一句线索', typeof text === 'string' && text.startsWith('周末想再去一次海边\n\n') && text.includes(cue), text)
		check('线索文案与定稿示例逐字一致', cue === '这句话提到了钥匙扣上的“海边”，要不要翻由你。', cue)
		check('标注带固定文内标记（供幂等跳过）', text.includes(CUE_MARK) && text.endsWith(`${buildCueAnnotation('海边')}`))
		check('只递一句话、不带计数与时间戳', !/\d{4}|\d{1,2}:\d{2}|第\s*\d+|\d+\s*(条|次)/.test(cue) && text.split('要不要翻由你。').length === 2, cue)
		check('原话一字不改（只在后面追加）', text.slice(0, '周末想再去一次海边'.length) === '周末想再去一次海边')
		check('不附记忆段正文', !text.includes('一段旧事'))

		const cold = await h.step([msg('u-2', '那座灯塔还亮着吗')])
		check('冷档关键词也触发', textOf(cold, 'u-2')?.includes(buildCueLine('灯塔')))
		const coldAudit = auditOf(w)
		check('审计 keyring-cue-injected 记了 2 条，字段齐全', coldAudit.length === 2 && coldAudit[0].messageId === 'u-1' && coldAudit[0].keyword === '海边' && coldAudit[0].tier === 'warm' && coldAudit[0].text === cue && coldAudit[0].day === '2026-12-25' && coldAudit[1].keyword === '灯塔' && coldAudit[1].tier === 'cold', JSON.stringify(coldAudit))
	}

	// ---------------------------------------------------------------- B
	console.log('B. 排除项：热 / 沉档、无记忆段、不想提起、阁楼、系统消息都不触发')
	{
		const w = makeWorld({
			keyring: [
				['热词', 'hot'],
				['沉词', 'sunk'],
				['空挂词', 'cold'],
				['秘密', 'warm'],
				['阁楼旧事', 'cold'],
				['两段词', 'warm'],
			],
			segments: [
				{ date: '2026-12-01', seq: 1, keywords: ['热词', '沉词'] },
				{ date: '2026-12-02', seq: 1, keywords: ['秘密'], rest: true },
				{ date: '2026-12-03', seq: 1, keywords: ['两段词'] },
				{ date: '2026-12-04', seq: 1, keywords: ['两段词'], rest: true },
			],
			files(paths) {
				// 阁楼里的记忆段（不进索引，与 attic sweep 后的状态一致）
				const [y, m, d] = '2026-11-01'.split('-')
				writeFileAtomic(join(paths.atticSegmentsDir, `${y}年${m}月${d}日-01.md`), renderSegmentFile({ id: '20261101-01', date: '2026-11-01', keywords: ['阁楼旧事'], writtenAt: '2026-11-01T10:00:00.000Z', body: '早就收进阁楼了。' }))
			},
		})
		// 两段词：live 段(20261203-01) + resting 段(20261204-01) → 整词不触发
		const restJson = JSON.parse(readFileSync(w.paths.memoryRest, 'utf8'))
		restJson.items.push({ id: '20261204-01', at: '2026-12-20T00:00:00.000Z' })
		writeJson(w.paths.memoryRest, restJson)

		const eligible = eligibleCueKeywords(w.paths).map((e) => e.keyword)
		check('有资格的线索词只剩温 / 冷且挂在可翻记忆段上的词', eligible.length === 0, JSON.stringify(eligible))
		const h = attachHooks(w)
		const out = await h.step([
			msg('u-1', '今天聊了热词、沉词、空挂词、秘密、阁楼旧事、两段词'),
			msg('u-2', '系统注入里提到海边', { source: { kind: 'ru-wo-su-shu' } }),
			msg('u-3', '亲戚消息里提到热词', { source: { kind: 'system' } }),
			msg('u-4', '没有来源提到冷词', { source: null }),
		])
		for (const id of ['u-1', 'u-2', 'u-3', 'u-4']) {
			check(`${id} 不挂线索、原文不动`, !textOf(out, id)?.includes(CUE_MARK), textOf(out, id))
		}
		check('没有产生线索审计，也没有写状态文件', auditOf(w).length === 0 && !existsSync(keyringCueFile(w.paths)))

		// 只挂在有主桌可翻的记忆段上的另一个世界：热 / 沉档被静默
		const w2 = makeWorld({
			keyring: [
				['热词', 'hot'],
				['沉词', 'sunk'],
				['温词', 'warm'],
			],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['热词', '沉词', '温词'] }],
		})
		const h2 = attachHooks(w2)
		const out2 = await h2.step([msg('a', '今天又说起热词和沉词')])
		check('热档与沉档静默（同一段里只有温词有资格）', !textOf(out2, 'a')?.includes(CUE_MARK) && eligibleCueKeywords(w2.paths).map((e) => e.keyword).join(',') === '温词', JSON.stringify(eligibleCueKeywords(w2.paths)))
		const out3 = await h2.step([msg('b', '还是热词和沉词，也有温词')])
		check('同一句里混着热词 / 沉词 / 温词时只提温词', textOf(out3, 'b')?.includes(buildCueLine('温词')) && !textOf(out3, 'b')?.includes('热词，') && textOf(out3, 'b')?.split(CUE_MARK).length === 2, textOf(out3, 'b'))
	}

	// ---------------------------------------------------------------- B2 索引为空时的只读兜底
	console.log('B2. 索引文件不存在时只读扫描二层（不写索引），仍能命中')
	{
		const w = makeWorld({ keyring: [['旧唱片', 'cold']], segments: [{ date: '2026-12-01', seq: 1, keywords: ['旧唱片'] }], rebuild: false })
		const before = existsSync(w.paths.indexJson)
		const h = attachHooks(w)
		const out = await h.step([msg('u-1', '翻出那张旧唱片')])
		check('没建过索引也能命中线索', textOf(out, 'u-1')?.includes(buildCueLine('旧唱片')))
		check('pre-step 不写索引文件（只读扫描）', before === false && existsSync(w.paths.indexJson) === false)
	}

	// ---------------------------------------------------------------- C
	console.log('C. 节流：同词每天一次、每日上限、跨天重置、dailyLimit 可配')
	{
		const w = makeWorld({
			keyring: [
				['海边', 'warm'],
				['灯塔', 'cold'],
				['旧唱片', 'cold'],
				['站台', 'warm'],
			],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['海边', '灯塔', '旧唱片', '站台'] }],
		})
		const h = attachHooks(w)
		const first = await h.step([msg('u-1', '想去海边')])
		check('第一条：海边', textOf(first, 'u-1')?.includes(buildCueLine('海边')))
		const again = await h.step([msg('u-2', '又想起海边')])
		check('同词当天第二次命中不递（同词冷却）', !textOf(again, 'u-2')?.includes(CUE_MARK), textOf(again, 'u-2'))
		const other = await h.step([msg('u-3', '灯塔那边呢')])
		check('换个词还能递（同词冷却不占别的词）', textOf(other, 'u-3')?.includes(buildCueLine('灯塔')))
		const third = await h.step([msg('u-4', '那张旧唱片还在吗')])
		check('第 3 条：旧唱片', textOf(third, 'u-4')?.includes(buildCueLine('旧唱片')))
		const fourth = await h.step([msg('u-5', '站台空了吗')])
		check('每日上限 3 条：第 4 条不再递', !textOf(fourth, 'u-5')?.includes(CUE_MARK) && loadKeyringCueState(w.paths).count === 3, textOf(fourth, 'u-5'))
		const view = loadKeyringCueState(w.paths)
		check('状态记下今天的计数与已递词', view.day === '2026-12-25' && view.count === 3 && view.words.join(',') === '海边,灯塔,旧唱片', JSON.stringify(view.words))
		check('审计仍只有 3 条', auditOf(w).length === 3)

		Date.now = () => NEXT_DAY
		const nextDay = await h.step([msg('u-6', '第二天还是想去海边')])
		check('跨天重置：海边可以再递', textOf(nextDay, 'u-6')?.includes(buildCueLine('海边')) && loadKeyringCueState(w.paths).day === '2026-12-26' && loadKeyringCueState(w.paths).count === 1)
		check('跨天已递词清空（只留今天的）', loadKeyringCueState(w.paths).words.join(',') === '海边')
		Date.now = () => NOW

		// dailyLimit 可配：5 条
		const w5 = makeWorld({
			configPatch: { keyringCue: { dailyLimit: 5 } },
			keyring: [
				['苹果', 'warm'],
				['香蕉', 'warm'],
				['橘子', 'warm'],
				['葡萄', 'warm'],
				['西瓜', 'warm'],
				['樱桃', 'warm'],
			],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['苹果', '香蕉', '橘子', '葡萄', '西瓜', '樱桃'] }],
		})
		const h5 = attachHooks(w5)
		let delivered = 0
		for (const [i, word] of ['苹果', '香蕉', '橘子', '葡萄', '西瓜', '樱桃'].entries()) {
			const out = await h5.step([msg(`m-${i + 1}`, `今天想吃${word}`)])
			if (textOf(out, `m-${i + 1}`)?.includes(CUE_MARK)) delivered += 1
		}
		check('dailyLimit=5 时当天可以递 5 条，第 6 条止步', delivered === 5 && loadKeyringCueState(w5.paths).count === 5, String(delivered))
	}

	// ---------------------------------------------------------------- D
	console.log('D. 幂等与冻结：同一条消息只标一次；重载 / 重放 / 下游失败')
	{
		const w = makeWorld({
			keyring: [
				['海边', 'warm'],
				['灯塔', 'cold'],
			],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['海边', '灯塔'] }],
		})
		const h = attachHooks(w)
		// 下游失败：不记账，重试还能挂
		let threw = false
		try {
			await h.step([msg('u-1', '周末去海边')], { fail: true })
		} catch {
			threw = true
		}
		const afterFail = existsSync(keyringCueFile(w.paths)) ? loadKeyringCueState(w.paths) : { count: 0, words: [], messages: {} }
		check(
			'下游进入步骤失败时向上抛出，领取的线索已归还（计数 0、无词、无消息记录、无审计）',
			threw && auditOf(w).length === 0 && afterFail.count === 0 && afterFail.words.length === 0 && Object.keys(afterFail.messages).length === 0,
			JSON.stringify(afterFail),
		)

		// 下游没进入步骤（非 enter）：原样返回，同样归还
		const skipped = await h.step([msg('u-skip', '也想去海边')], { nextKind: 'skip' })
		const afterSkip = loadKeyringCueState(w.paths)
		check('下游返回非 enter 时归还领取，不记账不写审计', skipped?.kind === 'skip' && afterSkip.count === 0 && afterSkip.words.length === 0 && afterSkip.messages['u-skip'] === undefined && auditOf(w).length === 0, JSON.stringify(afterSkip))

		const first = await h.step([msg('u-1', '周末去海边')])
		check('重试成功：挂上线索并记账 1 次', textOf(first, 'u-1')?.includes(buildCueLine('海边')) && loadKeyringCueState(w.paths).count === 1 && auditOf(w).length === 1)

		// 同一条消息（原始未标文本 + 同一 id）重放：跳过
		const replay = await h.step([msg('u-1', '周末去海边')])
		check('同一条消息重放不重标（状态按 messageId 幂等）', !textOf(replay, 'u-1')?.includes(CUE_MARK) && auditOf(w).length === 1 && loadKeyringCueState(w.paths).messages['u-1']?.text === buildCueLine('海边'))

		// 已标过的消息（带标记）再次经过：一个字节都不改
		const annotatedText = textOf(first, 'u-1')
		const pass = await h.step([msg('u-1', annotatedText)])
		check('已标注的消息再次进入步骤：原样通过、不重算不重写', textOf(pass, 'u-1') === annotatedText && auditOf(w).length === 1)

		// 模拟重载：重新 installHooks，同一份磁盘状态
		const h2 = attachHooks(w)
		const afterReload = await h2.step([msg('u-1', '周末去海边')])
		check('插件重载后同一条消息仍不重标', !textOf(afterReload, 'u-1')?.includes(CUE_MARK) && auditOf(w).length === 1)

		// 改档 / 删段之后，已冻住的线索文案不变
		putKeyring(w.paths, [['灯塔', 'cold']])
		rmSync(join(w.paths.segmentsDir, '2026年12月01日-01.md'), { force: true })
		rebuildIndex(w.paths, { now: NOW })
		const frozen = await h2.step([msg('u-1', annotatedText)])
		check('钥匙扣改档 / 记忆段变动后，已投递的线索不重算（冻住）', textOf(frozen, 'u-1') === annotatedText && loadKeyringCueState(w.paths).messages['u-1']?.keyword === '海边')

		// 状态文件丢失时，文内标记兜底：带标记的消息不会二次挂
		rmSync(keyringCueFile(w.paths), { force: true })
		const markerOnly = await h2.step([msg('u-1', `${annotatedText}`)])
		check('状态文件丢了也有文内标记兜底：不二次挂', textOf(markerOnly, 'u-1') === annotatedText && !existsSync(keyringCueFile(w.paths)))
	}

	// ---------------------------------------------------------------- E
	console.log('E. 开关、审计字段、状态文件写守卫')
	{
		const w = makeWorld({
			configPatch: { features: { returningPage: false, keyringCue: false } },
			keyring: [['海边', 'warm']],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['海边'] }],
		})
		const h = attachHooks(w)
		const off = await h.step([msg('u-1', '周末去海边')])
		check('features.keyringCue=false：消息原样不动、无状态、无审计', textOf(off, 'u-1') === '周末去海边' && !existsSync(keyringCueFile(w.paths)) && auditOf(w).length === 0)

		// 写守卫：任何工具不能直接改 运行/keyring-cue.json
		const denied = await h.preExecute({ name: 'write_file', arguments: { file_path: keyringCueFile(w.paths) }, agent: { id: 'desk-main' } })
		const deniedAudit = auditOf(w, 'main-desk-denied').filter((a) => a.action === 'keyring-cue-state-write')
		check('直接写 运行/keyring-cue.json 被主桌写守卫拦下并记审计', denied?.kind === 'deny' && denied.reason.includes('运行/keyring-cue.json') && deniedAudit.length === 1, JSON.stringify(denied))
		const allowed = await h.preExecute({ name: 'read_file', arguments: { file_path: keyringCueFile(w.paths) }, agent: { id: 'desk-main' } })
		check('只读 运行/keyring-cue.json 不被拦', allowed?.kind === 'allow', JSON.stringify(allowed))
	}

	// ---------------------------------------------------------------- G
	console.log('G. 并发：同时进来的多条消息也守住每日上限、同词每天一次与 messageId 幂等')
	{
		const w = makeWorld({
			configPatch: { keyringCue: { dailyLimit: 3 } },
			keyring: [['苹果', 'warm'], ['香蕉', 'warm'], ['橘子', 'warm'], ['葡萄', 'warm'], ['西瓜', 'warm'], ['樱桃', 'warm']],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['苹果', '香蕉', '橘子', '葡萄', '西瓜', '樱桃'] }],
		})
		const h = attachHooks(w)
		const words = ['苹果', '香蕉', '橘子', '葡萄', '西瓜', '樱桃']
		const outs = await Promise.all(
			Array.from({ length: 40 }, (_, i) => h.step([msg(`c-${i}`, `并发第 ${i} 条，提到${words[i % words.length]}`)], { delayMs: 5 })),
		)
		const cued = outs.filter((out, i) => textOf(out, `c-${i}`)?.includes(CUE_MARK)).length
		const state = loadKeyringCueState(w.paths)
		check('40 条不同消息并发（每日上限 3）：只递 3 条，状态计数 3', cued === 3 && state.count === 3 && auditOf(w).length === 3, `cued=${cued} count=${state.count} audit=${auditOf(w).length}`)
		check('并发下同词不重复：已递词 3 个且互不相同', state.words.length === 3 && new Set(state.words).size === 3, JSON.stringify(state.words))
	}
	{
		const w = makeWorld({
			configPatch: { keyringCue: { dailyLimit: 10 } },
			keyring: [['海边', 'warm'], ['灯塔', 'cold']],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['海边', '灯塔'] }],
		})
		const h = attachHooks(w)
		const outs = await Promise.all(Array.from({ length: 20 }, (_, i) => h.step([msg(`s-${i}`, `都说起了海边`), ], { delayMs: 5 })))
		const cued = outs.filter((out, i) => textOf(out, `s-${i}`)?.includes(CUE_MARK)).length
		const state = loadKeyringCueState(w.paths)
		check('20 条同词并发（同词每天一次）：只递 1 条、计数 1', cued === 1 && state.count === 1 && state.words.join(',') === '海边' && auditOf(w).length === 1, `cued=${cued} count=${state.count} words=${JSON.stringify(state.words)}`)
	}
	{
		const w = makeWorld({
			keyring: [['灯塔', 'cold']],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['灯塔'] }],
		})
		const h = attachHooks(w)
		const outs = await Promise.all(Array.from({ length: 15 }, () => h.step([msg('same-1', '说起灯塔')], { delayMs: 5 })))
		const cued = outs.filter((out) => textOf(out, 'same-1')?.includes(CUE_MARK)).length
		check('同一条 messageId 并发重放：只递 1 次、只记 1 条审计', cued === 1 && loadKeyringCueState(w.paths).count === 1 && auditOf(w).length === 1, `cued=${cued} audit=${auditOf(w).length}`)
	}
	{
		// 并发里一半失败：成功的照常记账，失败的额度归还
		const w = makeWorld({
			configPatch: { keyringCue: { dailyLimit: 2 } },
			keyring: [['海边', 'warm'], ['灯塔', 'cold'], ['旧唱片', 'cold']],
			segments: [{ date: '2026-12-01', seq: 1, keywords: ['海边', '灯塔', '旧唱片'] }],
		})
		const h = attachHooks(w)
		const results = await Promise.allSettled([
			h.step([msg('f-1', '去海边')], { fail: true, delayMs: 10 }),
			h.step([msg('f-2', '看灯塔')], { delayMs: 2 }),
			h.step([msg('f-3', '翻旧唱片')], { delayMs: 2 }),
		])
		const state = loadKeyringCueState(w.paths)
		const fulfilled = results.filter((r) => r.status === 'fulfilled' && textOf(r.value, r.value.messages[0].id)?.includes(CUE_MARK)).length
		// f-1 在等待下游时占着 1 条额度，f-3 当时看到额度用完 → 先少投一条；f-1 失败后归还，后续重试可再挂
		check('并发混合失败：失败的那笔归还额度（海边从已递词移除、计数退回 1）', results[0].status === 'rejected' && fulfilled === 1 && state.count === 1 && auditOf(w).length === 1 && !state.messages['f-1'] && !state.words.includes('海边') && state.words.join(',') === '灯塔', `fulfilled=${fulfilled} count=${state.count} words=${JSON.stringify(state.words)}`)
		const retry = await h.step([msg('f-3', '翻旧唱片')])
		const state2 = loadKeyringCueState(w.paths)
		check('归还后的额度可被后续消息使用（f-3 递出旧唱片，计数 2）', textOf(retry, 'f-3')?.includes(buildCueLine('旧唱片')) && state2.count === 2 && state2.words.includes('旧唱片') && auditOf(w).length === 2, `count=${state2.count} words=${JSON.stringify(state2.words)}`)
	}

	// ---------------------------------------------------------------- F
	console.log('F. 配置归一化')
	{
		const { config, warnings } = normalizeConfig({ keyringCue: { dailyLimit: 5 } }, {})
		check('keyringCue.dailyLimit 可配（5）', config.keyringCue.dailyLimit === 5 && warnings.length === 0, JSON.stringify(config.keyringCue))
		check('keyringCue.dailyLimit 越界夹到 10 / 非法回退 3', normalizeConfig({ keyringCue: { dailyLimit: 99 } }, {}).config.keyringCue.dailyLimit === 10 && normalizeConfig({ keyringCue: { dailyLimit: 'x' } }, {}).config.keyringCue.dailyLimit === DEFAULT_CONFIG.keyringCue.dailyLimit)
		check('features.keyringCue 默认开，可显式关', DEFAULT_CONFIG.features.keyringCue === true && normalizeConfig({ features: { keyringCue: false } }, {}).config.features.keyringCue === false)
		check('默认每日上限在建议区间 3–5 内', DEFAULT_CONFIG.keyringCue.dailyLimit >= 3 && DEFAULT_CONFIG.keyringCue.dailyLimit <= 5)
		check('时区换日按配置时区算（UTC 仍是 25 日、上海已 26 日）', dateKey(NOW, TZ) === '2026-12-25' && dateKey(NOW, 'UTC') === '2026-12-25' && dateKey(localTimeToMs({ year: 2026, month: 12, day: 26, hour: 1, minute: 0 }, TZ), 'UTC') === '2026-12-25')
	}
} finally {
	Date.now = realNow
	for (const root of roots) {
		try {
			rmSync(root, { recursive: true, force: true })
		} catch {
			// 临时目录清理失败不影响结论
		}
	}
}

console.log('')
if (failed === 0) console.log('全部通过')
else {
	console.error(`${failed} 项失败`)
	process.exitCode = 1
}