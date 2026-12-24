/**
 * 确定性除杂：只做可以重复、可以解释的清洗，不做语义判断。
 * @module
 */

const ANSI_OSC = /\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/g
const ANSI_CSI = /\u001B\[[0-?]*[ -/]*[@-~]/g
const ANSI_SIMPLE = /\u001B[@-Z\\-_]/g
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const ZERO_WIDTH = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g
const ENCODED_BLOB = /[A-Za-z0-9+/]{200,}={0,2}/g
const REPLACEMENT_RUN = /\uFFFD{3,}/g

/**
 * 轻度清洗：用于 智能体自己撰写的内容（记忆段、日记）。
 * 只去掉控制字符、ANSI 序列、零宽字符与孤立代理项，不动正文。
 */
export function sanitize(text) {
	if (typeof text !== 'string' || text === '') return ''
	return text
		.replace(ANSI_OSC, '')
		.replace(ANSI_CSI, '')
		.replace(ANSI_SIMPLE, '')
		.replace(CONTROL, '')
		.replace(ZERO_WIDTH, '')
		.replace(LONE_SURROGATE, '\uFFFD')
		.replace(REPLACEMENT_RUN, '\uFFFD')
}

/**
 * 原文除杂：在轻度清洗之上，再把超长的编码块换成占位、压缩空行。
 * 结果是确定性的：同一输入永远得到同一输出。
 */
export function denoise(text) {
	if (typeof text !== 'string' || text === '') return ''
	let out = sanitize(text)
	out = out.replace(ENCODED_BLOB, (m) => `〔编码内容已省略 ${m.length} 字符〕`)
	out = out
		.split('\n')
		.map((line) => line.replace(/[ \t]+$/, ''))
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
	return out.trim()
}

/** 截断并标注原长。 */
export function cap(text, max, label = '内容') {
	if (typeof text !== 'string') return ''
	if (!Number.isFinite(max) || max <= 0 || text.length <= max) return text
	return `${text.slice(0, max)}\n〔${label}已截断，原长 ${text.length} 字符〕`
}
