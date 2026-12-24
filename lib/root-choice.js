/**
 * 根目录选择（换家）：在「设置」里选一个新的家，写到 DSH home 下的小指针文件。
 *
 * 为什么不在数据根目录里存：换根之后旧 root 就不知道新 root 在哪，指针必须放在
 * root 外面。放在 `$DSH_HOME/ru-wo-su-shu-root.json`，只在 `cordis.patch.yml`
 * 没有显式写 `root` 时生效（显式配置永远优先）。
 * @module
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

/** 根目录指针文件名（位于 DSH home 下）。 */
export const ROOT_CHOICE_FILE = 'ru-wo-su-shu-root.json'

/** 与 config.resolveRoot 同口径的 DSH home。 */
export function dshHome(env = process.env) {
	return typeof env?.DSH_HOME === 'string' && env.DSH_HOME.trim() !== ''
		? env.DSH_HOME.trim()
		: join(homedir(), '.dsh')
}

/** 根目录指针文件的绝对路径。 */
export function rootChoiceFile(env = process.env) {
	return join(dshHome(env), ROOT_CHOICE_FILE)
}

/** 用户输入 → 绝对路径；支持 ~ 和成对引号。空串返回空串。 */
export function expandRootPath(raw) {
	let s = typeof raw === 'string' ? raw.trim() : ''
	s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim()
	if (s === '') return ''
	if (s === '~') s = homedir()
	else if (s.startsWith('~/') || s.startsWith('~\\')) s = join(homedir(), s.slice(2))
	return resolve(s)
}

/** 读根目录选择；文件不存在或坏掉时返回 undefined（回退默认根）。 */
export function readRootChoice(env = process.env) {
	try {
		const file = rootChoiceFile(env)
		if (!existsSync(file)) return undefined
		const data = JSON.parse(readFileSync(file, 'utf8'))
		if (!data || typeof data !== 'object' || typeof data.root !== 'string' || data.root.trim() === '') return undefined
		return {
			root: expandRootPath(data.root),
			updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
		}
	} catch {
		return undefined
	}
}

/** 写根目录选择（换到新家）。 */
export function writeRootChoice(root, env = process.env, now = Date.now()) {
	const target = expandRootPath(root)
	if (target === '') throw new Error('根目录不能为空')
	const file = rootChoiceFile(env)
	mkdirSync(join(file, '..'), { recursive: true })
	writeFileSync(file, JSON.stringify({ version: 1, root: target, updatedAt: new Date(now).toISOString() }, null, 2) + '\n', 'utf8')
	return target
}

/** 删除根目录选择，下次启动回到默认根（或显式配置的 root）。 */
export function clearRootChoice(env = process.env) {
	try {
		rmSync(rootChoiceFile(env), { force: true })
		return true
	} catch {
		return false
	}
}
