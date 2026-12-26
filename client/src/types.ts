/**
 * UI 与宿主之间的数据契约。
 *
 * 这套类型与插件里的 lib/ui-service.js 一一对应：宿主是唯一的事实来源，
 * 界面只做展示与操作，不自己推导档案楼的状态。
 * @module
 */

export type Tier = 'hot' | 'warm' | 'cold' | 'sunk'

export interface HostCompatView {
	version: string
	capabilities: Record<string, boolean>
	warnings: string[]
}

export interface StorageBucket {
	id: string
	label: string
	bytes: number
	files: number
}

export interface StorageUsage {
	totalBytes: number
	totalFiles: number
	dirs: StorageBucket[]
	lastCleanupAt: string | null
	lastCleanupFreedBytes: number | null
	lastCleanupMode: string | null
}

export type RecallDepth = 'keyring' | 'index' | 'segments' | 'originals'

export interface MetaInfo {
	plugin: string
	name: string
	root: string
	timeZone: string
	engines: { dsh: string }
	compat?: HostCompatView | null
	tiers: { id: Tier; label: string }[]
}

export interface Overview {
	root: string
	timeZone: string
	dailyAt: string
	counts: {
		originals: number
		originalDays: number
		segments: number
		shared: number
		private: number
	}
	keyring: {
		counts: Record<Tier, number>
		total: number
		suggestions: string[]
	}
	rofm: {
		lastRunAt: string | null
		lastRunId: string | null
		nextRunAt: string | null
		nextRunIso: string | null
		windowStart: string
		windowEnd: string
		catchUp: boolean
		archivedDays: number
		running: boolean
	}
	notices: {
		recent: AuditItem[]
		count: number
		latestId: string | null
	}
	storage: StorageUsage
	generatedAt: string
}

export interface DayEntry {
	date: string
	weekday: string
	today: boolean
	table: boolean
	inner: boolean
	/** 当天有没有导入的原文 */
	imported?: boolean
	segments: number
	/** 当天的记忆段文件（已排除标了「不想提起」的；旧数据没有这个字段时界面按编号回退） */
	segmentFiles?: string[]
	shared: boolean
	private: boolean
}

export interface MonthView {
	month: string
	days: DayEntry[]
}

export interface FileContent {
	rel: string
	bytes: number
	mtime: string
	content: string
	truncated: boolean
	privateDiary: boolean
	constitution: boolean
	/** 人格文件：默认不显示，声明窗口内才给正文 */
	persona?: boolean
}

export interface DeclareResult {
	ok: boolean
	rel: string
	kind: 'private-diary' | 'constitution' | 'persona' | 'treasure' | 'home' | 'schedule'
	/** 百宝箱 / 住处：声明之后还要主会话同意（agree_open）才放行 */
	needConsent?: boolean
	declaredAt: string
	expiresAt: string
	windowMs: number
	delivered: string
	sessionId?: string
}

export interface KeyringEntry {
	keyword: string
	tier: Tier
	label: string
	note: string
	hits: number
	lastHitAt: string | null
	registeredAt: string | null
	updatedAt: string | null
}

export interface Candidate {
	keyword: string
	count: number
	dates: string[]
}

/** 管理员在界面申请的改档：档位由主会话决定，申请要放行才落地。 */
export interface TierRequest {
	keyword: string
	from: Tier | null
	fromLabel: string | null
	to: Tier
	toLabel: string
	reason: string
	requestedAt: string
	expiresAt: string
	remainingMs: number
}

export interface TierChangeRequestResult {
	ok: boolean
	keyword: string
	from: Tier
	to: Tier
	requestedAt: string
	expiresAt: string
	windowMs: number
	delivered: string
	queued: boolean
	sessionId?: string
}

export interface KeyringView {
	entries: KeyringEntry[]
	counts: Record<Tier, number>
	suggestions: string[]
	candidates: Candidate[]
	candidatesGeneratedAt: string | null
	requests: TierRequest[]
}

export interface RecallSegment {
	id?: string
	date?: string
	path?: string
	keywords?: string[]
	summary?: string
	/** 这次检索的匹配度，只用于排序；不是给智能体打分 */
	match?: number
	content?: string
	truncated?: boolean
}

export interface RecallResult {
	query: string
	depth: RecallDepth
	matchedKeywords: { keyword: string; tier: Tier }[]
	dates: string[]
	segments: RecallSegment[]
	originals: { date: string; path: string; innerPath?: string; excerpt: string; truncated: boolean }[]
	notes: string[]
}

export interface AuditItem {
	id?: string
	time: string
	kind: string
	summary?: string
	mode?: string
	sessionId?: string
	path?: string
	tool?: string
	via?: string
	detail?: string
}

export interface NoticesView {
	items: AuditItem[]
	pending: AuditItem[]
	groups: Record<string, string[]>
}

export interface AuditView {
	items: AuditItem[]
	groups: Record<string, string[]>
}

export interface RofmReport {
	runId: string
	trigger: string
	dryRun: boolean
	startedAt: string | null
	finishedAt: string | null
	window: { start: string; end: string } | null
	source: string | null
	dates: string[]
	backups: number
	segments: number
	originals: number
	candidates: number
	errors: number
	notes: string[]
	/** 本次运行结束时的自检结论；旧报告没有这个字段 */
	selfCheckOk?: boolean | null
	selfCheckErrors?: number
	selfCheckWarnings?: number
}

export interface RofmSelfCheckIssue {
	level: 'error' | 'warning'
	check: string
	message: string
}

export interface RofmSelfCheckCheck {
	id: string
	title: string
	ok: boolean
	warningCount?: number
	detail?: string
}

export interface RofmSelfCheckStats {
	segments: number
	originals: number
	archiveDates: number
	stateDates: number
	reports: number
	atticFiles: number
}

export interface RofmPendingCheck {
	checked: boolean
	events: number
	sessions: number
	dates: string[]
	skipped: string | null
	errors: number
	notes: string[]
}

export interface RofmSelfCheckResult {
	ok: boolean
	checkedAt: string
	errorCount: number
	warningCount: number
	checks: RofmSelfCheckCheck[]
	issues: RofmSelfCheckIssue[]
	stats?: RofmSelfCheckStats | null
	pending?: RofmPendingCheck | null
}

export interface RofmRunReport {
	runId: string
	trigger: string
	dryRun: boolean
	startedAt?: string
	finishedAt?: string | null
	window?: { start: string; end: string } | null
	source?: string | null
	dates: { date: string; events: number; sessions: string[]; wouldWrite?: string[]; table?: string; inner?: string }[]
	backups?: { sessionId: string; events: number; file: string }[]
	index?: { segments: number; originals: number }
	candidates?: number
	errors: { stage?: string; error: string }[]
	notes: string[]
	skipped?: string
	selfCheck?: {
		ok: boolean
		checkedAt?: string
		errorCount: number
		warningCount: number
		checks?: RofmSelfCheckCheck[]
		issues?: RofmSelfCheckIssue[]
		stats?: RofmSelfCheckStats | null
	} | null
}

/** 上下文压缩的设置：阈值、保留轮数、压缩后发给主会话的那句话。 */
export interface CompactionSettings {
	enabled: boolean
	/** 0 = 用宿主报告的窗口，宿主没报就按 fallbackContextWindow */
	contextWindow: number
	fallbackContextWindow: number
	/** 0.65 = 65% */
	thresholdRatio: number
	keepRounds: number
	notice: string
	archiveBeforeCompact: boolean
	wake: boolean
	cooldownMs: number
}

export interface ConfigView {
	root: string
	/** 根目录来源：显式配置 / 设置页选择 / 默认 */
	rootSource?: 'explicit' | 'pointer' | 'default'
	timeZone: string
	/** 当前生效的日终归档时间（界面改过就是改过的） */
	dailyAt: string
	/** 挂载配置里的原值 */
	dailyAtDefault: string
	/** 日终时间有没有被界面改过 */
	dailyAtOverridden: boolean
	/** 当前生效的两个称呼（智能体 / 管理员） */
	terms: Terms
	dayStartHour: number
	backupSinceHour: number
	maxCatchUpDays: number
	catchUpOnStart: boolean
	dedupWindowMs: number
	aiTouchWindowMs: number
	/** 睡前缓冲：睡觉前多少分钟先递一句准备提醒（2–5 分钟） */
	sleepLeadMinutes: number
	watchIntervalMs: number
	mainSessionId: string
	adminOpenPrefix: string
	weeklyReview: {
		enabled: boolean
		weekday: number
		time: string
		overridden: boolean
		default: { enabled: boolean; weekday: number; time: string }
		nextRunAt: string | null
	}
	/** 上下文压缩：当前生效的设置（界面改过就是改过的） */
	compaction: CompactionSettings
	/** 哪些压缩设置被界面改过；其余仍取挂载配置 */
	compactionOverridden: string[]
	features: Record<string, boolean>
	sealed: boolean
	compat: HostCompatView | null
	engines: { dsh: string }
	ui: { enabled: boolean; host: string; port: number }
}

/** 一张顶层桌；主桌（明确锁定的前台桌）只能在同一屋的顶层根会话之间切换。 */
export interface FrontDeskDesk {
	sessionId: string
	title: string
	shortId: string
	live: boolean
	createdAt: string | null
	lastActiveAt: string | null
	snippet: string | null
}

export interface FrontDeskCurrent extends FrontDeskDesk {
	source: 'front-desk' | 'config' | 'auto'
	since: string | null
	by: Record<string, unknown> | null
	reason: string | null
	requestId: string | null
}

export interface FrontDeskCandidate extends FrontDeskDesk {
	isCurrent: boolean
}

export interface FrontDeskPending {
	id: string
	old: FrontDeskDesk
	target: FrontDeskDesk
	reason: string
	texts: { ask: string; old: string; new: string }
	createdAt: string | null
	expiresAt: string | null
}

export interface FrontDeskHistoryItem {
	at: string
	event: string
	requestId: string | null
	by: string
	bySessionId: string | null
	from: { sessionId: string; title: string } | null
	to: { sessionId: string; title: string } | null
	reason: string | null
	summary: string
	/** true = 这次是智能体自己新开了一张顶层桌再搬过去。 */
	createdNewDesk?: boolean
}

export interface FrontDeskTemplates {
	askText: string
	oldText: string
	newText: string
	agentOldText: string
	agentNewText: string
}

export interface FrontDeskView {
	current: FrontDeskCurrent | null
	pending: FrontDeskPending | null
	notes: string[]
	history: FrontDeskHistoryItem[]
	candidates: FrontDeskCandidate[]
	candidatesTruncated: boolean
	pendingNotices: { id: string; sessionId: string; role: string; kind: string; summary: string; createdAt: string | null }[]
	/** 今日智能体自行发起换桌的额度（只算 move_front_desk；管理员征询 / 急救改派不计）。 */
	agentMoves: { day: string; used: number; limit: number; remaining: number }
	templates: FrontDeskTemplates
	templateDefaults: FrontDeskTemplates
	templatesOverridden: string[]
	configMainSessionId: string | null
	pointerMissing: boolean
	updatedAt: string | null
	/** 主桌是否已明确锁定；true 仅当 current.source === 'front-desk'（权威字段，不要只看 source）。 */
	mainLocked: boolean
}

/** 人格文件里的一次导入（只给元信息，不含正文；即使折叠着也列出，方便按 id 撤销）。 */
export interface PersonaImportInfo {
	id: string
	fileName: string
	/** 导入时间（YYYY-MM-DD HH:mm） */
	at: string
	bytes: number
}

/** 人格模块的一份文件。 */
export interface PersonaFile {
	kind: 'identity' | 'habits' | 'impression'
	title: string
	rel: string
	/** 默认不显示：没有生效中的声明时宿主不给正文 */
	content: string
	bytes?: number
	updatedAt?: string | null
	exists?: boolean
	/** 声明窗口内才为 true */
	declared?: boolean
	/** 没有生效中的声明时为 true */
	hidden?: boolean
	/** 这份文件里的导入块元信息（默认折叠时也给，撤销用） */
	imports?: PersonaImportInfo[]
	/** 三份都由主会话写；界面不能编辑，只能导入 */
	editable: boolean
}

export interface PersonaView {
	files: PersonaFile[]
	/** 人对你的印象卡：管理员写、主会话只读；单框，内容是「管理员对智能体的看法」。 */
	humanImpression: HumanImpressionView
}

export interface HumanImpressionView {
	kind: 'theirImpression'
	title: string
	rel: string
	exists: boolean
	bytes: number
	updatedAt: string | null
	content: string
	/** 管理员对智能体的看法（正文，只有这一个框） */
	view: string
	editable: boolean
	readOnlyForAgent: boolean
	/** 管理员同意主会话读这张卡的窗口结束时间 */
	readAllowedUntil?: string | null
	/** 此刻主会话有没有读到这张卡的同意窗口 */
	readAllowedNow?: boolean
}

export interface AllowHumanImpressionReadResult {
	ok: boolean
	expiresAt: string
	windowMs: number
	notified: string
	sessionId?: string
}

export interface MemoryRestItem {
	id: string
	date: string | null
	path: string
	summary: string
	content: string
	restingAt: string | null
}

export interface AtticCounts {
	segments: number
	originalDays: number
	tables: number
	inners: number
	files: number
	bytes: number
}

export interface AtticStoredSegment {
	id: string
	date: string
	seq: number
	fileName: string
	rel: string
	bytes: number
}

export interface AtticStoredFile {
	kind: 'table' | 'inner'
	fileName: string
	rel: string
	bytes: number
}

export interface AtticStoredOriginal {
	date: string
	files: AtticStoredFile[]
}

export interface AtticSegmentCandidate extends AtticStoredSegment {
	keywords: string[]
	lastUsedAt: string | null
	ageDays: number
}

export interface AtticOriginalCandidate {
	date: string
	ageDays: number
	files: AtticStoredFile[]
}

export interface AtticEntrySegment {
	kind: 'segment'
	id: string
	date: string
	seq: number
	fileName: string
	from: string
	to: string
	bytes: number
	ageDays: number
	lastUsedAt: string | null
}

export interface AtticEntryOriginal {
	kind: 'original'
	date: string
	ageDays: number
	files: { kind: 'table' | 'inner'; fileName: string; from: string; to: string; bytes: number }[]
}

export type AtticEntryItem = AtticEntrySegment | AtticEntryOriginal

/** 阁楼册子上的一条：什么时候、把多久之前的多少东西搬了进来。 */
export interface AtticEntry {
	id: string
	at: string
	timeZone: string
	memoryDays: number
	originalDays: number
	originalCutoff: string
	counts: AtticCounts
	items: AtticEntryItem[]
}

export interface AtticView {
	dir: string
	counts: AtticCounts
	stored: { segments: AtticStoredSegment[]; originals: AtticStoredOriginal[]; counts: AtticCounts }
	/** 册子记录（最新在前） */
	book: AtticEntry[]
	totalMoved: AtticCounts
	defaults: { memoryDays: number; originalDays: number }
	candidates: {
		memoryDays: number
		originalDays: number
		originalCutoff: string
		segments: AtticSegmentCandidate[]
		originals: AtticOriginalCandidate[]
		totals: AtticCounts
	}
	usageTracked: number
}

export interface AtticSweepResult {
	moved: boolean
	entry: AtticEntry | null
	skipped: { kind: string; date?: string; id?: string; file?: string; reason: string }[]
}

export interface AtticRestoreResult {
	restored: boolean
	entry: AtticEntry | null
	files: number
	bytes: number
	remainingEntries: number
}

export interface AtticReadResult {
	rel: string
	bytes: number
	mtime: string
	content: string
	truncated: boolean
}

export interface MemoryRestView {
	count: number
	/** 主会话同意窗口内才为 true，此时 items 才有内容 */
	unlocked: boolean
	/** 管理员最近有没有请求过翻开 */
	requested: boolean
	requestedAt: string | null
	requestExpiresAt: string | null
	expiresAt: string | null
	windowMs: number | null
	items: MemoryRestItem[]
	/** 主会话说过「今天先不想翻」时，当天不再递同一请求 */
	declinedToday: boolean
	declinedAt: string | null
	declinedReason: string | null
}

export interface MemoryRestRequestResult {
	ok: boolean
	count: number
	requested: boolean
	expiresAt: string
	windowMs: number
	delivered: string
	sessionId?: string
}

export interface HumanImpressionUpdateResult {
	ok: boolean
	rel: string
	content: string
	view: string
	notified: string
}

/** 醒来页最近一次注入的审计线索。 */
export interface ReturningPreviewLastInjected {
	at: string | null
	sessionId: string | null
	chars: number | null
	day: string | null
}

/** 醒来页预览：主桌明天 / 今天醒来会收到的那一页纯清单（按此刻记录现算）。 */
export interface ReturningPreview {
	/** features.returningPage 开关 */
	enabled: boolean
	/** 是否已明确锁定主桌（未锁定主桌时醒来页不投给任何人） */
	mainLocked: boolean
	mainTitle: string
	/** 按宿主时区算的今天（YYYY-MM-DD） */
	day: string
	text: string
	chars: number
	/** 今天是否已经投过（运行/returning.json 的 lastDay） */
	deliveredToday: boolean
	deliveredOn: string | null
	deliveredAt: string | null
	/** 挂靠的「醒来」地基条 */
	wakeEntryId: string | null
	/** 今天生效的醒来时刻（有晚起约定时是约定的时刻） */
	wakeTime: string | null
	/** 昨晚说好今天晚点起时的时刻（HH:mm）；没有就是 null */
	wakeOverride: string | null
	/** 还缺哪些地基条目（wake / sleep / meal） */
	missing: string[]
	/** 地基还有什么要调的（重叠 / 睡眠不足 5 小时 / 睡觉时段里有自由条目） */
	issues: string[]
	foundationComplete: boolean
	/** 今天的作息有没有单独排过；false = 先照底表 */
	schedulePlanned?: boolean
	scheduleSource?: 'today' | 'base'
	/** 还没被带到醒来页的休息时留言（原型；原话只在管理员侧显示） */
	restLetters?: RestLetter[]
	lastInjected: ReturningPreviewLastInjected | null
}

/** 管理员在智能体休息时留的一句话（原型）。 */
export interface RestLetter {
	id: string
	text: string
	createdAt: string
	/** 本地 HH:mm */
	time: string
	delivered: boolean
	deliveredAt?: string | null
}

/** 当前休息段 + 留给醒来的话（原型）；给 DSH 输入框 dock 用。 */
export interface RestState {
	/** 现在是不是醒睡接力里的休息段 */
	resting: boolean
	/** 明确锁定的当前主桌 sessionId；未锁定时 null */
	mainSessionId: string | null
	since: { date: string; time: string } | null
	until: { date: string; time: string } | null
	/** 「23:30–08:00」/「从 23:30 起」 */
	window: string
	now: string
	/** 还没被带到醒来页的留言 */
	letters: RestLetter[]
	deliveredCount: number
	limits: { maxChars: number; maxItems: number }
}

/** 中枢槽位上登记的器官模块（不含回调函数）。 */
export interface HubModuleView {
	slot: string
	id: string
	name: string
	version: string
	capabilities: string[]
	registeredAt: string
	hasOnEvent: boolean
	hasWakeContent: boolean
}

/** 中枢的一个器官槽位与作息通道状态。 */
export interface HubSlotView {
	slot: string
	order: number
	title: string
	summary: string
	reserved: boolean
	generic?: boolean
	overlaps: string[]
	/** 作息 / 节律信息是否仍向该槽位传递；旧字段 eventEnabled 同义。 */
	scheduleEnabled?: boolean
	eventEnabled: boolean
	schedulePaused?: boolean
	deliveryState?: 'empty' | 'active' | 'schedule-off' | 'schedule-paused'
	filled: boolean
	available: boolean
	blockedBy: string | null
	module: HubModuleView | null
}

/** 器官真实接入或断开的持久记录；不含器官业务内容。 */
export interface HubConnectionEvent {
	version?: number
	at: string
	kind: 'connected' | 'disconnected'
	slot?: string | null
	moduleId?: string | null
	name?: string | null
	moduleVersion?: string | null
	reason?: string
}

/** 中枢设置页需要的管理视图。 */
export interface HubAdminView {
	available: boolean
	reason?: string
	package?: string
	version?: string
	title?: string
	service?: string
	namespace?: string
	protocol?: number
	slots?: HubSlotView[]
	scheduleOffSlots?: string[]
	disabledSlots?: string[]
	connections?: HubConnectionEvent[]
	lifecycleFile?: string
	management?: {
		scheduleToggle?: boolean
		/** @deprecated 0.9.2 前字段名，等同 scheduleToggle。 */
		slotToggle?: boolean
		rhythmRefresh: boolean
		lifecycleLimit?: number
		scheduleGate?: boolean
		dailyCloseSignal?: string
		/** @deprecated 0.9.2 前字段名；0.9.3 起改为 dailyCloseSignal。 */
		dailyArchiveHook?: boolean
		scheduleBoundaryEvents?: string[]
		scheduleEvents?: string[]
		organEvents?: string[]
		note: string
	}
	state?: {
		resting?: boolean
		phase?: string
		day?: string
		time?: string
		timeZone?: string
		window?: string
		relayActive?: boolean
		mainDesk?: { sessionId: string | null; locked: boolean; title?: string | null; source: string }
		next?: { kind?: string; date?: string; time?: string; source?: string } | null
	}
}

export type PersonaKind = 'identity' | 'habits' | 'impression'

export interface PersonaImportResult {
	kind: PersonaKind
	title: string
	path: string
	bytes: number
	appended: boolean
	/** 导入块 id（形如 pi-…），撤销时用 */
	id?: string
	/** 导入是管理员侧修改，会通知主会话；queued 表示主会话不在线，通知已排队 */
	notified?: string
	queued?: boolean
}

export interface PersonaRevertResult {
	kind: PersonaKind
	title: string
	path: string
	id: string
	bytes: number
	remaining: number
	notified?: string
	queued?: boolean
}

export type ImportLayer = 'layer1' | 'layer2' | 'layer3' | 'layer4'

export interface ImportResult {
	layer: ImportLayer
	date: string
	path: string
	/** 一层导入成表层还是里层；其余层没有 */
	target?: 'table' | 'inner'
	bytes: number
	appended: boolean
	/** 四层是管理员侧修改，会通知主会话 */
	notified?: string
}

export interface SharedDiaryWriteResult {
	date: string
	path: string
	/** 管理员只能写自己的部分；「## 智能体」是主会话写的 */
	section: '管理员'
	mode: string
}

export type SpaceId = 'treasure' | 'home' | 'blackbox'

/** 私人空间里的一个文件（列表项）。 */
export interface SpaceItem {
	name: string
	rel: string
	bytes: number
	mtime: string
	kind: 'image' | 'file'
}

/** 一个私人空间的状态：黑盒永远锁着；百宝箱 / 住处要声明 + 主会话同意才放行。 */
export interface SpaceSummary {
	id: SpaceId
	title: string
	hint: string
	locked: boolean
	/** 黑盒：管理员永远没有权限打开 */
	lockedForever?: boolean
	unlocked: boolean
	/** 管理员侧已声明进入 */
	declared: boolean
	/** 主会话已同意（agree_open） */
	agreed: boolean
	/** 还没放行时的说明 */
	gate?: string
	note?: string
	/** 放行后才给文件列表 */
	items?: SpaceItem[]
	/** 住处的名字（自己取的名字） */
	homeName?: string
}

export interface SpacesView {
	homeName: string
	spaces: SpaceSummary[]
}

export interface SpaceListResult {
	space: SpaceId
	title: string
	items: SpaceItem[]
	homeName?: string
}

export interface SpaceReadResult {
	space: SpaceId
	title: string
	rel: string
	bytes: number
	mtime: string
	kind: 'image' | 'file'
	binary: boolean
	content?: string
	truncated?: boolean
	/** 图片预览（data URL）；放行后读图片才有 */
	dataUrl?: string
	mime?: string
	tooLarge?: boolean
}

/** 公共区域的一间房：门牌名就是文件夹名；最多三间，不写记事簿、不进档案楼。 */
export interface PublicRoom {
	name: string
	description: string
	deleteRequest: { by: 'admin' | 'agent'; reason?: string } | null
	items: SpaceItem[]
}

export interface PublicAreaView {
	rooms: PublicRoom[]
	limit: number
	nameMax: number
	descriptionMax: number
	fileBytesMax: number
}

export interface PublicFileReadResult {
	room: string
	rel: string
	bytes: number
	mtime: string
	kind: 'image' | 'file'
	binary: boolean
	content?: string
	truncated?: boolean
	dataUrl?: string
	mime?: string
	tooLarge?: boolean
}

/** 两个称呼：管理员 → 智能体（agent，管理员可改）与 智能体 → 管理员（admin，主会话写在「我这个人」里）。 */
export interface Terms {
	/** 智能体的称呼（原文里的「AI」也一起换）：管理员可改 */
	agent: string
	/** 管理员的称呼：归主会话写在「我这个人」的 ## 称呼 里，管理员只读 */
	admin: string
}

export interface TermsView {
	terms: Terms
	/** 哪些称呼被改过（只看 agent） */
	overridden: string[]
	defaults: Terms
	/** 称呼的归属：agent 归 admin 改，admin 归 agent 写 */
	owners: { agent: 'admin'; admin: 'agent' }
	agentTermSource: string
	adminTermSource: string
	agentTermEditable: boolean
	adminTermEditable: boolean
}

/** 作息表里的一条：时间 + 事件 + 管理员是否可见 + 是不是地基条目。 */
export interface ScheduleEntry {
	id: string
	/** HH:mm */
	time: string
	/** 管理员不可见且没放行时为空串 */
	event: string
	adminVisible: boolean
	/** 地基条目（醒来 / 睡觉 / 吃饭）：不可删、文字固定、只能改时间 */
	foundation: boolean
	/** wake / sleep / meal；自由条目为 null */
	slot: 'wake' | 'sleep' | 'meal' | null
	/** 自由条目的可选时长（分钟）；只作参考，不催结束、不强制 */
	durationMinutes: number | null
	/** 1.6.1：这一项是不是「照旧」沿用底表（true=照旧，false=今天自己的条目） */
	inherited?: boolean
	/** 现在能不能看到正文 */
	visible: boolean
	locked: boolean
	/** 管理员已声明打开这一条 */
	declared: boolean
	/** 主会话已同意（agree_schedule） */
	agreed: boolean
	createdAt: string | null
	/** 今天是否已经提醒过 */
	notifiedOn: string | null
}

export interface ScheduleFoundation {
	complete: boolean
	missing: string[]
	missingLabels: string[]
	/** 地基时间窗的问题（为空表示都合规） */
	issues: string[]
	/** 睡觉到醒来的分钟数（缺醒来或睡觉时为 null） */
	sleepMinutes: number | null
	wake: { id: string; time: string } | null
	sleep: { id: string; time: string } | null
	meals: { id: string; time: string }[]
	/** 一次性的明日醒来约定（只改一天） */
	tomorrowWake: { day: string; time: string } | null
}

/** 醒睡接力的一个节点：醒来或睡去。 */
export interface ScheduleRelayEvent {
	id: string
	kind: 'wake' | 'sleep'
	date: string
	time: string
	event?: string
	notifiedOn?: string | null
}

/** 日历里的一格：醒睡节点、饭菜、自由条目；旧表参考时间另放。 */
export interface ScheduleCalendarItem {
	id: string
	time: string
	kind: 'wake' | 'sleep' | 'meal' | 'free'
	event: string
	source: 'relay' | 'table'
	firstWake?: boolean
	adminVisible?: boolean
	foundation?: boolean
	slot?: 'wake' | 'sleep' | 'meal' | null
	durationMinutes?: number | null
	inherited?: boolean
	createdAt?: string | null
	notifiedOn?: string | null
	visible?: boolean
	locked?: boolean
	declared?: boolean
	agreed?: boolean
}

export interface ScheduleCalendarRest {
	sleep: { id: string; date: string; time: string } | null
	wake: { id: string; date: string; time: string }
	minutes: number | null
	enough: boolean | null
}

export interface ScheduleCalendarDay {
	date: string
	firstWakeId: string | null
	rest: ScheduleCalendarRest | null
	reference: {
		wake: { id: string; time: string } | null
		sleep: { id: string; time: string } | null
	}
	items: ScheduleCalendarItem[]
}

export interface ScheduleCalendar {
	from: string
	to: string
	today: string
	retentionDays: number
	days: ScheduleCalendarDay[]
}

export interface ScheduleView {
	/** 这张表是哪一天的（YYYY-MM-DD） */
	day: string
	/** today = 今天单独排过；base = 今天还没排，照底表走 */
	source: 'today' | 'base'
	/** 今天是否已经排过（有今天的草稿） */
	planned: boolean
	plannedAt: string | null
	/** 长期底表里有多少条 */
	baseCount: number
	/** 1.6.1：醒来 / 睡觉 / 吃饭三类地基今天是不是照旧 */
	inherit: { wake: boolean; sleep: boolean; meals: boolean }
	entries: ScheduleEntry[]
	foundation: ScheduleFoundation
	/** 0.2.0：醒睡接力（旧表参考之外的实际醒来 / 睡去） */
	relay?: {
		active: boolean
		firstWake: ScheduleRelayEvent | null
		rest: ScheduleCalendarRest | null
	}
	/** 0.2.0：只读作息日历（最近 31 天） */
	calendar?: ScheduleCalendar
}

export interface TermsUpdateResult {
	terms: Terms
	overridden: string[]
	/** 这次改了哪几项 */
	changed: string[]
	notified: string
}

export interface DailyAtResult {
	/** 生效的日终时间 */
	dailyAt: string
	overridden: boolean
	/** 挂载配置里的原值 */
	default: string
	/** 下一次日终运行的时刻 */
	nextRunAt: string
}

export interface WeeklyReviewResult {
	enabled: boolean
	/** 0 = 周日，1 = 周一 … 6 = 周六 */
	weekday: number
	time: string
	overridden: boolean
	default: { enabled: boolean; weekday: number; time: string }
	nextRunAt: string | null
}

export type PackageKind = 'checkout' | 'move'

/** 退房时「审计/」「备份/」逐项可选：leave 留旧屋（默认）/ take 进包 / destroy 确认交付后删旧屋那份。 */
export type ArchiveChoice = 'leave' | 'take' | 'destroy'

export interface CheckoutSelection {
	audit: ArchiveChoice
	backups: ArchiveChoice
}

export interface CheckoutRequestView {
	id: string
	by: 'admin' | 'ai'
	reason: string
	createdAt: string
	expiresAt: string
	adminAgreed: boolean
	aiAgreed: boolean
	/** 逐项选择：发起方给默认值，审批方同意时可覆盖 */
	selection?: CheckoutSelection
	status: 'pending' | 'approved' | 'packaged' | 'delivered' | 'denied' | 'cancelled' | 'expired'
	package: {
		fileName: string
		bytes: number
		sha256: string
		createdAt: string
		file?: string
		verifiedAt?: string | null
		entryCount?: number
		fileCount?: number
		selection?: CheckoutSelection
		archive?: string | null
		backups?: { runCount: number; fileCount: number; rawBytes: number; bytes: number; sha256: string } | null
		prunedCount?: number
	} | null
	/** packaged → delivered：确认交付后才永久封存旧屋、销钥匙、删 destroy 项 */
	delivered?: boolean
	deliveredAt?: string | null
	deliveredBy?: string | null
	canConfirmDelivery?: boolean
}

export interface MovingHome {
	pristine: boolean
	segments: number
	originals: number
	shared: number
	private: number
	keyring: number
	persona: number
	/** 百宝箱 / 住处 / 黑盒三间私人空间里的文件总数（1.2.2 起计入「空家」判断） */
	spaces: number
	/** 公共区域里的文件与门牌总数（1.4.0 起计入「空家」判断；不登记、不进档案楼） */
	publicArea?: number
}

export interface MovePackageInfo {
	fileName: string
	bytes: number
	sha256: string
	createdAt: string
	counts?: Record<string, number>
	homeName?: string
	file?: string
}

export interface HomeSeal {
	sealed: boolean
	at: string | null
	note: string
	sealedBy?: string | null
	/** 退房确认交付后的永久封存（不可逆）：unseal 会被拒绝 */
	retired?: boolean
	irreversible?: boolean
	retiredAt?: string | null
	retiredBy?: string | null
	retiredReason?: string
	checkoutId?: string | null
}

/** 备份份数统计（份数 = rofm 完成的 run 目录）；超出保留份数时界面只标红提示。 */
export interface BackupStats {
	limit: number
	unlimited: boolean
	defaultKeep?: number
	totalRuns: number
	keptRuns: number
	excessRuns: number
	totalFiles: number
	totalBytes: number
	keptFiles: number
	keptBytes: number
	excessFiles: number
	excessBytes: number
	overLimit: boolean
	latestRunId?: string | null
	oldestRunId?: string | null
}

export interface MovingRofm {
	/** 上次 rofm 成功归档的时间（运行/state.json 的 lastRunAt）；从未归档为 null */
	lastRunAt: string | null
	running: boolean
	sealed: boolean
}

/** 整屋快照导出（含黑盒）时要主会话同意：一条申请的界面形状。 */
export interface MoveExportRequestView {
	id: string
	reason: string
	createdAt: string
	expiresAt: string
	aiAgreed: boolean
	aiAgreedAt?: string | null
	aiReason: string
	status: 'pending' | 'approved' | 'packaged' | 'denied' | 'cancelled' | 'expired'
	blackboxFiles: number
	package: { fileName: string; file: string; bytes: number; sha256: string; createdAt: string } | null
}

export interface MoveExportView {
	request: MoveExportRequestView | null
	windowMs: number
	blackbox: { files: number; bytes: number }
}

export interface MoveExportConsentResult {
	needsConsent: true
	request: MoveExportRequestView
	windowMs: number
	existing?: boolean
	blackbox: { files: number; bytes: number }
}

export interface MoveExportDirectResult {
	needsConsent: false
	request: null
	fileName: string
	bytes: number
	sha256: string
	createdAt: string
	counts?: Record<string, number>
	homeName?: string
	/** 包内携带的最新备份归档摘要（没有备份时为 null） */
	backups?: { runCount: number; fileCount: number; rawBytes: number; bytes: number; sha256: string; archive?: string } | null
	/** 打包成功后裁剪掉的旧备份份数 */
	backupsPruned?: number
}

export type MoveExportResult = MoveExportConsentResult | MoveExportDirectResult

export interface MovingView {
	home: MovingHome
	checkout: { request: CheckoutRequestView | null; windowMs: number }
	moveExport: MoveExportView
	move: MovePackageInfo | null
	rofm: MovingRofm
	seal: HomeSeal
	/** 备份统计：份数、超出几份、占用字节；> 保留份数时标红提示 */
	backups: BackupStats
	/** 退房可选档案的占用与份数（申请时展示） */
	archiveUsage: {
		audit: { bytes: number; files: number }
		backups: {
			keep: number
			totalRuns: number
			keptRuns: number
			excessRuns: number
			totalBytes: number
			keptBytes: number
			excessBytes: number
			totalFiles: number
			overLimit: boolean
		}
	}
	limits: { downloadBase64: number }
}

export interface CheckoutConfirmResult {
	request: CheckoutRequestView | null
	seal: HomeSeal
	changed: boolean
	alreadyDelivered?: boolean
	destroyed?: { audit: boolean; backups: boolean }
	destroyErrors?: { item: string; error: string }[]
	hookErrors?: { hook: string; error: string }[]
}

/** 0 级宪法：共同起草 + 双方各自签署才生效。 */
export interface ConstitutionSign {
	at: string
	reason: string
}

export interface ConstitutionDraftView {
	text: string
	hash: string
	by: 'admin' | 'agent'
	at: string
	reason: string
	adminSigned: boolean
	agentSigned: boolean
	adminSign: ConstitutionSign | null
	agentSign: ConstitutionSign | null
	waitingFor: 'admin' | 'agent' | 'both'
}

export interface ConstitutionHistoryItem {
	name: string
	version: number | null
	rel: string
}

export interface ConstitutionView {
	rel: string
	mirrorRel?: string
	draftRel?: string
	global?: boolean
	content: string
	rules: string[]
	mirrorInSync: boolean
	active: boolean
	activeVersion: number
	activeAt: string | null
	version: { version: number; agreedOn: string } | null
	draft: ConstitutionDraftView | null
	suggestions: string[]
	history: ConstitutionHistoryItem[]
}

export interface PackageSummary {
	fileName: string
	kind: PackageKind
	createdAt: string
	homeName: string
	counts: Record<string, number>
	files: number
	bytes: number
	hasConsent: boolean
	/** 1.2.2 起的包会把三间私人空间也带上；旧包没有这个标记 */
	includesPrivateSpaces: boolean
	/** 1.4.0 起的包会把公共区域也带上；旧包没有这个标记 */
	includesPublicArea?: boolean
	/** 0.3.0 起退房包只带「人」；旧包（无 checkoutPolicy）按旧边界展示 */
	legacyCheckout?: boolean
	checkoutPolicy?: number | null
	selection?: CheckoutSelection | null
	includesAudit?: boolean
	includesBackups?: boolean
	archive?: { archive: string; bytes: number; sha256: string; runCount: number; fileCount: number; rawBytes: number } | null
}

export interface CheckinResult {
	kind: PackageKind
	imported: number
	bytes: number
	backup: { file: string; bytes: number; sha256: string } | null
	before: MovingHome
	after: MovingHome
	homeName: string
	createdAt: string
	/** 入住到了另一个根目录：该目录（重启 DSH 后生效） */
	rootChangedTo?: string
	requiresRestart?: boolean
	/** 包里的备份归档在入住时被校验并还原到 备份/<runId>/ */
	restoredBackups?: { runCount: number; fileCount: number; rawBytes: number; runs: string[] } | null
	legacyCheckout?: boolean
	backupArchive?: string | null
}

export interface RootChangeResult {
	root: string
	previousRoot: string
	migrated: boolean
	requiresRestart: boolean
}

/** 界面与宿主之间的全部方法。 */
export interface CleanupItem {
	rel: string
	name: string
	bytes: number
	category: 'rofm-report' | 'compaction-report' | 'move-package' | 'checkout-package' | 'tmp' | 'stale-lock'
	label: string
	reason: string
	kind: 'file' | 'dir'
	mtime: string
}

export interface CleanupPreview {
	ok: boolean
	dryRun: true
	mode: 'manual' | 'auto'
	generatedAt: string
	items: CleanupItem[]
	/** 本次预览实际返回的明细条数；总数仍以 summary.count 为准。 */
	displayCount?: number
	/** 明细是否因数量过多而截断；执行清理不受影响。 */
	truncated?: boolean
	itemLimit?: number
	summary: {
		count: number
		bytes: number
		byCategory: Record<string, { count: number; bytes: number; label: string }>
		reports: Record<string, { deleted: number; kept: number }>
	}
}

export interface CleanupResult {
	ok: boolean
	dryRun: false
	mode: 'manual' | 'auto'
	trigger: string
	completedAt: string
	removed: { rel: string; bytes: number; category: string; label: string }[]
	removedCount: number
	freedBytes: number
	byCategory: Record<string, { count: number; bytes: number; label: string }>
	failed: { rel: string; error: string }[]
}

export interface UiService {
	meta(): Promise<MetaInfo>
	overview(): Promise<Overview>
	dates(params?: { month?: string }): Promise<MonthView>
	read(params: { rel: string; maxChars?: number }): Promise<FileContent>
	declareOpen(params: { rel: string; note?: string }): Promise<DeclareResult>
	keyring(): Promise<KeyringView>
	/** 申请改档：只登记声明 + 通知主会话，档位要主会话放行（agree_tier_change）才变。 */
	requestTierChange(params: { keyword: string; tier: Tier; reason?: string }): Promise<TierChangeRequestResult>
	/** 撤回还没放行的申请。 */
	cancelTierRequest(params: { keyword: string }): Promise<{ ok: boolean; keyword: string }>
	promoteCandidate(params: { keyword: string }): Promise<{ entry: KeyringEntry; created: boolean; counts: Record<Tier, number> }>
	recall(params: { query: string; depth?: RecallDepth; limit?: number; maxChars?: number }): Promise<RecallResult>
	notices(params?: { since?: string; limit?: number }): Promise<NoticesView>
	audit(params?: { kinds?: string[]; since?: string; limit?: number }): Promise<AuditView>
	rofmReports(params?: { limit?: number }): Promise<{ reports: RofmReport[] }>
	rofmRun(params?: { date?: string; dryRun?: boolean }): Promise<RofmRunReport>
	/** rofm 自检（只读）：对账表 / 里 / 索引 / 状态 / 报告 / 阁楼，并默认用 dryRun 看有没有待归档的新对话 */
	rofmSelfCheck(params?: { pending?: boolean }): Promise<RofmSelfCheckResult>
	/** 运行状态清理：dryRun=true 预览，false 执行（封存时执行被拒绝） */
	runCleanup(params?: { dryRun?: boolean }): Promise<CleanupPreview | CleanupResult>
	config(): Promise<ConfigView>
	/** 主桌（明确锁定的前台桌）全景：指针、待同意征询、可选顶层桌、换桌簿、可定文案。 */
	frontDesk(): Promise<FrontDeskView>
	/** 管理员发起换桌征询；只有已锁定主桌时可用，要等当前主桌调用 agree_front_desk 同意后才生效。 */
	requestFrontDesk(params: { sessionId: string; reason?: string; askText?: string; oldText?: string; newText?: string }): Promise<FrontDeskView>
	/** 管理员撤回还没被旧主桌答应的换桌征询。 */
	cancelFrontDeskRequest(params?: { reason?: string }): Promise<FrontDeskView>
	/**
	 * 管理员急救改派 / 锁定主桌：直接指定一张顶层桌为主桌并立即生效（不需要旧主桌同意）。
	 * 必须填原因并传入 confirm=true（界面侧还要 window.confirm 二次确认）；成功后返回最新 view。
	 */
	emergencySetMainDesk(params: { sessionId: string; reason: string; confirm: boolean }): Promise<FrontDeskView>
	/** 保存/恢复换桌默认文案；空串 = 这一项恢复默认，reset=true = 全部恢复。 */
	updateFrontDeskTemplates(params: {
		askText?: string
		oldText?: string
		newText?: string
		agentOldText?: string
		agentNewText?: string
		reset?: boolean
	}): Promise<FrontDeskView>
	/** 0 级宪法 = 全局 AGENTS（rel 是它的路径，global 为 true）；档案楼里那份是镜像 mirrorRel。 */
	constitution(): Promise<ConstitutionView>
	/** 管理员起草（或替换）0 级宪法草案：新草案两边都要重新点头，并通知主会话来签。 */
	saveConstitutionDraft(params: { content: string; reason?: string }): Promise<ConstitutionView>
	/** 管理员签署（approve=false 为不同意，草案作废）当前 0 级宪法草案；两边都签了立即生效。 */
	signConstitution(params: { approve?: boolean; reason?: string }): Promise<ConstitutionView>
	persona(): Promise<PersonaView>
	/** 管理员更新「人对你的印象卡」：重写「管理员对智能体的看法」（只留这一个框） */
	updateHumanImpression(params: { view: string }): Promise<HumanImpressionUpdateResult>
	/** 运行 → 阁楼：存了什么、册子记录、按阈值还能搬什么（只读） */
	attic(params?: { memoryDays?: number; originalDays?: number }): Promise<AtticView>
	/** 整理阁楼：把太久没用的记忆段 / 旧原文搬进去，并在册子上记一条 */
	atticSweep(params?: { memoryDays?: number; originalDays?: number }): Promise<AtticSweepResult>
	/** 从阁楼搬回：按册子里的 entryId 整笔搬回档案楼，删掉那条册子记录并重建索引 */
	atticRestore(params: { entryId: string }): Promise<AtticRestoreResult>
	/** 读阁楼里的一个文件 */
	atticRead(params: { rel: string; maxChars?: number }): Promise<AtticReadResult>
	/** 「不想提起」：默认只给数量；主会话同意窗口内才给折叠的记忆段 */
	memoryRest(): Promise<MemoryRestView>
	/** 管理员请求翻开「不想提起」：递小纸条给主会话，由它决定是否同意 */
	requestMemoryRestOpen(params?: { note?: string }): Promise<MemoryRestRequestResult>
	/** 管理员同意主会话读「人对你的印象卡」（15 分钟窗口） */
	allowHumanImpressionRead(): Promise<AllowHumanImpressionReadResult>
	/** 三个私人空间：百宝箱 / 住处 / 黑盒 */
	spaces(): Promise<SpacesView>
	spaceList(params: { space: SpaceId }): Promise<SpaceListResult>
	spaceRead(params: { space: SpaceId; rel: string }): Promise<SpaceReadResult>
	/** 公共区域：最多三间房，双方都能开 / 改 / 放 / 删；不登记、不进档案楼；整屋与退房包会带走。 */
	publicArea(): Promise<PublicAreaView>
	createPublicRoom(params: { name: string; description?: string }): Promise<PublicRoom>
	updatePublicRoom(params: { room: string; name?: string; description?: string }): Promise<PublicRoom>
	putPublicFile(params: { room: string; name: string; content: string; encoding?: 'text' | 'base64' }): Promise<{ room: string; rel: string; bytes: number; hash: string }>
	readPublicFile(params: { room: string; rel: string }): Promise<PublicFileReadResult>
	deletePublicFile(params: { room: string; rel: string }): Promise<{ room: string; rel: string; bytes?: number }>
	requestPublicRoomDelete(params: { room: string; reason?: string }): Promise<{ room: string; requested: boolean; already: boolean; by: 'admin'; deleteRequest?: { by: 'admin' | 'agent'; reason?: string }; delivered?: string }>
	decidePublicRoomDelete(params: { room: string; approve?: boolean }): Promise<{ room: string; deleted: boolean; declined: boolean }>
	cancelPublicRoomDelete(params: { room: string }): Promise<{ room: string; cancelled: boolean }>
	importPersona(params: { kind: PersonaKind; fileName: string; content: string }): Promise<PersonaImportResult>
	/** 按 importId 撤销一次人格导入（只删那一块；管理员侧修改，会通知主会话） */
	revertPersonaImport(params: { kind: PersonaKind; id: string }): Promise<PersonaRevertResult>
	/** 改压缩设置：写覆盖文件，立刻生效；reset=true 全部恢复成挂载配置 */
	updateCompaction(params: Partial<CompactionSettings> & { reset?: boolean }): Promise<{ settings: CompactionSettings; overridden: string[] }>
	/** 当前生效的两个称呼（智能体 / 管理员） */
	terms(): Promise<TermsView>
	/** 改称呼：只改管理员 → 智能体的称呼（agent）；admin 归主会话写、只读。agent 传空串或 reset=true = 恢复默认 */
	updateTerms(params: { agent?: string; reset?: boolean }): Promise<TermsUpdateResult>
	/** 作息表（只读） */
	schedule(): Promise<ScheduleView>
	/** 醒来页预览（只读）：当前主桌下次醒来会收到的那一页，以及最近一次注入线索 */
	returningPreview(): Promise<ReturningPreview>
	/** 休息段状态 + 留给醒来的话（原型，只读） */
	restState(): Promise<RestState>
	/** 在休息段留一句话到醒来：只存不唤；不在休息段时拒绝（preview 仅供界面预览） */
	leaveRestLetter(params: { text: string; preview?: boolean }): Promise<RestState>
	/** 撤回一条还没被带到醒来页的留言 */
	deleteRestLetter(params: { id: string }): Promise<RestState>
	/** 设置页中枢状态：槽位、器官、主桌、节律与最近事件。 */
	hubAdmin(): Promise<HubAdminView>
	/** 暂停 / 恢复某个槽位的中枢事件分发；不卸载器官插件。 */
	updateHubSlot(params: { slot: string; eventEnabled: boolean; reason?: string }): Promise<HubAdminView>
	/** 手动推进一次中枢节律对账并返回最新状态。 */
	refreshHub(): Promise<HubAdminView>
	/** 改日终归档时间：立刻生效；reset=true 恢复成挂载配置里的时间 */
	updateDailyAt(params: { dailyAt?: string; reset?: boolean }): Promise<DailyAtResult>
	/** 改周回顾时间：周一至周日 + 24 小时制；立刻重排 */
	updateWeeklyReview(params: { enabled?: boolean; weekday?: number; time?: string; reset?: boolean }): Promise<WeeklyReviewResult>
	/** 换根目录（换家）：校验 →（可选）整屋复制 → 写根目录选择；DSH 重启后生效 */
	changeRoot(params: { root: string; migrate?: boolean }): Promise<RootChangeResult>
	/** 运行 → 搬家：这个家、退房申请、最近的搬家包、封存状态 */
	moving(): Promise<MovingView>
	/** 封存原屋（单独按钮，防误触由界面做二次确认）；封存后插件侧只读，可随时解除 */
	sealHome(params?: { note?: string }): Promise<{ seal: HomeSeal; changed: boolean }>
	/** 解除封存：恢复写入、工具与后台定时器 */
	unsealHome(): Promise<{ seal: HomeSeal; changed: boolean }>
	/** 一键搬家：整屋快照（含黑盒时返回 needsConsent，等主会话 agree_house_move 同意后才打包） */
	exportMove(params?: { reason?: string }): Promise<MoveExportResult>
	/** 管理员撤回还没处理的整屋导出申请（已打包的不能撤回） */
	cancelMoveExport(params?: { reason?: string }): Promise<{ request: MoveExportRequestView | null; windowMs: number }>
	downloadMove(): Promise<{ tooLarge: boolean; fileName: string; bytes: number; base64?: string; file?: string; sha256?: string }>
	requestCheckout(params?: { reason?: string; audit?: ArchiveChoice; backups?: ArchiveChoice }): Promise<{ request: CheckoutRequestView | null; windowMs: number }>
	approveCheckout(params?: { approve?: boolean; reason?: string; audit?: ArchiveChoice; backups?: ArchiveChoice }): Promise<{ request: CheckoutRequestView | null; windowMs: number; packageError?: string }>
	cancelCheckout(params?: { reason?: string }): Promise<{ request: CheckoutRequestView | null; windowMs: number }>
	retryCheckoutPackage(params?: { reason?: string }): Promise<{ request: CheckoutRequestView | null; windowMs: number }>
	/** 管理员确认行李包已交付：仅在 packaged 且重新校验通过后允许；之后永久封存、销钥匙、按 destroy 清旧屋那份。幂等。 */
	confirmCheckoutDelivered(): Promise<CheckoutConfirmResult>
	downloadCheckout(): Promise<{ tooLarge: boolean; fileName: string; bytes: number; base64?: string; file?: string; sha256?: string }>
	inspectPackage(params: { fileName?: string; base64: string }): Promise<PackageSummary>
	checkinPackage(params: { fileName?: string; base64: string; replace?: boolean; targetRoot?: string }): Promise<CheckinResult>
	writeSharedDiary(params: { date: string; section: '管理员'; content: string }): Promise<SharedDiaryWriteResult>
	importFile(params: { layer: ImportLayer; date: string; fileName: string; content: string; keywords?: string[]; target?: 'table' | 'inner' }): Promise<ImportResult>
}
