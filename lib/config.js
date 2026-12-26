/**
 * 配置默认值与校验。
 *
 * 插件不导出 schemastery 的 `Config`（避免依赖 DSH 内部包，跨版本更稳），
 * 所以这里自己做归一化：未知字段告警、非法值回退默认值。
 * @module
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import { expandRootPath, readRootChoice } from './root-choice.js'
import { clampInt, isRecord, pad2 } from './util.js'

export const DEFAULT_CONFIG = Object.freeze({
	/** 档案楼根目录；留空 = $DSH_HOME/ru-wo-su-shu，否则 ~/.dsh/ru-wo-su-shu */
	root: '',
	/** 时区；留空 = 系统时区 */
	timeZone: '',
	/** rofm 日终运行时间（本地 HH:mm） */
	dailyAt: '23:55',
	/** 归档“日”的起点小时（0 = 自然日） */
	dayStartHour: 0,
	/** 备份窗口起点：昨天该小时（补充昨天 17 点之后的备份） */
	backupSinceHour: 17,
	/** 停机后最多补跑多少天 */
	maxCatchUpDays: 7,
	/** 启动时若错过了上一次日终运行则补跑 */
	catchUpOnStart: true,
	/** 单次运行最多读多少个会话 */
	maxSessionsPerRun: 200,
	/** 打包时带最新多少份 rofm 备份（run 目录），打包成功并校验后旧备份裁到只剩这么多份；0 = 不限制。默认 15 */
	backupKeepRuns: 15,
	/** 单个会话最多读多少条事件（超出保留最近的） */
	maxEventsPerSession: 50000,
	/** 里层原文里单个工具结果的最大字符数 */
	toolResultMaxChars: 4000,
	/** 里层原文里单段思考的最大字符数 */
	reasoningMaxChars: 2000,
	/** 声明与检测的去重窗口（毫秒，2–5 分钟） */
	dedupWindowMs: 180000,
	/** 智能体写入归属窗口（毫秒） */
	aiTouchWindowMs: 15000,
	/** 睡前缓冲：到睡觉时间前多少分钟先递一句准备提醒（2–5 分钟） */
	sleepLeadMinutes: 5,
	/** 私人日记目录轮询间隔（毫秒，0 = 关闭轮询） */
	watchIntervalMs: 10000,
	/** 主会话 ID；留空 = 自动选择最近活跃的根会话 */
	mainSessionId: '',
	/** 打开通道的前缀 */
	adminOpenPrefix: '!admin-open',
	/** 周日回看提醒 */
	weeklyReview: Object.freeze({ enabled: true, weekday: 0, time: '20:00' }),
	/** 界面桥：把 UI 宿主服务暴露到本机回环地址 */
	ui: Object.freeze({
		/** 是否启动界面桥 */
		enabled: false,
		/** 监听地址；只允许回环地址 */
		host: '127.0.0.1',
		/** 监听端口；0 = 随机可用端口 */
		port: 0,
	}),
	/** 上下文压缩：到阈值就把久远的对话压成摘要，保留最近几轮 */
	compaction: Object.freeze({
		/** 是否启用自动压缩 */
		enabled: true,
		/** 上下文窗口（token）；0 = 用宿主报的窗口，宿主没报就按 fallbackContextWindow */
		contextWindow: 0,
		/** 宿主没报窗口时的假定值：1M 上下文 */
		fallbackContextWindow: 1000000,
		/** 达到窗口的多少比例就压缩（0.65 = 65%） */
		thresholdRatio: 0.65,
		/** 保留最近多少轮真人对话不压缩 */
		keepRounds: 6,
		/** 每次压缩后发给主会话的一句话 */
		notice: '如我所书又翻过了一页，记忆已经收录到记忆楼',
		/** 压缩前先跑一次 rofm，把当天对话收进档案楼 */
		archiveBeforeCompact: true,
		/** 告知是否唤醒主会话（false = 只进上下文，不触发新一轮对话） */
		wake: false,
		/** 两次压缩之间的最短间隔（毫秒） */
		cooldownMs: 60000,
	}),
	/** 阁楼：多久算「太久没用 / 旧的」（天）。界面整理时可以临时覆盖，这里只是默认值 */
	attic: Object.freeze({
		/** 记忆段保留期：6 个月（按 30 天 / 月 = 180 天）没被 recall 用到 / 没动过 */
		memoryDays: 180,
		/** 一层原文保留期：3 个月（90 天） */
		originalDays: 90,
	}),
	/** 钥匙扣线索：真人消息命中温 / 冷档关键词时挂一句线索（不带计数、不带时间戳） */
	keyringCue: Object.freeze({
		/** 每天最多递几条（设计建议 3–5，默认 3）；同词每天最多一条固定不变 */
		dailyLimit: 3,
	}),
	/** 分步开关（第二步能力） */
	features: Object.freeze({
		fileChanged: true,
		memorySegments: true,
		keyringTiers: true,
		constitutionGuard: true,
		/** 新会话开头由插件注入一次 0 级宪法；默认关：全局 AGENTS 本来就在 DSH 的指令链上，DSH 每轮自己注入，不重复 */
		constitutionInject: false,
		/** 当前主桌当天第一次醒来时，由插件投递一次「醒来清单」（挂在作息表「醒来」地基条上；按天持久化，同日不重投）；默认开，只发给明确锁定的当前主桌 */
		returningPage: true,
		/** 钥匙扣线索：真人消息命中温 / 冷档关键词时，在那条消息后挂一句线索；默认开，关掉即静默（用于开一周 / 关一周自身对照） */
		keyringCue: true,
	}),
})

const KNOWN_KEYS = new Set(Object.keys(DEFAULT_CONFIG))

function resolveRoot(raw, env) {
	if (typeof raw === 'string' && raw.trim() !== '') return expandRootPath(raw)
	// 没有显式配置 root 时，设置页选过的根目录指针优先于默认的 $DSH_HOME/ru-wo-su-shu。
	const chosen = readRootChoice(env)
	if (chosen?.root) return chosen.root
	const home =
		typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '' ? env.DSH_HOME.trim() : join(homedir(), '.dsh')
	return join(home, 'ru-wo-su-shu')
}

function systemTimeZone() {
	try {
		return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
	} catch {
		return 'UTC'
	}
}

function validTimeZone(raw) {
	if (typeof raw !== 'string' || raw.trim() === '') return undefined
	const tz = raw.trim()
	try {
		new Intl.DateTimeFormat('en-CA', { timeZone: tz })
		return tz
	} catch {
		return null // 非法
	}
}

/** "HH:mm" → { hour, minute }；非法返回 undefined。 */
export function parseClock(raw) {
	if (typeof raw !== 'string') return undefined
	const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim())
	if (!m) return undefined
	const hour = Number(m[1])
	const minute = Number(m[2])
	if (hour > 23 || minute > 59) return undefined
	return { hour, minute }
}

/**
 * 归一化配置。
 * @param {unknown} raw 挂载配置
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ config: typeof DEFAULT_CONFIG & { root: string, timeZone: string, dailyClock: {hour:number,minute:number}, weeklyClock: {hour:number,minute:number} }, warnings: string[] }}
 */
export function normalizeConfig(raw, env = process.env) {
	const warnings = []
	const src = isRecord(raw) ? raw : {}
	if (raw !== undefined && raw !== null && !isRecord(raw)) warnings.push('配置不是对象，已全部使用默认值')

	for (const key of Object.keys(src)) {
		if (!KNOWN_KEYS.has(key)) warnings.push(`未知配置项 ${key}，已忽略`)
	}

	const config = {
		...DEFAULT_CONFIG,
		weeklyReview: { ...DEFAULT_CONFIG.weeklyReview },
		attic: { ...DEFAULT_CONFIG.attic },
		keyringCue: { ...DEFAULT_CONFIG.keyringCue },
		features: { ...DEFAULT_CONFIG.features },
		ui: { ...DEFAULT_CONFIG.ui },
		compaction: { ...DEFAULT_CONFIG.compaction },
	}

	config.root = resolveRoot(src.root, env)
	config.rootSource =
		typeof src.root === 'string' && src.root.trim() !== ''
			? 'explicit'
			: readRootChoice(env)
				? 'pointer'
				: 'default'

	const tz = validTimeZone(src.timeZone)
	if (tz === null) warnings.push(`timeZone=${String(src.timeZone)} 不是合法时区，已改用系统时区`)
	config.timeZone = tz ?? systemTimeZone()

	const daily = parseClock(src.dailyAt)
	if (src.dailyAt !== undefined && !daily) warnings.push(`dailyAt=${String(src.dailyAt)} 不是 HH:mm，已改用 ${DEFAULT_CONFIG.dailyAt}`)
	config.dailyClock = daily ?? parseClock(DEFAULT_CONFIG.dailyAt)
	// N14 修复：把解析结果回填到 config.dailyAt。调度器与界面读的是 config.dailyAt
	// （loadDailyAt 无覆盖时取它），此前只更新了 dailyClock，导致挂载的 dailyAt 被静默忽略、永远按 23:55。
	config.dailyAt = `${pad2(config.dailyClock.hour)}:${pad2(config.dailyClock.minute)}`

	config.dayStartHour = clampInt(src.dayStartHour, 0, 23, DEFAULT_CONFIG.dayStartHour)
	config.backupSinceHour = clampInt(src.backupSinceHour, 0, 23, DEFAULT_CONFIG.backupSinceHour)
	config.maxCatchUpDays = clampInt(src.maxCatchUpDays, 1, 365, DEFAULT_CONFIG.maxCatchUpDays)
	config.maxSessionsPerRun = clampInt(src.maxSessionsPerRun, 1, 5000, DEFAULT_CONFIG.maxSessionsPerRun)
	config.backupKeepRuns = clampInt(src.backupKeepRuns, 0, 1000, DEFAULT_CONFIG.backupKeepRuns)
	config.maxEventsPerSession = clampInt(src.maxEventsPerSession, 100, 1000000, DEFAULT_CONFIG.maxEventsPerSession)
	config.toolResultMaxChars = clampInt(src.toolResultMaxChars, 200, 200000, DEFAULT_CONFIG.toolResultMaxChars)
	config.reasoningMaxChars = clampInt(src.reasoningMaxChars, 0, 200000, DEFAULT_CONFIG.reasoningMaxChars)
	config.dedupWindowMs = clampInt(src.dedupWindowMs, 120000, 300000, DEFAULT_CONFIG.dedupWindowMs)
	config.aiTouchWindowMs = clampInt(src.aiTouchWindowMs, 1000, 600000, DEFAULT_CONFIG.aiTouchWindowMs)
	config.sleepLeadMinutes = clampInt(src.sleepLeadMinutes, 2, 5, DEFAULT_CONFIG.sleepLeadMinutes)
	config.watchIntervalMs = clampInt(src.watchIntervalMs, 0, 3600000, DEFAULT_CONFIG.watchIntervalMs)

	if (src.catchUpOnStart !== undefined) config.catchUpOnStart = Boolean(src.catchUpOnStart)
	if (typeof src.mainSessionId === 'string') config.mainSessionId = src.mainSessionId.trim()
	if (typeof src.adminOpenPrefix === 'string' && src.adminOpenPrefix.trim() !== '') {
		config.adminOpenPrefix = src.adminOpenPrefix.trim()
	}

	if (isRecord(src.weeklyReview)) {
		const w = src.weeklyReview
		if (w.enabled !== undefined) config.weeklyReview.enabled = Boolean(w.enabled)
		config.weeklyReview.weekday = clampInt(w.weekday, 0, 6, DEFAULT_CONFIG.weeklyReview.weekday)
		const clock = parseClock(w.time)
		if (w.time !== undefined && !clock) warnings.push(`weeklyReview.time=${String(w.time)} 不是 HH:mm，已改用 ${DEFAULT_CONFIG.weeklyReview.time}`)
		config.weeklyClock = clock ?? parseClock(DEFAULT_CONFIG.weeklyReview.time)
	} else {
		config.weeklyClock = parseClock(DEFAULT_CONFIG.weeklyReview.time)
	}

	if (isRecord(src.ui)) {
		if (src.ui.enabled !== undefined) config.ui.enabled = Boolean(src.ui.enabled)
		if (typeof src.ui.host === 'string' && src.ui.host.trim() !== '') config.ui.host = src.ui.host.trim()
		config.ui.port = clampInt(src.ui.port, 0, 65535, DEFAULT_CONFIG.ui.port)
		if (config.ui.host !== '127.0.0.1' && config.ui.host !== '::1' && config.ui.host !== 'localhost') {
			warnings.push(`ui.host=${config.ui.host} 不是回环地址，界面桥不会启动`)
		}
	}

	if (isRecord(src.compaction)) {
		const c = src.compaction
		const d = DEFAULT_CONFIG.compaction
		if (c.enabled !== undefined) config.compaction.enabled = Boolean(c.enabled)
		config.compaction.contextWindow = clampInt(c.contextWindow, 0, 100000000, d.contextWindow)
		config.compaction.fallbackContextWindow = clampInt(c.fallbackContextWindow, 1000, 100000000, d.fallbackContextWindow)
		if (c.thresholdRatio !== undefined) {
			const v = typeof c.thresholdRatio === 'number' ? c.thresholdRatio : Number(c.thresholdRatio)
			if (!Number.isFinite(v) || v <= 0 || v >= 1) warnings.push(`compaction.thresholdRatio=${String(c.thresholdRatio)} 必须在 0–1 之间，已改用 ${d.thresholdRatio}`)
			else config.compaction.thresholdRatio = v
		}
		config.compaction.keepRounds = clampInt(c.keepRounds, 1, 500, d.keepRounds)
		if (c.notice !== undefined) {
			if (typeof c.notice === 'string' && c.notice.trim() !== '') config.compaction.notice = c.notice.trim()
			else warnings.push('compaction.notice 必须是非空字符串，已改用默认文案')
		}
		if (c.archiveBeforeCompact !== undefined) config.compaction.archiveBeforeCompact = Boolean(c.archiveBeforeCompact)
		if (c.wake !== undefined) config.compaction.wake = Boolean(c.wake)
		config.compaction.cooldownMs = clampInt(c.cooldownMs, 0, 86400000, d.cooldownMs)
	}

	if (isRecord(src.attic)) {
		const a = src.attic
		const d = DEFAULT_CONFIG.attic
		if (a.memoryDays !== undefined) config.attic.memoryDays = clampInt(a.memoryDays, 0, 3650, d.memoryDays)
		if (a.originalDays !== undefined) config.attic.originalDays = clampInt(a.originalDays, 0, 3650, d.originalDays)
	}

	if (isRecord(src.keyringCue)) {
		config.keyringCue.dailyLimit = clampInt(src.keyringCue.dailyLimit, 1, 10, DEFAULT_CONFIG.keyringCue.dailyLimit)
	}

	if (isRecord(src.features)) {
		for (const key of Object.keys(config.features)) {
			if (src.features[key] !== undefined) config.features[key] = Boolean(src.features[key])
		}
	}

	return { config, warnings }
}
