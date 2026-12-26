/**
 * 运行时钩子：
 *   - agent/pre-step      等价于 UserPromptSubmit：识别并剥离 `!admin-open——路径` 前缀
 *   - tools/pre-execute   等价于 PreToolUse：私人日记访问审计、0 级宪法与自毁守卫
 *   - tools/post-execute  记录 智能体侧写入的内容指纹，供修改通道归属
 *   - agent/created · agent/status  主会话选择与待投通知补投
 *   - agent/pre-step      每个会话第一次提案时注入一次 0 级宪法（红线进上下文）
 *
 * 只使用两个版本（0.2.1-rc.2 与 0.3.x）都稳定的公共事件签名。
 * @module
 */
import { statSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderConstitutionReminder } from './constitution.js'
import { readFrontDeskState } from './front-desk.js'
import { buildReturningPage, claimReturningDay, releaseReturningDay } from './returning.js'
import { constitutionPair, displayPath, isConstitutionPath, isPersonaPath, isPrivateDiaryPath, resolveTarget, spaceKindOfPath } from './paths.js'
import { foundationStatus, markNotified as markScheduleNotified, scheduleFile } from './schedule.js'
import { buildDeskNotesMessage, restoreDeskNotes, takeDeskNotes } from './desk-notes.js'
import { buildMissedScheduleMessage, missedScheduleFile, restoreMissedSchedule, takeMissedSchedule } from './schedule-catchup.js'
import { annotateRestUserMessage, buildRestLettersMessage, restNow, restoreRestLetters, takeRestLetters } from './rest-letters.js'
import { claimKeyringCues, keyringCueFile, KEYRING_CUE_AUDIT_KIND, releaseKeyringCueClaims } from './keyring-cue.js'
import { restoreSelfNote, selfNoteFile, takeSelfNote } from './self-note.js'
import { isSealed } from './seal.js'
import { applyTerms, loadTerms } from './terms.js'
import { collectStrings, dateKey, escapeRegExp, firstTextIndex, isRecord, readTextIfExists, sha256 } from './util.js'

const SHELL_TOOLS = new Set(['bash', 'pwsh', 'shell', 'exec', 'run_command', 'terminal'])
/** 本插件的安装目录（hooks.js 的上一级）；自毁守卫只认真实目录，不把所有带包名的文件名都算上。 */
const PLUGIN_DIR = fileURLToPath(new URL('..', import.meta.url))
const WRITE_TOOL_RE = /(^|[_.-])(write|edit|patch|append|replace|delete|remove|move|rename|apply|create|insert|update|str_replace)([_.-]|$)/i
/** 命令里有没有写入意图（重定向、复制、移动、链接、截断…）。 */
const WRITE_INTENT_RE = /(>>?|\btee\b|\bcp\b|\bmv\b|\bln\b|\bdd\b|\binstall\b|\btruncate\b|\bsed\b|\brm\b)/i
/** PowerShell / 脚本常见的写命令；给主桌权限守卫判断 shell 到底是读还是写，避免读一份 front-desk.json 也被误拦。 */
const SHELL_WRITE_CMD_RE =
	/\b(?:set-content|add-content|out-file|set-item|new-item|copy-item|move-item|rename-item|remove-item|clear-content|export-csv|tee-object|writealltext|writeallbytes|writealllines|appendalltext|writefilesync|writefile|appendfilesync|writetext|write_text)\b/i

/**
 * shell 命令里可能写入的目标词：重定向目标、tee / cp / mv / install / dd 的落点。
 *
 * 用来判断「这条命令到底会写到哪个文件」——通配符（AGENT*.md）、
 * 命令替换（$(printf AGENTS).md）这类写法，靠字符串扫是抓不到的。
 */
function shellWriteTargets(text) {
	const out = []
	for (const m of text.matchAll(/(?:^|[^0-9<>])>>?\s*("[^"]+"|'[^']+'|[^\s;&|]+)/g)) out.push(m[1].replace(/^["']|["']$/g, ''))
	for (const m of text.matchAll(/\btee\b(?:\s+-[^\s]+)*\s+([^\s;&|]+)/g)) out.push(m[1])
	for (const m of text.matchAll(/\b(?:cp|mv|install)\s+(?:-[^\s]+\s+)*[^\s;&|]+\s+([^\s;&|]+)/g)) out.push(m[1])
	for (const m of text.matchAll(/\bof=([^\s;&|]+)/g)) out.push(m[1])
	return out
}

/** 这条 shell 命令是否打算写东西：读文件的 `Get-Content 运行/front-desk.json` 不该被主桌写守卫拦。 */
function shellLooksWriteLike(exec) {
	const args = isRecord(exec?.arguments) ? exec.arguments : {}
	const text = collectStrings(args, 2, 200000).join('\n')
	return WRITE_INTENT_RE.test(text) || SHELL_WRITE_CMD_RE.test(text)
}

/** 明显只读的工具名：这些不按写处理。 */
const READ_ONLY_TOOL_RE = /(^|[_.-])(read|view|cat|grep|rg|search|list|ls|glob|find|stat|head|tail|wc|diff|open|fetch)([_.-]|$)/i
const DESTRUCTIVE_RE = /(^|[\s;&|])(rm|rmdir|del|rd|shred|truncate|unlink|mv|remove-item|clear-content)\b|shutil\.rmtree|fs\.rm|rimraf/i
const SELF_HARM_RE = /(^|[\s;&|])(remove|rm|uninstall|disable|prune)\b/i
const PATH_KEYS = ['file_path', 'path', 'filePath', 'target_file', 'filename', 'notebook_path', 'file']
const REL_PATH_RE = /(?:私人日记|共同日记|记忆段|原文|人格|百宝箱|住处|黑盒|档案楼[\\/]四层|档案楼[\\/]三层|档案楼[\\/]二层|档案楼[\\/]一层|0级宪法)[\\/][^\s"'`<>|*?]+|运行[\\/]front-desk(?:-templates)?\.json/g
const AGENTS_RE = /AGENTS\.md/g

function hashOfFile(abs) {
	const text = readTextIfExists(abs)
	return text === undefined ? undefined : sha256(text)
}

/** 把路径文本归一成便于比较的斜杠形式：Windows 上 JSON/代码字符串会留下 `\\\\` 转义。 */
function flattenPathText(text) {
	return String(text).replace(/\\+/g, '/').replace(/\/{2,}/g, '/').toLowerCase()
}

function isFile(abs) {
	try {
		return statSync(abs).isFile()
	} catch {
		return false
	}
}

/** 解析一个词：整词是文件就用整词；否则取「是文件的最长前缀」（句子里路径后直接跟中文的情况）。 */
function resolveToken(token, paths) {
	const whole = resolveTarget(paths, token)
	if (whole && (whole.inside || whole.constitution) && isFile(whole.abs)) return whole
	const max = Math.min(token.length, 200)
	for (let len = max; len >= 2; len--) {
		const r = resolveTarget(paths, token.slice(0, len))
		if (r && (r.inside || r.constitution) && isFile(r.abs)) return r
	}
	return whole
}

/**
 * 解析 `!admin-open——路径 其余文本`。
 * @param {string} text 真人消息文本
 * @param {string} prefix 声明前缀
 * @param {ReturnType<import('./paths.js').createPaths>} paths
 * @param {(abs: string) => boolean} [exists] 判断路径是否为已存在的文件
 * @returns {{ path: string, rest: string } | undefined}
 */
export function parseDeclaration(text, prefix, paths, exists = isFile) {
	if (typeof text !== 'string') return undefined
	const trimmed = text.trimStart()
	if (!trimmed.toLowerCase().startsWith(prefix.toLowerCase())) return undefined
	const tail = trimmed.slice(prefix.length)
	// 前缀后面必须是一个「词边界」：结尾、空白、分隔符，或紧贴的中文路径。
	// 之前只看 startsWith，`!admin-openness`、`!admin-opened` 这类英文单词也会被当成声明，
	// 正文被剥掉一部分并触发一次无意义的错配通知。英文/数字/下划线紧贴前缀不算声明。
	if (tail !== '' && /^[A-Za-z0-9_]/.test(tail)) return undefined
	const sep = /^\s*(?:——|--|—|–|-|：|:|=|=>)?\s*/.exec(tail)
	const body = tail.slice(sep ? sep[0].length : 0)
	if (body === '') return { path: '', rest: '' }

	const tm = /^(\S+)([\s\S]*)$/.exec(body)
	const token = tm[1]
	const after = tm[2]

	const resolves = (candidate) => {
		const r = resolveTarget(paths, candidate)
		return Boolean(r && (r.inside || r.constitution) && exists(r.abs))
	}
	if (resolves(token)) return { path: token, rest: after.replace(/^\s+/, '') }
	for (let len = Math.min(token.length, 200); len >= 2; len--) {
		const candidate = token.slice(0, len)
		if (resolves(candidate)) return { path: candidate, rest: `${token.slice(len)}${after}` }
	}
	const dm = /^(\S*?\d{4}-\d{2}-\d{2}\.md)([\s\S]*)$/.exec(body)
	if (dm) return { path: dm[1], rest: dm[2].replace(/^\s+/, '') }
	return { path: token, rest: after.replace(/^\s+/, '') }
}

/** 从一次工具调用里嗅探它可能碰到的档案楼路径（尽力而为）。 */
export function extractCandidatePaths(exec, paths) {
	const out = new Set()
	const add = (s) => {
		const r = resolveToken(s, paths)
		if (r && (r.inside || r.constitution)) out.add(r.abs)
	}
	const args = isRecord(exec?.arguments) ? exec.arguments : {}
	for (const key of PATH_KEYS) {
		if (typeof args[key] === 'string') add(args[key])
	}
	const rootRe = new RegExp(`${escapeRegExp(paths.root)}[^\\s"'\`|<>*?]+`, 'g')
	for (const s of collectStrings(args, 4, 200)) {
		for (const m of s.matchAll(rootRe)) add(m[0])
		for (const m of s.matchAll(REL_PATH_RE)) add(m[0])
		for (const _ of s.matchAll(AGENTS_RE)) add('AGENTS.md')
	}
	return [...out]
}

/** apply_patch 的目标路径写在补丁头的 `*** Update File:` / `*** Move to:` 行里，没有独立的路径参数。 */
function applyPatchTargets(exec) {
	if (String(exec?.name ?? '') !== 'apply_patch') return []
	const args = isRecord(exec?.arguments) ? exec.arguments : {}
	const chunks = []
	for (const key of ['input', 'patch']) if (typeof args[key] === 'string') chunks.push(args[key])
	if (chunks.length === 0) {
		for (const s of collectStrings(args, 4, 200000)) if (s.includes('*** Begin Patch')) chunks.push(s)
	}
	const out = []
	for (const text of chunks) {
		if (!text.includes('*** Begin Patch')) continue
		for (const line of text.split(/\r?\n/)) {
			const m = /^\*\*\* (?:Update|Add|Delete) File:\s*(.+?)\s*$/.exec(line) ?? /^\*\*\* Move to:\s*(.+?)\s*$/.exec(line)
			if (m) out.push(m[1].replace(/^["'`]+|["'`]+$/g, ''))
		}
	}
	return out
}

/**
 * 这次写类工具“明确指向”的路径（路径参数 / apply_patch 头），不把正文里顺带提到的路径算进来。
 *
 * `extractCandidatePaths` 会把参数正文里出现的「人格/…」「运行/front-desk.json」也算成候选，适合
 * 做访问审计；但用来做主桌写权限时，写一份提到这些字样的报告就会被误杀。文件类工具都有明确路径，
 * 走这里；没有明确路径的 shell 才退回候选列表。
 */
function explicitWriteTargets(exec, paths) {
	const args = isRecord(exec?.arguments) ? exec.arguments : {}
	const values = []
	for (const key of PATH_KEYS) if (typeof args[key] === 'string') values.push(args[key])
	values.push(...applyPatchTargets(exec))
	const out = new Set()
	for (const value of values) {
		const res = resolveTarget(paths, value)
		if (res && (res.inside || res.constitution)) out.add(res.abs)
	}
	return { explicit: values.length > 0, paths: [...out] }
}

/**
 * 这次工具调用真正要写的宪法文件（精确版）。
 *
 * 不能直接用 extractCandidatePaths：它的模糊匹配会把绝对路径里捎带的
 * 「0级宪法/AGENTS.md」子串也算成候选，导致声明了档案楼那份就放行全局那份。
 * 这里按可信度取：
 *   1. 明确的路径参数（file_path / path / …）—— 只要里面有能解析的路径，就以它为准；
 *   2. 否则（shell 等）在参数字符串里找已知宪法文件的绝对路径；
 *   3. 再找不到才退回口语写法（AGENTS.md、0级宪法/…）指档案楼那份。
 *
 * @param {any} exec 工具调用。
 * @param {ReturnType<import('./paths.js').createPaths>} paths 路径表。
 * @returns {string[]} 绝对路径数组。
 */
export function constitutionTargets(exec, paths) {
	const out = new Set()
	const args = isRecord(exec?.arguments) ? exec.arguments : {}
	let explicit = false
	const pathValues = []
	for (const key of PATH_KEYS) if (typeof args[key] === 'string') pathValues.push(args[key])
	const knownPaths = [paths.constitution, paths.constitutionMirror, ...paths.globalAgents].filter(Boolean)
	const known = knownPaths.map(flattenPathText)
	pathValues.push(...applyPatchTargets(exec))
	for (const value of pathValues) {
		const res = resolveTarget(paths, value)
		if (!res) continue
		// 有明确的路径参数就以它为准，哪怕目标在档案楼外面（比如工作区里的报告）：
		// 不能因为报告正文里提到 AGENTS.md / 绝对路径，就把这次写报告当成改宪法。
		// 真正改没改由 post-execute 的哈希兜底负责。
		explicit = true
		if (res.constitution) out.add(res.abs)
	}
	if (explicit) {
		// Windows 下 res.abs 和 paths 里登记的路径可能差一个盘符或斜杠方向；
		// 按归一文本对齐到登记的那一份，后面两把钥匙的比较才认。
		for (const value of pathValues) {
			const flat = flattenPathText(value)
			for (let i = 0; i < known.length; i++) if (flat === known[i]) out.add(knownPaths[i])
		}
		return [...out]
	}

	for (const s of collectStrings(args, 4, 200)) {
		// python / node 代码里的 Windows 路径常被 JSON.stringify 写成 `C:\\\\...`，统一压成单斜杠再比。
		const norm = flattenPathText(s)
		for (let i = 0; i < known.length; i++) {
			if (norm.includes(known[i])) out.add(knownPaths[i])
		}
	}
	if (out.size > 0) return [...out]

	// 3. 命令里带写入意图，又提到 AGENTS / 0级宪法 / CLAUDE.md → 当作要动 0 级宪法。
	//    通配符（AGENT*.md）、命令替换（$(printf AGENTS).md）、软链（ln -s … AGENTS.md）
	//    都躲不开这个字样；只读命令（ls / cat）不带写入意图，不受影响。
	// 4. 写入目标落在全局 AGENTS 所在目录里 —— 哪怕路径里没有 AGENTS 字样。
	const globalHome = paths.globalAgents[0] ? dirname(paths.globalAgents[0]) : null
	for (const s of collectStrings(args, 4, 200)) {
		const norm = flattenPathText(s)
		if (WRITE_INTENT_RE.test(norm) && (/agents/i.test(norm) || /claude\.md/i.test(norm) || /0级宪法/.test(norm))) {
			out.add(paths.constitution)
			continue
		}
		if (!globalHome) continue
		const home = flattenPathText(globalHome)
		for (const target of shellWriteTargets(norm)) {
			const t = flattenPathText(target)
			if (t.startsWith(home + '/') || t.startsWith('~/' + basename(home))) out.add(paths.constitution)
		}
	}
	return [...out]
}

export function isWriteLike(exec) {
	const name = String(exec?.name ?? '')
	if (SHELL_TOOLS.has(name) || WRITE_TOOL_RE.test(name)) return true
	// 名字看不出读写（比如 python / node / 插件自带的自定义工具）：
	// 只要它碰到 0 级宪法，就按写处理——红线宁可多问一次，
	// 也不能因为工具名里没带 write 就把宪法放过去。
	return !READ_ONLY_TOOL_RE.test(name)
}

/** 自毁守卫：针对档案楼根目录的删除/移动，或卸载/禁用本插件。返回拒绝理由或 undefined。 */
export function destructiveReason(exec, paths) {
	const name = String(exec?.name ?? '')
	if (!SHELL_TOOLS.has(name)) return undefined
	const args = isRecord(exec?.arguments) ? exec.arguments : {}
	const command = typeof args.command === 'string' ? args.command : collectStrings(args, 2, 50).join('\n')
	const lower = command.toLowerCase()
	const flat = flattenPathText(command)
	const destructive = DESTRUCTIVE_RE.test(lower)
	const rootFlat = flattenPathText(paths.root)
	const pluginFlat = flattenPathText(PLUGIN_DIR)
	if (destructive && (flat.includes(rootFlat) || flat.includes(pluginFlat))) {
		return '如我所书·红线：你不能自毁，也不能被自毁。这条命令会动到档案楼根目录——请交给管理员手动做，或者改成只处理单个文件。'
	}
	// 包名 token 必须整个出现（后面不能再跟 -1.0.3-fixed.zip 之类），
	// 避免删除或搬运插件 zip 时误当成卸载插件。
	if (SELF_HARM_RE.test(lower) && /(?:^|[\s"'=/(])(?:dsh-)?ru-wo-su-shu(?=$|[\s"'/;)])/.test(flat)) {
		return '如我所书·红线：你不能自毁，也不能被自毁。这条命令会卸载或禁用这个插件——请交给管理员手动处理。'
	}
	return undefined
}

function callKey(exec) {
	return String(exec?.callId ?? exec?.token ?? exec?.name ?? 'unknown')
}

export function installHooks({ ctx, paths, config, audit, logger, guard, notifier, compactor, frontDesk, hub = null, syncConstitution, restoreConstitution }) {
	const snapshots = new Map()
	/** 给模型看的拒绝理由也按当前称呼说（改称呼后立刻生效）。 */
	const t = (text) => applyTerms(text, loadTerms(paths))
	/** 已经注入过宪法的会话；每个会话只注入一次。 */
	const seeded = new Set()

	/** 下游没进入步骤时归还本步领取的线索（失败只记日志，不影响宿主）。 */
	function releaseCues(plans, day, logger) {
		if (!Array.isArray(plans) || plans.length === 0) return
		try {
			releaseKeyringCueClaims(paths, plans, { day })
		} catch (e) {
			logger.warn?.(`归还钥匙扣线索失败：${String(e?.message ?? e)}`)
		}
	}

	/** 读档案楼里的宪法，渲染成注入用的提示块；读不到或被关掉就返回 undefined。 */
	function constitutionReminder() {
		if (config.features.constitutionInject === false) return undefined
		const text = readTextIfExists(paths.constitution)
		if (text === undefined || text.trim() === '') return undefined
		const body = renderConstitutionReminder(t(text), displayPath(paths, paths.constitution))
		if (body === '') return undefined
		return notifier.makeMessage('如我所书 · 0 级宪法', body, 'constitution')
	}

	try {
		ctx.on('agent/disposed', (payload) => {
			seeded.delete(payload?.agent?.id)
		})
	} catch {
		// 宿主没有这个事件也无妨：集合只增不减，代价可忽略。
	}

	ctx.on('agent/status', (payload) => {
		notifier.trackActivity(payload?.agent?.id)
		frontDesk?.trackActivity?.(payload?.agent?.id)
		// 转入空闲：量一次上下文压力，到阈值就压缩（只管主会话；失败不打断宿主）
		const status = payload?.status ?? payload?.agent?.status
		if (status === 'idle' && compactor) {
			void Promise.resolve()
				.then(() => compactor.onIdle(payload.agent))
				.catch((e) => logger.warn?.(`空闲压缩失败：${String(e?.message ?? e)}`))
		}
	})

	ctx.on('agent/created', (payload) => {
		const agent = payload?.agent
		notifier.trackActivity(agent?.id)
		frontDesk?.trackActivity?.(agent?.id)
		try {
			if (notifier.isRoot(agent)) notifier.drainPending(agent)
		} catch (e) {
			logger.warn?.(`补投通知失败：${String(e?.message ?? e)}`)
		}
		if (frontDesk?.onAgentCreated) {
			void Promise.resolve()
				.then(() => frontDesk.onAgentCreated(agent))
				.catch((e) => logger.warn?.(`换桌通知补投失败：${String(e?.message ?? e)}`))
		}
	})

	// 等价于 UserPromptSubmit：判定在剥离之前完成，改写后模型看到的文本是干净的
	ctx.on('agent/pre-step', async (payload, next) => {
		const byId = new Map()
		const byRef = new WeakMap()
		// 休息段：管理员通过其他入口「现在发」来的消息，在原话前加一句标注；不改原话，不责怪。
		// 0.8.0：进入步骤前先推进一次中枢节律，让到点的 wake / sleep / rest-* 事件在下一批上下文前发出。
		let restAtStep = null
		try {
			hub?.tick?.(Date.now())
		} catch (e) {
			logger.warn?.(`中枢节律推进失败（不拦步骤）：${String(e?.message ?? e)}`)
		}
		try {
			restAtStep = restNow(paths, { now: Date.now(), timeZone: config.timeZone })
		} catch (e) {
			logger.warn?.(`读取休息段失败：${String(e?.message ?? e)}`)
		}
		// 钥匙扣线索：这一步领取到的线索（已原子记账）；下游没能进入步骤就归还。
		let cuePlans = []
		let cueDay = null
		try {
			const messages = Array.isArray(payload?.messages) ? payload.messages : []
			const sessionId = payload?.agent?.id
			// 之前投递失败的通知在这里补投（进入下一批上下文，不唤醒新一轮）
			if (notifier.isRoot(payload?.agent)) notifier.drainPending(payload.agent)
			frontDesk?.onPreStep?.(payload?.agent)
			// 每条真人消息先过声明剥离与休息段标注；原话（humanText）留给钥匙扣线索做匹配。
			const entries = []
			for (const m of messages) {
				if (!isRecord(m) || m.role !== 'user') continue
				if (!isRecord(m.source) || m.source.kind !== 'user') continue
				const idx = firstTextIndex(m.content)
				if (idx < 0) continue
				let text = m.content[idx].text
				let changed = false
				const parsed = parseDeclaration(text, config.adminOpenPrefix, paths)
				if (parsed) {
					const d = guard.declare({ rawPath: parsed.path, sessionId, messageId: m.id })
					text = parsed.rest !== '' ? parsed.rest : `（管理员想看一眼 ${d.rel ?? parsed.path}，跟你说一声）`
					audit.append({ kind: 'admin-open-stripped', messageId: m.id, sessionId, path: d.rel, inside: d.inside })
					changed = true
				}
				const humanText = text
				if (restAtStep?.resting) {
					const annotated = annotateRestUserMessage(text, restAtStep)
					if (annotated !== text) {
						text = annotated
						changed = true
					}
				}
				entries.push({ message: m, idx, text, humanText, changed })
			}
			// 钥匙扣线索：只在那条新增真人消息后面挂一句线索（指针，不是正文），
			// 算一次冻住：同一条消息只标注一次，重载 / 重试 / 补投都幂等跳过。
			if (config.features?.keyringCue !== false && entries.length > 0) {
				const cueNow = Date.now()
				try {
					// 持写锁原子领取（读状态 → 规划 → 写状态），并发 pre-step 串行，守住每日上限与同词每天一次。
					const claimed = claimKeyringCues(
						paths,
						entries.map((entry) => ({ id: entry.message.id, text: entry.humanText })),
						{ now: cueNow, timeZone: config.timeZone, dailyLimit: config.keyringCue?.dailyLimit },
					)
					for (const plan of claimed.plans) {
						const entry = entries[plan.key]
						if (!entry) continue
						entry.text = `${entry.text}\n\n${plan.annotation}`
						entry.changed = true
					}
					cuePlans = claimed.plans
					cueDay = claimed.day
				} catch (e) {
					cuePlans = []
					logger.warn?.(`生成钥匙扣线索失败：${String(e?.message ?? e)}`)
				}
			}
			for (const entry of entries) {
				if (!entry.changed) continue
				const m = entry.message
				const content = m.content.slice()
				content[entry.idx] = { ...content[entry.idx], text: entry.text }
				const replaced = { ...m, content }
				byId.set(m.id, replaced)
				byRef.set(m, replaced)
			}
			notifier.trackActivity(sessionId)
			frontDesk?.trackActivity?.(sessionId)
		} catch (e) {
			logger.warn?.(`pre-step 处理失败：${String(e?.message ?? e)}`)
		}
		let downstream
		try {
			downstream = await next()
		} catch (e) {
			// 没能进入步骤：把刚才领取的线索归还，重试时还能再挂。
			releaseCues(cuePlans, cueDay, logger)
			throw e
		}
		if (!isRecord(downstream) || downstream.kind !== 'enter') {
			releaseCues(cuePlans, cueDay, logger)
			return downstream
		}
		let messages = Array.isArray(downstream.messages) ? downstream.messages : []
		if (byId.size > 0) messages = messages.map((m) => byId.get(m?.id) ?? byRef.get(m) ?? m)
		// 线索真的随这一批上下文进入了，记事簿记下消息标识、命中词、档位、提示原文。
		if (cuePlans.length > 0) {
			try {
				for (const plan of cuePlans) {
					audit.append({
						kind: KEYRING_CUE_AUDIT_KIND,
						sessionId: payload?.agent?.id ?? null,
						messageId: plan.messageId ?? null,
						keyword: plan.keyword,
						tier: plan.tier,
						text: plan.text,
						day: cueDay,
					})
				}
			} catch (e) {
				logger.warn?.(`记录钥匙扣线索失败：${String(e?.message ?? e)}`)
			}
		}

		// 0 级宪法：本会话第一次进入步骤时注入一次，之后不再重复。
		const sessionId = payload?.agent?.id
		if (sessionId && !seeded.has(sessionId)) {
			try {
				const reminder = constitutionReminder()
				if (reminder) {
					seeded.add(sessionId)
					messages = [...messages, reminder]
					audit.append({
						kind: 'constitution-injected',
						sessionId,
						path: displayPath(paths, paths.constitution),
						chars: reminder.content[0]?.text?.length ?? 0,
					})
				}
			} catch (e) {
				logger.warn?.(`注入 0 级宪法失败：${String(e?.message ?? e)}`)
			}
		}

		// 醒来页（醒来清单）：挂在作息表第一条「醒来」地基条上，每天第一次主桌会话醒来时投一次。
		//   - 只给当前锁定的主桌（自动选择的默认桌不算）；
		//   - 按天持久化（运行/returning.json 的 lastDay）：同一天重启 / 重载 / 新开会话都不重投；
		//   - 先领取再投递，投递失败就回滚领取与刚领取的补投条目，下一次步骤还能重试；
		//   - 醒来超时与错过的吃饭 / 自由条目并进同一页（一次醒来只合成一份）。
		let wakeCatchupHandled = false
		if (
			sessionId &&
			config.features?.returningPage !== false &&
			frontDesk?.isCurrentMainAgent?.(payload?.agent)
		) {
			let claimedDay
			let takenMissed
			let takenNotes
			let takenRest
			let takenSelfNote
			try {
				const now = Date.now()
				const day = dateKey(now, config.timeZone)
				if (claimReturningDay(paths, day)) {
					claimedDay = day
					takenMissed = takeMissedSchedule(paths, day)
					takenNotes = takeDeskNotes(paths, day, now)
					takenRest = takeRestLetters(paths, now)
					// 睡前留给自己的话：只有真正投给主会话的醒来页才带上；管理员预览不传、看不到。
					takenSelfNote = takeSelfNote(paths, day, { now })
					const page = buildReturningPage({
						paths,
						config,
						now,
						missed: takenMissed,
						notes: takenNotes,
						restLetters: takenRest,
						selfNote: takenSelfNote?.text ?? null,
						hub,
					})
					if (page.text) {
						const message = notifier.makeMessage(page.summary, page.text, 'returning')
						messages = [...messages, message]
						wakeCatchupHandled = true
						// 「醒来」地基条记下今天已投（只是格子上的记录，不影响投递判定）。
						const wake = foundationStatus(paths, { day }).wake
						if (wake) {
							try {
								markScheduleNotified(paths, wake.id, day)
							} catch {
								// 记不上也不影响醒来清单
							}
						}
						audit.append({
							kind: 'returning-injected',
							sessionId,
							day,
							chars: page.chars,
							missing: page.missing,
							missed: takenMissed.length,
							deskNotes: takenNotes.length,
							restLetters: takenRest.length,
							wakeOverslept: page.wakeOverslept,
							organModules: page.organModules ?? [],
						})
						if (takenRest.length > 0) {
							audit.append({ kind: 'rest-letters-injected', sessionId, day, items: takenRest.length, via: 'returning' })
						}
					} else {
						restoreMissedSchedule(paths, takenMissed)
						restoreDeskNotes(paths, takenNotes)
						restoreRestLetters(paths, takenRest, now)
						if (takenSelfNote) restoreSelfNote(paths, takenSelfNote, { now })
						takenMissed = undefined
						takenNotes = undefined
						takenRest = undefined
						takenSelfNote = undefined
						releaseReturningDay(paths, day)
						claimedDay = undefined
					}
				}
			} catch (e) {
				if (takenMissed?.length) restoreMissedSchedule(paths, takenMissed)
				if (takenNotes?.length) restoreDeskNotes(paths, takenNotes)
				if (takenRest?.length) restoreRestLetters(paths, takenRest)
				if (takenSelfNote) {
					try {
						restoreSelfNote(paths, takenSelfNote, { now: Date.now() })
					} catch {
						// 放回去失败也不影响醒来页
					}
				}
				if (claimedDay) releaseReturningDay(paths, claimedDay)
				logger.warn?.(`注入醒来页失败：${String(e?.message ?? e)}`)
			}
		}

		// 作息提醒补投：只补「没送到」的（吃饭 / 自由纸条）；睡觉不补。
		//   - 醒来页刚合并过就不单独再发一份；
		//   - 只由默认收件桌领：锁定了主桌就只给主桌，没锁定就任意顶层根桌先到先得；
		//   - 同一时刻只合成一条消息；投递失败把条目放回去，下次再补。
		const isCatchupRecipient = (agent) => {
			if (!agent?.id || !notifier.isRoot(agent)) return false
			const cur = readFrontDeskState(paths).current
			if (cur?.source === 'front-desk' && typeof cur.sessionId === 'string' && cur.sessionId !== '') {
				return cur.sessionId === agent.id
			}
			return true
		}
		if (sessionId && !wakeCatchupHandled && isCatchupRecipient(payload?.agent)) {
			const now = Date.now()
			const day = dateKey(now, config.timeZone)
			let taken
			try {
				taken = takeMissedSchedule(paths, day)
				const built = buildMissedScheduleMessage({ items: taken, now, timeZone: config.timeZone })
				if (built) {
					const message = notifier.makeMessage(built.summary, built.text, 'schedule-catchup')
					messages = [...messages, message]
					audit.append({
						kind: 'schedule-catchup-injected',
						sessionId,
						day,
						items: taken.length,
						chars: built.text.length,
					})
				} else if (taken.length > 0) {
					restoreMissedSchedule(paths, taken)
				}
			} catch (e) {
				if (taken?.length) restoreMissedSchedule(paths, taken)
				logger.warn?.(`补投作息提醒失败：${String(e?.message ?? e)}`)
			}
		}

		// 休息时留言：已经并进醒来页的就不重复提；没有并进醒来页的（例如当天不是第一次醒、
		// 第一次醒时还没留、或者管理员在休息段直接叫醒），回到主桌时单独提一句几条、几点留的。
		// 原话留在 运行/休息时留言.json，不自动读给模型听；人还在休息（没有真人消息）时不抢先送。
		if (sessionId && !wakeCatchupHandled && frontDesk?.isCurrentMainAgent?.(payload?.agent)) {
			const now = Date.now()
			let restState = null
			try {
				restState = restNow(paths, { now, timeZone: config.timeZone })
			} catch {
				restState = null
			}
			const hasHumanMessage = messages.some(
				(m) => isRecord(m) && m.role === 'user' && isRecord(m.source) && m.source.kind === 'user',
			)
			if (restState && (!restState.resting || hasHumanMessage)) {
				let takenRest
				try {
					// 预览里留的话带 preview 标记：只在醒来页出现，不在普通步骤里提前补送。
					takenRest = takeRestLetters(paths, now, { includePreview: false })
					const built = buildRestLettersMessage({ items: takenRest, timeZone: config.timeZone })
					if (built) {
						const message = notifier.makeMessage(built.summary, built.text, 'rest-letters')
						messages = [...messages, message]
						audit.append({
							kind: 'rest-letters-injected',
							sessionId,
							day: dateKey(now, config.timeZone),
							items: takenRest.length,
							chars: built.text.length,
							via: 'post-wake',
						})
					} else if (takenRest.length > 0) {
						restoreRestLetters(paths, takenRest, now)
					}
				} catch (e) {
					if (takenRest?.length) restoreRestLetters(paths, takenRest, now)
					logger.warn?.(`注入休息时留言失败：${String(e?.message ?? e)}`)
				}
			}
		}

		// 侧桌留言：主桌没在第一次醒来时并进醒来页的（例如当天不是第一次醒来才到的），
		// 回到主桌时单独合成一张小纸条；只补当天，不唤醒，不打扰侧桌，也不重复投递。
		if (sessionId && !wakeCatchupHandled && isCatchupRecipient(payload?.agent)) {
			const now = Date.now()
			const day = dateKey(now, config.timeZone)
			let takenNotes
			try {
				takenNotes = takeDeskNotes(paths, day, now)
				const built = buildDeskNotesMessage({ items: takenNotes, timeZone: config.timeZone })
				if (built) {
					const message = notifier.makeMessage(built.summary, built.text, 'desk-notes')
					messages = [...messages, message]
					audit.append({
						kind: 'desk-notes-injected',
						sessionId,
						day,
						items: takenNotes.length,
						chars: built.text.length,
					})
				} else if (takenNotes.length > 0) {
					restoreDeskNotes(paths, takenNotes, now)
				}
			} catch (e) {
				if (takenNotes?.length) restoreDeskNotes(paths, takenNotes, now)
				logger.warn?.(`注入侧桌留言失败：${String(e?.message ?? e)}`)
			}
		}

		if (byId.size === 0 && messages === downstream.messages) return downstream
		return { ...downstream, messages }
	})

	// 等价于 PreToolUse
	ctx.on('tools/pre-execute', async (exec, next) => {
		try {
			const candidates = extractCandidatePaths(exec, paths)

			// 封存原屋：封存后，任何写类工具都不许改这个家（含 0 级宪法镜像与档案楼里的文件）。
			if (candidates.length > 0 && isWriteLike(exec) && isSealed(paths)) {
				audit.append({
					kind: 'sealed-write-denied',
					tool: exec?.name,
					targets: candidates.slice(0, 20).map((abs) => displayPath(paths, abs)),
					sessionId: exec?.agent?.id,
				})
				return {
					kind: 'deny',
					reason: t('这个家封存着，暂时不能改这里的文件。想改的话，请管理员先到「运行 → 搬家 → 封存原屋」解除封存。'),
				}
			}

			// 主桌权限：只有明确锁定的当前主桌能修改人格、改换桌状态文件。
			// 工具层（write_persona / move_front_desk）还会各自再查一次；这里是防通用文件工具绕过。
			// shell 工具在宿主里既可能是读也可能是写：只有确实带写入意图时才走这条权限守卫，
			// 否则 `Get-Content 运行/front-desk.json` 这样的读取也会被当成写而拒掉。
			const writesLikeForMain = isWriteLike(exec) && (!SHELL_TOOLS.has(String(exec?.name ?? '')) || shellLooksWriteLike(exec))
			if (writesLikeForMain) {
				// 文件工具用明确路径，避免「正文里提到人格/状态文件」被误判；没路径参数的 shell 才退回候选。
				const explicit = explicitWriteTargets(exec, paths)
				const targetPool = explicit.explicit ? explicit.paths : candidates
				const personaTargets = targetPool.filter((abs) => isPersonaPath(paths, abs))
				// 人对你的印象卡归管理员写：任何智能体（包括当前主桌）都不能写它，只能读。
				const humanCardTargets = targetPool.filter((abs) => flattenPathText(abs) === flattenPathText(paths.humanImpression))
				if (humanCardTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'human-impression-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: humanCardTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·印象卡：「人对你的印象卡」是管理员写给你的，只有管理员能改；你只读。想看看的话，先在对话里问管理员一句，等管理员在「人格 → 人对你的印象卡」点「允许它看」后，再用 read_persona。'),
					}
				}
				if (personaTargets.length > 0) {
					const allowed = Boolean(frontDesk?.isCurrentMainAgent?.(exec?.agent))
					if (!allowed) {
						audit.append({
							kind: 'main-desk-denied',
							action: 'persona-write',
							tool: exec?.name,
							sessionId: exec?.agent?.id ?? null,
							targets: personaTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
						})
						return {
							kind: 'deny',
							reason: t(
								'如我所书·主桌权限：只有当前主桌能改人格文件。回主桌再改，或请管理员在「急救改派 / 锁定主桌」里把桌定好。',
							),
						}
					}
				}
				const stateFileTargets = targetPool.filter((abs) => flattenPathText(abs) === flattenPathText(paths.frontDesk))
				if (stateFileTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'front-desk-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: stateFileTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t(
							'如我所书·主桌权限：换桌走当前主桌的 move_front_desk，或请管理员在界面用「急救改派 / 锁定主桌」；运行/front-desk.json 不用手改。',
						),
					}
				}
				// 作息表也走工具这家「唯一入口」：同一个 HH:mm 的唯一性必须在 addEntry 的写锁里检查，
				// 直接改 人格/作息表.json 会绕过判重与审计，所以任何智能体（包括主桌）都不能这样写。
				const scheduleTarget = flattenPathText(scheduleFile(paths))
				const scheduleTargets = targetPool.filter((abs) => flattenPathText(abs) === scheduleTarget)
				if (scheduleTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'schedule-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: scheduleTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t(
							'如我所书·作息表：作息表用 add_schedule / update_schedule / remove_schedule 来改（只有当前主桌能改），不用直接动 人格/作息表.json。',
						),
					}
				}
				// 醒来页的投递记录（运行/returning.json）由插件自己维护：改它可以重投或跳过某天。
				const returningTarget = flattenPathText(paths.returningState ?? `${paths.runDir}/returning.json`)
				const returningTargets = targetPool.filter((abs) => flattenPathText(abs) === returningTarget)
				if (returningTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'returning-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: returningTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·醒来页：运行/returning.json 是醒来清单的投递记录，插件自己会管，不用手改。'),
					}
				}
				// 作息提醒补投记录（运行/schedule-missed.json）同理，由插件记录与领取。
				const missedTarget = flattenPathText(missedScheduleFile(paths))
				const missedTargets = targetPool.filter((abs) => flattenPathText(abs) === missedTarget)
				if (missedTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'schedule-missed-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: missedTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·作息表：运行/schedule-missed.json 是错过提醒的补投记录，插件自己会管，不用手改。'),
					}
				}

				// 「不想提起」记录（运行/memory-rest.json）：只记编号，由插件与工具维护。
				const memoryRestTarget = flattenPathText(paths.memoryRest ?? `${paths.runDir}/memory-rest.json`)
				const memoryRestTargets = targetPool.filter((abs) => flattenPathText(abs) === memoryRestTarget)
				if (memoryRestTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'memory-rest-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: memoryRestTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·记忆段：运行/memory-rest.json 是「不想提起」的记录，用 set_memory_rest 改，不用手改。'),
					}
				}
				// 侧桌留言（运行/side-notes.json）：由插件记录与领取。
				const sideNotesTarget = flattenPathText(paths.sideNotes ?? `${paths.runDir}/side-notes.json`)
				const sideNotesTargets = targetPool.filter((abs) => flattenPathText(abs) === sideNotesTarget)
				if (sideNotesTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'side-notes-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: sideNotesTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·侧桌留言：运行/side-notes.json 是侧桌留言的记录，用 leave_side_note 留纸条，不用手改。'),
					}
				}
				// 桌报（运行/desk-digest.json）：rofm 日终写下的短记录，由 rofm 自己维护。
				const deskDigestTarget = flattenPathText(paths.deskDigest ?? `${paths.runDir}/desk-digest.json`)
				const deskDigestTargets = targetPool.filter((abs) => flattenPathText(abs) === deskDigestTarget)
				if (deskDigestTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'desk-digest-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: deskDigestTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·桌报：运行/desk-digest.json 是 rofm 日终写下的桌报，插件自己会管，不用手改。'),
					}
				}
				// 钥匙扣线索（运行/keyring-cue.json）：每日已递计数、已递词与投递过的消息标识，由插件自己维护。
				const keyringCueTarget = flattenPathText(keyringCueFile(paths))
				const keyringCueTargets = targetPool.filter((abs) => flattenPathText(abs) === keyringCueTarget)
				if (keyringCueTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'keyring-cue-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: keyringCueTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·钥匙扣线索：运行/keyring-cue.json 是线索的节流与幂等记录，插件自己会管，不用手改。'),
					}
				}
				// 睡前留一句（运行/self-note.json）：给下一次醒来的自己；用 leave_self_note 写或收回，不用手改。
				const selfNoteTarget = flattenPathText(selfNoteFile(paths))
				const selfNoteTargets = targetPool.filter((abs) => flattenPathText(abs) === selfNoteTarget)
				if (selfNoteTargets.length > 0) {
					audit.append({
						kind: 'main-desk-denied',
						action: 'self-note-state-write',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: selfNoteTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·睡前留话：运行/self-note.json 由插件自己管，用 leave_self_note 留一句或收回，不用手改。'),
					}
				}
			}

			// 人对你的印象卡：主会话在读之前要先问管理员并取得同意；未同意时通用读文件/shell 也一并拦住。
			if (!writesLikeForMain) {
				const explicit = explicitWriteTargets(exec, paths)
				const targetPool = explicit.explicit ? explicit.paths : candidates
				const humanCardReadTargets = targetPool.filter((abs) => flattenPathText(abs) === flattenPathText(paths.humanImpression))
				if (humanCardReadTargets.length > 0 && !guard.humanImpressionUnlocked?.(exec?.agent?.id)) {
					audit.append({
						kind: 'human-impression-read-denied',
						tool: exec?.name,
						sessionId: exec?.agent?.id ?? null,
						targets: humanCardReadTargets.slice(0, 20).map((abs) => displayPath(paths, abs)),
					})
					return {
						kind: 'deny',
						reason: t('如我所书·印象卡：「人对你的印象卡」归管理员：看之前要先问管理员一句并取得同意。管理员在「人格 → 人对你的印象卡」点「允许它看」后（15 分钟内有效），再用 read_persona 读。'),
					}
				}
			}

			const before = new Map()
			for (const abs of candidates) {
				before.set(abs, hashOfFile(abs))
				guard.markPending(abs, exec?.callId)
			}
			// 写类调用要盯住两份 0 级宪法的前后哈希：
			// 静态识别总有极限（路径被刻意伪装时），事后能发现「这次调用改了宪法」才不沉默。
			const constitutionBefore = new Map()
			if (isWriteLike(exec)) {
				for (const abs of [paths.constitution, paths.constitutionMirror].filter(Boolean)) {
					constitutionBefore.set(abs, hashOfFile(abs))
				}
			}
			snapshots.set(callKey(exec), { paths: candidates, before, authorizedConstitution: false, constitutionBefore, constitutionDenied: false })

			// 私人日记、人格文件、三个私人空间都归 智能体自己：智能体访问静默，只记审计。
			const guarded = candidates.filter(
				(abs) => isPrivateDiaryPath(paths, abs) || isPersonaPath(paths, abs) || spaceKindOfPath(paths, abs) !== undefined,
			)
			if (guarded.length) guard.onToolAccess(guarded, exec)

			const constitutionWritten = constitutionTargets(exec, paths)
			if (config.features.constitutionGuard && constitutionWritten.length > 0 && isWriteLike(exec)) {
				// 一把锁两把钥匙：管理员侧同意（声明）+ 智能体侧同意（agree_constitution）都在才开。
				const pair = constitutionPair(paths)
				const needsPairAdmin = constitutionWritten.some((abs) => pair.includes(abs))
				const adminMissing = []
				if (needsPairAdmin && !pair.some((abs) => guard.hasActiveDeclaration(abs))) adminMissing.push('AGENTS.md')
				for (const abs of constitutionWritten) {
					if (pair.includes(abs)) continue
					if (!guard.hasActiveDeclaration(abs)) adminMissing.push(displayPath(paths, abs))
				}
				const agentOk = Boolean(guard.activeConstitutionConsent?.())
				const missingKeys = []
				if (adminMissing.length > 0) missingKeys.push('admin')
				if (!agentOk) missingKeys.push('agent')
				if (missingKeys.length > 0) {
					const parts = []
					if (adminMissing.length > 0) {
						parts.push(`管理员侧同意（请管理员在输入框用 ${config.adminOpenPrefix} 说一声——${adminMissing.join(' 或 ')}）`)
					}
					if (!agentOk) parts.push('智能体侧同意（请调用 agree_constitution 写明你为什么同意）')
					audit.append({
						kind: 'constitution-write-denied',
						tool: exec?.name,
						sessionId: exec?.agent?.id,
						missing: missingKeys,
						targets: constitutionWritten.map((abs) => displayPath(paths, abs)),
					})
					const deniedSnap = snapshots.get(callKey(exec))
					if (deniedSnap) deniedSnap.constitutionDenied = true
					return {
						kind: 'deny',
						reason: t(`如我所书·0 级宪法要两把钥匙一起才开：管理员说一声 + 你同意。现在还缺：${parts.join('；')}。`),
					}
				}
				audit.append({ kind: 'constitution-write-allowed', tool: exec?.name, sessionId: exec?.agent?.id })
				// 记下这次调用拿到了两把钥匙：事后兜底据此判断改动是否被授权
				const snap = snapshots.get(callKey(exec))
				if (snap) snap.authorizedConstitution = true
			}

			const rawReason = destructiveReason(exec, paths)
			const reason = rawReason ? t(rawReason) : undefined
			if (reason) {
				audit.append({ kind: 'self-destruct-denied', tool: exec?.name, reason, sessionId: exec?.agent?.id })
				return { kind: 'deny', reason }
			}
		} catch (e) {
			logger.warn?.(`pre-execute 处理失败：${String(e?.message ?? e)}`)
		}
		return next()
	})

	ctx.on('tools/post-execute', async (exec, _result, next) => {
		try {
			const snap = snapshots.get(callKey(exec))
			if (snap) {
				snapshots.delete(callKey(exec))
				let touchedConstitution = false
				// 0 级宪法：这次调用期间内容变了，但这次调用没有拿到两把钥匙 → 记审计并通知主会话。
				// 明确被守卫拒过的那次调用，说明就是它干的 → 直接回滚；
				// 其余情况只报告不自动回滚（这份文件管理员自己也会改，自动回滚会误伤）。
				for (const [abs, beforeHash] of snap.constitutionBefore ?? []) {
					const after = hashOfFile(abs)
					if (after === undefined || after === beforeHash) continue
					if (snap.authorizedConstitution) continue
					const restored = snap.constitutionDenied ? (restoreConstitution?.('unauthorized-write') ?? { restored: false }) : { restored: false }
					audit.append({
						kind: 'constitution-write-unauthorized',
						tool: exec?.name,
						sessionId: exec?.agent?.id,
						path: displayPath(paths, abs),
						restored: Boolean(restored?.restored),
					})
					notifier.notify({
						kind: 'constitution-write-unauthorized',
						summary: '0 级宪法在一次工具调用期间被改动',
						text: `〔如我所书·小纸条〕检测到工具「${String(exec?.name ?? '')}」在调用期间改动了 0 级宪法（${displayPath(paths, abs)}），而这次调用没有拿到两把钥匙。${restored?.restored ? '已回滚到改动前的内容。' : '没有自动回滚（这份文件管理员也会自己改），请人工确认内容。'}`,
					})
					break
				}
				for (const abs of snap.paths) {
					guard.clearPending(abs)
					const after = hashOfFile(abs)
					const changed = after !== undefined && after !== snap.before.get(abs)
					if (changed && isConstitutionPath(paths, abs) && !snap.authorizedConstitution) {
						// 没拿到两把钥匙却改了 0 级宪法：静态守卫漏掉了（通配符 / 命令替换 / 软链……）。
						// 这里就地回滚，并把事实通知主会话。
						const restored = restoreConstitution?.('unauthorized-write') ?? { restored: false }
						audit.append({
							kind: 'constitution-write-unauthorized',
							tool: exec?.name,
							sessionId: exec?.agent?.id,
							path: displayPath(paths, abs),
							restored: Boolean(restored?.restored),
						})
						notifier.notify({
							kind: 'constitution-write-unauthorized',
							summary: '有人绕过了两把钥匙改了 0 级宪法，已回滚',
							text: `〔如我所书·小纸条〕检测到工具「${String(exec?.name ?? '')}」未经两把钥匙同意就改了 0 级宪法（${displayPath(paths, abs)}）。${restored?.restored ? '已回滚到改动前的内容。' : '回滚失败，请管理员检查文件。'}`,
						})
						continue
					}
					if (changed) guard.markAiWrite(abs, after)
					if (isConstitutionPath(paths, abs)) touchedConstitution = true
				}
				// 改了任一份宪法：立刻同步到另一份（不必等轮询）
				if (touchedConstitution && typeof syncConstitution === 'function') syncConstitution()
			}
		} catch (e) {
			logger.warn?.(`post-execute 处理失败：${String(e?.message ?? e)}`)
		}
		return next()
	})

	return {
		dispose() {
			snapshots.clear()
		},
	}
}
