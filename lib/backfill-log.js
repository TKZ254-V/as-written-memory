/**
 * 档案楼的「补记」：回头写旧日子的日记或记忆段时，在 档案楼/补记.md 留一行
 * 「什么时候补了什么」。不改原日记的写法，也不覆盖旧文字——只多记一笔来路。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { clockTime, dateKey, readTextIfExists, writeFileAtomic } from './util.js'

const HEADER = '# 补记\n\n> 什么时候补了什么。补记不改写原来的日记；只把来路留在这里。\n'

function oneLine(text, max = 90) {
	const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
	if (clean === '') return '（空）'
	const chars = Array.from(clean)
	return chars.length > max ? `${chars.slice(0, max).join('')}…` : clean
}

/** 相对今天（宿主时区的 dateKey）来说，这一条算不算回头补写。 */
export function isBackfill(date, at, timeZone) {
	return typeof date === 'string' && date < dateKey(at, timeZone)
}

/**
 * 往 档案楼/补记.md 追加一行。what 例如「共同日记 2026-12-01 的智能体段」「记忆段 20261120-01」。
 * @returns {{file:string, line:string}}
 */
export function appendBackfillLog(paths, { at = Date.now(), timeZone, what, summary }) {
	const file = join(paths.root, '档案楼', '补记.md')
	const stamp = `${dateKey(at, timeZone)} ${clockTime(at, timeZone)}`
	const line = `- ${stamp} 补写了${what}：${oneLine(summary)}`
	return withRootLock(paths.root, () => {
		const current = readTextIfExists(file)
		const next = current === undefined ? `${HEADER}\n${line}\n` : `${current.replace(/\n*$/, '')}\n${line}\n`
		writeFileAtomic(file, next)
		return { file, line }
	})
}
