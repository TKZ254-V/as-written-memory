#!/usr/bin/env node
/**
 * 人格历史 / 印象卡护栏 / 每日改写提醒 自检（0.3.0）。
 *
 *   node scripts/verify-persona-history.mjs
 *
 * 全部在临时目录里跑，不碰真实数据；Date.now 固定在一个本地日，结果可复现。
 * 覆盖：快照时机与内容（不含「我改过」）、快照命名与不撞名、读历史与读某版、
 * 印象卡 replace / append 被拒（工具层 + persona.js 层）、observe / consolidate 正常、
 * 导入 / 撤销 / 打卡快照、每日第 4 次提醒及同日只记一行、按本地日期计数、其它 kind 不受影响、
 * 隐私路径在 人格/历史 且 guard 对新快照不误报管理员改动。
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createDiaryGuard } from '../lib/diary-guard.js'
import {
	IMPRESSION_MODE_ERROR,
	PERSONA_CHANGE_TITLE,
	PERSONA_HISTORY_DIRNAME,
	PERSONA_REMINDER_MARK,
	PERSONA_TEMPLATES,
	PERSONA_TITLES,
	countPersonaRewrites,
	hasReminderForDay,
	importPersonaFile,
	listPersonaHistory,
	personaHistoryDir,
	readHumanImpression,
	readPersonaFile,
	readPersonaHistoryVersion,
	writeHumanImpression,
	writePersonaFile,
} from '../lib/persona.js'
import { createPaths } from '../lib/paths.js'
import { createTools } from '../lib/tools.js'

const TZ = 'Asia/Shanghai'
const NOW = Date.parse('2026-12-22T04:00:00.123Z') // 2026-12-22 12:00:00.123 Asia/Shanghai
const TODAY = '2026-12-22'
const NAME_RE = /^\d{8}T\d{9}Z-(append|replace|observe|consolidate|checkin|import|revert)\.md$/

const REAL_NOW = Date.now
Date.now = () => NOW

let passed = 0
let failed = 0
function check(name, cond, detail = '') {
	if (cond) {
		passed += 1
		console.log(`  ok   ${name}`)
	} else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}
async function errorOf(fn) {
	try {
		await fn()
		return ''
	} catch (e) {
		return String(e?.message ?? e)
	}
}
function baseOf(content) {
	const idx = content.search(/^## 我改过\s*$/m)
	if (idx < 0) return content
	return content.slice(0, idx).replace(/\n+$/, '\n')
}
/** 三份人格「我改过」里所有提醒行（跨文件检测用）。 */
function listMarkerLines(paths) {
	const out = []
	for (const kind of ['identity', 'habits', 'impression']) {
		let text = ''
		try {
			text = readFileSync(paths.persona(kind), 'utf8')
		} catch {
			continue
		}
		for (const line of text.split('\n')) {
			if (line.includes(PERSONA_REMINDER_MARK)) out.push({ kind, line })
		}
	}
	return out
}
function snapshotOf(root, rel) {
	return readFileSync(join(root, rel), 'utf8')
}
async function withRoot(prefix, fn) {
	const root = mkdtempSync(join(tmpdir(), prefix))
	try {
		return await fn(root)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}
function makeEnv(root) {
	const paths = createPaths(root)
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const audit = createAudit(paths)
	const logger = { info() {}, warn() {}, error() {} }
	const notifications = []
	const notifier = {
		notify: (n) => {
			notifications.push(n)
			return { delivered: 'queued' }
		},
		injectNotice: () => ({ delivered: 'queued' }),
	}
	const guard = createDiaryGuard({ paths, config, audit, logger, notifier })
	const tools = createTools({
		paths,
		config,
		audit,
		logger,
		rofm: { run: async () => ({}) },
		guard,
		notifier,
		frontDesk: { isCurrentMainAgent: () => true },
		goToDesk: { goToDesk: async () => ({}) },
	})
	const tool = (name) => tools.find((t) => t.name === name)
	const mainExec = { name: 'main', agent: { id: 'desk-main' } }
	return { paths, config, audit, logger, notifier, notifications, guard, tools, tool, mainExec }
}

try {
	// ================================================================ A. 快照
	console.log('A. 快照：时机、内容、命名、不撞名')
	await withRoot('rwss-phist-a-', async (root) => {
		const paths = createPaths(root)
		check('A1 还没写过时历史为空（不报错）', listPersonaHistory(paths).length === 0)

		const r1 = writePersonaFile(paths, 'identity', '我是住在海边的人。', 'replace', { timeZone: TZ })
		const h1 = listPersonaHistory(paths, 'identity')
		check('A2 首次 replace 前先把旧模板留成一份快照', h1.length === 1 && h1[0].action === 'replace' && r1.snapshot?.id === h1[0].id)
		check('A3 快照是改动前的旧正文（模板），不含「我改过」', snapshotOf(root, h1[0].rel) === PERSONA_TEMPLATES.identity && !snapshotOf(root, h1[0].rel).includes(`## ${PERSONA_CHANGE_TITLE}`))
		const cur1 = readFileSync(paths.persona('identity'), 'utf8')
		check('A4 当前文件已写新正文并记「我改过」', cur1.includes('我是住在海边的人。') && cur1.includes(`## ${PERSONA_CHANGE_TITLE}`))
		check('A5 未到次数时返回值里没有 reminder 键', !('reminder' in r1))

		writePersonaFile(paths, 'identity', '我是每天看潮的人。', 'replace', { timeZone: TZ })
		const h2 = listPersonaHistory(paths, 'identity')
		const s2 = snapshotOf(root, h2[0].rel)
		check('A6 第二次 replace 的快照是上一版完整正文、只去掉「我改过」', h2.length === 2 && h2[0].action === 'replace' && s2 === baseOf(cur1) && !s2.includes('我改过') && s2.includes('我是住在海边的人。') && !s2.includes('我是每天看潮的人。'))
		const cur2 = readFileSync(paths.persona('identity'), 'utf8')
		check('A7 新正文生效、「我改过」保留两条 replace 脚印', cur2.includes('我是每天看潮的人。') && (cur2.match(/^- \d{4}-\d{2}-\d{2} 重写了「我是谁」的正文/gm) ?? []).length === 2)

		const rAppend = writePersonaFile(paths, 'identity', '又学着认了几颗星。', 'append', { timeZone: TZ })
		const h3 = listPersonaHistory(paths, 'identity')
		check('A8 append 也快照（action=append，旧正文是追加前的那一版；时间戳单调，排在最前）', h3.length === 3 && rAppend.snapshot?.action === 'append' && h3[0].id === rAppend.snapshot.id && snapshotOf(root, rAppend.snapshot.rel) === baseOf(cur2))

		const beforeNoop = listPersonaHistory(paths, 'identity').length
		const rNoop1 = writePersonaFile(paths, 'identity', '保持不变。', 'replace', { timeZone: TZ })
		const mid = readFileSync(paths.persona('identity'), 'utf8')
		const rNoop2 = writePersonaFile(paths, 'identity', '保持不变。', 'replace', { timeZone: TZ })
		const afterNoop = listPersonaHistory(paths, 'identity').length
		check('A9 内容未变不留新快照（也不硬造提醒）', beforeNoop === 3 && afterNoop === beforeNoop + 1 && rNoop1.snapshot !== undefined && !('snapshot' in rNoop2) && !('reminder' in rNoop1) && !('reminder' in rNoop2) && readFileSync(paths.persona('identity'), 'utf8') === mid)

		const all = listPersonaHistory(paths, 'identity')
		check('A10 历史文件名符合 <UTC时间戳>-<action>.md，且都在 人格/历史/<kind>/', all.length === 4 && all.every((m) => NAME_RE.test(m.id) && m.id === m.fileName && m.rel === `人格/历史/identity/${m.id}` && existsSync(join(root, m.rel))))
		check('A11 元数据有 id/kind/action/savedAt/bytes/rel，bytes 对得上', all.every((m) => m.kind === 'identity' && /^2026-12-22T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(m.savedAt) && m.bytes === Buffer.byteLength(snapshotOf(root, m.rel), 'utf8')))
		check('A12 列表新→旧排序', all.every((m, i) => i === 0 || Date.parse(all[i - 1].savedAt) >= Date.parse(m.savedAt)))
		check('A13 历史目录真的在 <root>/人格/历史/<kind>', personaHistoryDir(paths, 'identity') === join(root, '人格', PERSONA_HISTORY_DIRNAME, 'identity') && existsSync(personaHistoryDir(paths, 'identity')))
	})

	console.log('A2. 快照连写不撞名；人对你的印象卡不入历史')
	await withRoot('rwss-phist-a2-', async (root) => {
		const paths = createPaths(root)
		// 快速连写：Date.now 固定在同一毫秒，同一动作连写三次也不能撞名。
		const hab1 = writePersonaFile(paths, 'habits', '习惯一。', 'replace', { timeZone: TZ })
		const habBase1 = baseOf(readFileSync(paths.persona('habits'), 'utf8'))
		const hab2 = writePersonaFile(paths, 'habits', '习惯二。', 'replace', { timeZone: TZ })
		const habBase2 = baseOf(readFileSync(paths.persona('habits'), 'utf8'))
		const hab3 = writePersonaFile(paths, 'habits', '习惯三。', 'replace', { timeZone: TZ })
		const hh = listPersonaHistory(paths, 'habits')
		check('A14 同一毫秒里连续同动作写入不撞名（时间戳顺延，文件名唯一）', hh.length === 3 && new Set(hh.map((m) => m.id)).size === 3 && hh.every((m) => m.action === 'replace' && NAME_RE.test(m.id)), hh.map((m) => m.id).join(', '))
		check('A15 连写三次的快照内容依次是前一版正文', snapshotOf(root, hh[0].rel) === habBase2 && snapshotOf(root, hh[1].rel) === habBase1 && snapshotOf(root, hh[2].rel) === PERSONA_TEMPLATES.habits && hh.every((m) => !snapshotOf(root, m.rel).includes('我改过')))
		check('A16 连写三次 replace（三份合计第 1–3 次）都还没到提醒线', !('reminder' in hab1) && !('reminder' in hab2) && !('reminder' in hab3))

		// 「人对你的印象卡」走管理员通道：不给人格历史留快照。
		const totalBeforeHuman = listPersonaHistory(paths).length
		const human1 = writeHumanImpression(paths, { view: '第一版看法' })
		const human2 = writeHumanImpression(paths, { view: '第二版看法' })
		const histDirs = readdirSync(join(paths.personaDir, PERSONA_HISTORY_DIRNAME))
		check('A17 不给人对你的印象卡建快照', listPersonaHistory(paths).length === totalBeforeHuman && readHumanImpression(paths).view === '第二版看法' && histDirs.every((name) => ['identity', 'habits', 'impression'].includes(name)) && !listPersonaHistory(paths).some((m) => m.kind === 'theirImpression' || m.id.includes('人对你的印象卡')))
		check('A18 管理员写印象卡的结果不带 snapshot / reminder', !('snapshot' in human1) && !('reminder' in human1) && !('snapshot' in human2) && !('reminder' in human2))
	})

	// ================================================================ B. 读历史 / 读某版
	console.log('B. read_persona：history 列表与 version 读某版')
	await withRoot('rwss-phist-b-', async (root) => {
		const env = makeEnv(root)
		const { paths, tool, mainExec, notifications } = env
		const readTool = tool('read_persona')

		writePersonaFile(paths, 'identity', '第一版我是谁', 'replace', { timeZone: TZ })
		writePersonaFile(paths, 'identity', '第二版我是谁', 'replace', { timeZone: TZ })
		writePersonaFile(paths, 'identity', '补一句', 'append', { timeZone: TZ })
		writePersonaFile(paths, 'habits', '习惯书写', 'replace', { timeZone: TZ })
		writePersonaFile(paths, 'impression', '观察一', 'observe', { date: TODAY, timeZone: TZ })
		writePersonaFile(paths, 'impression', '小结一', 'consolidate', { timeZone: TZ })

		const listId = await readTool.execute({ kind: 'identity', history: true }, mainExec)
		check('B1 history=true + kind：列出该 kind 的旧版本（新→旧，只给元数据）', listId.mode === 'history' && listId.kind === 'identity' && listId.total === 3 && listId.history.length === 3 && listId.history[0].action === 'append' && listId.history[1].action === 'replace' && listId.history[2].action === 'replace')
		check('B2 列表项有 id/文件名、kind、action、savedAt、bytes、rel，但不含正文', listId.history.every((m) => ['id', 'fileName', 'kind', 'action', 'savedAt', 'bytes', 'rel'].every((k) => k in m) && m.id === m.fileName && m.kind === 'identity' && !('content' in m)))
		check('B3 history 模式不返回当前三份正文、也不带人对你的印象卡', !('files' in listId) && !('theirImpression' in listId))

		const listAll = await readTool.execute({ history: true }, mainExec)
		check('B4 history=true 不传 kind：三份的旧版本都列出', listAll.kind === 'all' && listAll.total === 6 && listAll.history.length === 6 && ['identity', 'habits', 'impression'].every((k) => listAll.history.some((m) => m.kind === k)))
		const listHabits = await readTool.execute({ kind: 'habits', history: true }, mainExec)
		check('B5 只列 habits 时不混入别的 kind', listHabits.total === 1 && listHabits.history.length === 1 && listHabits.history[0].kind === 'habits')

		const target = listId.history.find((m) => m.action === 'append')
		const expected = snapshotOf(root, target.rel)
		const ver = await readTool.execute({ kind: 'identity', version: target.id }, mainExec)
		check('B6 version 配合 kind：读回某一版的正文与元数据', ver.mode === 'version' && ver.kind === 'identity' && ver.content === expected && ver.version.id === target.id && ver.version.action === 'append' && ver.version.rel === target.rel && ver.version.bytes === target.bytes && ver.content.includes('第二版我是谁') && !ver.content.includes('补一句'))
		check('B7 version + history=true：读正文的同时给该 kind 的列表', ver !== undefined && (await readTool.execute({ kind: 'identity', version: target.id, history: true }, mainExec)).history?.length === 3)

		const noKindErr = await errorOf(() => readTool.execute({ version: target.id }, mainExec))
		check('B8 version 不配 kind 被拒（说明要给 kind）', noKindErr.includes('要给 kind'), noKindErr)
		const wrongKindErr = await errorOf(() => readTool.execute({ kind: 'habits', version: target.id }, mainExec))
		check('B9 拿 identity 的旧版名去 habits 读：找不到', wrongKindErr.includes('找不到'), wrongKindErr)
		const traverseErr = await errorOf(() => readTool.execute({ kind: 'identity', version: '../我是谁.md' }, mainExec))
		check('B10 version 带 ../ 路径被拒（文件名不合法）', traverseErr.includes('不合法'), traverseErr)
		const slashErr = await errorOf(() => readTool.execute({ kind: 'identity', version: '..\\我是谁.md' }, mainExec))
		const absErr = await errorOf(() => readTool.execute({ kind: 'identity', version: 'C:\\Windows\\win.ini' }, mainExec))
		const oddErr = await errorOf(() => readTool.execute({ kind: 'identity', version: 'not-a-snapshot.md' }, mainExec))
		check('B11 带反斜杠 / 绝对路径 / 非快照名一律被拒', slashErr.includes('不合法') && absErr.includes('不合法') && oddErr.includes('不合法'), `${slashErr} | ${absErr} | ${oddErr}`)
		const missingErr = await errorOf(() => readTool.execute({ kind: 'identity', version: '20260101T000000000Z-append.md' }, mainExec))
		check('B12 形状合法但不存在的旧版：找不到', missingErr.includes('找不到'), missingErr)
		check('B13 直接调 helper 读旧版同样可用', readPersonaHistoryVersion(paths, 'identity', target.id).content === expected)

		const normal = await readTool.execute({}, mainExec)
		check('B14 普通读保持不变：三份 + 人对你的印象卡默认锁着、不带历史字段', normal.files.length === 3 && normal.theirImpression?.locked === true && normal.theirImpression?.view === '' && !('history' in normal))
		check('B15 读历史 / 读旧版都不产生通知', notifications.length === 0)
	})

	// ================================================================ C. 印象卡护栏
	console.log('C. 印象卡护栏：只留 observe / consolidate')
	await withRoot('rwss-phist-c-', async (root) => {
		const env = makeEnv(root)
		const { paths, tool, mainExec } = env
		const writeTool = tool('write_persona')
		const impFile = paths.persona('impression')

		const toolReplaceErr = await errorOf(() => writeTool.execute({ kind: 'impression', content: '整段改', mode: 'replace' }, mainExec))
		const toolAppendErr = await errorOf(() => writeTool.execute({ kind: 'impression', content: '整段加', mode: 'append' }, mainExec))
		const toolDefaultErr = await errorOf(() => writeTool.execute({ kind: 'impression', content: '没写 mode' }, mainExec))
		check('C1 工具层拒绝印象卡 replace（错误清楚：只留 observe / consolidate）', toolReplaceErr === IMPRESSION_MODE_ERROR && toolReplaceErr.includes('不再支持 append / replace'), toolReplaceErr)
		check('C2 工具层拒绝印象卡 append（显式 append 与省略 mode 都拒）', toolAppendErr === IMPRESSION_MODE_ERROR && toolDefaultErr === IMPRESSION_MODE_ERROR, `${toolAppendErr} | ${toolDefaultErr}`)
		const layerReplaceErr = await errorOf(() => writePersonaFile(paths, 'impression', '整段改', 'replace'))
		const layerAppendErr = await errorOf(() => writePersonaFile(paths, 'impression', '整段加', 'append'))
		const layerDefaultErr = await errorOf(() => writePersonaFile(paths, 'impression', '没写 mode'))
		check('C3 persona.js 层同样拒绝印象卡 replace / append / 默认 append', layerReplaceErr === IMPRESSION_MODE_ERROR && layerAppendErr === IMPRESSION_MODE_ERROR && layerDefaultErr === IMPRESSION_MODE_ERROR, `${layerReplaceErr} | ${layerAppendErr} | ${layerDefaultErr}`)
		check('C4 被拒的写入不留文件、不留空快照', !existsSync(impFile) && listPersonaHistory(paths, 'impression').length === 0 && readPersonaFile(paths, 'impression').exists === false)

		const idRep = await writeTool.execute({ kind: 'identity', content: '我是工具写的', mode: 'replace' }, mainExec)
		const idApp = await writeTool.execute({ kind: 'identity', content: '再加一句', mode: 'append' }, mainExec)
		const idCur = readFileSync(paths.persona('identity'), 'utf8')
		check('C5 我是谁仍允许 replace / append（且都留对应动作的快照）', idCur.includes('我是工具写的') && idCur.includes('再加一句') && idRep.snapshot?.action === 'replace' && idApp.snapshot?.action === 'append' && listPersonaHistory(paths, 'identity').length === 2)
		const habRep = await writeTool.execute({ kind: 'habits', content: '## 小习惯\n\n- 喝水 · 每天 · 最近打卡 2026-12-21', mode: 'replace' }, mainExec)
		const habApp = await writeTool.execute({ kind: 'habits', content: '## 称呼\n\n对管理员的称呼：阿岚', mode: 'append' }, mainExec)
		const habCur = readFileSync(paths.persona('habits'), 'utf8')
		check('C6 我这个人仍允许 replace / append（且都留对应动作的快照）', habCur.includes('- 喝水 · 每天 · 最近打卡 2026-12-21') && habCur.includes('对管理员的称呼：阿岚') && habRep.snapshot?.action === 'replace' && habApp.snapshot?.action === 'append' && listPersonaHistory(paths, 'habits').length === 2)
		const idObsErr = await errorOf(() => writeTool.execute({ kind: 'identity', mode: 'observe', content: 'x' }, mainExec))
		check('C7 observe / consolidate 仍只属于印象卡', idObsErr.includes('只有印象卡'), idObsErr)

		const obs1 = await writeTool.execute({ kind: 'impression', mode: 'observe', content: '管理员今天笑了' }, mainExec)
		const afterObs1 = readFileSync(impFile, 'utf8')
		check('C8 observe 正常：追加带当天日期的观察，先留旧模板快照', afterObs1.includes(`- ${TODAY}：管理员今天笑了`) && obs1.snapshot?.action === 'observe' && snapshotOf(root, obs1.snapshot.rel) === PERSONA_TEMPLATES.impression)
		const obs2 = await writeTool.execute({ kind: 'impression', mode: 'observe', content: '管理员会留一盏灯' }, mainExec)
		const beforeCons = readFileSync(impFile, 'utf8')
		check('C9 第二条 observe 仍只追加、旧观察保留；快照是上一条观察后的正文', beforeCons.includes(`- ${TODAY}：管理员今天笑了`) && beforeCons.includes(`- ${TODAY}：管理员会留一盏灯`) && snapshotOf(root, obs2.snapshot.rel) === baseOf(afterObs1))
		const cons1 = await writeTool.execute({ kind: 'impression', mode: 'consolidate', content: '会笑、会留灯的人' }, mainExec)
		const impAfter = readFileSync(impFile, 'utf8')
		check('C10 consolidate 正常：只改「现在怎么看」，旧观察不删，不强制引用观察', impAfter.includes('会笑、会留灯的人') && impAfter.includes(`- ${TODAY}：管理员今天笑了`) && impAfter.includes(`- ${TODAY}：管理员会留一盏灯`) && cons1.snapshot?.action === 'consolidate')
		check('C11 consolidate 的快照是改写前正文（有旧观察、没有新小结、没有「我改过」）', snapshotOf(root, cons1.snapshot.rel) === baseOf(beforeCons) && snapshotOf(root, cons1.snapshot.rel).includes('管理员今天笑了') && !snapshotOf(root, cons1.snapshot.rel).includes('会笑、会留灯的人') && !snapshotOf(root, cons1.snapshot.rel).includes('我改过'))
		const ih = listPersonaHistory(paths, 'impression')
		check('C12 印象卡历史动作齐全：observe / consolidate，共 3 份（两次观察 + 一次小结）', ih.length === 3 && ih.filter((m) => m.action === 'observe').length === 2 && ih.filter((m) => m.action === 'consolidate').length === 1)
	})

	// ================================================================ D. 导入 / 撤销 / 提醒
	console.log('D. 导入 / 撤销导入：快照与三份合计提醒')
	await withRoot('rwss-phist-d-', async (root) => {
		const env = makeEnv(root)
		const { paths, tool, mainExec } = env
		const revertTool = tool('revert_persona_import')

		const imp1 = importPersonaFile(paths, 'identity', { fileName: 'a.md', content: '导入内容一', at: NOW, timeZone: TZ })
		const h1 = listPersonaHistory(paths, 'identity')
		check('D1 导入前先留旧正文（action=import）', h1.length === 1 && h1[0].action === 'import' && imp1.snapshot?.id === h1[0].id && snapshotOf(root, h1[0].rel) === PERSONA_TEMPLATES.identity)
		check('D2 导入后文件带导入块、快照不含「我改过」、无提醒', readFileSync(paths.persona('identity'), 'utf8').includes(imp1.id) && !snapshotOf(root, h1[0].rel).includes('我改过') && !('reminder' in imp1))

		const baseBeforeSecond = baseOf(readFileSync(paths.persona('identity'), 'utf8'))
		const imp2 = importPersonaFile(paths, 'identity', { fileName: 'b.md', content: '导入内容二', at: NOW, timeZone: TZ })
		check('D3 第二次导入的快照是导入前的完整旧版（含第一块、不含「我改过」）', imp2.snapshot?.action === 'import' && snapshotOf(root, imp2.snapshot.rel) === baseBeforeSecond && baseBeforeSecond.includes(imp1.id) && !baseBeforeSecond.includes('我改过'))

		// 第三次改写走另一份（habits），避免 replace 把 identity 里的导入块冲掉。
		const rep3 = writePersonaFile(paths, 'habits', '习惯正文', 'replace', { timeZone: TZ })
		check('D4 第三次改写（habits replace）后仍不到提醒线（三份合计=3）', !('reminder' in rep3) && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 3)

		const baseBeforeRevert = baseOf(readFileSync(paths.persona('identity'), 'utf8'))
		const rv4 = await revertTool.execute({ kind: 'identity', id: imp1.id }, mainExec)
		const curAfterRevert = readFileSync(paths.persona('identity'), 'utf8')
		const marker4 = curAfterRevert.split('\n').filter((line) => line.startsWith(`- ${TODAY} ${PERSONA_REMINDER_MARK}`))
		check('D5 第 4 次由撤销导入触发：工具返回值带 reminder（三份合计、第 4 次、当前这份）', typeof rv4.reminder === 'string' && rv4.reminder.includes('第 4 次') && rv4.reminder.includes('三份合计') && rv4.reminder.includes('如果愿意') && rv4.reminder.includes(PERSONA_TITLES.identity), String(rv4.reminder))
		check('D6 撤销前的快照含将被删的导入块（action=revert，不含「我改过」）', rv4.snapshot?.action === 'revert' && snapshotOf(root, rv4.snapshot.rel) === baseBeforeRevert && baseBeforeRevert.includes(imp1.id) && !baseBeforeRevert.includes('我改过'))
		check('D7 撤销只删第一块，保留第二块', !curAfterRevert.includes(imp1.id) && curAfterRevert.includes(imp2.id) && curAfterRevert.includes('导入内容二'))
		check('D8 撤销触发后在该文件「我改过」里记了一行当天提醒', curAfterRevert.includes(`## ${PERSONA_CHANGE_TITLE}`) && marker4.length === 1 && marker4[0].includes('第 4 次'))

		const rv5 = await revertTool.execute({ kind: 'identity', id: imp2.id }, mainExec)
		const curAfterRevert2 = readFileSync(paths.persona('identity'), 'utf8')
		check('D9 第 5 次由撤销触发：当天已提醒过，工具返回值不再带 reminder、也不加提醒行', !('reminder' in rv5) && (curAfterRevert2.match(new RegExp(PERSONA_REMINDER_MARK, 'g')) ?? []).length === 1)
		check('D10 撤销完两块导入都清掉了，原有人格正文还在', !curAfterRevert2.includes('rwss:persona-import') && curAfterRevert2.includes('# 我是谁') && rv5.remaining === 0)

		const imp6 = importPersonaFile(paths, 'identity', { fileName: 'c.md', content: '导入内容三', at: NOW, timeZone: TZ })
		const curAfterImp6 = readFileSync(paths.persona('identity'), 'utf8')
		check('D11 第 6 次由 importPersonaFile 触发：当天已提醒过，函数返回值也不带 reminder', !('reminder' in imp6) && imp6.snapshot?.action === 'import' && curAfterImp6.includes(imp6.id))
		check('D12 当天提醒行仍然只有一行（三份合计）', (curAfterImp6.match(new RegExp(PERSONA_REMINDER_MARK, 'g')) ?? []).length === 1 && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 6)
	})

	console.log('D2. 第 4 次由 importPersonaFile 触发；若当天还没提醒过，则下一次触发笔补提醒')
	await withRoot('rwss-phist-d2-', async (root) => {
		const env = makeEnv(root)
		const { paths, tool, mainExec } = env
		const writeTool = tool('write_persona')
		await writeTool.execute({ kind: 'identity', content: '甲', mode: 'replace' }, mainExec)
		await writeTool.execute({ kind: 'habits', content: '## 小习惯\n\n- 喝水 · 每天 · 最近打卡 2026-12-21', mode: 'replace' }, mainExec)
		const third = await writeTool.execute({ kind: 'impression', mode: 'consolidate', content: '小结一' }, mainExec)
		check('D13 三份各改写一次（合计 3）都还没有提醒', !('reminder' in third) && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 3 && !hasReminderForDay(paths, TODAY))
		const impPre = baseOf(readFileSync(paths.persona('impression'), 'utf8'))
		const impImport = importPersonaFile(paths, 'impression', { fileName: 'imp.md', content: '导入的印象', at: NOW, timeZone: TZ })
		const impCur = readFileSync(paths.persona('impression'), 'utf8')
		check('D14 第 4 次由 importPersonaFile 触发：返回值带 reminder、先留旧版、提醒行记进印象卡「我改过」', typeof impImport.reminder === 'string' && impImport.reminder.includes('第 4 次') && impImport.reminder.includes(PERSONA_TITLES.impression) && impImport.snapshot?.action === 'import' && snapshotOf(root, impImport.snapshot.rel) === impPre && impCur.includes(impImport.id) && impCur.includes(`- ${TODAY} ${PERSONA_REMINDER_MARK}`))
		check('D15 此时三份日志里只有印象卡这一份有提醒行（跨文件合计一行）', listMarkerLines(paths).length === 1 && hasReminderForDay(paths, TODAY) === true && hasReminderForDay(paths, '2026-12-21') === false)
		// 模拟「之前没提醒过」：把当天提醒行从印象卡里拿掉，下一次改写（第 5 次）应补上提醒。
		const stripped = impCur
			.split('\n')
			.filter((line) => !line.startsWith(`- ${TODAY} ${PERSONA_REMINDER_MARK}`))
			.join('\n')
		writeFileSync(paths.persona('impression'), stripped, 'utf8')
		const fifth = await writeTool.execute({ kind: 'identity', content: '补一笔', mode: 'replace' }, mainExec)
		const idCur = readFileSync(paths.persona('identity'), 'utf8')
		check('D16 当天还没提醒过时，下一次触发笔（第 5 次）补提醒并记到当前这份（identity）', typeof fifth.reminder === 'string' && fifth.reminder.includes('第 5 次') && idCur.includes(`- ${TODAY} ${PERSONA_REMINDER_MARK}`) && listMarkerLines(paths).length === 1)
	})

	// ================================================================ E. 每日提醒
	console.log('E. 每日轻提醒：三份合计第 4 次才提醒、每天一次、不算的动作、跨天重置')
	await withRoot('rwss-phist-e-', async (root) => {
		const env = makeEnv(root)
		const { paths, tool, mainExec } = env
		const writeTool = tool('write_persona')
		const markerCount = (kind) => (readFileSync(paths.persona(kind), 'utf8').match(new RegExp(PERSONA_REMINDER_MARK, 'g')) ?? []).length

		// 三份各改写一次：identity replace、habits replace、impression observe（不算）+ consolidate。
		const e1 = await writeTool.execute({ kind: 'identity', content: '第1版', mode: 'replace' }, mainExec)
		const e2 = await writeTool.execute({ kind: 'habits', content: '## 小习惯\n\n- 喝水 · 每天 · 最近打卡 2026-12-21', mode: 'replace' }, mainExec)
		const obsA = await writeTool.execute({ kind: 'impression', mode: 'observe', content: '观察甲' }, mainExec)
		const e3 = await writeTool.execute({ kind: 'impression', mode: 'consolidate', content: '小结一' }, mainExec)
		check('E1 三份各改写一次（合计 3）都还没提醒；observe 不算', !('reminder' in e1) && !('reminder' in e2) && !('reminder' in obsA) && !('reminder' in e3) && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 3 && listMarkerLines(paths).length === 0)
		const r4 = await writeTool.execute({ kind: 'identity', content: '第2版', mode: 'replace' }, mainExec)
		check('E2 第 4 次（三份合计）才提醒：带 reminder，点出第 4 次与当前这份', typeof r4.reminder === 'string' && r4.reminder.includes('第 4 次') && r4.reminder.includes('三份合计') && r4.reminder.includes(PERSONA_TITLES.identity) && r4.snapshot?.action === 'replace', String(r4.reminder))
		check('E3 提醒行记到触发这一笔的当前文件（identity）「我改过」，同日全三份只一行', markerCount('identity') === 1 && markerCount('habits') === 0 && markerCount('impression') === 0 && listMarkerLines(paths).length === 1 && readFileSync(paths.persona('identity'), 'utf8').includes(`- ${TODAY} ${PERSONA_REMINDER_MARK}`))
		check('E4 第 4 次的工具返回值是合法 JSON（无 undefined 属性）', !JSON.stringify(r4).includes('undefined') && JSON.parse(JSON.stringify(r4)).reminder === r4.reminder)
		check('E5 提醒文案温和、不命令', !/必须|禁止|不许|不准|立刻|马上/.test(r4.reminder) && r4.reminder.includes('如果愿意'), r4.reminder)
		check('E6 hasReminderForDay 跨三份文件检测：今天已提醒，其他日期没有', hasReminderForDay(paths, TODAY) === true && hasReminderForDay(paths, '2026-12-21') === false)

		const r5 = await writeTool.execute({ kind: 'identity', content: '第3版', mode: 'replace' }, mainExec)
		check('E7 第 5 次（identity 再改一笔）：不再带 reminder，也不追加提醒行', !('reminder' in r5) && markerCount('identity') === 1 && markerCount('habits') === 0 && listMarkerLines(paths).length === 1 && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 5)
		const r6 = await writeTool.execute({ kind: 'impression', mode: 'consolidate', content: '小结二' }, mainExec)
		check('E8 第 6 次（再换 impression）：同样不再提醒；提醒行仍只在 identity 那份', !('reminder' in r6) && markerCount('identity') === 1 && markerCount('habits') === 0 && markerCount('impression') === 0 && listMarkerLines(paths).length === 1 && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 6)

		// 不算改写次数的写：append / observe / checkin；其中 checkin 也留快照。
		const obsB = await writeTool.execute({ kind: 'impression', mode: 'observe', content: '观察乙' }, mainExec)
		const happ = await writeTool.execute({ kind: 'habits', content: '## 称呼\n\n对管理员的称呼：阿岚', mode: 'append' }, mainExec)
		const habBeforeCheckin = baseOf(readFileSync(paths.persona('habits'), 'utf8'))
		const hck = await writeTool.execute({ kind: 'habits', mode: 'checkin', habit: '喝水' }, mainExec)
		const hck2 = await writeTool.execute({ kind: 'habits', mode: 'checkin', habit: '喝水' }, mainExec)
		const checkinSnaps = listPersonaHistory(paths, 'habits').filter((m) => m.action === 'checkin')
		check('E9 append / observe / checkin 不算改写次数、不触发提醒', !('reminder' in obsB) && !('reminder' in happ) && !('reminder' in hck) && hck.changed === true && hck2.changed === false && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 6 && listMarkerLines(paths).length === 1)
		check('E10 打卡留一份 checkin 快照（打卡前正文、无「我改过」），同日重复打卡不留空快照', checkinSnaps.length === 1 && snapshotOf(root, checkinSnaps[0].rel) === habBeforeCheckin && !snapshotOf(root, checkinSnaps[0].rel).includes('我改过') && readFileSync(paths.persona('habits'), 'utf8').includes('- 喝水 · 每天 · 最近打卡 ' + TODAY))
		const hw7 = await writeTool.execute({ kind: 'identity', content: '第4版', mode: 'replace' }, mainExec)
		check('E11 当天已有提醒后再改写（第 7 次）仍不提醒、不加行', !('reminder' in hw7) && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 7 && listMarkerLines(paths).length === 1)

		// 跨天重置：第二天重新从 0 数，第 4 次才提醒，提醒行记到当天触发的那一份。
		const nextDay = '2026-12-23'
		const nextDayMs = Date.parse('2026-12-23T04:00:00.123Z') // 2026-12-23 12:00 Asia/Shanghai
		try {
			Date.now = () => nextDayMs
			const d1 = await writeTool.execute({ kind: 'identity', content: '第二天甲', mode: 'replace' }, mainExec)
			const d2 = await writeTool.execute({ kind: 'habits', content: `## 小习惯\n\n- 喝水 · 每天 · 最近打卡 ${TODAY}`, mode: 'replace' }, mainExec)
			const d3 = await writeTool.execute({ kind: 'impression', mode: 'consolidate', content: '第二天小结' }, mainExec)
			check('E12 跨天重置：新的一天前三次改写都不提醒', !('reminder' in d1) && !('reminder' in d2) && !('reminder' in d3) && countPersonaRewrites(paths, { date: nextDay, timeZone: TZ }) === 3 && countPersonaRewrites(paths, { date: TODAY, timeZone: TZ }) === 7)
			const d4 = await writeTool.execute({ kind: 'habits', content: `## 小习惯\n\n- 喝水 · 每天 · 最近打卡 ${nextDay}`, mode: 'replace' }, mainExec)
			check('E13 新的一天第 4 次才提醒，提醒行记到当前这份 habits（日期 12-23）', typeof d4.reminder === 'string' && d4.reminder.includes('第 4 次') && d4.reminder.includes(PERSONA_TITLES.habits) && readFileSync(paths.persona('habits'), 'utf8').includes(`- ${nextDay} ${PERSONA_REMINDER_MARK}`) && listMarkerLines(paths).length === 2)
			const d5 = await writeTool.execute({ kind: 'identity', content: '第二天乙', mode: 'replace' }, mainExec)
			check('E14 跨文件查「今天已提醒」：新一天第 5 次改 identity 不再提醒（新一天的标记在 habits 日志里）', !('reminder' in d5) && countPersonaRewrites(paths, { date: nextDay, timeZone: TZ }) === 5 && markerCount('identity') === 1 && markerCount('habits') === 1 && markerCount('impression') === 0 && listMarkerLines(paths).length === 2)
		} finally {
			Date.now = () => NOW
		}
	})

	// ================================================================ F. 按本地日期计数
	console.log('F. 提醒按本地日期（不是 UTC）计数')
	await withRoot('rwss-phist-f-', async (root) => {
		const env = makeEnv(root)
		const { paths, tool, mainExec } = env
		const writeTool = tool('write_persona')
		const lateNight = Date.parse('2026-12-22T15:59:00.000Z') // 2026-12-22 23:59 Asia/Shanghai
		const nextDay = Date.parse('2026-12-22T16:00:01.000Z') // 2026-12-23 00:00:01 Asia/Shanghai（UTC 仍是 12-22）
		try {
			Date.now = () => lateNight
			for (let i = 1; i <= 3; i += 1) await writeTool.execute({ kind: 'identity', content: `夜里第${i}版`, mode: 'replace' }, mainExec)
			check('F1 本地 12-22 的三次改写计在 12-22', countPersonaRewrites(paths, { date: '2026-12-22', timeZone: TZ }) === 3 && countPersonaRewrites(paths, { date: '2026-12-23', timeZone: TZ }) === 0)

			Date.now = () => nextDay
			const cross = await writeTool.execute({ kind: 'identity', content: '跨日第一版', mode: 'replace' }, mainExec)
			check('F2 UTC 还是 22 日、本地已是 23 日：总第 4 次写不算 23 日的第 4 次，不提醒', !('reminder' in cross) && countPersonaRewrites(paths, { date: '2026-12-23', timeZone: TZ }) === 1 && countPersonaRewrites(paths, { date: '2026-12-22', timeZone: TZ }) === 3)

			const more = []
			for (let i = 2; i <= 4; i += 1) more.push(await writeTool.execute({ kind: 'identity', content: `新一天第${i}版`, mode: 'replace' }, mainExec))
			const cur = readFileSync(paths.persona('identity'), 'utf8')
			check('F3 新的一天到第 4 次才提醒，提醒行日期是本地 2026-12-23', !('reminder' in more[0]) && !('reminder' in more[1]) && typeof more[2].reminder === 'string' && more[2].reminder.includes('第 4 次') && cur.includes(`- 2026-12-23 ${PERSONA_REMINDER_MARK}`) && !cur.includes(`- 2026-12-22 ${PERSONA_REMINDER_MARK}`))
			const allH = listPersonaHistory(paths, 'identity')
			check('F4 快照文件名用 UTC 时间戳（15:59Z / 16:00Z 都是 12-22 的 UTC 文件名）', allH.some((m) => m.fileName.startsWith('20261222T1559')) && allH.some((m) => m.fileName.startsWith('20261222T1600')))
		} finally {
			Date.now = () => NOW
		}
	})

	// ================================================================ G. 隐私：guard 不误报
	console.log('G. 隐私：人格/历史 沿用 人格/ 的守卫，新快照不误报管理员改动')
	await withRoot('rwss-phist-g-', async (root) => {
		const env = makeEnv(root)
		const { paths, guard, notifications, tool, mainExec } = env
		const writeTool = tool('write_persona')
		const readTool = tool('read_persona')
		guard.scan() // 建立基线（此时人格目录还不存在）

		await writeTool.execute({ kind: 'identity', content: '海边的人', mode: 'replace' }, mainExec)
		guard.scan()
		check('G1 首次写入 + 新建快照：guard 只建基线，不通知管理员改动', notifications.length === 0 && listPersonaHistory(paths, 'identity').length === 1)

		await writeTool.execute({ kind: 'identity', content: '又认了几颗星', mode: 'append' }, mainExec)
		guard.scan()
		check('G2 再次写入产生新快照：仍无管理员改动通知', notifications.length === 0 && listPersonaHistory(paths, 'identity').length === 2)

		const snap = listPersonaHistory(paths, 'identity')[0]
		const readSnap = await readTool.execute({ kind: 'identity', version: snap.id }, mainExec)
		guard.scan()
		check('G3 读旧版不产生通知；快照路径在 人格/历史/<kind>/ 下', notifications.length === 0 && readSnap.content === snapshotOf(root, snap.rel) && snap.rel.startsWith('人格/历史/identity/'))
		const auditText = existsSync(paths.audit) ? readFileSync(paths.audit, 'utf8') : ''
		check('G4 审计里没有把新快照误记成管理员改动（无 persona-admin-change）', !auditText.includes('persona-admin-change'), auditText.slice(0, 300))
		check('G5 人格历史只收三份人格的目录，不出现「人对你的印象卡」', readdirSync(join(paths.personaDir, PERSONA_HISTORY_DIRNAME)).every((name) => ['identity', 'habits', 'impression'].includes(name)))
		guard.dispose()
	})
} finally {
	Date.now = REAL_NOW
}

console.log(`\n${failed === 0 ? '全部通过' : `${failed} 项失败`}（通过 ${passed} 项，失败 ${failed} 项）`)
process.exit(failed === 0 ? 0 : 1)
