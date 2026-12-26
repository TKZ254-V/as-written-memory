/**
 * 档案楼目录布局与路径解析。
 *
 * root/
 * ├── 0级宪法/AGENTS.md            0 级宪法镜像（全局 AGENTS 的副本，双向同步）
 * ├── 档案楼/
 * │   ├── 一层/YYYY年—MM月/YYYY年MM月DD日—表.md   表层原文（只有对话）
 * │   │                          YYYY年MM月DD日—里.md   里层原文（对话 + 工具调用）
 * │   ├── 二层/YYYY年MM月DD日-NN.md                  记忆段
 * │   ├── 三层/YYYY年MM月DD日.md                      共同日记
 * │   └── 四层/YYYY年MM月DD日.md                      私人日记
 * ├── 百宝箱/                         智能体的私人文件（书 / 画 / 草稿纸；管理员打开要先声明 + 主会话同意）
 * ├── 住处/                           智能体的家（可命名、布置摆放；进入要先声明 + 主会话同意）
 * ├── 黑盒/                           只有智能体能看（日常界面与接口不开放；退房包原样转运例外）
 * ├── 公共区域/<门牌>/                 最多三间公共房间：管理员与智能体都能开、能改、能放能删；不进档案楼、不登记
 * ├── 人格/我是谁.md · 我这个人.md · 印象卡.md
 * ├── 钥匙扣/钥匙扣.json            正式关键词（源）
 * ├── 钥匙扣/候选.json              rofm 提的候选
 * ├── 钥匙扣/钥匙扣.md              人读视图
 * ├── 索引/索引.json · 索引.md
 * ├── 阁楼/                         太久没用的记忆段与旧的一层原文（表/里），连同册子一起随人搬走
 * │   ├── 册子.md · 册子.json        每次什么时候、把多久之前的多少东西搬了进来
 * │   ├── 使用.json                  记忆段最近一次被 recall 用到的时间（判断「太久没用」）
 * │   ├── 记忆段/YYYY年MM月DD日-NN.md
 * │   └── 原文/YYYY年—MM月/YYYY年MM月DD日—表.md · —里.md
 * ├── 备份/<runId>/<sessionId>.jsonl
 * ├── 备案/<runId>.md
 * ├── 审计/audit.jsonl
 * └── 运行/state.json · pending-notices.jsonl · rofm-<runId>.json
 * @module
 */
import { dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path'
import { cnDate, cnMonthDir, pad2, realPathOf } from './util.js'

export function createPaths(root, options = {}) {
	const globalAgents = [...(options.globalAgents ?? [])]
	const p = {
		root,
		/** 全局 AGENTS 链（绝对路径）：DSH 的 user-global 链，第一份就是 0 级宪法。 */
		globalAgents,
		/** 0 级宪法的档案楼镜像目录与文件。 */
		constitutionMirrorDir: join(root, '0级宪法'),
		constitutionMirror: join(root, '0级宪法', 'AGENTS.md'),
		/** 0 级宪法共同起草：草案（人读副本）、状态（权威）、历史版本。 */
		constitutionDraft: join(root, '0级宪法', '草案.md'),
		constitutionState: join(root, '0级宪法', '状态.json'),
		constitutionHistoryDir: join(root, '0级宪法', '历史'),
		building: join(root, '档案楼'),
		originalsDir: join(root, '档案楼', '一层'),
		segmentsDir: join(root, '档案楼', '二层'),
		sharedDir: join(root, '档案楼', '三层'),
		privateDir: join(root, '档案楼', '四层'),
		keyringDir: join(root, '钥匙扣'),
		keyring: join(root, '钥匙扣', '钥匙扣.json'),
		keyringCandidates: join(root, '钥匙扣', '候选.json'),
		keyringView: join(root, '钥匙扣', '钥匙扣.md'),
		indexDir: join(root, '索引'),
		indexJson: join(root, '索引', '索引.json'),
		indexMd: join(root, '索引', '索引.md'),
		backupDir: join(root, '备份'),
		filingDir: join(root, '备案'),
		personaDir: join(root, '人格'),
		/** 人对智能体的印象卡：只有管理员能写，主会话只读。 */
		humanImpression: join(root, '人格', HUMAN_IMPRESSION_FILE),
		/** 三个私人空间：百宝箱（私人文件）、住处（智能体的家）、黑盒（只有智能体能看）。 */
		treasureDir: join(root, '百宝箱'),
		homeDir: join(root, '住处'),
		blackboxDir: join(root, '黑盒'),
		/** 公共区域：最多三间房，每间房是一个门牌文件夹（不是私人空间、不进档案楼）。 */
		publicAreaDir: join(root, '公共区域'),
		auditDir: join(root, '审计'),
		audit: join(root, '审计', 'audit.jsonl'),
		/** 阁楼：太久没用的记忆段、旧的一层原文，以及记录搬入情况的册子。 */
		atticDir: join(root, '阁楼'),
		atticSegmentsDir: join(root, '阁楼', '记忆段'),
		atticOriginalsDir: join(root, '阁楼', '原文'),
		atticBook: join(root, '阁楼', '册子.md'),
		atticBookJson: join(root, '阁楼', '册子.json'),
		atticUsage: join(root, '阁楼', '使用.json'),
		runDir: join(root, '运行'),
		spacesState: join(root, '运行', 'spaces.json'),
		state: join(root, '运行', 'state.json'),
		/** 醒来页投递记录（按天持久化：lastDay）。 */
		returningState: join(root, '运行', 'returning.json'),
		/** 睡前留一句（给自己的话）：给下一次第一次醒来的自己；默认不在管理员界面显示。 */
		selfNote: join(root, '运行', 'self-note.json'),
		/** 作息提醒补投记录（只记「没送到」的吃饭 / 自由条目；睡觉不补）。 */
		scheduleMissed: join(root, '运行', 'schedule-missed.json'),
		/** 标了「不想提起」的记忆段编号（只记编号，不改记忆段正文）。 */
		memoryRest: join(root, '运行', 'memory-rest.json'),
		/** 侧桌留给主桌的小纸条（每天每桌最多一张，当天有效）。 */
		sideNotes: join(root, '运行', 'side-notes.json'),
		/** rofm 日终写下的「桌报」：每张桌当天留下的短记录，供第二天醒来页看一眼。 */
		deskDigest: join(root, '运行', 'desk-digest.json'),
		/** 钥匙扣线索（Keyring Cue）：每日已递计数 / 已递词 / 投递过的消息标识（幂等与节流）。 */
		keyringCue: join(root, '运行', 'keyring-cue.json'),
		/** 休息段留言（原型）：管理员在智能体休息时留下、等醒来再看的话。 */
		restLetters: join(root, '运行', '休息时留言.json'),
		/** 封存标记：存在且 sealed=true 时，这个家在插件侧只读。 */
		seal: join(root, '运行', 'seal.json'),
		pending: join(root, '运行', 'pending-notices.jsonl'),
		/** 前台桌（默认收件桌）指针、待同意征询、待投递通知与换桌簿。 */
		frontDesk: join(root, '运行', 'front-desk.json'),
		/** 前台桌五段可自定义文案的覆盖值。 */
		frontDeskTemplates: join(root, '运行', 'front-desk-templates.json'),
	}
	p.originalTable = (key) => join(p.originalsDir, cnMonthDir(key), `${cnDate(key)}—表.md`)
	p.originalInner = (key) => join(p.originalsDir, cnMonthDir(key), `${cnDate(key)}—里.md`)
	/** 阁楼里同名原文的落点（rofm 重跑旧日期 / 一层导入时写这里，不再落回档案楼）。 */
	p.atticTable = (key) => join(p.atticOriginalsDir, cnMonthDir(key), `${cnDate(key)}—表.md`)
	p.atticInner = (key) => join(p.atticOriginalsDir, cnMonthDir(key), `${cnDate(key)}—里.md`)
	p.segment = (key, seq) => join(p.segmentsDir, `${cnDate(key)}-${pad2(seq)}.md`)
	p.sharedDiary = (key) => join(p.sharedDir, `${cnDate(key)}.md`)
	p.privateDiary = (key) => join(p.privateDir, `${cnDate(key)}.md`)
	/** 导入的原文：一层里与 rofm 生成的表/里并列，rofm 不会覆盖它。 */
	p.importedOriginal = (key) => join(p.originalsDir, cnMonthDir(key), `${cnDate(key)}—导入.md`)
	/** 人格模块的三个文件。 */
	p.persona = (kind) => join(p.personaDir, PERSONA_FILES[kind] ?? `${kind}.md`)
	// 0 级宪法 = 全局 AGENTS 链上的第一份（全局为主）；档案楼里那份是它的镜像。
	p.constitution = globalAgents[0] ?? p.constitutionMirror
	p.constitutionDir = dirname(p.constitution)
	return p
}

/** 人格模块：kind → 文件名。 */
export const PERSONA_KINDS = Object.freeze(['identity', 'habits', 'impression'])

export const PERSONA_FILES = Object.freeze({
	identity: '我是谁.md',
	habits: '我这个人.md',
	impression: '印象卡.md',
})

/** 人格模块的中文标题。 */
export const PERSONA_TITLES = Object.freeze({
	identity: '我是谁',
	habits: '我这个人',
	impression: '印象卡',
})

/** 人对智能体的印象卡（管理员写、主会话只读）。 */
export const HUMAN_IMPRESSION_FILE = '人对你的印象卡.md'
export const HUMAN_IMPRESSION_TITLE = '人对你的印象卡'

/** 口语别名 → 档案楼内的真实相对路径。 */
const ALIASES = [
	['私人日记/', '档案楼/四层/'],
	['共同日记/', '档案楼/三层/'],
	['记忆段/', '档案楼/二层/'],
	['原文/', '档案楼/一层/'],
	['宪法/', '0级宪法/'],
]

/** 档案楼内的文件名一律用中文日期；把 ISO 写法的文件名归一化。 */
const NAME_RULES = [
	// 私人日记 / 共同日记：2026-12-15.md → 2026年12月15日.md
	[/(档案楼\/[三四]层\/)(\d{4})-(\d{2})-(\d{2})\.md$/, (_m, dir, y, mo, d) => `${dir}${y}年${mo}月${d}日.md`],
	// 记忆段：2026-12-15-01.md → 2026年12月15日-01.md
	[/(档案楼\/二层\/)(\d{4})-(\d{2})-(\d{2})-(\d{2,})\.md$/, (_m, dir, y, mo, d, n) => `${dir}${y}年${mo}月${d}日-${n}.md`],
	// 原文：2026-12-15—表.md → 2026年—12月/2026年12月15日—表.md
	[/(档案楼\/一层\/)(\d{4})-(\d{2})-(\d{2})—(表|里)\.md$/, (_m, dir, y, mo, d, kind) => `${dir}${y}年—${mo}月/${y}年${mo}月${d}日—${kind}.md`],
]

function normalizeName(s) {
	for (const [re, replace] of NAME_RULES) {
		if (re.test(s)) return s.replace(re, replace)
	}
	return s
}

/** 把用户/模型给的路径解析到档案楼内。 */
export function resolveInRoot(paths, raw) {
	if (typeof raw !== 'string') return undefined
	let s = raw.trim()
	if (s === '') return undefined
	s = s.replace(/^["'“”‘’`]+|["'“”‘’`]+$/gu, '')
	// 句子里紧跟路径的中文/英文标点不算路径的一部分
	s = s.replace(/[，。；、！？,.;!?）)】\]》]+$/u, '')
	if (s === '') return undefined
	if (!isAbsolute(s)) {
		const normalized = s.replace(/\\/g, '/')
		for (const [alias, real] of ALIASES) {
			if (normalized === alias || normalized.startsWith(alias)) {
				s = real + normalized.slice(alias.length)
				break
			}
		}
		// 口语里直接写「我是谁.md」：落到 人格/ 下
		if (PERSONA_FILE_NAMES.has(s.replace(/\\/g, '/'))) s = `人格/${s.replace(/\\/g, '/')}`
	}
	s = normalizeName(s)
	const target = isAbsolute(s) ? normalize(s) : resolve(paths.root, s)
	// 符号链接归一：真实路径才用来判定「在不在档案楼里」——
	// 否则档案楼里的一个符号链接就能指向黑盒或系统文件，绕过门控与越界检查。
	const abs = realPathOf(target)
	const base = realPathOf(paths.root)
	const rel = relative(base, abs)
	const inside = rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
	return { abs, rel: inside ? rel.split(sep).join('/') : undefined, inside }
}

/** abs 是否位于 dir 之内（不含 dir 本身）。 */
export function isUnder(dir, abs) {
	const rel = relative(dir, abs)
	return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

export function isPrivateDiaryPath(paths, abs) {
	const real = realPathOf(abs)
	// 扩展名大小写不敏感：四层里一个 `日记.MD`（大小写不敏感的文件系统或同步盘常见）
	// 不能因为大小写不同就绕过「私人日记默认折叠」的门控与守卫监听。
	return isUnder(realPathOf(paths.privateDir), real) && /\.md$/i.test(real)
}

/** 人格模块的文件名集合（口语里直接写「我是谁.md」也能落到 人格/ 下）。 */
const PERSONA_FILE_NAMES = new Set(Object.values(PERSONA_FILES))

/** 这个绝对路径是不是人格模块的文件（<root>/人格/ 下的 .md / .txt）。 */
export function isPersonaPath(paths, abs) {
	const real = realPathOf(abs)
	return isUnder(realPathOf(paths.personaDir), real) && /\.(md|txt)$/i.test(real)
}

/** 人格文件的 kind（identity / habits / impression）；不是三份之一就返回 undefined。 */
export function personaKindOf(paths, abs) {
	for (const kind of PERSONA_KINDS) {
		if (paths.persona(kind) === abs) return kind
	}
	return undefined
}

/** 0 级宪法的两份：全局那份（为主）+ 档案楼镜像。 */
export function constitutionPair(paths) {
	return [...new Set([paths.constitution, paths.constitutionMirror].filter(Boolean))]
}

/** 三个私人空间的目录（id → 绝对路径）。 */
export function spaceDirs(paths) {
	return { treasure: paths.treasureDir, home: paths.homeDir, blackbox: paths.blackboxDir }
}

/** 这个绝对路径属于哪个私人空间（treasure / home / blackbox）；不属于返回 undefined。目录本身也算。 */
export function spaceKindOfPath(paths, abs) {
	if (typeof abs !== 'string' || abs === '') return undefined
	// 按真实路径判定：档案楼里的符号链接不能用来绕过黑盒与门控
	const real = realPathOf(abs)
	for (const [id, dir] of Object.entries(spaceDirs(paths))) {
		const target = realPathOf(dir)
		if (real === target || isUnder(target, real)) return id
	}
	return undefined
}

/** 这个绝对路径是不是 0 级宪法（全局那份、档案楼镜像，或全局 AGENTS 链上的其它文件）。 */
export function isConstitutionPath(paths, abs) {
	const real = realPathOf(abs)
	if (real === realPathOf(paths.constitution)) return true
	if (real === realPathOf(paths.constitutionMirror)) return true
	return paths.globalAgents.some((item) => real === realPathOf(item))
}

/** 指令文件名：AGENTS.md / CLAUDE.md。 */
const INSTRUCTION_NAMES = new Set(['AGENTS.md', 'CLAUDE.md'])

/**
 * 把「AGENTS.md」这类写法解析到 0 级宪法（全局那份为主）。
 *
 * 绝对路径只有在宪法集合里（全局链或档案楼镜像）才算；相对写法（AGENTS.md、
 * 0级宪法/AGENTS.md）指向全局那份。
 *
 * @param {object} paths 路径表。
 * @param {string} raw 用户给的路径。
 * @returns {{ abs: string, rel: string, inside: boolean, constitution: boolean } | undefined} 命中的目标。
 */
export function resolveConstitutionTarget(paths, raw) {
	if (typeof raw !== 'string') return undefined
	let s = raw.trim()
	if (s === '') return undefined
	s = s.replace(/^["'“”‘’`]+|["'“”‘’`]+$/gu, '')
	s = s.replace(/[，。；、！？,.;!?）)】\]》]+$/u, '')
	if (s === '') return undefined
	const normalized = s.replace(/\\/g, '/')
	const base = normalized.slice(normalized.lastIndexOf('/') + 1)
	if (!INSTRUCTION_NAMES.has(base)) return undefined
	if (isAbsolute(s)) {
		const abs = realPathOf(normalize(s))
		if (!isConstitutionPath(paths, abs)) return undefined
		const rel = relative(realPathOf(paths.root), abs)
		const inside = rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
		return { abs, rel: displayPath(paths, abs), inside, constitution: true }
	}
	if (normalized !== 'AGENTS.md' && normalized !== 'CLAUDE.md' && !normalized.startsWith('0级宪法/')) return undefined
	const abs = paths.constitution
	if (!abs) return undefined
	return { abs: realPathOf(abs), rel: displayPath(paths, abs), inside: isUnder(realPathOf(paths.root), realPathOf(abs)), constitution: true }
}

/**
 * 解析用户给的路径：档案楼内的按根目录解析，全局 AGENTS 另行处理。
 *
 * @param {object} paths 路径表。
 * @param {string} raw 用户给的路径。
 * @returns {{ abs: string, rel?: string, inside: boolean, constitution?: boolean } | undefined} 目标。
 */
export function resolveTarget(paths, raw) {
	const constitution = resolveConstitutionTarget(paths, raw)
	if (constitution !== undefined) return constitution
	return resolveInRoot(paths, raw)
}

/** 展示用路径：在档案楼内给相对路径，在外面给绝对路径。 */
export function displayPath(paths, abs) {
	const rel = relative(realPathOf(paths.root), realPathOf(abs))
	if (rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)) return rel.split(sep).join('/')
	return abs
}

/** 档案楼内的相对展示路径。 */
export function relOf(paths, abs) {
	const rel = relative(realPathOf(paths.root), realPathOf(abs))
	return rel.split(sep).join('/')
}
