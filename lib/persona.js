/**
 * 人格模块：我是谁 / 我这个人 / 印象卡，外加一份人对智能体的印象卡。
 *
 * - 我是谁：身份与位置（是谁、在哪、做什么的）；
 * - 我这个人：行为习惯与喜好（怎么做事、喜欢什么、讨厌什么）；
 *   - `## 小习惯`：一条习惯一行（名字 · 频率 · 最近打卡 YYYY-MM-DD）；打卡就是主会话自己写这一行的日期，同日幂等；
 *   - `## 称呼`：写一行「对管理员的称呼：……」，就是主会话对管理员的叫法（管理员侧只读）；
 * - 印象卡：主会话对管理员的印象与评价（主会话写）。两段式：`## 现在怎么看`（稳定的小结，
 *   由主会话自己重写）+ `## 新看到的`（只追加，一条一行带日期）；平时只往「新看到的」
 *   追加，要整理时由主会话自己把观察沉淀进「现在怎么看」，旧观察不删；
 * - 人对你的印象卡：管理员对智能体的看法（管理员写，主会话只读）。只有一个框：管理员
 *   直接写自己怎么看这个智能体，不分段、不追加观察，随时可以整段重写。
 * 谁也不能改对方写的那一份。
 *
 * 三份人格文件都由主会话自己写。管理员可以把现成的 .md / .txt 导入进来（追加，不覆盖
 * 主会话已经写下的内容）；导入属于管理员侧修改，会通知主会话。
 * 每次导入都包在一个带唯一 id 的固定边界标记块里，正文里的行首 `#` 标题会被
 * 转义成普通文字——方便追溯，也方便按 id 只撤销某一次导入。
 * 界面不提供直接编辑，也不提供覆盖原文。
 *
 * 每次真正改动三份人格文件之前，旧正文（去掉「我改过」）会先快照到
 * <root>/人格/历史/<kind>/<UTC时间戳>-<action>.md，沿用 人格/ 的同一层隐私；
 * 快照不随界面自动展示，用 read_persona 的 history / version 自己翻。
 * 印象卡只留 observe / consolidate，不再支持 append / replace 整体改写。
 * 三份人格合计，同一天改写正文到第 4 次会带一句轻提醒并记一行（不拦写入；
 * 每天最多提醒一次，提醒行记在触发那一笔的当前文件「我改过」里）。
 *
 * 文件都在 <root>/人格/ 下，rofm 不碰它们。
 * @module
 */
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { dateKey, ensureDir, readTextIfExists, realPathOf, safeFileName, sha256, stripControls, writeFileAtomic } from './util.js'
import { HUMAN_IMPRESSION_FILE, HUMAN_IMPRESSION_TITLE, PERSONA_FILES, PERSONA_KINDS, PERSONA_TITLES, isUnder, relOf } from './paths.js'

export { HUMAN_IMPRESSION_FILE, HUMAN_IMPRESSION_TITLE, PERSONA_FILES, PERSONA_KINDS, PERSONA_TITLES }

/** 导入文件的大小上限（UTF-8 字节）。 */
export const PERSONA_IMPORT_MAX = 2 * 1024 * 1024

/** 印象卡的两个小节标题（主会话写的那份）。 */
export const IMPRESSION_NOW = '现在怎么看'
export const IMPRESSION_NEW = '新看到的'

/** 小习惯的小节标题。 */
export const HABITS_SECTION = '小习惯'

/** 人格文件末尾的来路：不是现在的我，只是每次修改的脚印。 */
export const PERSONA_CHANGE_TITLE = '我改过'
export const PERSONA_CHANGE_NOTE = '> 来路，不是现在的我。每次改这份人格，插件自动记一行。'

/** 人格历史快照的目录名：<root>/人格/历史/<kind>/。 */
export const PERSONA_HISTORY_DIRNAME = '历史'

/** 旧版本快照的动作：与写入方式一一对应。 */
export const PERSONA_HISTORY_ACTIONS = Object.freeze(['append', 'replace', 'observe', 'consolidate', 'checkin', 'import', 'revert'])

/** 会改写正文的动作：每日提醒只数这些（append / observe / checkin 不算）。 */
export const PERSONA_REWRITE_ACTIONS = Object.freeze(['replace', 'consolidate', 'import', 'revert'])

/** 三份人格合计，当天第几次改写正文起给轻提醒（第 4 次；每天只提醒一次）。 */
export const PERSONA_REWRITE_REMINDER_AT = 4

/** 「我改过」里当天提醒行的标记：按「当天日期 + 这个标记」检测，同一天最多记一行。 */
export const PERSONA_REMINDER_MARK = '今日改写提醒'

/** 印象卡的护栏：工具层和这一层都用同一句话拒绝 append / replace。 */
export const IMPRESSION_MODE_ERROR = '印象卡只留 observe（往「新看到的」加一条观察）和 consolidate（重写「现在怎么看」）；不再支持 append / replace 整份改写。'

/** 旧版本文件名：UTC 时间戳（精确到毫秒）+ 动作（如 20261222T040000123Z-observe.md）。 */
const PERSONA_HISTORY_NAME_RE = new RegExp(`^(\\d{4})(\\d{2})(\\d{2})T(\\d{2})(\\d{2})(\\d{2})(\\d{3})Z-(${PERSONA_HISTORY_ACTIONS.join('|')})\\.md$`)

/** 三个文件的初始内容。 */
export const PERSONA_TEMPLATES = Object.freeze({
	identity: `# 我是谁

> 身份与位置（是谁、在哪、做什么的）。由主会话自己写；管理员也可以导入现有文件。

`,
	habits: `# 我这个人

> 行为习惯与喜好（怎么做事、喜欢什么、讨厌什么）。由主会话自己写；管理员也可以导入现有文件。下面的 ## 小习惯 与 ## 称呼 都是可选小节，不写也没关系。

## 小习惯

> 一条习惯一行：名字 · 频率 · 最近打卡 YYYY-MM-DD（打卡由主会话自己写这一行的日期，同日只记一次）。

## 称呼

> 你想怎么称呼管理员，写一行「对管理员的称呼：……」；管理员那边只读。

`,
	impression: `# 印象卡

> 主会话对管理员的印象与评价。由主会话自己写；管理员也可以导入现有文件。
> 两段：## 现在怎么看（稳定的小结，由写的人自己重写）+ ## 新看到的（只追加，一条一行带日期）。

## 现在怎么看

## 新看到的

`,
})

/** 人对智能体的印象卡的固定抬头（正文是管理员写的「管理员对智能体的看法」）。 */
const HUMAN_IMPRESSION_HEADER = '# 人对你的印象卡\n\n> 管理员对智能体的看法。只有管理员能写，主会话只读。'

/** 人对智能体的印象卡的初始内容（管理员写，主会话只读）。 */
export const HUMAN_IMPRESSION_TEMPLATE = `${HUMAN_IMPRESSION_HEADER}\n\n`

/** 导入块的开始 / 结束标记（固定格式 + 唯一 id）。 */
export function personaImportBegin(id) {
	return `<!-- rwss:persona-import id=${id} begin -->`
}

export function personaImportEnd(id) {
	return `<!-- rwss:persona-import id=${id} end -->`
}

/** 导入 id 的合法形状：字母、数字、连字符、下划线。 */
const IMPORT_ID_RE = /^[A-Za-z0-9_-]+$/

/** 匹配一个完整的导入块；用 backreference 保证 begin / end 的 id 一致。 */
const PERSONA_IMPORT_BLOCK_RE =
	/<!-- rwss:persona-import id=([A-Za-z0-9_-]+) begin -->\n〔导入：(.+) · (\d{4}-\d{2}-\d{2} \d{2}:\d{2})〕\n\n([\s\S]*?)\n<!-- rwss:persona-import id=\1 end -->/g

/**
 * 列出一份人格文件里的导入块（只给元信息，不含正文）。
 * @param {string} content 人格文件全文。
 * @returns {{ id: string, fileName: string, at: string, bytes: number }[]}
 */
export function listPersonaImports(content) {
	const text = String(content ?? '')
	const out = []
	PERSONA_IMPORT_BLOCK_RE.lastIndex = 0
	let m
	while ((m = PERSONA_IMPORT_BLOCK_RE.exec(text)) !== null) {
		out.push({ id: m[1], fileName: m[2], at: m[3], bytes: Buffer.byteLength(m[4], 'utf8') })
	}
	return out
}

/**
 * 转义导入正文里会被误认成结构的部分（围栏代码块里原样保留）：
 *   - 行首 ATX 标题（`#` ~ `######`）→ `\#`，导入内容不能伪造人格文件的标题层级；
 *   - 正文里长得像我们自己的导入标记的注释 → `<\!--`，防止伪造 begin/end 把撤销带偏。
 * @param {string} content 已归一化的正文。
 * @returns {string}
 */
export function escapePersonaImportBody(content) {
	const out = []
	/** @type {{ ch: string, len: number } | null} */
	let fence = null
	for (const line of String(content ?? '').split('\n')) {
		let next = line
		if (fence === null) {
			const open = /^ {0,3}(`{3,}|~{3,})/.exec(line)
			if (open) {
				fence = { ch: open[1][0], len: open[1].length }
			} else if (/^ {0,3}#{1,6}(?=\s|$)/.test(next)) {
				next = next.replace(/^( {0,3})#/, '$1\\#')
			}
		} else {
			const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)
			if (close && close[1][0] === fence.ch && close[1].length >= fence.len) fence = null
		}
		next = next.replace(/<!--(?=\s*rwss:persona-import)/gi, '<\\!--')
		out.push(next)
	}
	return out.join('\n')
}

/** 读一份人格文件；不存在时返回模板。 */
export function readPersonaFile(paths, kind) {
	const file = paths.persona(kind)
	const text = readTextIfExists(file)
	const content = text ?? PERSONA_TEMPLATES[kind] ?? ''
	return {
		kind,
		title: PERSONA_TITLES[kind],
		rel: relOf(paths, file),
		content,
		imports: listPersonaImports(content),
		exists: text !== undefined,
	}
}

/* ────────────────────────────── 人格历史（旧版快照） ────────────────────────────── */

/** 某一 kind 的历史快照目录：<root>/人格/历史/<kind>。 */
export function personaHistoryDir(paths, kind) {
	if (!PERSONA_KINDS.includes(kind)) throw new Error(`kind 必须是 ${PERSONA_KINDS.join(' / ')} 之一`)
	return join(paths.personaDir, PERSONA_HISTORY_DIRNAME, kind)
}

/** 毫秒 → 旧版本文件名里的 UTC 时间戳：YYYYMMDDTHHMMSSmmmZ。 */
function historyStampOf(ms) {
	return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.(\d{3})Z$/, '$1Z')
}

/** 解析旧版本文件名；不是我们写的那种快照就返回 undefined。 */
function parseHistoryName(name) {
	const m = PERSONA_HISTORY_NAME_RE.exec(name)
	if (!m) return undefined
	const year = Number(m[1])
	const month = Number(m[2])
	const day = Number(m[3])
	const hour = Number(m[4])
	const minute = Number(m[5])
	const second = Number(m[6])
	const milli = Number(m[7])
	const ms = Date.UTC(year, month - 1, day, hour, minute, second, milli)
	const d = new Date(ms)
	if (
		d.getUTCFullYear() !== year ||
		d.getUTCMonth() !== month - 1 ||
		d.getUTCDate() !== day ||
		d.getUTCHours() !== hour ||
		d.getUTCMinutes() !== minute ||
		d.getUTCSeconds() !== second ||
		d.getUTCMilliseconds() !== milli
	) {
		return undefined
	}
	return { ms, action: m[8], savedAt: d.toISOString() }
}

/** 旧版本的元数据：id / 文件名、kind、action、savedAt、bytes、rel。 */
function historyMeta(kind, name, parsed, bytes) {
	return {
		id: name,
		fileName: name,
		kind,
		action: parsed.action,
		savedAt: parsed.savedAt,
		bytes,
		rel: `人格/${PERSONA_HISTORY_DIRNAME}/${kind}/${name}`,
	}
}

/**
 * 列出旧版本（新 → 旧）：只给元数据，不含正文。
 * kind 省略 = 三份都列；历史目录还不存在 = 还没有旧版本（空数组，不报错）。
 * 只认本模块写的快照文件名，目录里别的东西（或不认识的）不列。
 */
export function listPersonaHistory(paths, kind) {
	const kinds = kind === undefined ? [...PERSONA_KINDS] : [kind]
	for (const k of kinds) {
		if (!PERSONA_KINDS.includes(k)) throw new Error(`kind 必须是 ${PERSONA_KINDS.join(' / ')} 之一`)
	}
	const out = []
	for (const k of kinds) {
		const dir = join(paths.personaDir, PERSONA_HISTORY_DIRNAME, k)
		let names
		try {
			names = readdirSync(dir)
		} catch {
			continue
		}
		for (const name of names) {
			const parsed = parseHistoryName(name)
			if (!parsed) continue
			let st
			try {
				st = statSync(join(dir, name))
			} catch {
				continue
			}
			if (!st.isFile()) continue
			out.push(historyMeta(k, name, parsed, st.size))
		}
	}
	return out.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt) || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id))
}

/**
 * 读某一份旧版本的正文。
 * version 必须是该 kind 历史目录里的快照文件名（id）；带路径、别的 kind、别的文件名一律拒绝。
 */
export function readPersonaHistoryVersion(paths, kind, version) {
	if (!PERSONA_KINDS.includes(kind)) throw new Error(`kind 必须是 ${PERSONA_KINDS.join(' / ')} 之一`)
	const name = typeof version === 'string' ? version.trim() : ''
	if (name === '') throw new Error('version（旧版本文件名）不能是空的')
	const parsed = parseHistoryName(name)
	if (!parsed) throw new Error(`旧版本文件名不合法：${name}。只接受该 kind 历史目录里的快照文件名（形如 20261222T040000123Z-observe.md）`)
	const dir = join(paths.personaDir, PERSONA_HISTORY_DIRNAME, kind)
	const file = join(dir, name)
	if (!existsSync(file)) throw new Error(`找不到这份旧版本：${kind} · ${name}`)
	// 只允许该 kind 历史目录里的文件：拒绝符号链接把读取带到目录外。
	if (!isUnder(realPathOf(dir), realPathOf(file))) throw new Error('旧版本只能读该 kind 历史目录里的文件')
	const content = readTextIfExists(file)
	if (content === undefined) throw new Error(`找不到这份旧版本：${kind} · ${name}`)
	return { ...historyMeta(kind, name, parsed, Buffer.byteLength(content, 'utf8')), content, hash: sha256(content), file }
}

/**
 * 这一天（本地日历）三份人格合计已经被改写正文几次（replace / consolidate / import / revert）。
 * 传 kind（或 options.kind）可只看某一份；不传 = 三份合计（每日提醒按合计算）。
 */
export function countPersonaRewrites(paths, kindOrOptions = {}, maybeOptions = {}) {
	const options = typeof kindOrOptions === 'string' ? { ...maybeOptions, kind: kindOrOptions } : kindOrOptions ?? {}
	const day = options.date ?? dateKey(options.now ?? Date.now(), options.timeZone)
	return listPersonaHistory(paths, options.kind).filter(
		(item) => PERSONA_REWRITE_ACTIONS.includes(item.action) && dateKey(Date.parse(item.savedAt), options.timeZone) === day,
	).length
}

/** 轻提醒文案：温和、不命令；只是让主会话看见今天已经改了几次（三份合计，当前这一笔在哪份）。 */
export function personaReminderText(kind, count) {
	const title = PERSONA_TITLES[kind] ?? kind
	return `今天已经第 ${count} 次改写人格了（三份合计；这一笔在「${title}」）。改得多也没关系；如果愿意，可以停一停，回头看看这些改动是不是自己真想留下的。`
}

/** 某一份的「我改过」里今天是否已经记过提醒行（按「当天日期 + 标记」检测）。 */
function hasReminderInLog(log, day) {
	return String(log ?? '')
		.split('\n')
		.some((line) => line.startsWith(`- ${day} ${PERSONA_REMINDER_MARK}`))
}

/**
 * 今天是否已经在任意一份人格文件的「我改过」里记过提醒行。
 * 每日最多提醒一次，检测必须跨三份文件查同一个「日期 + 标记」，不能只看当前这份。
 */
export function hasReminderForDay(paths, day) {
	for (const kind of PERSONA_KINDS) {
		const text = readTextIfExists(paths.persona(kind))
		if (text === undefined) continue
		if (hasReminderInLog(splitPersonaChangeLog(text).log, day)) return true
	}
	return false
}

/**
 * 快照改动前的旧正文，返回元数据。
 * 时间戳对该 kind 现有快照单调（同一毫秒连写、钟点回拨都只会排在新→旧列表的最后面）：
 * 取 max(现在, 该 kind 已有最新快照 + 1ms)，文件名若还被占就继续顺延 1ms。
 * 在写锁里调用，跨进程也不会撞。
 */
function snapshotPersonaBase(paths, kind, base, action, now = Date.now()) {
	const dir = join(paths.personaDir, PERSONA_HISTORY_DIRNAME, kind)
	ensureDir(dir)
	let ms = now
	for (const item of listPersonaHistory(paths, kind)) {
		const prev = Date.parse(item.savedAt)
		if (Number.isFinite(prev) && prev >= ms) ms = prev + 1
	}
	let name
	for (;;) {
		name = `${historyStampOf(ms)}-${action}.md`
		if (!existsSync(join(dir, name))) break
		ms += 1
	}
	writeFileAtomic(join(dir, name), base)
	return historyMeta(kind, name, { action, savedAt: new Date(ms).toISOString() }, Buffer.byteLength(base, 'utf8'))
}

/**
 * 刚快照完一次正文改写后：看三份合计今天改写了几次、今天是否已经在哪一份里提醒过。
 * 只在跨过第 4 次、且今天还没提醒过的那一笔（若之前没提醒过，则下一次触发笔）给 reminder；
 * 同一天第 5、6…次不再提醒，也不再追加提醒行。提醒行记到当前这份的「我改过」。
 */
function rewriteReminderFor(paths, kind, day, timeZone) {
	const count = countPersonaRewrites(paths, { date: day, timeZone })
	if (count < PERSONA_REWRITE_REMINDER_AT) return undefined
	if (hasReminderForDay(paths, day)) return undefined
	const reminder = personaReminderText(kind, count)
	return { reminder, line: `- ${day} ${PERSONA_REMINDER_MARK}：${reminder}` }
}

/**
 * 写一份人格文件（主会话用）。
 *
 * mode：
 *   - append：追加到文末；
 *   - replace：保留标题与说明，只换正文；
 *   - observe：给「印象卡」的 `## 新看到的` 追加一条带日期的观察（content 是这一条观察）；
 *   - consolidate：重写「印象卡」的 `## 现在怎么看` 小结（content 是新小结；「新看到的」原样保留）。
 *   - 印象卡只留 observe / consolidate（append / replace 会被拒绝）；
 *   - 真正改动前先把旧正文（不含「我改过」）快照进 人格/历史/<kind>/。
 *
 * @param {'append'|'replace'|'observe'|'consolidate'} mode
 * @param {{ date?: string, timeZone?: string }} options date 只在 observe 时用（YYYY-MM-DD）；timeZone 用来算本地日期（提醒按本地日计）
 */
export function writePersonaFile(paths, kind, content, mode = 'append', options = {}) {
	if (!PERSONA_KINDS.includes(kind)) throw new Error(`kind 必须是 ${PERSONA_KINDS.join(' / ')} 之一`)
	if (kind === 'impression') {
		// 印象卡是两段式的：只留 observe（追加观察）/ consolidate（重写小结），不再整体改写。
		if (mode !== 'observe' && mode !== 'consolidate') throw new Error(IMPRESSION_MODE_ERROR)
	} else if (kind === 'habits' && mode !== 'append' && mode !== 'replace') {
		throw new Error('小习惯请用 append / replace 写入，或用 write_persona 的 checkin 模式打卡')
	} else if (kind === 'identity' && mode !== 'append' && mode !== 'replace' && mode !== 'observe' && mode !== 'consolidate') {
		throw new Error('「我是谁」请用 append / replace 写入')
	}
	const file = paths.persona(kind)
	const body = String(content ?? '')
	const useMode = mode
	if (kind === 'impression') {
		const text = body.trim()
		if (text === '') throw new Error(mode === 'observe' ? '观察内容是空的' : '新的小结是空的')
		if (mode === 'observe' && text.length > 500) throw new Error('一条观察最多 500 个字；想写长一点可以写进「现在怎么看」')
		if (mode === 'consolidate' && text.length > 5000) throw new Error('「现在怎么看」最多 5000 个字')
	} else if (mode === 'observe' || mode === 'consolidate') {
		throw new Error('只有印象卡有「现在怎么看 / 新看到的」两段；其它人格文件请用 append / replace')
	}
	// N4 修复：智能体侧写入也要持写锁，否则与管理员导入（已持锁）并发时读改写窗口会丢内容。
	return withRootLock(paths.root, () => {
		const current = readTextIfExists(file) ?? PERSONA_TEMPLATES[kind] ?? ''
		const currentParts = splitPersonaChangeLog(current)
		const base = currentParts.base
		const header = headerOf(base)
		let nextBase
		if (useMode === 'replace') {
			nextBase = `${header}\n${body.replace(/^\n+|\n+$/g, '')}\n`
		} else if (useMode === 'observe') {
			const date = options.date ?? new Date().toISOString().slice(0, 10)
			nextBase = appendSectionLine(base, IMPRESSION_NEW, `- ${date}：${body.trim()}`)
		} else if (useMode === 'consolidate') {
			nextBase = setSectionBody(base, IMPRESSION_NOW, body.replace(/^\n+|\n+$/g, ''))
		} else {
			nextBase = `${base.replace(/\n*$/, '')}\n\n${body.replace(/^\n+|\n+$/g, '')}\n`
		}
		const changed = nextBase !== base
		const stamp = dateKey(Date.now(), options.timeZone)
		let snapshot
		let reminder
		let reminderLine = ''
		if (changed) {
			// 先留旧正文（不含「我改过」），再写新内容；没有实际变化不留快照。
			snapshot = snapshotPersonaBase(paths, kind, base, useMode)
			if (PERSONA_REWRITE_ACTIONS.includes(useMode)) {
				const r = rewriteReminderFor(paths, kind, stamp, options.timeZone)
				if (r) {
					reminder = r.reminder
					reminderLine = r.line
				}
			}
		}
		const changeLine = changed ? personaChangeLine(kind, useMode, { base, nextBase, body, date: options.date, stamp }) : ''
		const addedLines = [changeLine, reminderLine].filter((line) => line !== '').join('\n')
		const next = changed
			? addedLines !== ''
				? appendPersonaChange(nextBase, currentParts.log, addedLines)
				: currentParts.log
					? attachPersonaChangeLog(nextBase, currentParts.log)
					: nextBase
			: currentParts.log
				? attachPersonaChangeLog(base, currentParts.log)
				: base
		writeFileAtomic(file, next)
		const rel = relOf(paths, file)
		const result = { kind, title: PERSONA_TITLES[kind], path: rel, rel, mode: useMode, file, hash: sha256(next) }
		if (changeLine !== '') result.change = changeLine
		if (snapshot) result.snapshot = snapshot
		if (reminder) result.reminder = reminder
		return result
	})
}

/* ────────────────────────────── 两段式小节工具 ────────────────────────────── */

function sectionPattern(title) {
	return new RegExp(`^##\\s+${title}\\s*$`, 'm')
}

/** 找 `## title` 这一节的范围：{ headingStart, bodyStart, bodyEnd }（bodyEnd 到下一个 `## ` 或文末）。 */
function findSection(content, title) {
	const text = String(content ?? '')
	const m = sectionPattern(title).exec(text)
	if (!m) return undefined
	const headingStart = m.index
	const bodyStart = m.index + m[0].length
	const rest = text.slice(bodyStart)
	const next = /^##\s+/m.exec(rest)
	const bodyEnd = next ? bodyStart + next.index : text.length
	return { headingStart, bodyStart, bodyEnd }
}

/** 取 `## title` 这一节的正文（去掉首尾空行）；没有这一节返回 ''。 */
export function getSectionBody(content, title) {
	const range = findSection(content, title)
	if (!range) return ''
	return String(content ?? '').slice(range.bodyStart, range.bodyEnd).replace(/^\n+|\n+$/g, '')
}

/** 重写 `## title` 这一节的正文；没有这一节就补在文末。 */
export function setSectionBody(content, title, body) {
	const text = String(content ?? '')
	const clean = String(body ?? '').replace(/^\n+|\n+$/g, '')
	const range = findSection(text, title)
	if (!range) {
		const base = text.replace(/\n*$/, '')
		return `${base}${base === '' ? '' : '\n\n'}## ${title}\n\n${clean}${clean === '' ? '' : '\n'}\n`
	}
	const before = text.slice(0, range.headingStart)
	const heading = `## ${title}`
	const after = text.slice(range.bodyEnd)
	const tail = clean === '' ? '\n' : `\n\n${clean}\n`
	const sep = after === '' ? '' : '\n'
	return `${before}${heading}${tail}${sep}${after}`
}

/** 往 `## title` 这一节的末尾追加一行（没有这一节就补上）。 */
export function appendSectionLine(content, title, line) {
	const existing = getSectionBody(content, title)
	const next = existing.trim() === '' ? line : `${existing.replace(/\n+$/, '')}\n${line}`
	return setSectionBody(content, title, next)
}

/* ────────────────────────────── 来路：我改过 ────────────────────────────── */

/** 一行摘要：不换行、不劈开 emoji，太长的截到 max 个字。 */
function oneLineForChange(value, max = 90) {
	const text = String(value ?? '').replace(/\s+/gu, ' ').trim()
	if (text === '') return '（空）'
	const chars = Array.from(text)
	return chars.length > max ? `${chars.slice(0, max).join('')}…` : text
}

/** 不含文件抬头（# 标题与 > 说明）的正文。 */
function personaBodyOf(text) {
	const full = String(text ?? '')
	const header = headerOf(full)
	const rest = header !== '' && full.startsWith(header) ? full.slice(header.length) : full
	return rest.replace(/^\n+|\n+$/g, '')
}

function splitPersonaChangeLog(text) {
	const source = String(text ?? '')
	const range = findSection(source, PERSONA_CHANGE_TITLE)
	if (!range) return { base: source, log: '' }
	const before = source.slice(0, range.headingStart).replace(/\n+$/, '\n')
	const after = source.slice(range.bodyEnd).replace(/^\n+/, '').replace(/\n+$/, '\n')
	const joined = before + (after.trim() === '' ? '' : after)
	return { base: joined.replace(/\n+$/, '\n'), log: getSectionBody(source, PERSONA_CHANGE_TITLE).trim() }
}

function attachPersonaChangeLog(base, log) {
	const body = String(log ?? '').trim()
	if (body === '') return base
	return setSectionBody(base, PERSONA_CHANGE_TITLE, body)
}

function appendPersonaChange(base, oldLog, line) {
	const old = String(oldLog ?? '').trim()
	const body = old === '' ? `${PERSONA_CHANGE_NOTE}\n\n${line}` : `${old}\n${line}`
	return setSectionBody(base, PERSONA_CHANGE_TITLE, body)
}

/** 这一笔改动的来路：日期 + 改了什么。只写一行，不改旧条目。 */
function personaChangeLine(kind, mode, { base, body, date, stamp }) {
	const title = PERSONA_TITLES[kind] ?? kind
	const clean = oneLineForChange(body, 90)
	if (mode === 'replace') {
		const oldBody = oneLineForChange(personaBodyOf(base), 70)
		return `- ${stamp} 重写了「${title}」的正文：从「${oldBody}」改成「${clean}」`
	}
	if (mode === 'observe') {
		return `- ${stamp} 在「印象卡」的「新看到的」里加了一条（${date ?? stamp}）：${clean}`
	}
	if (mode === 'consolidate') {
		return `- ${stamp} 重写「印象卡」的「现在怎么看」：从「${oneLineForChange(getSectionBody(base, IMPRESSION_NOW), 70)}」改成「${clean}」`
	}
	return `- ${stamp} 在「${title}」里加了一段：${clean}`
}

/* ────────────────────────────── 人对你的印象卡（管理员写） ────────────────────────────── */

/** 从「人对你的印象卡」全文里取出正文（管理员对智能体的看法）。 */
function humanImpressionBodyOf(content) {
	const text = String(content ?? '')
	// 1.2.5 早期把这份卡也做成了两段式；旧文件按「现在怎么看」那一节当正文读。
	if (findSection(text, IMPRESSION_NOW)) return getSectionBody(text, IMPRESSION_NOW)
	const lines = text.split('\n')
	// 跳过抬头的标题行、说明引用块和它们之间的空行（只看开头这一段）。
	let i = 0
	if (lines[0]?.trim().startsWith('# ')) i = 1
	while (i < lines.length) {
		const line = lines[i].trim()
		if (line === '' || line.startsWith('>')) {
			i += 1
			continue
		}
		break
	}
	return lines.slice(i).join('\n').replace(/^\n+|\n+$/g, '')
}

/** 读人对智能体的印象卡；不存在时返回模板。 */
export function readHumanImpression(paths) {
	const file = paths.humanImpression ?? `${paths.personaDir}/${HUMAN_IMPRESSION_FILE}`
	const text = readTextIfExists(file)
	const content = text ?? HUMAN_IMPRESSION_TEMPLATE
	return {
		kind: 'theirImpression',
		title: HUMAN_IMPRESSION_TITLE,
		rel: relOf(paths, file),
		content,
		exists: text !== undefined,
		view: humanImpressionBodyOf(content),
	}
}

/**
 * 管理员更新「人对你的印象卡」：把「管理员对智能体的看法」整段重写（只留这一个框）。
 * 主会话不能调这个函数；它只读。
 *
 * @param {{ view?: string }} input
 */
export function writeHumanImpression(paths, { view } = {}) {
	if (view === undefined) throw new Error('没有要保存的内容')
	if (typeof view !== 'string') throw new Error('view 必须是文字')
	const clean = view.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '')
	if (clean.length > 5000) throw new Error('「管理员对智能体的看法」最多 5000 个字')
	const file = paths.humanImpression ?? `${paths.personaDir}/${HUMAN_IMPRESSION_FILE}`
	return withRootLock(paths.root, () => {
		const next = clean === '' ? `${HUMAN_IMPRESSION_HEADER}\n` : `${HUMAN_IMPRESSION_HEADER}\n\n${clean}\n`
		writeFileAtomic(file, next)
		const rel = relOf(paths, file)
		return {
			kind: 'theirImpression',
			title: HUMAN_IMPRESSION_TITLE,
			rel,
			path: rel,
			file,
			content: next,
			hash: sha256(next),
			bytes: Buffer.byteLength(next, 'utf8'),
			view: clean,
		}
	})
}

/* ────────────────────────────── 小习惯（在「我这个人」里） ────────────────────────────── */

/**
 * 解析「我这个人」的 `## 小习惯`：一条习惯一行。
 * 行格式：`- 名字 · 频率 · 最近打卡 YYYY-MM-DD`（频率可省略，最近打卡可省略）。
 * @returns {{ name: string, frequency: string, lastCheckin: string | null, lineIndex: number }[]}
 */
export function parseHabits(content) {
	const body = getSectionBody(content, HABITS_SECTION)
	if (body.trim() === '') return []
	const out = []
	let lineIndex = 0
	for (const raw of body.split('\n')) {
		const line = raw.trim()
		if (line === '' || line.startsWith('>')) {
			lineIndex += 1
			continue
		}
		const stripped = line.replace(/^[-*]\s*/, '')
		const parts = stripped.split('·').map((part) => part.trim()).filter((part) => part !== '')
		if (parts.length === 0) {
			lineIndex += 1
			continue
		}
		const name = parts[0]
		let frequency = '每天'
		let lastCheckin = null
		for (let i = 1; i < parts.length; i += 1) {
			const dateMatch = /最近打卡\s*[:：]?\s*(\d{4}-\d{2}-\d{2})/.exec(parts[i])
			if (dateMatch) lastCheckin = dateMatch[1]
			else if (parts[i] !== '') frequency = parts[i]
		}
		out.push({ name, frequency, lastCheckin, lineIndex })
		lineIndex += 1
	}
	return out
}

/** 小习惯概况：共几条、今天还没打卡的是哪几条。 */
export function habitStatus(content, today) {
	const habits = parseHabits(content)
	const unchecked = habits.filter((habit) => habit.lastCheckin !== today).map((habit) => habit.name)
	return { total: habits.length, unchecked, habits }
}

/**
 * 给一条小习惯打卡：把这一行的「最近打卡」写成 date。同一天重复打卡不变化（幂等）。
 * 找不到这条习惯就报错，让主会话先把习惯写进 `## 小习惯`。
 */
export function checkinHabit(paths, name, date) {
	const target = String(name ?? '').trim()
	if (target === '') throw new Error('habit（要打卡的小习惯名字）不能是空的')
	const file = paths.persona('habits')
	return withRootLock(paths.root, () => {
		const existing = readTextIfExists(file)
		const current = existing ?? PERSONA_TEMPLATES.habits
		const currentParts = splitPersonaChangeLog(current)
		const base = currentParts.base
		const body = getSectionBody(base, HABITS_SECTION)
		const lines = body === '' ? [] : body.split('\n')
		const habits = parseHabits(base)
		const found = habits.find((habit) => habit.name === target)
		if (!found) {
			const names = habits.map((habit) => habit.name).join('、')
			throw new Error(`小习惯里没有「${target}」${names ? `（已有：${names}）` : ''}。先在「我这个人」的 ## 小习惯 里写上这一行，再打卡。`)
		}
		if (found.lastCheckin === date) {
			return { habit: target, date, changed: false, frequency: found.frequency, lastCheckin: date, file, rel: relOf(paths, file), hash: sha256(current) }
		}
		// 行号（在节正文里）→ 重写这一行，保留其它行原样。
		const lineIdx = found.lineIndex
		lines[lineIdx] = `- ${found.name} · ${found.frequency} · 最近打卡 ${date}`
		const nextHabitsBody = lines.join('\n')
		const nextBase = setSectionBody(base, HABITS_SECTION, nextHabitsBody)
		// 真正改动前留一份旧正文（不含「我改过」）；同日重复打卡在上面已提前返回，不留快照。
		// 打卡不算「改写正文」，不参与每日提醒的计数。
		const snapshot = snapshotPersonaBase(paths, 'habits', base, 'checkin')
		const changeLine = `- ${dateKey(Date.now())} 在「我这个人」的「小习惯」里把「${target}」的最近打卡从「${found.lastCheckin || '还没打过'}」改成「${date}」`
		const next = appendPersonaChange(nextBase, currentParts.log, changeLine)
		writeFileAtomic(file, next)
		return { habit: target, date, changed: true, frequency: found.frequency, lastCheckin: date, file, rel: relOf(paths, file), hash: sha256(next), snapshot }
	})
}

/** 从「我这个人」里读主会话对管理员的称呼；没有写就返回 undefined。 */
export function parseAgentToAdminTerm(content) {
	const text = String(content ?? '')
	const m = /^[ \t]*(?:[-*][ \t]*)?对管理员的称呼[ \t]*[:：][ \t]*(.+?)[ \t]*$/m.exec(text)
	if (!m) return undefined
	const value = m[1].replace(/^["'“”‘’「」]+|["'“”‘’「」]+$/gu, '').trim()
	if (value === '') return undefined
	return value.slice(0, 20)
}

/**
 * 把一个现成的 .md / .txt 导入到某一份人格文件里。
 *
 * 只追加，不覆盖：主会话已经写下的内容原样保留，导入内容带来源标记接在后面。
 * 换行统一成 \n，去掉 BOM。
 *
 * @param {ReturnType<import('./paths.js').createPaths>} paths 路径表。
 * @param {'identity'|'habits'|'impression'} kind 哪一份。
 * @param {{ fileName: string, content: string, at?: number, timeZone?: string }} input 导入的文件名与内容；timeZone 用来算提醒的本地日期。
 * @returns {{ kind: string, title: string, path: string, rel: string, file: string, fileName: string, id: string, bytes: number, appended: boolean, hash: string, snapshot: object, reminder?: string }}
 */
export function importPersonaFile(paths, kind, { fileName, content, at = Date.now(), timeZone } = {}) {
	if (!PERSONA_KINDS.includes(kind)) throw new Error(`kind 必须是 ${PERSONA_KINDS.join(' / ')} 之一`)
	if (typeof fileName !== 'string' || !/\.(txt|md)$/i.test(fileName.trim())) {
		throw new Error('只支持导入 .txt 或 .md 文件')
	}
	if (typeof content !== 'string') throw new Error('文件内容是空的')
	const body = stripControls(content
		.replace(/^\uFEFF/, '')
		.replace(/\r\n?/g, '\n')
		.replace(/^\n+|\n+$/g, ''))
	if (/^[\s\u200B-\u200D\u2060]*$/u.test(body)) throw new Error('文件内容是空的')
	const bytes = Buffer.byteLength(body, 'utf8')
	if (bytes > PERSONA_IMPORT_MAX) throw new Error('文件太大（上限 2 MB）')
	const safeName = safeFileName(fileName)
	const file = paths.persona(kind)
	return withRootLock(paths.root, () => {
		const existing = readTextIfExists(file)
		const current = existing ?? PERSONA_TEMPLATES[kind] ?? ''
		const currentParts = splitPersonaChangeLog(current)
		const currentBase = currentParts.base
		const stamp = new Date(at).toISOString().slice(0, 16).replace('T', ' ')
		let id = `pi-${randomUUID()}`
		while (currentBase.includes(`id=${id}`)) id = `pi-${randomUUID()}`
		const block = `${personaImportBegin(id)}\n〔导入：${safeName} · ${stamp}〕\n\n${escapePersonaImportBody(body)}\n${personaImportEnd(id)}`
		const nextBase = `${currentBase.replace(/\n*$/, '')}\n\n${block}\n`
		// 先留导入前的旧正文（不含「我改过」），再写新内容；导入算一次正文改写。
		const nowMs = Date.now()
		const snapshot = snapshotPersonaBase(paths, kind, currentBase, 'import', nowMs)
		const day = dateKey(nowMs, timeZone)
		const r = rewriteReminderFor(paths, kind, day, timeZone)
		const next = r && r.line ? appendPersonaChange(nextBase, currentParts.log, r.line) : attachPersonaChangeLog(nextBase, currentParts.log)
		writeFileAtomic(file, next)
		const rel = relOf(paths, file)
		const result = {
			kind,
			title: PERSONA_TITLES[kind],
			path: rel,
			rel,
			file,
			fileName: safeName,
			id,
			bytes,
			appended: existing !== undefined,
			hash: sha256(next),
			snapshot,
		}
		if (r) result.reminder = r.reminder
		return result
	})
}

/**
 * 按 importId 撤销一次人格导入：只删掉那一整块（含边界标记），
 * 主会话自己写的内容、其它导入块以及该块之后追加的内容都原样保留。
 *
 * @param {ReturnType<import('./paths.js').createPaths>} paths 路径表。
 * @param {'identity'|'habits'|'impression'} kind 哪一份。
 * @param {string} id 导入块的 id（形如 pi-…）。
 * @param {{ timeZone?: string }} [options] timeZone 用来算提醒的本地日期。
 * @returns {{ kind: string, title: string, id: string, path: string, rel: string, file: string, bytes: number, remaining: number, hash: string, snapshot: object, reminder?: string }}
 */
export function revertPersonaImportFile(paths, kind, id, options = {}) {
	if (!PERSONA_KINDS.includes(kind)) throw new Error(`kind 必须是 ${PERSONA_KINDS.join(' / ')} 之一`)
	if (typeof id !== 'string' || !IMPORT_ID_RE.test(id)) throw new Error('导入 id 不合法')
	const file = paths.persona(kind)
	return withRootLock(paths.root, () => {
		const existing = readTextIfExists(file)
		if (existing === undefined) throw new Error('找不到这次导入（人格文件还不存在）')
		const currentParts = splitPersonaChangeLog(existing)
		const existingBase = currentParts.base
		const begin = personaImportBegin(id)
		const end = personaImportEnd(id)
		const b = existingBase.indexOf(begin)
		if (b < 0) throw new Error('找不到这次导入（可能已被主会话改写或撤销）')
		const e = existingBase.indexOf(end, b + begin.length)
		if (e < 0) throw new Error('这次导入不完整（可能已被主会话改写）')
		const blockEnd = e + end.length
		const before = existingBase.slice(0, b).replace(/\n+$/, '')
		// 去掉导入块自己的尾换行；块后面如果还有内容，补一个空行隔开（保持原排版）
		const after = existingBase.slice(blockEnd).replace(/^\n/, '')
		const nextBase = `${before}\n${after}`
		// 先留撤销前的旧正文（含将被删掉的导入块，不含「我改过」）；撤销导入也算一次正文改写。
		const nowMs = Date.now()
		const snapshot = snapshotPersonaBase(paths, kind, existingBase, 'revert', nowMs)
		const day = dateKey(nowMs, options.timeZone)
		const r = rewriteReminderFor(paths, kind, day, options.timeZone)
		const next = r && r.line ? appendPersonaChange(nextBase, currentParts.log, r.line) : attachPersonaChangeLog(nextBase, currentParts.log)
		writeFileAtomic(file, next)
		const rel = relOf(paths, file)
		const result = {
			kind,
			title: PERSONA_TITLES[kind],
			id,
			path: rel,
			rel,
			file,
			bytes: Buffer.byteLength(existingBase.slice(b, blockEnd), 'utf8'),
			remaining: listPersonaImports(next).length,
			hash: sha256(next),
			snapshot,
		}
		if (r) result.reminder = r.reminder
		return result
	})
}

/** 文件开头的标题 + 说明（到第一个空行之后的引用块为止）。 */
function headerOf(text) {
	const lines = String(text).split('\n')
	const out = []
	for (const line of lines) {
		if (line.startsWith('#')) {
			out.push(line)
			continue
		}
		if (line.startsWith('>')) {
			out.push(line)
			continue
		}
		if (line.trim() === '' && out.length > 0) break
	}
	return out.join('\n')
}
