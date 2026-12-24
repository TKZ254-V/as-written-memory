/**
 * 一层原文的导入块。
 *
 * 界面导入的旧文件**并入当天的表/里原文**，不单独开一栏。
 * rofm 每次都会按导出件重新生成表/里，所以导入的内容要用一对标记包起来：
 * rofm 重跑时把已有的导入块原样接在生成内容之后，导入的东西不会被覆盖掉。
 *
 * 标记是 HTML 注释，Markdown 渲染时不可见。
 * @module
 */
import { readTextIfExists, writeFileAtomic } from './util.js'

export const IMPORT_BEGIN = '<!-- rwss:import:begin -->'
export const IMPORT_END = '<!-- rwss:import:end -->'

const IMPORT_BLOCK_RE = /<!-- rwss:import:begin -->[\s\S]*?<!-- rwss:import:end -->\n?/g

/** 导入内容里不能自带这对标记（否则提取会错位）。 */
export function hasImportMarker(text) {
	return typeof text === 'string' && (text.includes(IMPORT_BEGIN) || text.includes(IMPORT_END))
}

/**
 * 一个导入块：来源文件名 + 时间 + 原文。
 *
 * `heading: false` 时不生成二级标题（共同日记按「## 」分段，
 * 管理员的导入块不能把管理员段切断）。
 */
export function renderImportBlock({ fileName, at, content, heading = true }) {
	const stamp = new Date(at).toISOString()
	const title = heading ? `## 导入：${fileName} · ${stamp}` : `〔导入：${fileName} · ${stamp}〕`
	return [IMPORT_BEGIN, title, '', String(content).replace(/\n+$/, ''), '', IMPORT_END, ''].join('\n')
}

/**
 * 转义导入内容里的 Markdown 标题。
 *
 * 共同日记按二级标题分段：管理员导入的内容里如果带着 `## AI`，
 * 就会凭空多出一个「智能体段」，看起来像主会话写的话。
 * 转义成 `\##` 之后，渲染出来还是原样，但不再是标题。
 *
 * CommonMark 允许行首有 0–3 个空格仍然算标题，所以这里也要认行首空格；
 * 内容开头的 BOM 要在调用前去掉（importFile 已统一归一化）。
 */
export function escapeHeadings(text) {
	return String(text ?? '').replace(/^( {0,3})(#{1,6})([ \t])/gm, '$1\\$2$3')
}

/**
 * 只转义二级标题（共同日记的段标题）。
 *
 * 智能体在自己那段里可以写三级及以下的小标题；但 `## 管理员` 这种二级标题
 * 不能出现在正文里，否则解析器会把它当成新的段，段结构就乱了。
 * 口径与 escapeHeadings 一致：行首 0–3 个空格 + `##` + 空白。
 */
export function escapeSectionHeadings(text) {
	return String(text ?? '').replace(/^( {0,3})(##)([ \t])/gm, '$1\\$2$3')
}

/** 共同日记（三层）固定的两个段落标题。「智能体」和「管理员」是文件里的结构标记，不随称呼变化。 */
export const SECTION_HEADING_AGENT = '## 智能体'
export const SECTION_HEADING_ADMIN = '## 管理员'
/** 旧版共同日记里智能体那一段写作 `## AI`：读取时仍认，写入时统一成 `## 智能体`。 */
export const LEGACY_SECTION_HEADING_AGENT = '## AI'

/** 某一行是不是（Markdown ATX 口径的）二级标题行。 */
export function isH2Line(line) {
	return /^ {0,3}##[ \t]/.test(line)
}

/**
 * 把旧版共同日记里的 `## AI` 段标题就地改写成 `## 智能体`。
 * 只改顶级二级标题行本身，正文与其它段逐字节保留；已经规范的文本原样返回。
 */
export function normalizeAgentHeading(text) {
	return String(text ?? '').replace(/^( {0,3})##[ \t]+AI[ \t]*$/gm, '$1## 智能体')
}

/** 某一行是不是指定的那个段标题（`## AI` / `## 管理员`）；行首缩进/行尾空白不影响，但与 Markdown 标题口径一致。 */
export function isSectionHeadingLine(line, heading) {
	if (typeof line !== 'string' || typeof heading !== 'string') return false
	if (!isH2Line(line)) return false
	return line.replace(/[ \t]+$/, '') === heading
}

/** 从一份已有的表/里原文里取出全部导入块（保持原顺序）。 */
export function extractImportBlocks(text) {
	if (typeof text !== 'string') return []
	return text.match(IMPORT_BLOCK_RE) ?? []
}

/**
 * 替换某一段的内容，但**保留该段里的导入块**。
 *
 * 界面里保存共同日记的「## 管理员」段时，管理员导入进来的内容不能被
 * 一起抹掉——那是管理员自己写下的东西。
 *
 * @param {string} text 整个文件的内容。
 * @param {string} heading 要替换的二级标题（如「## 管理员」）。
 * @param {string} content 新的正文。
 * @returns {string} 替换后的文件内容。
 */
export function replaceSectionKeepingImports(text, heading, content) {
	const src = String(text ?? '')
	const lines = src.split('\n')
	const start = lines.findIndex((l) => isSectionHeadingLine(l, heading))
	const body = String(content ?? '').replace(/^\n+|\n+$/g, '')
	if (start < 0) {
		const base = src.replace(/\n+$/, '')
		if (base === '') return body === '' ? `${heading}\n` : `${heading}\n\n${body}\n`
		return body === '' ? `${base}\n\n${heading}\n` : `${base}\n\n${heading}\n\n${body}\n`
	}
	let end = lines.length
	for (let i = start + 1; i < lines.length; i++) {
		if (isH2Line(lines[i])) {
			end = i
			break
		}
	}
	const oldBody = lines
		.slice(start + 1, end)
		.join('\n')
		.replace(/^\n+|\n+$/g, '')
	const kept = extractImportBlocks(oldBody).join('\n').replace(/\n+$/, '')
	const middle = [body, kept].filter((x) => x !== '').join('\n\n')
	// 只重排本段；其它段（智能体的正文、其它导入块）逐字节保留，不做全文空白压缩。
	const head = lines.slice(0, start + 1).join('\n').replace(/[ \t]+$/, '')
	const parts = [head]
	if (middle !== '') parts.push(middle)
	if (end < lines.length) parts.push(lines.slice(end).join('\n'))
	let out = parts.join('\n\n')
	if (!out.endsWith('\n')) out += '\n'
	return out
}

/** 把生成好的正文接上这个文件里已有的导入块。 */
export function withImportBlocks(file, body) {
	const blocks = extractImportBlocks(readTextIfExists(file))
	if (blocks.length === 0) return body
	return `${body.replace(/\n+$/, '')}\n\n${blocks.join('\n').replace(/\n+$/, '')}\n`
}

/**
 * 往一份表/里原文末尾追加一个导入块；文件不存在时先写一个只有导入内容的文件头。
 * @returns {{ created: boolean }} created = 这次新建了文件
 */
export function appendImportBlock(file, block, { title, emptyNote }) {
	const existing = readTextIfExists(file)
	if (existing === undefined) {
		writeFileAtomic(file, `# ${title}\n\n> ${emptyNote}\n\n${block}`)
		return { created: true }
	}
	writeFileAtomic(file, `${existing.replace(/\n+$/, '')}\n\n${block}`)
	return { created: false }
}
