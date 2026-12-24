#!/usr/bin/env node
/**
 * 0.4.0 自检：运行 → 阁楼。
 *
 * 规则：记忆段默认保留 6 个月（180 天）、原文默认保留 3 个月（90 天）；
 * 只有关键词至少一个且全部为冷 / 沉档的记忆段才参与迁移。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
	atticRead,
	atticView,
	ensureAttic,
	originalWriteTarget,
	planAttic,
	restoreAttic,
	sweepAttic,
} from '../lib/attic.js'
import { normalizeConfig } from '../lib/config.js'
import { checkinHousePackage, createHousePackage, inspectHome } from '../lib/house-package.js'
import { setMemoryRest } from '../lib/memory-rest.js'
import { createPaths } from '../lib/paths.js'
import { recall } from '../lib/recall.js'
import { REMOTE_METHODS, REMOTE_WRITE_METHODS } from '../lib/remote-contract.js'
import { sealHome, unsealHome } from '../lib/seal.js'
import { loadIndex, nextSegmentSeq, rebuildIndex, renderSegmentFile } from '../lib/store.js'
import { createUiService } from '../lib/ui-service.js'
import { isoTime, writeJson } from '../lib/util.js'

const TZ = 'Asia/Shanghai'
const NOW = Date.UTC(2026, 11, 23, 4, 0, 0) // 2026-12-23 12:00 Asia/Shanghai
const DAY = 24 * 60 * 60 * 1000
const roots = []
let failed = 0

function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

function writeSegment(paths, { date, seq, keywords, body, oldDays }) {
	const id = `${date.replace(/-/g, '')}-${String(seq).padStart(2, '0')}`
	const file = paths.segment(date, seq)
	mkdirSync(join(file, '..'), { recursive: true })
	writeFileSync(file, renderSegmentFile({ id, date, keywords, writtenAt: isoTime(NOW - oldDays * DAY), body }), 'utf8')
	const whenSec = Math.floor((NOW - oldDays * DAY) / 1000)
	utimesSync(file, whenSec, whenSec)
	return { id, file, keywords }
}

function writeOriginal(paths, date, kind, text, oldDays) {
	const file = kind === 'table' ? paths.originalTable(date) : paths.originalInner(date)
	mkdirSync(join(file, '..'), { recursive: true })
	writeFileSync(file, text, 'utf8')
	const whenSec = Math.floor((NOW - oldDays * DAY) / 1000)
	utimesSync(file, whenSec, whenSec)
	return file
}

function listFilesRel(dir) {
	const out = []
	const walk = (cur, rel) => {
		if (!existsSync(cur)) return
		for (const name of readdirSync(cur).sort()) {
			const abs = join(cur, name)
			const st = statSync(abs)
			if (st.isDirectory()) walk(abs, rel ? `${rel}/${name}` : name)
			else out.push(rel ? `${rel}/${name}` : name)
		}
	}
	walk(dir, '')
	return out
}

function snapshotHomeState(paths) {
	return {
		archive: listFilesRel(join(paths.root, '档案楼')),
		attic: listFilesRel(paths.atticDir),
		bookMd: readFileSync(paths.atticBook, 'utf8'),
		bookJson: readFileSync(paths.atticBookJson, 'utf8'),
		index: listFilesRel(paths.indexDir).map((rel) => [rel, readFileSync(join(paths.indexDir, rel), 'utf8')]),
	}
}

const root = mkdtempSync(join(tmpdir(), 'rwss-attic-'))
roots.push(root)

try {
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	check('配置默认保留期：记忆段 180 天（6 个月）/ 原文 90 天（3 个月）', config.attic.memoryDays === 180 && config.attic.originalDays === 90)
	const paths = createPaths(root)
	mkdirSync(root, { recursive: true })
	ensureAttic(paths)
	check('首次加载生成空册子与目录', existsSync(paths.atticBook) && existsSync(paths.atticBookJson) && existsSync(paths.atticSegmentsDir) && existsSync(paths.atticOriginalsDir))
	check('空阁楼不算脏屋', inspectHome(paths).pristine === true)
	mkdirSync(paths.keyringDir, { recursive: true })
	writeJson(paths.keyring, {
		version: 1,
		entries: [
			{ keyword: '海风', tier: 'warm', hits: 3 },
			{ keyword: '火车站', tier: 'cold', hits: 1 },
			{ keyword: '沉底', tier: 'sunk', hits: 0 },
			{ keyword: '旧钥匙', tier: 'sunk', hits: 0 },
		],
	})
	// A 关键词「海风」是温档，虽老且刚被 recall 用到 → 不搬（档位就不符合）
	// B 关键词「火车站」是冷档，老且没被用过 → 搬
	// C 关键词「旧钥匙」是沉档但标了「不想提起」 → 不搬
	// G 关键词「沉底」是沉档，老且没被用过 → 搬
	// D 关键词「海风 + 火车站」含温档 → 不搬
	// E 没有关键词 → 不搬
	// F 关键词「未收录」不在钥匙扣 → 不搬
	const a = writeSegment(paths, { date: '2026-09-01', seq: 1, keywords: ['海风'], body: '九月的海风很咸。', oldDays: 110 })
	const b = writeSegment(paths, { date: '2026-08-01', seq: 1, keywords: ['火车站'], body: '八月的火车站台。', oldDays: 140 })
	const c = writeSegment(paths, { date: '2026-07-01', seq: 1, keywords: ['旧钥匙'], body: '七月的一把旧钥匙。', oldDays: 170 })
	const g = writeSegment(paths, { date: '2026-07-15', seq: 1, keywords: ['沉底'], body: '沉在柜子底的信。', oldDays: 160 })
	const d = writeSegment(paths, { date: '2026-06-01', seq: 1, keywords: ['海风', '火车站'], body: '海边火车站。', oldDays: 200 })
	const e = writeSegment(paths, { date: '2026-06-02', seq: 1, keywords: [], body: '没有关键词的一段。', oldDays: 200 })
	const f = writeSegment(paths, { date: '2026-06-03', seq: 1, keywords: ['未收录'], body: '关键词不在钥匙扣里。', oldDays: 200 })
	setMemoryRest(paths, c.id, true, NOW)
	// 一层原文（90 天保留期）：2026-05-10 早于 2026-09-24（90 天前）→ 搬；2026-12-20 新 → 不搬；导入件不搬
	const tOld = writeOriginal(paths, '2026-05-10', 'table', '# 2026年05月10日 — 表层原文\n\n旧的表层。\n', 220)
	const iOld = writeOriginal(paths, '2026-05-10', 'inner', '# 2026年05月10日 — 里层原文\n\n旧的里层。\n', 220)
	const iTextBefore = readFileSync(iOld, 'utf8')
	const importedOld = join(paths.originalsDir, '2026年—05月', '2026年05月11日—导入.md')
	writeFileSync(importedOld, '# 导入\n\n导入件不搬。\n', 'utf8')
	writeOriginal(paths, '2026-12-20', 'table', '# 2026年12月20日 — 表层原文\n\n新的表层。\n', 2)

	rebuildIndex(paths, { now: NOW, timeZone: TZ })
	check('索引里有七段记忆段与旧原文', loadIndex(paths).segments.length === 7 && loadIndex(paths).originals.some((o) => o.date === '2026-05-10'))

	// recall 真正翻到 A → 记下最近使用时间
	const hit = recall(paths, { query: '海风', depth: 'segments', now: NOW, timeZone: TZ, countHits: true })
	check('recall 能找到 A', hit.segments.some((s) => s.id === a.id))
	const usage = JSON.parse(readFileSync(paths.atticUsage, 'utf8'))
	check('recall 后 使用.json 记下 A 的最近使用时间', usage.segments?.[a.id] === isoTime(NOW))
	// 界面预览（countHits:false）不更新使用时间
	recall(paths, { query: '海风', depth: 'segments', now: NOW + 5 * DAY, timeZone: TZ, countHits: false })
	check('预览检索不改写使用时间', JSON.parse(readFileSync(paths.atticUsage, 'utf8')).segments[a.id] === isoTime(NOW))

	// 默认保留期（180 / 90）下：B/G 的 ageDays 分别是 140 / 160，还没到 6 个月 → 不搬；原文 2026-05-10 已超 90 天 → 搬
	const defaultPlan = planAttic(paths, { now: NOW, timeZone: TZ })
	check('默认 6 个月保留：140/160 天的旧段也不搬', defaultPlan.memoryDays === 180 && defaultPlan.segments.length === 0, JSON.stringify(defaultPlan.segments.map((s) => s.id)))
	check('默认 3 个月保留：2026-05-10 的原文可搬', defaultPlan.originalDays === 90 && defaultPlan.originals.length === 1 && defaultPlan.originals[0].date === '2026-05-10')

	// 盘一遍（临时把记忆段门槛调到 30 天验证关键词条件）
	const plan = planAttic(paths, { memoryDays: 30, originalDays: 90, now: NOW, timeZone: TZ })
	check('plan 选中 cold 的 B 与 sunk 的 G', plan.segments.length === 2 && plan.segments.some((s) => s.id === b.id) && plan.segments.some((s) => s.id === g.id), JSON.stringify(plan.segments.map((s) => s.id)))
	check('plan 排除含温档的 A / D、不想提起的 C、无关键词的 E、未收录的 F', !plan.segments.some((s) => [a.id, c.id, d.id, e.id, f.id].includes(s.id)))
	check('plan 选中旧的一天的表+里（2 份），不含导入件和新日期', plan.originals.length === 1 && plan.originals[0].date === '2026-05-10' && plan.originals[0].files.length === 2)
	check('候选条目带上关键词', plan.segments.find((s) => s.id === b.id)?.keywords?.[0] === '火车站')
	check('plan 只读，不动文件', existsSync(b.file) && existsSync(tOld))
	check('非法阈值报错', (() => { try { planAttic(paths, { memoryDays: -1 }); return false } catch { return true } })())

	// 执行整理
	const bTextBefore = readFileSync(b.file, 'utf8')
	const gTextBefore = readFileSync(g.file, 'utf8')
	const tTextBefore = readFileSync(tOld, 'utf8')
	const res = sweepAttic(paths, { memoryDays: 30, originalDays: 90, now: NOW, timeZone: TZ })
	check('sweep 报告搬了 4 个文件（2 段 + 表/里各 1）', res.moved === true && res.entry?.counts.files === 4 && res.entry?.counts.segments === 2 && res.entry?.counts.originalDays === 1 && res.entry?.counts.tables === 1 && res.entry?.counts.inners === 1, JSON.stringify(res.entry?.counts))
	check('B / G 已从档案楼搬到阁楼/记忆段，内容不变', !existsSync(b.file) && !existsSync(g.file) && existsSync(join(paths.atticSegmentsDir, '2026年08月01日-01.md')) && readFileSync(join(paths.atticSegmentsDir, '2026年08月01日-01.md'), 'utf8') === bTextBefore && existsSync(join(paths.atticSegmentsDir, '2026年07月15日-01.md')) && readFileSync(join(paths.atticSegmentsDir, '2026年07月15日-01.md'), 'utf8') === gTextBefore)
	check('旧原文表+里搬到阁楼/原文，档案楼原件已移走', !existsSync(tOld) && !existsSync(iOld) && existsSync(paths.atticTable('2026-05-10')) && existsSync(paths.atticInner('2026-05-10')) && readFileSync(paths.atticTable('2026-05-10'), 'utf8') === tTextBefore && readFileSync(paths.atticInner('2026-05-10'), 'utf8') === iTextBefore)
	check('原文没有关键词，只按日期成对搬（表 + 里都进阁楼）', existsSync(paths.atticTable('2026-05-10')) && existsSync(paths.atticInner('2026-05-10')) && !existsSync(join(paths.originalsDir, '2026年—05月', '2026年05月10日—表.md')) && !existsSync(join(paths.originalsDir, '2026年—05月', '2026年05月10日—里.md')))
	check('A / C / D / E / F / 导入件 / 新原文都留在原处', [a.file, c.file, d.file, e.file, f.file, importedOld, paths.originalTable('2026-12-20')].every((p) => existsSync(p)))
	check('索引重建后不包含搬走的段与原文', !loadIndex(paths).segments.some((s) => s.id === b.id || s.id === g.id) && !loadIndex(paths).originals.some((o) => o.date === '2026-05-10'))
	check('recall 搜不到搬走的 B', !recall(paths, { query: '八月的火车站台', depth: 'segments', now: NOW, timeZone: TZ }).segments.some((s) => s.id === b.id))

	const bookJson = JSON.parse(readFileSync(paths.atticBookJson, 'utf8'))
	const bookMd = readFileSync(paths.atticBook, 'utf8')
	const entry = bookJson.entries[0]
	check('册子 json 记下时间 / 多久之前 / 多少东西', bookJson.entries.length === 1 && entry.at === isoTime(NOW) && entry.memoryDays === 30 && entry.originalDays === 90 && entry.counts.segments === 2 && entry.counts.originalDays === 1 && entry.items.length === 3)
	check('册子 md 写明时间、阈值、数量、冷/沉条件', bookMd.includes('2026-12-23 12:00:00') && bookMd.includes('超过 30 天没用过、且关键词全为冷/沉档的 2 段') && bookMd.includes('早于 90 天前') && bookMd.includes('2026-05-10') && bookMd.includes('合计：4 个文件'))

	// 没有东西可搬时不写空条目
	const res2 = sweepAttic(paths, { memoryDays: 30, originalDays: 90, now: NOW + 1000, timeZone: TZ })
	check('没东西可搬：moved=false 且册子不新增条目', res2.moved === false && JSON.parse(readFileSync(paths.atticBookJson, 'utf8')).entries.length === 1)

	// 就算门槛放到 0 天 / 年龄无限：关键词不符合档位（A 温、D 含温、E 空、F 未收录）和不想提起的 C 仍不搬
	const plan3 = planAttic(paths, { memoryDays: 0, originalDays: 3650, now: NOW + 400 * DAY, timeZone: TZ })
	check('门槛再低也不搬关键词非全冷/沉（或空、未收录）与不想提起的段', plan3.segments.length === 0, JSON.stringify(plan3.segments.map((s) => s.id)))

	// 门槛时间：新的冷档段现在不搬，超过保留期后才搬
	const laterSeg = writeSegment(paths, { date: '2026-09-10', seq: 1, keywords: ['火车站'], body: '九月的站台。', oldDays: 0 })
	const planNow = planAttic(paths, { memoryDays: 30, originalDays: 3650, now: NOW, timeZone: TZ })
	const planLater = planAttic(paths, { memoryDays: 30, originalDays: 3650, now: NOW + 40 * DAY, timeZone: TZ })
	check('冷档新段未到保留期不搬，超过后才搬', !planNow.segments.some((s) => s.id === laterSeg.id) && planLater.segments.some((s) => s.id === laterSeg.id))

	// rofm 重跑旧日期 / 补号
	const target = originalWriteTarget(paths, '2026-05-10')
	check('已入阁的日期写回阁楼，不再落回档案楼', target.inAttic === true && target.table === paths.atticTable('2026-05-10') && target.inner === paths.atticInner('2026-05-10'))
	check('同日期新记忆段补号会避开阁楼里已搬走的编号', nextSegmentSeq(paths, '2026-08-01') === 2)

	// 读阁楼文件
	const rd = atticRead(paths, { rel: '阁楼/册子.md' })
	check('atticRead 能读册子', rd.content.includes('# 阁楼册子') && rd.truncated === false)
	check('atticRead 拒绝阁楼之外的路径', (() => { try { atticRead(paths, { rel: '档案楼/二层/2026年09月01日-01.md' }); return false } catch { return true } })())
	check('atticRead 拒绝越界路径', (() => { try { atticRead(paths, { rel: '阁楼/../索引/索引.json' }); return false } catch { return true } })())

	// 视图（默认阈值 180 / 90）：新写入的 laterSeg 只有 0 天、且日期 9-10 未满默认，无候选；原文也无（旧日已搬）
	const view = atticView(paths, { now: NOW, timeZone: TZ, config })
	check('atticView 返回已存数量、册子、候选与默认阈值 180 / 90', view.counts.files === 4 && view.book.length === 1 && view.defaults.memoryDays === 180 && view.defaults.originalDays === 90 && view.candidates.totals.files === 0)

	// 整屋 / 退房打包都带走阁楼，入住另一处后原样还在
	const movePkg = createHousePackage({ paths, kind: 'move', now: NOW })
	check('整屋包清单包含阁楼与册子', movePkg.manifest.files.some((f) => f.path === '阁楼/册子.md') && movePkg.manifest.files.some((f) => f.path === '阁楼/册子.json') && movePkg.manifest.files.some((f) => f.path === '阁楼/记忆段/2026年08月01日-01.md') && movePkg.manifest.files.some((f) => f.path === '阁楼/记忆段/2026年07月15日-01.md') && movePkg.manifest.files.some((f) => f.path === '阁楼/原文/2026年—05月/2026年05月10日—里.md'))
	check('整屋包 counts 记了阁楼文件数', (movePkg.manifest.counts.attic ?? 0) >= 6, JSON.stringify(movePkg.manifest.counts))
	const checkoutPkg = createHousePackage({ paths, kind: 'checkout', now: NOW + 2000, audit: 'leave', backups: 'leave' })
	check('退房包也带上整个阁楼（册子 / 记忆段 / 原文）', checkoutPkg.manifest.files.some((f) => f.path === '阁楼/册子.md') && checkoutPkg.manifest.files.some((f) => f.path === '阁楼/记忆段/2026年08月01日-01.md') && checkoutPkg.manifest.files.some((f) => f.path === '阁楼/原文/2026年—05月/2026年05月10日—表.md'))

	const destRoot = mkdtempSync(join(tmpdir(), 'rwss-attic-dest-'))
	roots.push(destRoot)
	const destPaths = createPaths(destRoot)
	const result = await checkinHousePackage({ paths: destPaths, buffer: readFileSync(checkoutPkg.file), now: NOW + 5000 })
	check('退房包入住新家成功', result.kind === 'checkout')
	check('新家里的阁楼与册子原样还原', existsSync(join(destPaths.atticBook)) && readFileSync(join(destPaths.atticBook), 'utf8') === bookMd && existsSync(join(destPaths.atticSegmentsDir, '2026年08月01日-01.md')) && existsSync(destPaths.atticInner('2026-05-10')))
	check('新家册子 json 仍是一条记录', JSON.parse(readFileSync(destPaths.atticBookJson, 'utf8')).entries.length === 1)

	// 回归 1：config 默认值统一走 defaultThresholds，atticView / sweepAttic / ui-service.atticSweep 一致；显式传参优先
	const cfgRoot = mkdtempSync(join(tmpdir(), 'rwss-attic-cfg-'))
	roots.push(cfgRoot)
	const { config: cfg } = normalizeConfig({ root: cfgRoot, timeZone: TZ, attic: { memoryDays: 30, originalDays: 30 } }, {})
	const cfgPaths = createPaths(cfgRoot)
	ensureAttic(cfgPaths)
	mkdirSync(cfgPaths.keyringDir, { recursive: true })
	writeJson(cfgPaths.keyring, { version: 1, entries: [{ keyword: '旧站台', tier: 'cold', hits: 0 }] })
	const cfgSeg1 = writeSegment(cfgPaths, { date: '2026-08-01', seq: 1, keywords: ['旧站台'], body: '配置默认 30 天。', oldDays: 140 })
	const cfgOrig1 = writeOriginal(cfgPaths, '2026-10-01', 'table', '# 2026年10月01日 — 表层原文\n\n配置默认原文 30 天。\n', 80)
	const cfgOrig1Inner = writeOriginal(cfgPaths, '2026-10-01', 'inner', '# 2026年10月01日 — 里层原文\n\n配置默认原文 30 天。\n', 80)
	rebuildIndex(cfgPaths, { now: NOW, timeZone: TZ })
	const cfgView = atticView(cfgPaths, { now: NOW, timeZone: TZ, config: cfg })
	check('atticView().defaults 与 config.attic 一致（30 / 30 天）', cfgView.defaults.memoryDays === 30 && cfgView.defaults.originalDays === 30)
	check('atticView 候选：记忆段按 30 天、原文也按 30 天（两者都命中）', cfgView.candidates.segments.some((x) => x.id === cfgSeg1.id) && cfgView.candidates.originals.some((o) => o.date === '2026-10-01'))
	const cfgExplicit = sweepAttic(cfgPaths, { memoryDays: 200, originalDays: 200, now: NOW, timeZone: TZ })
	check('显式阈值优先于 config 默认：200 / 200 时记忆段与原文都不搬', cfgExplicit.moved === false && existsSync(cfgSeg1.file) && existsSync(cfgOrig1) && existsSync(cfgOrig1Inner))
	const cfgSweep = sweepAttic(cfgPaths, { now: NOW, timeZone: TZ, config: cfg })
	check('sweepAttic 省略阈值时走 config 30 / 30，记忆段与原文都搬走', cfgSweep.moved === true && cfgSweep.entry?.memoryDays === 30 && cfgSweep.entry?.originalDays === 30 && cfgSweep.entry?.counts?.segments === 1 && cfgSweep.entry?.counts?.originalDays === 1 && !existsSync(cfgSeg1.file) && !existsSync(cfgOrig1) && !existsSync(cfgOrig1Inner) && existsSync(cfgPaths.atticTable('2026-10-01')) && existsSync(cfgPaths.atticInner('2026-10-01')))
	const cfgSeg2 = writeSegment(cfgPaths, { date: '2026-08-02', seq: 1, keywords: ['旧站台'], body: '界面无参路径走配置默认。', oldDays: 140 })
	const cfgOrig2Table = writeOriginal(cfgPaths, '2026-10-02', 'table', '# 2026年10月02日 — 表层原文\n\n界面无参路径。\n', 80)
	const cfgOrig2Inner = writeOriginal(cfgPaths, '2026-10-02', 'inner', '# 2026年10月02日 — 里层原文\n\n界面无参路径。\n', 80)
	rebuildIndex(cfgPaths, { now: NOW, timeZone: TZ })
	const cfgAudits = []
	const cfgSvc = createUiService({
		paths: cfgPaths,
		config: cfg,
		audit: { append(entry) { cfgAudits.push(entry) } },
		logger: { info() {}, warn() {} },
		rofm: {},
		guard: {},
		notifier: {},
		frontDesk: {},
		state: { load: () => ({}) },
		refreshScheduler: () => {},
		hostCompat: {},
		retireHooks: {},
	})
	const cfgUiExplicit = await cfgSvc.atticSweep({ memoryDays: 200, originalDays: 200 })
	check('ui-service 显式阈值优先：200 / 200 时都不搬', cfgUiExplicit.moved === false && existsSync(cfgSeg2.file) && existsSync(cfgOrig2Table) && existsSync(cfgOrig2Inner))
	const cfgUi = await cfgSvc.atticSweep({})
	check('ui-service.atticSweep({}) 无参路径走 config 30 / 30：记忆段与原文两条路径都搬', cfgUi.moved === true && cfgUi.entry?.memoryDays === 30 && cfgUi.entry?.originalDays === 30 && cfgUi.entry?.counts?.segments === 1 && cfgUi.entry?.counts?.originalDays === 1 && cfgUi.entry?.counts?.tables === 1 && cfgUi.entry?.counts?.inners === 1 && !existsSync(cfgSeg2.file) && existsSync(cfgPaths.atticTable('2026-10-02')) && existsSync(cfgPaths.atticInner('2026-10-02')), JSON.stringify(cfgUi.entry?.counts))
	sealHome(cfgPaths, { note: '搬回封存守卫测试', now: NOW + 1000 })
	let sealedRestoreErr = null
	try { await cfgSvc.atticRestore({ entryId: cfgUi.entry.id }) } catch (e) { sealedRestoreErr = e }
	check('封存期间 atticRestore 被拦，册子记录与阁楼文件都不动', Boolean(sealedRestoreErr) && /封存|只读|不可用/.test(String(sealedRestoreErr.message)) && existsSync(cfgPaths.atticTable('2026-10-02')) && JSON.parse(readFileSync(cfgPaths.atticBookJson, 'utf8')).entries.some((e) => e.id === cfgUi.entry.id))
	unsealHome(cfgPaths, { now: NOW + 1000 })
	const cfgRestored = await cfgSvc.atticRestore({ entryId: cfgUi.entry.id })
	const cfgAfterRestore = atticView(cfgPaths, { now: NOW, timeZone: TZ, config: cfg })
	check('ui-service.atticRestore 按 entryId 整笔搬回这一条、删掉记录并记 attic-restored 审计', cfgRestored.restored === true && cfgRestored.entry?.id === cfgUi.entry.id && cfgRestored.files === 3 && cfgRestored.remainingEntries === 1 && cfgAudits.some((a) => a.kind === 'attic-restored' && a.entryId === cfgUi.entry.id) && existsSync(cfgSeg2.file) && existsSync(cfgOrig2Table) && existsSync(cfgOrig2Inner) && !existsSync(cfgPaths.atticTable('2026-10-02')) && existsSync(cfgPaths.atticTable('2026-10-01')))
	check('ui-service.atticRestore 后只撤掉这一条：旧条目还在、搬回的条目重新成为 config 30 / 30 的候选', cfgAfterRestore.book.length === 1 && cfgAfterRestore.book[0].id === cfgSweep.entry.id && cfgAfterRestore.counts.files === 3 && cfgAfterRestore.candidates.totals.segments === 1 && cfgAfterRestore.candidates.totals.originalDays === 1, JSON.stringify({ counts: cfgAfterRestore.counts, book: cfgAfterRestore.book.map((b) => b.id), totals: cfgAfterRestore.candidates.totals }))

	// 回归 3a：中途 rename 失败（记忆段已搬走后，原文落点被普通文件挡住）→ 自动回滚，全屋状态与失败前一致
	const failRoot = mkdtempSync(join(tmpdir(), 'rwss-attic-fail-'))
	roots.push(failRoot)
	const failPaths = createPaths(failRoot)
	ensureAttic(failPaths)
	mkdirSync(failPaths.keyringDir, { recursive: true })
	writeJson(failPaths.keyring, { version: 1, entries: [{ keyword: '冷站台', tier: 'cold', hits: 0 }] })
	const fseg = writeSegment(failPaths, { date: '2026-08-03', seq: 1, keywords: ['冷站台'], body: '失败回滚测试。', oldDays: 140 })
	writeOriginal(failPaths, '2026-05-10', 'table', '# 2026年05月10日 — 表层原文\n\n旧表。\n', 220)
	writeOriginal(failPaths, '2026-05-10', 'inner', '# 2026年05月10日 — 里层原文\n\n旧里。\n', 220)
	rebuildIndex(failPaths, { now: NOW, timeZone: TZ })
	writeFileSync(join(failPaths.atticOriginalsDir, '2026年—05月'), '占位文件，制造中途失败', 'utf8')
	const beforeFail = snapshotHomeState(failPaths)
	let failErr = null
	try {
		sweepAttic(failPaths, { memoryDays: 30, originalDays: 90, now: NOW, timeZone: TZ })
	} catch (e) {
		failErr = e
	}
	const afterFail = snapshotHomeState(failPaths)
	check('rename 中途失败抛错并带回滚信息', Boolean(failErr) && failErr.atticRecovery?.rolledBack === true && failErr.atticRecovery?.movedBack === 1 && failErr.atticRecovery?.restoredIndex === true && String(failErr.message).includes('已自动搬回 1 个文件'), failErr?.message)
	check('rename 失败回滚后：档案楼 / 阁楼文件数、册子、索引与失败前完全一致', JSON.stringify(afterFail) === JSON.stringify(beforeFail))
	check('rename 失败回滚后：原记忆段回到档案楼、阁楼与册子无新增', existsSync(fseg.file) && !existsSync(join(failPaths.atticSegmentsDir, '2026年08月03日-01.md')) && JSON.parse(afterFail.bookJson).entries.length === 0 && loadIndex(failPaths).segments.some((x) => x.id === fseg.id) && loadIndex(failPaths).originals.some((o) => o.date === '2026-05-10'))

	// 回归 3b：写文件阶段失败（全部文件已搬完、册子 json 已写入后，写册子 md 失败）→ 恢复册子 json / md 与全部文件
	const fwRoot = mkdtempSync(join(tmpdir(), 'rwss-attic-failwrite-'))
	roots.push(fwRoot)
	const fwPaths = createPaths(fwRoot)
	ensureAttic(fwPaths)
	mkdirSync(fwPaths.keyringDir, { recursive: true })
	writeJson(fwPaths.keyring, { version: 1, entries: [{ keyword: '冷站台', tier: 'cold', hits: 0 }] })
	const fwSeg = writeSegment(fwPaths, { date: '2026-08-04', seq: 1, keywords: ['冷站台'], body: '写册子失败回滚。', oldDays: 140 })
	writeOriginal(fwPaths, '2026-05-11', 'table', '# 2026年05月11日 — 表层原文\n\n旧表。\n', 220)
	writeOriginal(fwPaths, '2026-05-11', 'inner', '# 2026年05月11日 — 里层原文\n\n旧里。\n', 220)
	rebuildIndex(fwPaths, { now: NOW, timeZone: TZ })
	// 放一个普通文件占住「非目录占位」路径，配合 Proxy 在第 3 次读取 atticBook（写册子 md）时把落点指到它下面
	writeFileSync(join(fwRoot, '非目录占位'), 'block', 'utf8')
	let bookAccess = 0
	const fwProxy = new Proxy(fwPaths, {
		get(target, prop) {
			if (prop === 'atticBook') {
				bookAccess += 1
				if (bookAccess === 3) return join(fwRoot, '非目录占位', '册子.md')
			}
			return target[prop]
		},
	})
	const beforeFw = snapshotHomeState(fwPaths)
	let fwErr = null
	try {
		sweepAttic(fwProxy, { memoryDays: 30, originalDays: 90, now: NOW, timeZone: TZ })
	} catch (e) {
		fwErr = e
	}
	const afterFw = snapshotHomeState(fwPaths)
	check('写册子阶段失败抛错并带回滚信息', Boolean(fwErr) && fwErr.atticRecovery?.rolledBack === true && fwErr.atticRecovery?.movedBack === 3 && fwErr.atticRecovery?.restoredIndex === true && String(fwErr.message).includes('已自动搬回 3 个文件'), fwErr?.message)
	check('写册子失败回滚后：档案楼 / 阁楼文件数、册子 md+json、索引全部与失败前一致', JSON.stringify(afterFw) === JSON.stringify(beforeFw), JSON.stringify({ beforeFw, afterFw }))
	check('写册子失败回滚后：记忆段与表 / 里都在档案楼，阁楼为空，旧册子仍无记录', existsSync(fwSeg.file) && existsSync(join(fwRoot, '档案楼', '一层', '2026年—05月', '2026年05月11日—表.md')) && existsSync(join(fwRoot, '档案楼', '一层', '2026年—05月', '2026年05月11日—里.md')) && JSON.parse(afterFw.bookJson).entries.length === 0)

	// 回归 3：按日期成组——阁楼里已有当天的表，则整天跳过，不把里单独搬走
	const groupRoot = mkdtempSync(join(tmpdir(), 'rwss-attic-group-'))
	roots.push(groupRoot)
	const groupPaths = createPaths(groupRoot)
	ensureAttic(groupPaths)
	writeOriginal(groupPaths, '2026-05-10', 'table', '档案楼表\n', 220)
	writeOriginal(groupPaths, '2026-05-10', 'inner', '档案楼里\n', 220)
	mkdirSync(join(groupPaths.atticOriginalsDir, '2026年—05月'), { recursive: true })
	writeFileSync(groupPaths.atticTable('2026-05-10'), '阁楼已有表\n', 'utf8')
	const groupRes = sweepAttic(groupPaths, { memoryDays: 30, originalDays: 90, now: NOW, timeZone: TZ })
	check('同一天阁楼已有表时整天跳过，里层不单独搬走', groupRes.moved === false && existsSync(groupPaths.originalTable('2026-05-10')) && existsSync(groupPaths.originalInner('2026-05-10')) && !existsSync(groupPaths.atticInner('2026-05-10')) && groupRes.skipped.some((x) => x.kind === 'original' && x.date === '2026-05-10'))

	// 回归 4：从阁楼搬回（按册子一条整笔退回；预检、单条恢复、回滚）
	const resRoot = mkdtempSync(join(tmpdir(), 'rwss-attic-restore-'))
	roots.push(resRoot)
	const resPaths = createPaths(resRoot)
	ensureAttic(resPaths)
	mkdirSync(resPaths.keyringDir, { recursive: true })
	writeJson(resPaths.keyring, { version: 1, entries: [{ keyword: '冷站台', tier: 'cold', hits: 0 }] })
	const rSeg = writeSegment(resPaths, { date: '2026-08-05', seq: 1, keywords: ['冷站台'], body: '搬回测试段。', oldDays: 140 })
	const rTable = writeOriginal(resPaths, '2026-05-12', 'table', '# 2026年05月12日 — 表层原文\n\n搬回测试旧表。\n', 220)
	const rInner = writeOriginal(resPaths, '2026-05-12', 'inner', '# 2026年05月12日 — 里层原文\n\n搬回测试旧里。\n', 220)
	rebuildIndex(resPaths, { now: NOW, timeZone: TZ })
	const rSweep1 = sweepAttic(resPaths, { memoryDays: 30, originalDays: 3650, now: NOW, timeZone: TZ })
	const rSweep2 = sweepAttic(resPaths, { memoryDays: 3650, originalDays: 90, now: NOW + 1000, timeZone: TZ })
	check('搬回前置：先搬段、后搬原文，册子两条记录', rSweep1.moved === true && rSweep1.entry.counts.segments === 1 && rSweep1.entry.counts.originalDays === 0 && rSweep2.moved === true && rSweep2.entry.counts.segments === 0 && rSweep2.entry.counts.originalDays === 1 && JSON.parse(readFileSync(resPaths.atticBookJson, 'utf8')).entries.length === 2)
	check('找不到的 entryId 会报错且不动文件', (() => { try { restoreAttic(resPaths, { entryId: 'attic-no-such', now: NOW + 2000 }); return false } catch (e) { return String(e.message).includes('没有这一条搬入记录') } })())

	// 预检：档案楼原处已有同名文件 → 整笔拒绝，不动任何文件
	writeFileSync(rSeg.file, '档案楼里新来的同名文件', 'utf8')
	const rBeforeConflict = snapshotHomeState(resPaths)
	let conflictErr = null
	try { restoreAttic(resPaths, { entryId: rSweep1.entry.id, now: NOW + 2000 }) } catch (e) { conflictErr = e }
	const rAfterConflict = snapshotHomeState(resPaths)
	check('搬回预检：档案楼原处已有同名文件 → 报错、整笔不动', Boolean(conflictErr) && String(conflictErr.message).includes('原处已有同名文件') && JSON.stringify(rAfterConflict) === JSON.stringify(rBeforeConflict) && readFileSync(rSeg.file, 'utf8') === '档案楼里新来的同名文件' && existsSync(join(resPaths.atticSegmentsDir, '2026年08月05日-01.md')))
	rmSync(rSeg.file, { force: true })

	// 预检：阁楼里少一份 → 整笔拒绝
	const missingBackup = join(resRoot, 'rSeg.missing-backup.md')
	renameSync(join(resPaths.atticSegmentsDir, '2026年08月05日-01.md'), missingBackup)
	const rBeforeMissing = snapshotHomeState(resPaths)
	let missingErr = null
	try { restoreAttic(resPaths, { entryId: rSweep1.entry.id, now: NOW + 2000 }) } catch (e) { missingErr = e }
	const rAfterMissing = snapshotHomeState(resPaths)
	check('搬回预检：阁楼里少一份 → 报错、整笔不动', Boolean(missingErr) && String(missingErr.message).includes('不在阁楼') && JSON.stringify(rAfterMissing) === JSON.stringify(rBeforeMissing))
	renameSync(missingBackup, join(resPaths.atticSegmentsDir, '2026年08月05日-01.md'))

	// 单条恢复：只回退这一条，另一条仍留在阁楼
	const rRestore1 = restoreAttic(resPaths, { entryId: rSweep1.entry.id, now: NOW + 3000 })
	check('搬回一条（段）：只回退这一条，原文那条仍在阁楼', rRestore1.restored === true && rRestore1.files === 1 && rRestore1.entry.id === rSweep1.entry.id && rRestore1.remainingEntries === 1 && existsSync(rSeg.file) && readFileSync(rSeg.file, 'utf8').includes('搬回测试段') && !existsSync(join(resPaths.atticSegmentsDir, '2026年08月05日-01.md')) && !existsSync(rTable) && existsSync(resPaths.atticTable('2026-05-12')) && JSON.parse(readFileSync(resPaths.atticBookJson, 'utf8')).entries.length === 1 && JSON.parse(readFileSync(resPaths.atticBookJson, 'utf8')).entries[0].id === rSweep2.entry.id)
	check('搬回一条后索引恢复该段、原文仍不在索引', loadIndex(resPaths).segments.some((s) => s.id === rSeg.id) && !loadIndex(resPaths).originals.some((o) => o.date === '2026-05-12') && recall(resPaths, { query: '搬回测试段', depth: 'segments', now: NOW + 3000, timeZone: TZ }).segments.some((s) => s.id === rSeg.id))

	// 搬回中途失败（两个原文文件已搬回后、写册子 md 失败）→ 放回阁楼、恢复册子并重建索引
	const rBeforeRollback = snapshotHomeState(resPaths)
	const rBlocker = join(resRoot, 'r-blocker')
	writeFileSync(rBlocker, 'blocker', 'utf8')
	let resBookAccess = 0
	const rProxy = new Proxy(resPaths, {
		get(target, prop) {
			if (prop === 'atticBook') {
				resBookAccess += 1
				// 1 = existsSync, 2 = readFileSync(oldBookMd), 3 = renderAtticBook 写册子 md
				if (resBookAccess === 3) return join(rBlocker, '册子.md')
			}
			return target[prop]
		},
	})
	let rRollbackErr = null
	try { restoreAttic(rProxy, { entryId: rSweep2.entry.id, now: NOW + 3000 }) } catch (e) { rRollbackErr = e }
	const rAfterRollback = snapshotHomeState(resPaths)
	check('搬回中途失败抛错并带回滚信息（2 个文件放回阁楼）', Boolean(rRollbackErr) && rRollbackErr.atticRecovery?.rolledBack === true && rRollbackErr.atticRecovery?.movedBack === 2 && rRollbackErr.atticRecovery?.restoredIndex === true && String(rRollbackErr.message).includes('放回阁楼'), rRollbackErr?.message)
	check('搬回失败回滚后：档案楼 / 阁楼文件、册子、索引与失败前一致', JSON.stringify(rAfterRollback) === JSON.stringify(rBeforeRollback), JSON.stringify({ before: rBeforeRollback.index, after: rAfterRollback.index }))

	const rRestore2 = restoreAttic(resPaths, { entryId: rSweep2.entry.id, now: NOW + 5000 })
	const rAfter = atticView(resPaths, { now: NOW + 5000, timeZone: TZ })
	check('回滚后重试搬回原文成功：表 + 里回档案楼、册子清空、索引恢复旧原文', rRestore2.restored === true && rRestore2.files === 2 && existsSync(rTable) && existsSync(rInner) && readFileSync(rTable, 'utf8').includes('搬回测试旧表') && readFileSync(rInner, 'utf8').includes('搬回测试旧里') && !existsSync(resPaths.atticTable('2026-05-12')) && !existsSync(resPaths.atticInner('2026-05-12')) && rAfter.counts.files === 0 && rAfter.book.length === 0 && loadIndex(resPaths).originals.some((o) => o.date === '2026-05-12') && existsSync(rSeg.file))

	check('远端契约登记 atticRestore（entryId 必填、属于写方法）', REMOTE_METHODS.some((m) => m.name === 'atticRestore' && m.params?.entryId?.required === true) && REMOTE_WRITE_METHODS.includes('atticRestore'))

} catch (e) {
	failed += 1
	console.error('  FAIL 未捕获异常：', e?.stack ?? e)
} finally {
	for (const r of roots) rmSync(r, { recursive: true, force: true })
}

if (failed > 0) {
	console.error(`\n${failed} 项失败`)
	process.exit(1)
}
console.log('\n全部通过')
