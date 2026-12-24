/**
 * 称呼（术语）自定义：按「谁在读」拆成两个方向、两个主人。
 *
 *   1. 管理员 → 智能体的称呼（`agent`）：管理员在设置里改，存 `<root>/运行/terms.json`。
 *      只作用于管理员侧的界面、通知与审计摘要（把原文里的「智能体 / AI」换掉）。
 *   2. 智能体 → 管理员的称呼（`admin`）：归「我这个人」（主会话自己写一行
 *      `对管理员的称呼：……`），管理员侧只读。只作用于发给主会话的通知、工具描述与拒绝理由
 *      （把原文里的「管理员」换掉）。
 *
 * 替换时按读者取对应那一份，不再全局把两个词一起换。名字在「我是谁」。
 * 旧版 terms.json 里的 `admin` 会在启动时迁移进「我这个人」（`migrateTerms`），
 * 旧字段 `ai` 忽略。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { readTextIfExists, isRecord, readJson, writeJson, writeFileAtomic } from './util.js'
import { parseAgentToAdminTerm, PERSONA_TEMPLATES, setSectionBody, getSectionBody } from './persona.js'

/** 默认称呼。 */
export const DEFAULT_TERMS = Object.freeze({
	agent: '智能体',
	admin: '管理员',
})

/** 旧版持久化里可能还有 `ai` 字段：读取时忽略，不再单独作为一项称呼。 */
export const LEGACY_TERM_KEYS = Object.freeze(['ai'])

/** 称呼文件（只存 管理员 → 智能体 这一份）。 */
export function termsFile(paths) {
	return join(paths.runDir, 'terms.json')
}

/** 称呼里不允许出现的字符：换行等控制字符、零宽字符、双向控制字符、BOM。
 *  称呼会进入界面、通知、审计与工具说明——换行能伪造出新的通知/日志行。 */
const BAD_NAME_RE = /[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\uFEFF]/

function clean(value, fallback) {
	if (typeof value !== 'string') return fallback
	const text = value.trim()
	if (text === '' || text.length > 20) return fallback
	if (BAD_NAME_RE.test(text)) return fallback
	return text
}

/** 称呼里不能出现的原词本身：否则替换出来的文本还会被再替换一次（AI 与智能体同义，同样禁用）。 */
function hasSourceWord(text) {
	if (text.includes('智能体') || text.includes('管理员')) return true
	return /(?<![A-Za-z])AI(?![A-Za-z])/.test(text)
}

/** 主会话写给管理员的称呼（从「我这个人」里读）。 */
export function readAgentToAdminTerm(paths) {
	try {
		const content = readTextIfExists(paths.persona('habits'))
		if (content === undefined) return undefined
		const raw = parseAgentToAdminTerm(content)
		if (raw === undefined || hasSourceWord(raw) || BAD_NAME_RE.test(raw)) return undefined
		return raw
	} catch {
		return undefined
	}
}

/**
 * 当前生效的称呼。
 *   - agent：管理员 → 智能体（terms.json）；
 *   - admin：智能体 → 管理员（「我这个人」里的 `对管理员的称呼：……`；没写就是「管理员」）。
 */
export function loadTerms(paths) {
	const raw = readJson(termsFile(paths), undefined)
	const stored = isRecord(raw) ? raw.terms : undefined
	const agent = isRecord(stored) ? clean(stored.agent, DEFAULT_TERMS.agent) : DEFAULT_TERMS.agent
	const admin = readAgentToAdminTerm(paths) ?? DEFAULT_TERMS.admin
	return { agent, admin }
}

/** terms.json 里实际改了哪几项（只有 agent 一项归管理员改）。 */
export function overriddenTerms(paths) {
	const raw = readJson(termsFile(paths), undefined)
	const stored = isRecord(raw) ? raw.terms : undefined
	if (!isRecord(stored)) return []
	return ['agent'].filter((key) => typeof stored[key] === 'string' && stored[key].trim() !== '' && stored[key].trim() !== DEFAULT_TERMS[key])
}

/**
 * 改「管理员 → 智能体」的称呼。传 null 或空串 = 恢复默认。
 * 「智能体 → 管理员」的称呼归主会话自己写，这里不接受 admin 字段。
 * @returns {{ terms: { agent: string, admin: string }, overridden: string[] }}
 */
export function saveTerms(paths, patch = {}) {
	if (!isRecord(patch)) throw new Error('参数必须是对象')
	if (Object.hasOwn(patch, 'admin') && patch.admin !== undefined) {
		throw new Error('对管理员的称呼由主会话自己写在「我这个人」里，管理员侧只读，在这里改不了')
	}
	// terms.json 是读改写：持写锁，避免并发改称呼时互相覆盖。
	return withRootLock(paths.root, () => {
		const raw = readJson(termsFile(paths), undefined)
		const stored = isRecord(raw) ? raw.terms : undefined
		const currentAgent = isRecord(stored) ? clean(stored.agent, DEFAULT_TERMS.agent) : DEFAULT_TERMS.agent
		let nextAgent = patch.reset === true ? DEFAULT_TERMS.agent : currentAgent
		if (Object.hasOwn(patch, 'agent') && patch.agent !== undefined) {
			const value = patch.agent
			if (value === null) {
				nextAgent = DEFAULT_TERMS.agent
			} else {
				if (typeof value !== 'string') throw new Error('agent 必须是字符串')
				const text = value.trim()
				if (text === '' || text === DEFAULT_TERMS.agent) {
					nextAgent = DEFAULT_TERMS.agent
				} else if (text.length > 20) {
					throw new Error('agent 太长（上限 20 个字）')
				} else if (BAD_NAME_RE.test(text)) {
					throw new Error('agent 不能包含换行、控制字符或零宽字符')
				} else if (hasSourceWord(text)) {
					throw new Error('agent 里不能再出现「智能体 / 管理员」或旧称「AI」')
				} else {
					nextAgent = text
				}
			}
		}
		writeJson(termsFile(paths), { version: 2, updatedAt: new Date().toISOString(), terms: { agent: nextAgent } })
		return { terms: loadTerms(paths), overridden: overriddenTerms(paths) }
	})
}

/**
 * 启动时把旧 terms.json 里的 `admin`（以前管理员也能改的那一份）迁进「我这个人」：
 * 只在「我这个人」还没写 `对管理员的称呼` 时迁移，只迁一次。返回是否迁移。
 */
export function migrateTerms(paths) {
	const raw = readJson(termsFile(paths), undefined)
	const stored = isRecord(raw) ? raw.terms : undefined
	if (!isRecord(stored) || typeof stored.admin !== 'string') return false
	const legacy = stored.admin.trim()
	const keepLegacy = legacy !== '' && legacy !== DEFAULT_TERMS.admin && legacy.length <= 20 && !BAD_NAME_RE.test(legacy) && !hasSourceWord(legacy)
	return withRootLock(paths.root, () => {
		if (keepLegacy) {
			const file = paths.persona('habits')
			const current = readTextIfExists(file) ?? PERSONA_TEMPLATES.habits
			if (parseAgentToAdminTerm(current) === undefined) {
				const body = getSectionBody(current, '称呼').trim()
				const line = `对管理员的称呼：${legacy}`
				const nextBody = body === '' ? line : `${body}\n${line}`
				writeFileAtomic(file, setSectionBody(current, '称呼', nextBody))
			}
		}
		// 不管有没有迁成，旧字段都从 terms.json 里拿掉（此后这份文件只归管理员改 agent）。
		const agent = clean(stored.agent, DEFAULT_TERMS.agent)
		writeJson(termsFile(paths), { version: 2, updatedAt: new Date().toISOString(), terms: { agent } })
		return keepLegacy
	})
}

/** 给主会话看的文本：只把「管理员」换成主会话给管理员起的称呼。 */
export function applyTerms(text, terms) {
	if (typeof text !== 'string' || text === '') return text
	const admin = clean(isRecord(terms) ? terms.admin : undefined, DEFAULT_TERMS.admin)
	if (admin === DEFAULT_TERMS.admin) return text
	return text.replace(/管理员/g, admin)
}

/** 给管理员看的界面 / 通知：只把「智能体 / AI」换成管理员给智能体起的称呼。 */
export function applyAdminTerms(text, terms) {
	if (typeof text !== 'string' || text === '') return text
	const agent = clean(isRecord(terms) ? terms.agent : undefined, DEFAULT_TERMS.agent)
	if (agent === DEFAULT_TERMS.agent) return text
	return text.replace(/智能体|(?<![A-Za-z])AI(?![A-Za-z])/g, agent)
}

/** 两边都会读的混排文案（换桌通知、审计摘要等）：两个方向各按各的称呼替换，一次性完成。 */
export function applyTermsBoth(text, terms) {
	if (typeof text !== 'string' || text === '') return text
	const agent = clean(isRecord(terms) ? terms.agent : undefined, DEFAULT_TERMS.agent)
	const admin = clean(isRecord(terms) ? terms.admin : undefined, DEFAULT_TERMS.admin)
	const map = { 智能体: agent, 管理员: admin, AI: agent }
	return text.replace(/智能体|管理员|(?<![A-Za-z])AI(?![A-Za-z])/g, (word) => map[word] ?? word)
}