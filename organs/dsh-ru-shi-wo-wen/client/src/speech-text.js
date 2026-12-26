/**
 * 朗读前的文本清洗：把 Markdown 回复变成适合念出来的纯文本，并按句子切成长度可控的段。
 * 不依赖 DOM，可单测。
 * @module
 */

const SENTENCE_END = /([。！？!?；;…]+[”’」』）)]*|\.(?=\s|$)\s*|\n+)/u
const SOFT_BREAK = /([，,、：:]+)/u

/**
 * 清洗 Markdown，得到适合 TTS 的纯文本。
 * - 代码块整段跳过（念代码没有意义）；行内代码只留文字；
 * - 图片留 alt、链接留标题；
 * - 标题 / 引用 / 列表 / 表格去掉标记，表格行改为顿号分句；
 * - 强调、删除线、HTML 标签去掉。
 * @param {string} input
 * @returns {string}
 */
export function toSpeechText(input) {
	if (typeof input !== 'string') return ''
	let text = input.replace(/\r\n?/g, '\n')
	// 围栏代码块（``` / ~~~）整段去掉
	text = text.replace(/^\s*(```|~~~)[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, ' ')
	text = text.replace(/```[\s\S]*?```/g, ' ')
	// 行内代码留内容
	text = text.replace(/`([^`\n]+)`/g, '$1')
	// 图片 → alt，链接 → 标题
	text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
	text = text.replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
	// 引用式链接 [text][ref] → text；丢弃引用定义行 [ref]: url
	text = text.replace(/^ {0,3}\[[^\]]+]:\s*\S+.*$/gm, ' ')
	text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
	// HTML 标签去掉
	text = text.replace(/<[^>]+>/g, ' ')

	const lines = text.split('\n')
	const out = []
	let inTable = false
	for (const rawLine of lines) {
		let line = rawLine.trim()
		if (line === '') { inTable = false; continue }
		// 分隔线 / 表格分隔行
		if (/^(=+|-+|\*+|_+)$/.test(line)) { continue }
		if (/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line)) { inTable = true; continue }
		if (/^\|.*\|$/.test(line) || (inTable && line.includes('|'))) {
			inTable = true
			const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|')
				.map((cell) => cell.trim())
				.filter((cell) => cell !== '' && !/^:?-{2,}:?$/.test(cell))
			if (cells.length > 0) out.push(cells.join('，'))
			continue
		}
		inTable = false
		// 引用、标题、列表前缀
		line = line.replace(/^(>\s?)+/, '')
		line = line.replace(/^#{1,6}\s+/, '')
		line = line.replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
		line = line.replace(/^[-*+]\s+/, '')
		line = line.replace(/^\d{1,3}[.)、]\s+/, '')
		// 强调 / 删除线
		line = line.replace(/~~([^~]+)~~/g, '$1')
		line = line.replace(/(\*\*|__)(.+?)\1/g, '$2')
		line = line.replace(/\*([^*\n]+)\*/g, '$1')
		line = line.replace(/(^|[^\w])_([^_\n]+)_(?=[^\w]|$)/g, '$1$2')
		line = line.replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, '$1')
		line = line.replace(/\s+/g, ' ').trim()
		if (line !== '') out.push(line)
	}

	let result = out.join('\n')
	// 去掉孤立符号行 & 折叠空行
	result = result.replace(/\n{2,}/g, '\n').trim()
	return result
}

/**
 * 把长文本按句子切成不超过 maxLength 的段，供 speechSynthesis / 调试使用。
 * 优先在句末切；单句超长再在逗号处切；仍超长按长度硬切。
 * 传入 `{ perSentence: true }` 时，每个短句单独成段，便于 TTS 为每句话单独设置音高。
 * @param {string} text
 * @param {number} [maxLength]
 * @param {{ perSentence?: boolean }} [options]
 * @returns {string[]}
 */
export function chunkForSpeech(text, maxLength = 160, options = {}) {
	const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
	if (clean === '') return []
	const sentences = []
	let last = 0
	for (const match of clean.matchAll(new RegExp(SENTENCE_END.source, 'gu'))) {
		const end = match.index + match[0].length
		const piece = clean.slice(last, end).trim()
		if (piece !== '') sentences.push(piece)
		last = end
	}
	const rest = clean.slice(last).trim()
	if (rest !== '') sentences.push(rest)

	const chunks = []
	let buffer = ''
	const flush = () => {
		if (buffer.trim() !== '') chunks.push(buffer.trim())
		buffer = ''
	}
	for (const sentence of sentences) {
		if (sentence.length > maxLength) {
			flush()
			chunks.push(...splitLong(sentence, maxLength))
			continue
		}
		if (options.perSentence) {
			flush()
			chunks.push(sentence)
			continue
		}
		if (buffer.length + sentence.length > maxLength) flush()
		buffer += sentence
	}
	flush()
	return chunks
}

function splitLong(sentence, maxLength) {
	const out = []
	let rest = sentence
	while (rest.length > maxLength) {
		const window = rest.slice(0, maxLength)
		let cut = -1
		for (const match of window.matchAll(new RegExp(SOFT_BREAK.source, 'gu'))) {
			cut = match.index + match[0].length
		}
		if (cut < Math.floor(maxLength * 0.4)) cut = maxLength
		out.push(rest.slice(0, cut).trim())
		rest = rest.slice(cut).trim()
	}
	if (rest !== '') out.push(rest)
	return out
}