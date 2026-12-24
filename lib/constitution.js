/**
 * 0 级宪法：**全局 AGENTS** 就是 0 级宪法（`~/.dsh/AGENTS.md`，其次 `~/.agents/AGENTS.md`）。
 *
 * 归属（2026-12-17 定稿）：
 *   - 主：全局 AGENTS 链第一份。它本来就在 DSH 的指令链上，DSH 每轮会话自己会注入；
 *   - 镜像：`<root>/0级宪法/AGENTS.md` 是它的副本，插件维护，改任一份同步到另一份；
 *   - 启动对齐（ensureConstitution）：以全局为准；全局缺失时用镜像迁移；
 *     **两边都没有时不自动播种**——只在 `0级宪法/草案.md` 留一份占位（待共同起草）；
 *   - 运行期同步（createConstitutionSync）：两份不一致时——谁刚被改就把谁同步过去，
 *     分不清（两份都变了 / 进程刚起）就以全局为准。
 *
 * 1.2.5 起：0 级宪法由管理员和主会话**共同起草、双方各自点头**才生效：
 *   - 任一方都能提议草案（`proposeConstitution`）；
 *   - 任一方都能签署或不同意（`signConstitution`，approve=false 即否决）；
 *   - 两边都签了才生效：文件头记版本与双方同意的日期，旧版存进 `0级宪法/历史/`；
 *   - 原来的 6 条模板降级为可勾选的建议（`CONSTITUTION_SUGGESTIONS`）。
 *
 * 直接改文件的「两把钥匙」仍然保留：管理员侧同意（`!admin-open——AGENTS.md` 或界面声明）
 * + 智能体侧同意（智能体调 `agree_constitution`），钥匙存在 lib/diary-guard.js，判定在 lib/hooks.js。
 *
 * 这里不 import 任何 @deepseek-ai/* 包：全局路径按 DSH 的规则自己解析
 * （DSH_HOME / DSH_AGENTS_HOME 环境变量优先，默认 ~/.dsh 与 ~/.agents）。
 * @module
 */
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { readdirSync } from 'node:fs'
import { withRootLock } from './lock.js'
import { ensureDir, isRecord, readJson, readTextIfExists, sha256, writeFileAtomic, writeJson } from './util.js'

/** 指令文件名。 */
export const AGENTS_FILE = 'AGENTS.md'

/** DSH 主目录名（~/.dsh）。 */
export const DSH_HOME_DIR_NAME = '.dsh'

/** 共享 agent 配置目录名（~/.agents）。 */
export const AGENTS_HOME_DIR_NAME = '.agents'

/**
 * 全局 AGENTS 链：与 DSH 的 user-global 链同序同源。
 *
 * @param {Record<string, string | undefined>} env 环境变量。
 * @param {string} home 用户主目录。
 * @returns 绝对路径数组。
 */
export function globalAgentsChain(env = process.env, home = homedir()) {
	const dshHome = env.DSH_HOME && env.DSH_HOME !== '' ? env.DSH_HOME : join(home, DSH_HOME_DIR_NAME)
	const agentsHome =
		env.DSH_AGENTS_HOME && env.DSH_AGENTS_HOME !== '' ? env.DSH_AGENTS_HOME : join(home, AGENTS_HOME_DIR_NAME)
	const chain = [join(dshHome, AGENTS_FILE), join(agentsHome, AGENTS_FILE)]
	return [...new Set(chain)]
}

/**
 * 读链上第一个存在的文件。
 *
 * @param {readonly string[]} chain 全局 AGENTS 链。
 * @returns {{ path: string, content: string } | undefined} 命中的文件。
 */
export function findGlobalAgents(chain) {
	for (const path of chain) {
		const content = readTextIfExists(path)
		if (content !== undefined) return { path, content }
	}
	return undefined
}

function nonEmpty(text) {
	return typeof text === 'string' && text.trim() !== ''
}

/** 原来安装时自动播种的 6 条模板——现在只是「可勾选的建议」，不是默认条文。 */
export const CONSTITUTION_SUGGESTIONS = Object.freeze([
	'智能体不能自毁，也不能被自毁。',
	'触及 AGENTS / 约定 / 红线内容，要商量，不能单独做决定。',
	'私人日记（四层）只属于智能体自己：智能体自己读写静默；管理员侧打开或修改会递小纸条给主会话。',
	'共同日记（三层）你只能修改属于你的那一段，写完要告知对方。',
	'记忆段不是任务清单：可写可空，不为凑数而写。',
	'记忆段、钥匙扣、索引都由主会话自己掌握；rofm 只做确定性的本地劳动。',
])

/** 还没有草案时 `0级宪法/草案.md` 的占位内容。 */
export const CONSTITUTION_DRAFT_PLACEHOLDER = `# 0 级宪法 · 草案（待共同起草）

这个家还没有生效的 0 级宪法。它不会自动播种——由管理员和主会话一起商量着写。

- 管理员可以在界面「0 级宪法」里起草，或者直接对主会话说出想法；
- 主会话可以调 propose_constitution 起草（不传 content 时只是查看当前草案）；
- 两边各自点头（管理员在界面签署 + 主会话调 sign_constitution）之后才生效；
  生效时文件头会记下版本与双方同意的日期，旧版留在 历史/ 里。

下面这些只是可勾选的建议，不是默认条文；要哪条、怎么改，商量着来：

${CONSTITUTION_SUGGESTIONS.map((line, index) => `${index + 1}. ${line}`).join('\n')}
`

function ensureDraftPlaceholder(draft) {
	if (!draft) return
	ensureDir(dirname(draft))
	if (readTextIfExists(draft) === undefined) writeFileAtomic(draft, CONSTITUTION_DRAFT_PLACEHOLDER)
}

/**
 * 启动对齐：保证 0 级宪法在全局链上有内容，并把档案楼镜像对齐过去。
 *
 * 规则（全局为准；**不再自动播种**）：
 *   - 全局没有、镜像也没有 → 只确保 `0级宪法/草案.md` 有占位（`awaiting-drafting`）；
 *   - 全局没有、镜像有 → 用镜像内容迁移到全局，镜像保留（`migrated`）；
 *   - 全局有、镜像缺失或不同 → 把全局内容写到镜像（`mirrored`）；
 *   - 两边一致 → 不动（`kept`）。
 *
 * @param {object} options
 * @param {string} options.path 全局那份（0 级宪法本体）。
 * @param {string} options.mirror 档案楼镜像。
 * @param {string} [options.draft] 草案占位文件（`0级宪法/草案.md`）。
 * @param {string} [options.template] 旧参数，保留兼容；不再用于自动播种。
 * @returns {{ path: string, mirror: string, action: string, content: string, error?: string }}
 */
export function ensureConstitution({ path, mirror, draft, template }) {
	void template
	const globalRaw = readTextIfExists(path)
	const mirrorRaw = readTextIfExists(mirror)
	const hasGlobal = nonEmpty(globalRaw)
	const hasMirror = nonEmpty(mirrorRaw)
	const fail = (action, content, error) => ({ path, mirror, action, content, error })
	try {
		if (!hasGlobal && !hasMirror) {
			ensureDir(dirname(path))
			if (mirror) ensureDir(dirname(mirror))
			ensureDraftPlaceholder(draft)
			return { path, mirror, action: 'awaiting-drafting', content: '' }
		}
		if (!hasGlobal && hasMirror) {
			ensureDir(dirname(path))
			writeFileAtomic(path, mirrorRaw)
			ensureDraftPlaceholder(draft)
			return { path, mirror, action: 'migrated', content: mirrorRaw }
		}
		ensureDraftPlaceholder(draft)
		if (hasGlobal && hasMirror && mirrorRaw === globalRaw) {
			return { path, mirror, action: 'kept', content: globalRaw }
		}
		// 全局有内容：全局为准，镜像写成全局的样子（镜像缺失也走这里）
		writeFileAtomic(mirror, globalRaw)
		return { path, mirror, action: 'mirrored', content: globalRaw }
	} catch (error) {
		return fail(
			'failed',
			hasGlobal ? globalRaw : '',
			error instanceof Error ? error.message : String(error),
		)
	}
}

/**
 * 运行期镜像同步：改任一份同步到另一份。
 *
 * 判断「哪份刚被改」靠上次同步记下的哈希：
 *   - 只有全局变了 → 全局 → 镜像；
 *   - 只有镜像变了 → 镜像 → 全局；
 *   - 两份都变 / 没有基线 → 全局为准（全局 → 镜像）。
 *
 * @param {object} options
 * @param {object} options.paths 路径表。
 * @param {{ append: (entry: any) => void }} options.audit 审计。
 * @param {{ warn?: (m: string) => void }} [options.logger] 日志。
 * @param {number} [options.intervalMs] 轮询间隔（毫秒）。
 */
export function createConstitutionSync({ paths, audit, logger, intervalMs = 1500 }) {
	let baseline = null
	let timer = null
	let busy = false

	function record(globalText, mirrorText) {
		baseline = {
			global: globalText === undefined ? null : sha256(globalText),
			mirror: mirrorText === undefined ? null : sha256(mirrorText),
			// 基线正文：万一有工具绕过了守卫改了宪法，能把它恢复回去
			globalText: globalText ?? null,
			mirrorText: mirrorText ?? null,
		}
	}

	function snapshot() {
		const globalText = readTextIfExists(paths.constitution)
		const mirrorText = readTextIfExists(paths.constitutionMirror)
		return { globalText, mirrorText, hasGlobal: nonEmpty(globalText), hasMirror: nonEmpty(mirrorText) }
	}

	/** 当前两份的哈希基线（供外部/测试查看）。 */
	function status() {
		if (!baseline) return null
		return { global: baseline.global, mirror: baseline.mirror }
	}

	/**
	 * 把两份都恢复成上次已知的基线内容。
	 *
	 * 兜底用：静态守卫总有识别不到的时候（通配符、命令替换、软链……），
	 * 这时如果发现 0 级宪法被工具改了，就地回滚并通知主会话。
	 *
	 * @param {string} reason 回滚原因（记进审计）。
	 * @returns {{ restored: boolean, bytes?: number, error?: string }}
	 */
	function restore(reason = 'unauthorized-write') {
		try {
			if (!baseline) return { restored: false, error: 'no-baseline' }
			const known = baseline.globalText ?? baseline.mirrorText
			if (known === null || known === undefined) return { restored: false, error: 'no-baseline' }
			writeFileAtomic(paths.constitution, known)
			writeFileAtomic(paths.constitutionMirror, known)
			record(known, known)
			audit.append({ kind: 'constitution-restored', reason, bytes: known.length })
			return { restored: true, bytes: known.length }
		} catch (error) {
			logger?.warn?.(`0 级宪法回滚失败：${String(error?.message ?? error)}`)
			return { restored: false, error: String(error?.message ?? error) }
		}
	}

	function syncNow(reason = 'poll') {
		if (busy) return { changed: false }
		busy = true
		try {
			const { globalText, mirrorText, hasGlobal, hasMirror } = snapshot()
			if (!hasGlobal && !hasMirror) return { changed: false }
			if (globalText === mirrorText) {
				record(globalText, mirrorText)
				return { changed: false }
			}
			if (!hasGlobal && hasMirror) {
				writeFileAtomic(paths.constitution, mirrorText)
				record(mirrorText, mirrorText)
				audit.append({ kind: 'constitution-synced', direction: 'mirror→global', reason })
				return { changed: true, direction: 'mirror→global' }
			}
			const changedGlobal = !baseline || baseline.global !== (globalText === undefined ? null : sha256(globalText))
			const changedMirror = !baseline || baseline.mirror !== (mirrorText === undefined ? null : sha256(mirrorText))
			// 只有镜像变了 → 镜像 → 全局；其余（只有全局变了、都变了、没基线）→ 全局为准
			if (changedMirror && !changedGlobal && hasMirror) {
				writeFileAtomic(paths.constitution, mirrorText)
				record(mirrorText, mirrorText)
				audit.append({ kind: 'constitution-synced', direction: 'mirror→global', reason })
				return { changed: true, direction: 'mirror→global' }
			}
			writeFileAtomic(paths.constitutionMirror, globalText ?? '')
			record(globalText ?? '', globalText ?? '')
			audit.append({ kind: 'constitution-synced', direction: 'global→mirror', reason })
			return { changed: true, direction: 'global→mirror' }
		} catch (error) {
			logger?.warn?.(`0 级宪法镜像同步失败：${String(error?.message ?? error)}`)
			return { changed: false, error: String(error?.message ?? error) }
		} finally {
			busy = false
		}
	}

	/** 记下当前位置作为基线（启动对齐后调用）。 */
	function reset() {
		const { globalText, mirrorText } = snapshot()
		record(globalText, mirrorText)
	}

	function start() {
		reset()
		if (intervalMs <= 0) return
		timer = setInterval(() => syncNow('poll'), intervalMs)
		timer.unref?.()
	}

	function dispose() {
		if (timer) clearInterval(timer)
		timer = null
	}

	return { start, dispose, syncNow, reset, status, restore }
}

/* ────────────────────────────── 共同起草 + 双签 ────────────────────────────── */

/** 0 级宪法正文的大小上限（字符）。 */
export const CONSTITUTION_MAX_CHARS = 20000

function stateFile(paths) {
	return paths.constitutionState
}

function draftFile(paths) {
	return paths.constitutionDraft
}

function historyDir(paths) {
	return paths.constitutionHistoryDir
}

function emptyState() {
	return { version: 1, updatedAt: new Date().toISOString(), activeVersion: null, activeAt: null, draft: null }
}

function normalizeSign(raw) {
	if (!isRecord(raw)) return null
	if (typeof raw.at !== 'string') return null
	return { at: raw.at, reason: typeof raw.reason === 'string' ? raw.reason : '' }
}

/** 读状态文件（只读，不建档）。 */
export function readConstitutionState(paths) {
	const raw = readJson(stateFile(paths), undefined)
	if (!isRecord(raw)) return emptyState()
	const draftRaw = isRecord(raw.draft) ? raw.draft : null
	const draft =
		draftRaw && typeof draftRaw.text === 'string' && draftRaw.text.trim() !== ''
			? {
					text: draftRaw.text,
					hash: typeof draftRaw.hash === 'string' ? draftRaw.hash : sha256(draftRaw.text),
					by: draftRaw.by === 'agent' ? 'agent' : 'admin',
					at: typeof draftRaw.at === 'string' ? draftRaw.at : null,
					reason: typeof draftRaw.reason === 'string' ? draftRaw.reason : '',
					adminSign: normalizeSign(draftRaw.adminSign),
					agentSign: normalizeSign(draftRaw.agentSign),
				}
			: null
	return {
		version: 1,
		updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
		activeVersion: Number.isInteger(raw.activeVersion) && raw.activeVersion >= 1 ? raw.activeVersion : null,
		activeAt: typeof raw.activeAt === 'string' ? raw.activeAt : null,
		draft,
	}
}

function saveState(paths, state) {
	ensureDir(dirname(stateFile(paths)))
	writeJson(stateFile(paths), { ...state, version: 1, updatedAt: new Date().toISOString() })
}

/** 版本头的形状：`<!-- 如我所书 · 0 级宪法 · 第 N 版 · 双方同意于 YYYY-MM-DD -->`。 */
export function constitutionVersionHeader(version, date) {
	return `<!-- 如我所书 · 0 级宪法 · 第 ${version} 版 · 双方同意于 ${date} -->`
}

/** 解析文件头里的版本与同意日期；旧文件（没有头）返回 null。 */
export function parseConstitutionVersion(text) {
	const m = /^<!--\s*如我所书\s*·\s*0 级宪法\s*·\s*第\s*(\d+)\s*版\s*·\s*双方同意于\s*(\d{4}-\d{2}-\d{2})\s*-->/.exec(String(text ?? ''))
	return m ? { version: Number(m[1]), agreedOn: m[2] } : null
}

function signLabel(sign) {
	return sign ? `已签署（${sign.at.slice(0, 16).replace('T', ' ')}）` : '待定'
}

/** 把草案（或占位）写到 `0级宪法/草案.md`，给人看。 */
function writeDraftFile(paths, draft) {
	const file = draftFile(paths)
	ensureDir(dirname(file))
	if (!draft) {
		writeFileAtomic(file, CONSTITUTION_DRAFT_PLACEHOLDER)
		return
	}
	const who = draft.by === 'agent' ? '主会话' : '管理员'
	const when = draft.at ? draft.at.slice(0, 16).replace('T', ' ') : ''
	const head = [
		`<!-- rwss:constitution-draft by=${draft.by} hash=${draft.hash} -->`,
		'# 0 级宪法 · 草案（待双方签署）',
		'',
		`由${who}起草于 ${when}。管理员：${signLabel(draft.adminSign)}；主会话：${signLabel(draft.agentSign)}。`,
		'两边都同意后生效；任一方不同意，这份草案就作废。',
		'',
		'---',
		'',
	].join('\n')
	writeFileAtomic(file, `${head}${draft.text.trim()}\n`)
}

function clearStateDraft(paths, state) {
	state.draft = null
	saveState(paths, state)
	writeDraftFile(paths, null)
}

/**
 * 提议（或替换）0 级宪法草案。任一方都可以发起；新草案需要两边重新点头。
 *
 * @param {object} paths 路径表。
 * @param {{ by: 'admin'|'agent', text: string, reason?: string, at?: string }} input
 */
export function proposeConstitution(paths, { by, text, reason = '', at = new Date().toISOString() } = {}) {
	if (by !== 'admin' && by !== 'agent') throw new Error('by 只能是 admin 或 agent')
	if (typeof text !== 'string') throw new Error('草案正文不能是空的')
	const body = text.replace(/\r\n?/g, '\n').trim()
	if (body === '') throw new Error('草案正文不能是空的')
	if (body.length > CONSTITUTION_MAX_CHARS) throw new Error(`草案太长（上限 ${CONSTITUTION_MAX_CHARS} 个字）`)
	const note = typeof reason === 'string' ? reason.trim().slice(0, 300) : ''
	const hash = sha256(body)
	return withRootLock(paths.root, () => {
		ensureDir(historyDir(paths))
		const state = readConstitutionState(paths)
		if (state.draft && state.draft.hash === hash) {
			writeDraftFile(paths, state.draft)
			return { unchanged: true, draft: state.draft, state }
		}
		state.draft = { text: body, hash, by, at, reason: note, adminSign: null, agentSign: null }
		saveState(paths, state)
		writeDraftFile(paths, state.draft)
		return { unchanged: false, draft: state.draft, state }
	})
}

/**
 * 签署 / 否决当前草案。
 *
 * - approve=true：这一方点头；两边都点了就生效（写全局 + 镜像，文件头记版本与日期，旧版存进 历史/）。
 * - approve=false：这一方不同意，草案作废（回到待共同起草）。
 *
 * @param {object} paths 路径表。
 * @param {{ by: 'admin'|'agent', approve?: boolean, reason?: string, at?: string, date: string }} input date：YYYY-MM-DD（本地日期）
 */
export function signConstitution(paths, { by, approve = true, reason = '', at = new Date().toISOString(), date } = {}) {
	if (by !== 'admin' && by !== 'agent') throw new Error('by 只能是 admin 或 agent')
	if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('date 必须是 YYYY-MM-DD')
	const note = typeof reason === 'string' ? reason.trim().slice(0, 300) : ''
	return withRootLock(paths.root, () => {
		const state = readConstitutionState(paths)
		if (!state.draft) throw new Error('现在没有待签署的 0 级宪法草案；要先有一方起草')
		const draft = state.draft
		if (approve !== true) {
			const rejected = { by, at, reason: note }
			clearStateDraft(paths, state)
			return { rejected: true, rejectedBy: by, reason: note, rejectedAt: at, rejectedDraftHash: draft.hash }
		}
		const sign = { at, reason: note }
		if (by === 'admin') state.draft.adminSign = sign
		else state.draft.agentSign = sign
		if (!state.draft.adminSign || !state.draft.agentSign) {
			saveState(paths, state)
			writeDraftFile(paths, state.draft)
			return {
				signed: by,
				activated: false,
				waitingFor: by === 'admin' ? 'agent' : 'admin',
				draft: state.draft,
				state,
			}
		}
		// 两边都点了头：生效。
		const version = (state.activeVersion ?? 0) + 1
		const oldText = readTextIfExists(paths.constitution)
		ensureDir(historyDir(paths))
		if (nonEmpty(oldText)) {
			const archiveName = state.activeVersion ? `第${state.activeVersion}版.md` : '激活前.md'
			const archive = join(historyDir(paths), archiveName)
			if (readTextIfExists(archive) === undefined) writeFileAtomic(archive, oldText)
		}
		const finalText = `${constitutionVersionHeader(version, date)}\n\n${draft.text.trim()}\n`
		ensureDir(dirname(paths.constitution))
		ensureDir(dirname(paths.constitutionMirror))
		writeFileAtomic(paths.constitution, finalText)
		writeFileAtomic(paths.constitutionMirror, finalText)
		state.activeVersion = version
		state.activeAt = at
		state.draft = null
		saveState(paths, state)
		writeDraftFile(paths, null)
		return {
			signed: by,
			activated: true,
			version,
			agreedOn: date,
			agreedAt: at,
			content: finalText,
			hash: sha256(finalText),
		}
	})
}

/** 历史版本文件列表（新 → 旧按版本号，非版本文件排最后）。 */
export function listConstitutionHistory(paths) {
	const dir = historyDir(paths)
	const out = []
	try {
		for (const name of readdirSync(dir)) {
			if (!name.endsWith('.md')) continue
			const m = /^第(\d+)版\.md$/.exec(name)
			out.push({ name, version: m ? Number(m[1]) : null, rel: `0级宪法/历史/${name}` })
		}
	} catch {
		// 目录不存在 = 还没有历史
	}
	return out.sort((a, b) => (b.version ?? 0) - (a.version ?? 0) || a.name.localeCompare(b.name))
}

/**
 * 会话开头注入用的宪法提示块（user-role `<system-reminder>`）。
 *
 * 注：全局 AGENTS 本来就在 DSH 的指令链上，默认不重复注入（features.constitutionInject=false）。
 *
 * @param {string} text 宪法正文。
 * @param {string} rel 展示用路径。
 * @returns {string}
 */
export function renderConstitutionReminder(text, rel) {
	const body = String(text ?? '').trim()
	if (body === '') return ''
	return [
		'<system-reminder>',
		`《如我所书》0 级宪法（红线）。以下内容来自 ${rel}，由插件在本会话开头注入一次。`,
		'触及 AGENTS / 约定 / 红线内容，要先商量，不能单独做决定。',
		'',
		body,
		'</system-reminder>',
	].join('\n')
}
