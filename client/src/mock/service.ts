/**
 * 示例数据上的宿主服务实现。
 *
 * 形状与 lib/ui-service.js 完全一致，所以界面代码不需要知道自己连的是
 * 真实宿主还是示例数据；写操作也照样走同一条路径（记审计、弹提示）。
 * @module
 */
import { MOCK } from './dataset.ts'
import { hasSourceWord } from '../terms.tsx'
import type {
	ArchiveChoice,
	AtticEntry,
	AtticReadResult,
	AtticRestoreResult,
	AtticSweepResult,
	AtticView,
	AuditItem,
	AuditView,
	Candidate,
	ConfigView,
	ConstitutionView,
	DayEntry,
	DeclareResult,
	FileContent,
	FrontDeskCandidate,
	FrontDeskCurrent,
	FrontDeskDesk,
	FrontDeskHistoryItem,
	FrontDeskPending,
	FrontDeskTemplates,
	FrontDeskView,
	HubAdminView,
	HumanImpressionUpdateResult,
	AllowHumanImpressionReadResult,
	MemoryRestRequestResult,
	MemoryRestView,
	KeyringEntry,
	KeyringView,
	MetaInfo,
	MonthView,
	MoveExportRequestView,
	MoveExportResult,
	NoticesView,
	Overview,
	PublicAreaView,
	PublicFileReadResult,
	PublicRoom,
	RecallDepth,
	RecallResult,
	RestState,
	ReturningPreview,
	RofmReport,
	RofmRunReport,
	RofmSelfCheckResult,
	SpaceId,
	SpaceListResult,
	SpaceReadResult,
	SpacesView,
	ScheduleCalendar,
	ScheduleView,
	Terms,
	TermsView,
	Tier,
	UiService,
} from '../types.ts'

const TIER_LABEL: Record<string, string> = { hot: '热', warm: '温', cold: '冷', sunk: '沉' }
const TIERS: Tier[] = ['hot', 'warm', 'cold', 'sunk']

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T
}

function mockDayAdd(date: string, delta: number): string {
	const [y, m, d] = date.split('-').map(Number)
	const dt = new Date(Date.UTC(y, m - 1, d + delta))
	return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

/** 示例日历：本月到今天，每天一串 07:30 醒 → 13:00 小睡 → 14:00 醒 → 23:30 睡，加三餐。 */
function buildMockScheduleCalendar(today: string, entries: any[]): ScheduleCalendar {
	const month = today.slice(0, 7)
	const start = `${month}-01`
	const meals = entries
		.filter((entry) => entry.slot === 'meal')
		.map((entry) => ({
			id: entry.id,
			time: entry.time,
			kind: 'meal' as const,
			event: entry.event,
			source: 'table' as const,
			visible: true,
		}))
	const days = []
	for (let date = start; date <= today; date = mockDayAdd(date, 1)) {
		const events = [
			{ id: `mock-wake-${date}`, time: '07:30', kind: 'wake' as const, event: '醒来', source: 'relay' as const, firstWake: true },
			{ id: `mock-sleep1-${date}`, time: '13:00', kind: 'sleep' as const, event: '睡觉', source: 'relay' as const, firstWake: false },
			{ id: `mock-wake2-${date}`, time: '14:00', kind: 'wake' as const, event: '醒来', source: 'relay' as const, firstWake: false },
			{ id: `mock-sleep2-${date}`, time: '23:30', kind: 'sleep' as const, event: '睡觉', source: 'relay' as const, firstWake: false },
		]
		const items = [...events, ...meals].sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id))
		days.push({
			date,
			firstWakeId: events[0].id,
			rest: {
				sleep: { id: `mock-sleep2-${mockDayAdd(date, -1)}`, date: mockDayAdd(date, -1), time: '23:30' },
				wake: { id: events[0].id, date, time: '07:30' },
				minutes: 480,
				enough: true,
			},
			reference: {
				wake: { id: 's-wake001', time: '07:30' },
				sleep: { id: 's-sleep001', time: '23:30' },
			},
			items,
		})
	}
	return { from: start, to: today, today, retentionDays: 31, days }
}

function dayEntry(day: any): DayEntry {
	return {
		date: day.d,
		weekday: day.wd ?? '',
		today: Boolean(day.today),
		table: Boolean(day.table),
		inner: Boolean(day.inner),
		imported: Boolean(day.importedText),
		segments: day.segs ?? 0,
		shared: Boolean(day.shared),
		private: Boolean(day.priv || day.privText),
	}
}

/** 把示例数据包装成宿主服务接口。 */
const MOCK_AUDIT_GROUPS = {
	access: ['private-diary-ai-access', 'private-diary-ai-write-detected', 'persona-ai-access', 'persona-ai-write-detected', 'space-ai-access', 'space-ai-write-detected', 'admin-open-confirmed', 'admin-open-agreed'],
	declared: ['admin-open-declared', 'admin-open-declared-only', 'admin-open-paired', 'admin-open-blocked', 'admin-open-stripped', 'keyring-tier-requested'],
	write: ['private-diary-write', 'private-diary-admin-change', 'self-note-left', 'self-note-cleared', 'shared-diary-write', 'file-imported', 'memory-segment-written', 'persona-write', 'persona-imported', 'persona-import-reverted', 'persona-admin-change', 'impression-observed', 'impression-consolidated', 'human-impression-written', 'habit-checked-in', 'space-admin-change', 'space-file-written', 'home-named', 'keyring-register', 'keyring-set-tier', 'keyring-tier-agreed', 'keyring-tier-denied', 'keyring-tier-cancelled', 'house-move-exported'],
	guard: ['constitution-write-denied', 'self-destruct-denied', 'blackbox-access-denied', 'main-desk-denied'],
	rofm: ['rofm-run', 'rofm-run-failed'],
	compaction: ['compaction-run', 'compaction-failed', 'compaction-unsupported'],
	settings: ['terms-changed', 'daily-at-changed', 'schedule-added', 'schedule-updated', 'schedule-removed', 'schedule-day-planned', 'schedule-relay-set', 'schedule-relay-synced', 'schedule-open-agreed', 'schedule-reminder', 'schedule-reminder-missed', 'sleep-winddown', 'sleep-winddown-missed', 'schedule-catchup-injected', 'tomorrow-wake-set', 'tomorrow-wake-cleared', 'day-end-wake-question', 'returning-injected', 'keyring-cue-injected', 'compaction-settings-changed', 'weekly-review-changed'],
	constitution: ['constitution-placed', 'constitution-draft-proposed', 'constitution-signed', 'constitution-activated', 'constitution-draft-rejected', 'house-move-export-requested', 'house-move-export-approved', 'house-move-export-denied', 'house-move-export-cancelled'],
	frontDesk: ['front-desk-requested', 'front-desk-changed', 'front-desk-rejected', 'front-desk-cancelled', 'front-desk-expired', 'front-desk-stale', 'front-desk-emergency-changed', 'front-desk-pointer-cleared', 'front-desk-templates-changed', 'front-desk-notice', 'front-desk-agent-move-limited'],
	desk: ['go-to-desk-started', 'go-to-desk-returned', 'go-to-desk-failed', 'desk-delegation-sent', 'desk-delegation-replied', 'desk-delegation-failed'],
	notice: ['notice-delivered', 'notice-queued', 'private-diary-admin-change', 'admin-open-declared', 'admin-open-declared-only', 'admin-open-confirmed', 'persona-imported', 'persona-import-reverted', 'persona-admin-change', 'space-admin-change', 'shared-diary-write', 'weekly-review', 'weekly-review-reminder', 'constitution-write-unauthorized', 'terms-changed', 'daily-at-changed', 'schedule-reminder', 'day-end-wake-question', 'front-desk-notice', 'human-impression-written', 'constitution-draft-proposed', 'constitution-signed', 'constitution-activated', 'constitution-draft-rejected', 'house-move-export-requested', 'house-move-export-approved', 'house-move-export-denied', 'house-move-export-cancelled', 'house-move-exported'],
	maintenance: ['run-pruned', 'audit-rotated', 'audit-archived'],
}

const MOCK_SECURITY_KINDS = [...new Set([
	...MOCK_AUDIT_GROUPS.access,
	...MOCK_AUDIT_GROUPS.declared,
	...MOCK_AUDIT_GROUPS.guard,
	'sealed-write-denied', 'constitution-placed', 'constitution-draft-proposed', 'constitution-signed', 'constitution-activated', 'constitution-draft-rejected', 'constitution-consent', 'constitution-write-unauthorized',
	'schedule-open-agreed', 'keyring-tier-requested', 'keyring-tier-agreed', 'keyring-tier-denied',
	...MOCK_AUDIT_GROUPS.frontDesk,
	'house-move-export-requested', 'house-move-export-approved', 'house-move-export-denied', 'house-move-export-cancelled',
	'memory-rest-open-requested', 'memory-rest-open-agreed', 'memory-rest-open-declined', 'memory-rest-access-denied', 'memory-rest-opened', 'memory-rest-read',
	'human-impression-read-consent', 'human-impression-read', 'human-impression-read-denied',
])]

const MOCK_BEHAVIOR_KINDS = [...new Set([
	...MOCK_AUDIT_GROUPS.write,
	...MOCK_AUDIT_GROUPS.settings,
	...MOCK_AUDIT_GROUPS.notice,
	...MOCK_AUDIT_GROUPS.rofm,
	...MOCK_AUDIT_GROUPS.compaction,
	...MOCK_AUDIT_GROUPS.desk,
	'memory-rested', 'memory-rest-restored', 'side-note-left', 'desk-notes-injected',
	'rest-letter-left', 'rest-letter-retracted', 'rest-letters-injected', 'keyring-cue-injected',
])]

const MOCK_AUDIT_ALL_GROUPS = { ...MOCK_AUDIT_GROUPS, security: MOCK_SECURITY_KINDS, behavior: MOCK_BEHAVIOR_KINDS }

export function createMockService(): UiService {
	const state = clone(MOCK) as any
	// 待放行的调档申请（示例数据里从空的开始：界面申请 → 等主会话放行）
	const tierRequests: { keyword: string; from: Tier; to: Tier; reason: string; at: number }[] = []
	const weeklyState = { ...state.meta.weeklyReview }
	const weeklyDefaults = { enabled: true, weekday: 0, time: '20:00' }
	const EMPTY_ZIP = 'UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA=='
	let checkoutRequest: any = null
	let moveLast: any = null
	let lastRofmAt: string | null = '2026-12-17T15:55:00.000Z'
	let sealState: {
		sealed: boolean
		at: string | null
		note: string
		sealedBy?: string | null
		retired?: boolean
		irreversible?: boolean
		retiredAt?: string | null
		retiredBy?: string | null
		retiredReason?: string
		checkoutId?: string | null
	} = { sealed: false, at: null, note: '' }
	/** 示例数据：默认 17 份备份（>15），让搬家页能看到标红提示。 */
	let mockBackupRuns = 17
	const hubScheduleOffSlots = new Set<string>()
	const hubConnections: NonNullable<HubAdminView['connections']> = [
		{ version: 1, kind: 'connected', at: '2026-12-26T01:10:00.000Z', slot: 'ear-mouth', moduleId: 'dsh-ru-shi-wo-wen', name: '如是我闻', moduleVersion: '0.1.0', reason: 'registered' },
	]
	const mockBackupStats = () => {
		const keep = 15
		const totalRuns = mockBackupRuns
		const excessRuns = Math.max(0, totalRuns - keep)
		const perRun = 150 * 1024 * 1024
		const totalBytes = totalRuns * perRun
		const excessBytes = excessRuns * perRun
		const keptRuns = Math.min(totalRuns, keep)
		return {
			limit: keep,
			unlimited: false,
			defaultKeep: 15,
			totalRuns,
			keptRuns,
			excessRuns,
			totalFiles: totalRuns * 2,
			totalBytes,
			keptFiles: keptRuns * 2,
			keptBytes: totalBytes - excessBytes,
			excessFiles: excessRuns * 2,
			excessBytes,
			overLimit: excessRuns > 0,
			latestRunId: '2026-12-17T15-55-00-000',
			oldestRunId: '2026-12-01T15-55-00-000',
		}
	}
	const mockPackage = (selection?: { audit?: string; backups?: string }) => {
		const nowIso = new Date().toISOString()
		const sel = { audit: selection?.audit ?? 'leave', backups: selection?.backups ?? 'leave' }
		const carries = { audit: sel.audit === 'take', backups: sel.backups === 'take' }
		return {
			fileName: '如我所书-退房-示例.zip',
			file: '运行/退房/如我所书-退房-示例.zip',
			bytes: 22,
			sha256: '示例',
			createdAt: nowIso,
			verifiedAt: nowIso,
			entryCount: 19,
			fileCount: 18,
			selection: sel,
			archive: carries.backups ? '备份/原始日志备份-示例.tar.gz' : null,
			backups: carries.backups ? { runCount: 15, fileCount: 30, rawBytes: 2250 * 1024 * 1024, bytes: 420 * 1024 * 1024, sha256: '示例' } : null,
			prunedCount: 2,
		}
	}
	let humanImpressionReadUntil: number | null = null
	let memoryRestRequestedAt: number | null = null
	let mockAtticMoved = false
	const mockAtticBaseSegments = [
		{ id: '20260605-01', date: '2026-06-05', seq: 1, fileName: '2026年06月05日-01.md', rel: '档案楼/二层/2026年06月05日-01.md', bytes: 860, keywords: ['火车站', '旧车票'], lastUsedAt: '2026-06-05T10:00:00.000Z', ageDays: 201 },
		{ id: '20260518-02', date: '2026-05-18', seq: 2, fileName: '2026年05月18日-02.md', rel: '档案楼/二层/2026年05月18日-02.md', bytes: 1120, keywords: ['老照片'], lastUsedAt: null, ageDays: 219 },
	]
	const mockAtticBaseOriginals = [
		{
			date: '2026-08-10',
			ageDays: 135,
			files: [
				{ kind: 'table' as const, fileName: '2026年08月10日—表.md', rel: '档案楼/一层/2026年—08月/2026年08月10日—表.md', bytes: 2048 },
				{ kind: 'inner' as const, fileName: '2026年08月10日—里.md', rel: '档案楼/一层/2026年—08月/2026年08月10日—里.md', bytes: 6144 },
			],
		},
	]
	const emptyAtticCounts = () => ({ segments: 0, originalDays: 0, tables: 0, inners: 0, files: 0, bytes: 0 })
	const atticBook: AtticEntry[] = []
	const mockCompat = {
		version: '0.3.0-rc.2（示例）',
		capabilities: { tools: true, agents: true, sessionQuery: true, reflect: true, events: true, effect: true, compaction: true, tokenMeter: true },
		warnings: [] as string[],
	}
	let lastCleanupAt: string | null = '2026-12-17T23:55:00.000Z'
	let lastCleanupFreedBytes: number | null = 0
	let mockCleanupItems = [
		{
			rel: '运行/rofm-20260801-2355.json',
			name: 'rofm-20260801-2355.json',
			bytes: 2048,
			category: 'rofm-report' as const,
			label: 'rofm 报告',
			reason: '超过最近 50 份且超过 90 天',
			kind: 'file' as const,
			mtime: '2026-08-01T15:55:00.000Z',
		},
		{
			rel: '运行/搬家/如我所书-搬家-20260701.zip',
			name: '如我所书-搬家-20260701.zip',
			bytes: 128000,
			category: 'move-package' as const,
			label: '旧搬家包',
			reason: '超过最近 3 个（last.json 指向的包与状态文件永不删除）',
			kind: 'file' as const,
			mtime: '2026-07-01T00:00:00.000Z',
		},
		{
			rel: '运行/旧临时文件.tmp-1234',
			name: '旧临时文件.tmp-1234',
			bytes: 512,
			category: 'tmp' as const,
			label: '临时文件',
			reason: '超过 24 小时的临时文件',
			kind: 'file' as const,
			mtime: '2026-12-15T00:00:00.000Z',
		},
	]
	const weekdayName = (n: number) => ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][n] ?? '周日'
	const audit: AuditItem[] = []
	const notices: AuditItem[] = []

	const pushAudit = (item: AuditItem) => {
		audit.unshift(item)
	}
	const pushNotice = (item: AuditItem) => {
		notices.unshift(item)
	}
	/** 示例数据也遵守封存只读：封存后写方法报与宿主同样的错。 */
	const assertWritable = () => {
		if (sealState.sealed && sealState.retired) throw new Error('这个家已经随退房永久封存（不可逆），这个操作不可用。')
		if (sealState.sealed) throw new Error('这个家已封存（只读），这个操作不可用。请先到「运行 → 搬家 → 封存原屋」解除封存。')
	}

	const relOfDay = (day: any, layer: '表' | '里' | 'shared' | 'priv') => {
		const y = day.d.slice(0, 4)
		const m = day.d.slice(5, 7)
		const d = day.d.slice(8, 10)
		const cn = `${y}年${m}月${d}日`
		if (layer === '表') return `档案楼/一层/${y}年—${m}月/${cn}—表.md`
		if (layer === '里') return `档案楼/一层/${y}年—${m}月/${cn}—里.md`
		if (layer === 'shared') return `档案楼/三层/${cn}.md`
		return `档案楼/四层/${cn}.md`
	}

	const findDay = (date: string) => state.days.find((d: any) => d.d === date)

	const relOfImported = (day: any) => {
		const y = day.d.slice(0, 4)
		const m = day.d.slice(5, 7)
		const d = day.d.slice(8, 10)
		const cn = `${y}年${m}月${d}日`
		return `档案楼/一层/${y}年—${m}月/${cn}—导入.md`
	}

	/** 人格模块：三份都由主会话写，示例数据里只读。 */
	const personaState: Record<string, string> = {
		identity: `# 我是谁

> 身份与位置（是谁、在哪、做什么的）。由主会话自己写。

住在杭州，独立开发者，正在搭一套属于自己的记忆体系。
`,
		habits: `# 我这个人

> 行为习惯与喜好（怎么做事、喜欢什么、讨厌什么）。由主会话自己写。

## 小习惯

- 喝水 · 每天 · 最近打卡 2026-12-15
- 散步 · 每周三次
- 写信 · 每周一封 · 最近打卡 2026-12-14

## 称呼

对管理员的称呼：阿岚

## 喜欢与讨厌

- 先问清楚再动手，不喜欢被替着做决定。
- 喜欢能自己验证的东西：能跑通的测试、能打开的页面。
- 讨厌把「方便」建立在「以后不好收拾」上。
`,
		impression: `# 印象卡

> 主会话对管理员的印象与评价。由主会话自己写。

## 现在怎么看

他把「不许自毁」写进宪法第一条 —— 他在意的是边界，不是控制。说话直接，答应了会记得。

## 新看到的

- 2026-12-13：改宪法措辞前先问了一句「会不会太凶」。
- 2026-12-14：说私人日记「随便看」是玩笑，但马上补了一句「该说一声还是要说的」。
`,
	}

	/** 「人对你的印象卡」：管理员写、主会话只读（单框：管理员对智能体的看法）。示例里放在内存。 */
	const humanImpressionState = {
		view: String(state.humanImpression?.view ?? ''),
		updatedAt: '2026-12-15T01:40:00.000Z' as string | null,
	}

	/** 整屋导出申请（含黑盒时要主会话同意）：示例里从空开始。 */
	let moveExportReq: MoveExportRequestView | null = null
	let moveExportAutoAt: number | null = null

	/** 0 级宪法：示例里初始是生效的第 1 版；起草 / 签署都走内存。 */
	const constitutionState = state.constitutionState ?? { version: 1, agreedOn: '2026-12-09', draft: null }
	let constitutionAutoAgentAt: number | null = null

	/** 声明打开过的人格文件（示例数据里也照样要声明才给正文）。 */
	const personaDeclared = new Set<string>()

	/** 与宿主 lib/persona.js 同形的导入块解析（只取元信息）。 */
	const PERSONA_IMPORT_RE =
		/<!-- rwss:persona-import id=([A-Za-z0-9_-]+) begin -->\n〔导入：(.+) · (\d{4}-\d{2}-\d{2} \d{2}:\d{2})〕\n\n([\s\S]*?)\n<!-- rwss:persona-import id=\1 end -->/g
	const personaImportsOf = (text: string) => {
		const out: { id: string; fileName: string; at: string; bytes: number }[] = []
		PERSONA_IMPORT_RE.lastIndex = 0
		let m: RegExpExecArray | null
		while ((m = PERSONA_IMPORT_RE.exec(text)) !== null) {
			out.push({ id: m[1], fileName: m[2], at: m[3], bytes: new TextEncoder().encode(m[4]).length })
		}
		return out
	}
	const escapeImportBody = (text: string) =>
		text.replace(/^ {0,3}(#{1,6})(?=\s|$)/gm, '$1\\$2').replace(/<!--(?=\s*rwss:persona-import)/gi, '<\\!--')

	/** 三个私人空间：管理员侧声明 + 主会话同意（示例数据里声明后自动模拟同意）。 */
	const spaceDeclared = new Set<string>()
	const spaceAgreed = new Set<string>()
	const SPACE_TITLES: Record<string, string> = { treasure: '百宝箱', home: '住处' }
	const BLACKBOX_DENIED = '黑盒只有智能体能看：管理员不能通过界面或接口打开、查看；只有两个例外——双方同意的退房行李包、经主会话同意的整屋快照（都原样转运，不拆看）'
	const spaceGate = (space: string) => {
		const title = SPACE_TITLES[space] ?? space
		if (!spaceDeclared.has(space)) return `${title}还没有放行：还没跟它说一声`
		if (!spaceAgreed.has(space)) return `${title}还没有放行：等它同意（主会话调用 agree_open）`
		return `${title}还没有放行`
	}
	const spaceUnlocked = (space: string) => spaceDeclared.has(space) && spaceAgreed.has(space)
	const spaceItems = (space: string) =>
		((state.spaces?.[space] ?? []) as any[]).map((f) => ({ name: f.name, rel: f.rel, bytes: f.bytes, mtime: f.mtime, kind: f.kind }))

	/** 公共区域（示例数据里存在内存）：最多三间房。 */
	const publicRoomView = (r: any): PublicRoom => ({
		name: String(r.name),
		description: String(r.description ?? ''),
		deleteRequest: r.deleteRequest ?? null,
		items: ((r.items ?? []) as any[]).map((f) => ({ name: f.name, rel: f.rel, bytes: f.bytes, mtime: f.mtime, kind: f.kind })),
	})
	const findMockRoom = (room: string) => {
		const hit = ((state.publicArea ?? []) as any[]).find((r) => r.name === room)
		if (!hit) throw new Error(`没有这间房：${room}`)
		return hit
	}
	const mockRoomName = (raw: string) => {
		const s = String(raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
		if (s === '') throw new Error('门牌名不能为空')
		if (Array.from(s).length > 24) throw new Error('门牌名太长（最多 24 个字）')
		if (/[\\/:*?"<>|\u0000-\u001f]/.test(s)) throw new Error('门牌名不能带 / \\ : * ? " < > | 这些字符')
		if (s.startsWith('.') || /[. ]$/.test(s)) throw new Error('门牌名不能以句点开头，也不能以句点或空格结尾')
		return s
	}
	const mockDescription = (raw: string | undefined) => {
		const s = String(raw ?? '').replace(/\r\n?/g, '\n').trim()
		if (Array.from(s).length > 240) throw new Error('房间描述太长（最多 240 个字）')
		return s
	}

	/** 称呼：示例数据里也存在内存里。 */
	const termsState: Terms = { agent: '智能体', admin: '阿岚' }
	const DEFAULT_TERMS: Terms = { agent: '智能体', admin: '管理员' }

	/** 压缩设置：基线 + 界面改过的字段（示例数据里只存在内存）。 */
	const compactionDefaults = {
		enabled: true,
		contextWindow: 0,
		fallbackContextWindow: 1000000,
		thresholdRatio: 0.65,
		keepRounds: 6,
		notice: '如我所书又翻过了一页，记忆已经收录到记忆楼',
		archiveBeforeCompact: true,
		wake: false,
		cooldownMs: 60000,
	}
	let compactionOverride: Record<string, unknown> = {}

	/**
	 * 前台桌（示例数据）：三张顶层桌，默认指针停在主桌。
	 * 管理员征询后只登记 pending，不自动模拟旧主桌同意 —— 示例里没有那张桌的工具可调用。
	 */
	const FRONT_DESK_DEFAULTS: FrontDeskTemplates = {
		askText:
			'管理员想把你现在的前台桌搬到「{{newTitle}}」（{{newId}}）去聊，先来问问你的意思。\n原因：{{reason}}\n目标桌最近活跃：{{newLastActiveAt}}\n最近一句：{{newSnippet}}\n\n搬的是默认收件桌：对话、记忆、人格、日记和档案都还在这间屋里，不会被搬走或复制。',
		oldText:
			'前台桌已经搬到「{{newTitle}}」（{{newId}}）了。搬的是默认收件桌；这桌的对话、记忆、人格、日记和档案都还在同一间屋里，有来源的小纸条仍会回到这桌。',
		newText:
			'从现在起，你是前台桌（默认收件桌）了。以后没有明确来源的系统小纸条默认送到这里；旧桌「{{oldTitle}}」（{{oldId}}）的对话还留在原处。记忆、人格、日记和档案仍是同一份。',
		agentOldText:
			'前台桌已经由这桌搬到「{{newTitle}}」（{{newId}}）了（这次是主桌自己发起的）。原因：{{reason}}。这桌的对话、记忆、人格、日记和档案都还在同一间屋里，有来源的小纸条仍会回到这桌。',
		agentNewText:
			'从现在起，你是前台桌（默认收件桌）了。原桌：「{{oldTitle}}」（{{oldId}}）；现桌：「{{newTitle}}」（{{newId}}）。原因：{{reason}}。以后没有明确来源的系统小纸条默认送到这里；两份对话不会自动合并，记忆、人格、日记和档案仍是同一份。',
	}
	const FRONT_DESK_TEMPLATE_KEYS: (keyof FrontDeskTemplates)[] = ['askText', 'oldText', 'newText', 'agentOldText', 'agentNewText']
	const FRONT_DESK_PLACEHOLDERS = new Set([
		'oldId',
		'oldTitle',
		'oldShort',
		'oldSnippet',
		'oldLastActiveAt',
		'newId',
		'newTitle',
		'newShort',
		'newSnippet',
		'newLastActiveAt',
		'reason',
		'time',
		'actor',
		'actorId',
		'requestId',
		'expiresAt',
	])
	const FRONT_DESK_DESKS: FrontDeskDesk[] = [
		{
			sessionId: 'session-a1b2c3d4-1111-4aaa-8bbb-000000000001',
			title: '起居室 · 主桌',
			shortId: 'a1b2c3d4',
			live: true,
			createdAt: '2026-12-17T02:00:00.000Z',
			lastActiveAt: '2026-12-19T10:18:00.000Z',
			snippet: '把插件的界面也设计一下，我想能看到档案楼里有什么。',
		},
		{
			sessionId: 'session-b2c3d4e5-2222-4bbb-9ccc-000000000002',
			title: '书房 · 归档桌',
			shortId: 'b2c3d4e5',
			live: true,
			createdAt: '2026-12-16T08:30:00.000Z',
			lastActiveAt: '2026-12-19T09:40:00.000Z',
			snippet: '帮我把这一段归档到二层，关键词用「换桌」。',
		},
		{
			sessionId: 'session-c3d4e5f6-3333-4ccc-addd-000000000003',
			title: '阳台 · 闲聊桌',
			shortId: 'c3d4e5f6',
			live: false,
			createdAt: '2026-12-15T12:10:00.000Z',
			lastActiveAt: '2026-12-18T21:05:00.000Z',
			snippet: '今天先聊到这儿，晚点再继续。',
		},
	]
	let frontDeskCurrent: FrontDeskCurrent | null = {
		...FRONT_DESK_DESKS[0],
		source: 'front-desk',
		since: '2026-12-18T09:00:00.000Z',
		by: { kind: 'agent', sessionId: FRONT_DESK_DESKS[0].sessionId },
		reason: '示例：把默认收件桌放回主桌',
		requestId: null,
	}
	let frontDeskRequest: FrontDeskPending | null = null
	let frontDeskTemplates: FrontDeskTemplates = { ...FRONT_DESK_DEFAULTS }
	let frontDeskTemplatesOverridden: string[] = []
	let frontDeskOutbox: FrontDeskView['pendingNotices'] = []
	let frontDeskHistory: FrontDeskHistoryItem[] = []
	let frontDeskUpdatedAt: string | null = '2026-12-18T09:00:00.000Z'

	const frontDeskView = (): FrontDeskView => {
		const candidates: FrontDeskCandidate[] = FRONT_DESK_DESKS.map((desk) => ({
			...desk,
			isCurrent: desk.sessionId === frontDeskCurrent?.sessionId,
		}))
		return {
			current: frontDeskCurrent ? { ...frontDeskCurrent } : null,
			pending: frontDeskRequest ? clone(frontDeskRequest) : null,
			notes: [],
			history: clone(frontDeskHistory),
			candidates,
			candidatesTruncated: false,
			pendingNotices: clone(frontDeskOutbox),
			agentMoves: {
				day: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date()),
				used: 0,
				limit: 1,
				remaining: 1,
			},
			templates: { ...frontDeskTemplates },
			templateDefaults: { ...FRONT_DESK_DEFAULTS },
			templatesOverridden: [...frontDeskTemplatesOverridden],
			configMainSessionId: state.meta.mainSessionId || null,
			pointerMissing: false,
			updatedAt: frontDeskUpdatedAt,
			mainLocked: frontDeskCurrent?.source === 'front-desk',
		}
	}

	/** 与宿主 lib/returning.js 同口径的示例醒来清单：按示例数据现算，形状与真实预览一致（纯清单，不摘正文）。 */
	const mockReturningPreview = (): ReturningPreview => {
		const tz = state.meta.timeZone || 'Asia/Shanghai'
		const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
		const y = parts.find((part) => part.type === 'year')?.value ?? '2026'
		const m = parts.find((part) => part.type === 'month')?.value ?? '12'
		const d = parts.find((part) => part.type === 'day')?.value ?? '20'
		const today = `${y}-${m}-${d}`
		const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))).getUTCDay()] ?? ''
		const label = `${y}年${Number(m)}月${Number(d)}日 ${wd}`.trim()

		// 人对你的印象卡
		const humanPart = '人对你的印象卡 1 份'

		// 作息表（地基：醒来 / 吃饭 / 睡觉；自由条目只记条数）
		const scheduleList = ((state.schedule ?? []) as any[]).slice()
		const timeOf = (e: any) => String(e.time ?? '')
		const wake = scheduleList.find((e) => e.slot === 'wake')
		const sleep = scheduleList.find((e) => e.slot === 'sleep')
		const meals = scheduleList.filter((e) => e.slot === 'meal').sort((a, b) => timeOf(a).localeCompare(timeOf(b)))
		const bits: string[] = []
		if (wake) bits.push(`醒来 ${wake.time}`)
		if (meals.length > 0) bits.push(`吃饭 ${meals.map((e) => e.time).join(' / ')}`)
		if (sleep) bits.push(`睡觉 ${sleep.time}`)
		const schedPart = `作息表 ${scheduleList.length} 条${bits.length > 0 ? `（${bits.join('、')}）` : ''}`
		const missing: string[] = []
		if (!wake) missing.push('醒来')
		if (!sleep) missing.push('睡觉')
		if (meals.length === 0) missing.push('吃饭')

		// 1.2.8 起不再从《我这个人》里摘「小习惯」——只数人格 3 份，不翻里面任何小节

		// 记忆段 / 共同日记 / 私人日记
		const days = (state.days ?? []) as any[]
		const segs = days.flatMap((day) => (day.segments ?? []).map(() => String(day.d)))
		const latestSeg = segs.slice().sort().pop()
		const segPart = segs.length === 0 ? '记忆段 0 段' : `记忆段 ${segs.length} 段（最近 ${latestSeg ? `${Number(latestSeg.slice(5, 7))}月${Number(latestSeg.slice(8, 10))}日` : '—'}）`
		const sharedDays = days.filter((day) => String(day.sharedAI ?? '').trim() !== '' || String(day.sharedAdmin ?? '').trim() !== '')
		const todayShared = sharedDays.some((day) => day.d === today)
		const sharedPart = `共同日记 ${sharedDays.length} 篇（今天${todayShared ? '已经写了' : '还没写'}）`
		const privCount = days.filter((day) => String(day.privText ?? '').trim() !== '').length
		const privatePart = `私人日记 ${privCount} 篇`

		const lines: string[] = [
			`今天是${label.replace(' ', '，')}。这是你今天第一次睡醒。`,
			`桌上放着的这些，是你睡前留下的：人格 3 份（我是谁 / 我这个人 / 印象卡）、${humanPart}、${schedPart}、${segPart}、${sharedPart}、${privatePart}。`,
			'今天还没安排；先照底表铺着。想改哪一段，随时改今天就好。',
			'想看哪样，自己翻开。',
		]
		if (missing.length > 0) {
			const slots = [wake ? '' : 'wake', sleep ? '' : 'sleep', meals.length === 0 ? 'meal' : ''].filter(Boolean)
			lines.push(`作息表还缺地基条目：${missing.join('、')}。请用 add_schedule 补上（slot 传 ${slots.join(' / ')}）：醒来和睡觉各一条、吃饭至少一条；它们不可删，只能改时间。地基自带留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时，睡觉这段不排自由条目。`)
		}
		const text = `<system-reminder>\n${lines.join('\n')}\n</system-reminder>`
		const chars = text.length
		const locked = frontDeskCurrent?.source === 'front-desk'
		const at = locked ? `${today}T02:18:05.000Z` : null
		return {
			enabled: state.meta.features?.returningPage !== false,
			mainLocked: locked,
			mainTitle: locked ? (frontDeskCurrent?.title ?? '') : '',
			day: today,
			text,
			chars,
			deliveredToday: locked,
			deliveredOn: locked ? today : null,
			deliveredAt: at,
			wakeEntryId: wake ? String(wake.id) : null,
			wakeTime: wake ? String(wake.time) : null,
			wakeOverride: null,
			missing,
			issues: [],
			foundationComplete: missing.length === 0,
			schedulePlanned: false,
			scheduleSource: 'base',
			lastInjected: locked && frontDeskCurrent ? { at, sessionId: frontDeskCurrent.sessionId, chars, day: today } : null,
		}
	}

	/** 取管理员粘贴的 session ID / 会话地址里的 session-…（与宿主 extractSessionId 同规则）。 */
	const frontDeskExtractId = (raw: unknown): string | undefined => {
		if (typeof raw !== 'string') return undefined
		const s = raw.trim()
		if (s === '') return undefined
		const m = s.match(/session-[A-Za-z0-9_-]+/i)
		if (m) return m[0].replace(/[-_]+$/u, '')
		if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return `session-${s}`
		return undefined
	}

	const frontDeskCheckTemplate = (text: string): string => {
		const value = text.trim()
		if (value === '') throw new Error('模板不能为空')
		if (Array.from(value).length > 3000) throw new Error('文案太长（上限 3000 字）')
		const unknown = [...value.matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)]
			.map((m) => m[1])
			.find((name) => !FRONT_DESK_PLACEHOLDERS.has(name))
		if (unknown) {
			throw new Error(
				`文案里有不认识的占位符 {{${unknown}}}；可用：${[...FRONT_DESK_PLACEHOLDERS].map((p) => `{{${p}}}`).join('、')}`,
			)
		}
		return value
	}

	const PERSONA_TITLES: Record<string, string> = { identity: '我是谁', habits: '我这个人', impression: '印象卡' }
	const PERSONA_FILES: Record<string, string> = { identity: '我是谁.md', habits: '我这个人.md', impression: '印象卡.md' }

	const bookTotals = (entries: AtticEntry[]) => {
		const totals = emptyAtticCounts()
		for (const e of entries) {
			totals.segments += e.counts.segments
			totals.originalDays += e.counts.originalDays
			totals.tables += e.counts.tables
			totals.inners += e.counts.inners
			totals.files += e.counts.files
			totals.bytes += e.counts.bytes
		}
		return totals
	}

	const service: UiService = {
		async meta(): Promise<MetaInfo> {
			return {
				plugin: 'dsh-ru-wo-su-shu',
				name: '如我所书',
				root: state.meta.root,
				timeZone: state.meta.timeZone,
				engines: { dsh: state.meta.engines },
				compat: mockCompat,
				tiers: TIERS.map((id) => ({ id, label: TIER_LABEL[id] })),
			}
		},

		async overview(): Promise<Overview> {
			const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 }
			for (const e of state.keyring as any[]) counts[e.t as Tier] += 1
			return {
				root: state.meta.root,
				timeZone: state.meta.timeZone,
				dailyAt: state.meta.dailyAt,
				counts: state.counts,
				keyring: { counts, total: (state.keyring as any[]).length, suggestions: suggestionsOf(state.keyring as any[]) },
				rofm: {
					lastRunAt: state.rofm.lastRunAt,
					lastRunId: '20261214-2355',
					nextRunAt: state.rofm.nextRunAt,
					nextRunIso: new Date(Date.now() + 3600000).toISOString(),
					windowStart: '2026-12-13T17:00:00.000Z',
					windowEnd: new Date().toISOString(),
					catchUp: Boolean(state.rofm.catchUp),
					archivedDays: state.days.length,
					running: false,
				},
				storage: {
					totalBytes: 18_878_464,
					totalFiles: 415,
					dirs: [
						{ id: 'building', label: '档案楼', bytes: 8_388_608, files: 128 },
						{ id: 'public', label: '公共区域', bytes: 4_096, files: 3 },
						{ id: 'backup', label: '备份', bytes: 6_291_456, files: 96 },
						{ id: 'audit', label: '记事簿', bytes: 1_048_576, files: 8 },
						{ id: 'run', label: '运行', bytes: 2_097_152, files: 32 },
						{ id: 'other', label: '其它', bytes: 1_048_576, files: 148 },
					],
					lastCleanupAt,
					lastCleanupFreedBytes,
					lastCleanupMode: lastCleanupAt ? 'auto' : null,
				},
				notices: {
					recent: notices.slice(0, 5),
					count: notices.length,
					latestId: notices[0]?.id ?? null,
				},
				generatedAt: new Date().toISOString(),
			}
		},

		async dates(params?: { month?: string }): Promise<MonthView> {
			const month = params?.month ?? '2026-12'
			return {
				month,
				days: (state.days as any[]).filter((d) => d.d.startsWith(month)).map(dayEntry),
			}
		},

		async read(params: { rel: string; maxChars?: number }): Promise<FileContent> {
			const rel = params.rel
			if (rel === 'AGENTS.md' || rel === '0级宪法/AGENTS.md') {
				return {
					rel: '~/.dsh/AGENTS.md',
					bytes: state.constitution.join('\n').length,
					mtime: new Date().toISOString(),
					content: `# 0 级宪法（如我所书）\n\n> 红线内容，可由管理员编辑。智能体触及本文件、约定或红线时，要商量，不能单独做决定。\n\n${(state.constitution as string[])
						.map((r, i) => `${i + 1}. ${r}`)
						.join('\n')}\n`,
					truncated: false,
					privateDiary: false,
					constitution: true,
				}
			}
			for (const day of state.days as any[]) {
				if (relOfImported(day) === rel) {
					const body = `# ${day.d.slice(0, 4)}年${day.d.slice(5, 7)}月${day.d.slice(8, 10)}日 — 导入原文\n\n> 由界面导入；rofm 不会覆盖这个文件。\n\n${day.importedText}\n`
					return {
						rel,
						bytes: body.length,
						mtime: new Date().toISOString(),
						content: body,
						truncated: false,
						privateDiary: false,
						constitution: false,
					}
				}
				for (const layer of ['表', '里', 'shared', 'priv'] as const) {
					if (relOfDay(day, layer) !== rel) continue
					const content = renderLayer(day, layer)
					const max = Math.max(1, params.maxChars ?? 200000)
					const truncated = content.length > max
					return {
						rel,
						bytes: content.length,
						mtime: new Date().toISOString(),
						content: truncated ? `${content.slice(0, max)}\n〔已截断，原长 ${content.length} 字符〕` : content,
						truncated,
						privateDiary: layer === 'priv',
						constitution: false,
					}
				}
				for (const seg of day.segments ?? []) {
					const segRel = `档案楼/二层/${day.d.slice(0, 4)}年${day.d.slice(5, 7)}月${day.d.slice(8, 10)}日-${seg.id.slice(-2)}.md`
					if (segRel !== rel) continue
					const content = `# 记忆段 ${seg.id}\n\n- 编号：${seg.id}\n- 日期：${day.d}\n- 关键词：${(seg.kw as string[]).join('、')}\n\n---\n\n${seg.tx}\n`
					return {
						rel,
						bytes: content.length,
						mtime: new Date().toISOString(),
						content,
						truncated: false,
						privateDiary: false,
						constitution: false,
					}
				}
			}
			throw new Error(`文件不存在：${rel}`)
		},

		async declareOpen(params: { rel: string; note?: string }): Promise<DeclareResult> {
			const rel = params.rel
			if (rel.startsWith('黑盒')) {
				pushAudit({
					time: new Date().toISOString(),
					kind: 'blackbox-access-denied',
					detail: `${rel} · via=ui · action=declare`,
					path: rel,
					via: 'ui',
				})
				throw new Error(BLACKBOX_DENIED)
			}
			const space: SpaceId | null = rel.startsWith('百宝箱') ? 'treasure' : rel.startsWith('住处') ? 'home' : null
			// 作息表条目：声明 + 模拟主会话同意
			if (rel.startsWith('作息表/')) {
				const id = rel.slice('作息表/'.length)
				const entry = ((state.schedule ?? []) as any[]).find((item) => item.id === id)
				if (!entry) throw new Error('作息表里没有这一条')
				entry.declared = true
				entry.locked = true
				setTimeout(() => {
					entry.agreed = true
					entry.visible = true
					entry.locked = false
				}, 1200)
				const summary = `管理员想看看作息表里的这一条（${id}），跟你说一声`
				pushNotice({
					id: `now|admin-open-declared|${summary}`,
					time: new Date().toISOString(),
					kind: 'admin-open-declared',
					summary,
					mode: 'followup',
					sessionId: '主会话',
					path: rel,
				})
				return {
					ok: true,
					rel,
					kind: 'schedule',
					needConsent: true,
					declaredAt: new Date().toISOString(),
					expiresAt: new Date(Date.now() + 180000).toISOString(),
					windowMs: 180000,
					delivered: 'followup',
					sessionId: '主会话',
				}
			}
			const isPersona = rel.startsWith('人格/')
			const kind: DeclareResult['kind'] = space ?? (isPersona ? 'persona' : rel.includes('四层') ? 'private-diary' : 'constitution')
			const what = space ? SPACE_TITLES[space] : isPersona ? '人格文件' : kind === 'constitution' ? '0 级宪法' : '私人日记'
			if (isPersona) personaDeclared.add(rel)
			if (space) {
				spaceDeclared.add(space)
				// 示例数据里没有主会话去调 agree_open：过一会儿自动模拟一次同意，好让界面走完整流程
				setTimeout(() => spaceAgreed.add(space), 1200)
			}
			const summary = `管理员想看一眼${what}（${rel}），跟你说一声`
			pushNotice({
				id: `now|admin-open-declared|${summary}`,
				time: new Date().toISOString(),
				kind: 'admin-open-declared',
				summary,
				mode: 'followup',
				sessionId: '主会话',
				path: rel,
			})
			pushAudit({
				time: new Date().toISOString(),
				kind: 'admin-open-declared',
				detail: `${rel} · via=ui · followup`,
				path: rel,
				via: 'ui',
			})
			return {
				ok: true,
				rel,
				kind,
				needConsent: space ? true : undefined,
				declaredAt: new Date().toISOString(),
				expiresAt: new Date(Date.now() + 180000).toISOString(),
				windowMs: 180000,
				delivered: 'followup',
				sessionId: '主会话',
			}
		},

		async keyring(): Promise<KeyringView> {
			const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 }
			for (const e of state.keyring as any[]) counts[e.t as Tier] += 1
			return {
				entries: (state.keyring as any[]).map((e) => ({
					keyword: e.k,
					tier: e.t,
					label: TIER_LABEL[e.t],
					note: e.note ?? '',
					hits: e.hits ?? 0,
					lastHitAt: e.last ?? null,
					registeredAt: null,
					updatedAt: null,
				})),
				counts,
				suggestions: suggestionsOf(state.keyring as any[]),
				candidates: (state.candidates as any[]).map((c) => ({
					keyword: c.k,
					count: c.count ?? 0,
					dates: c.dates ?? [],
				})),
				candidatesGeneratedAt: new Date().toISOString(),
				requests: tierRequests.map((r) => ({
					keyword: r.keyword,
					from: r.from,
					fromLabel: TIER_LABEL[r.from],
					to: r.to,
					toLabel: TIER_LABEL[r.to],
					reason: r.reason,
					requestedAt: new Date(r.at).toISOString(),
					expiresAt: new Date(r.at + 180000).toISOString(),
					remainingMs: Math.max(0, r.at + 180000 - Date.now()),
				})),
			}
		},

		/** 示例里档位也由主会话决定：界面只提交申请，等放行。 */
		async requestTierChange(params: { keyword: string; tier: Tier; reason?: string }) {
			assertWritable()
			const entry = (state.keyring as any[]).find((e) => e.k === params.keyword)
			if (!entry) throw new Error(`钥匙扣里没有「${params.keyword}」`)
			if (entry.t === params.tier) throw new Error(`「${params.keyword}」已经在${TIER_LABEL[params.tier]}档`)
			const from = entry.t as Tier
			const at = Date.now()
			const next = { keyword: params.keyword, from, to: params.tier, reason: params.reason ?? '', at }
			const index = tierRequests.findIndex((r) => r.keyword === params.keyword)
			if (index >= 0) tierRequests.splice(index, 1, next)
			else tierRequests.push(next)
			pushAudit({
				time: new Date().toISOString(),
				kind: 'keyring-tier-requested',
				detail: `${params.keyword}：${TIER_LABEL[from]} → ${TIER_LABEL[params.tier]} · 待主会话放行 · via=ui`,
				via: 'ui',
			})
			pushNotice({
				time: new Date().toISOString(),
				kind: 'keyring-tier-requested',
				detail: `管理员申请把「${params.keyword}」调到${TIER_LABEL[params.tier]}档 · 示例数据里不会自动放行`,
			})
			return {
				ok: true,
				keyword: params.keyword,
				from,
				to: params.tier,
				requestedAt: new Date(at).toISOString(),
				expiresAt: new Date(at + 180000).toISOString(),
				windowMs: 180000,
				delivered: 'followup',
				queued: false,
				sessionId: '主会话',
			}
		},

		async cancelTierRequest(params: { keyword: string }) {
			assertWritable()
			const index = tierRequests.findIndex((r) => r.keyword === params.keyword)
			if (index < 0) throw new Error('没有待放行的调档申请')
			const [removed] = tierRequests.splice(index, 1)
			pushAudit({ time: new Date().toISOString(), kind: 'keyring-tier-cancelled', detail: `${removed.keyword} · via=ui`, via: 'ui' })
			return { ok: true, keyword: removed.keyword }
		},

		async promoteCandidate(params: { keyword: string }) {
			assertWritable()
			const index = (state.candidates as any[]).findIndex((c) => c.k === params.keyword)
			if (index < 0) throw new Error(`候选里没有「${params.keyword}」`)
			const candidate = (state.candidates as any[]).splice(index, 1)[0]
			// 界面登记不指定档位：示例里按温档放置
			const tier: Tier = 'warm'
			state.keyring.push({ k: candidate.k, t: tier, hits: 0, last: '刚刚' })
			pushAudit({ time: new Date().toISOString(), kind: 'keyring-register', detail: `${candidate.k} · tier=${tier} · via=ui`, via: 'ui' })
			const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 }
			for (const e of state.keyring as any[]) counts[e.t as Tier] += 1
			return {
				entry: {
					keyword: candidate.k,
					tier,
					label: TIER_LABEL[tier],
					note: '由界面从候选登记',
					hits: 0,
					lastHitAt: null,
					registeredAt: new Date().toISOString(),
					updatedAt: new Date().toISOString(),
				},
				created: true,
				counts,
			}
		},

		async recall(params: { query: string; depth?: RecallDepth; limit?: number; maxChars?: number }): Promise<RecallResult> {
			const query = params.query ?? ''
			const depth = params.depth ?? 'segments'
			const tokens = query
				.toLowerCase()
				.split(/[\s,，。、；;：:！？!?.…·\-—_/\\|'"“”‘’()（）【】[\]{}<>《》]+/u)
				.filter((t) => t.length > 0)
			const matched = (state.keyring as any[]).filter((e) => {
				const k = e.k.toLowerCase()
				return query.toLowerCase().includes(k) || tokens.some((t) => t.length >= 2 && k.includes(t))
			})
			const segments: RecallResult['segments'] = []
			for (const day of state.days as any[]) {
				for (const seg of day.segments ?? []) {
					const hay = `${seg.tx} ${(seg.kw as string[]).join(' ')}`.toLowerCase()
					const hit = tokens.some((t) => t.length >= 1 && hay.includes(t))
					if (!hit) continue
					segments.push({
						id: seg.id,
						date: day.d,
						path: `档案楼/二层/${day.d.slice(0, 4)}年${day.d.slice(5, 7)}月${day.d.slice(8, 10)}日-${seg.id.slice(-2)}.md`,
						keywords: seg.kw,
						summary: seg.tx,
						match: 3,
						content: depth === 'segments' || depth === 'originals' ? `# 记忆段 ${seg.id}\n\n- 关键词：${(seg.kw as string[]).join('、')}\n\n---\n\n${seg.tx}` : undefined,
					})
				}
			}
			const limit = params.limit ?? 5
			const picked = segments.slice(0, limit)
			const result: RecallResult = {
				query,
				depth,
				matchedKeywords: matched.map((e) => ({ keyword: e.k, tier: e.t })),
				dates: [],
				segments: picked,
				originals: [],
				notes: [],
			}
			if (matched.length === 0) result.notes.push('没有命中钥匙扣关键词，已退回索引按词匹配。')
			if (picked.length === 0) result.notes.push('索引里没有匹配的记忆段。')
			if (depth === 'originals') {
				for (const seg of picked) {
					const day = findDay(seg.date ?? '')
					if (!day) continue
					const talk = (day.talk as any[]).map((x) => `## ${x.t} ${x.who}\n\n${x.tx}`).join('\n\n')
					result.originals.push({
						date: day.d,
						path: relOfDay(day, '表'),
						innerPath: relOfDay(day, '里'),
						excerpt: talk,
						truncated: false,
					})
				}
			}
			return result
		},

		async notices(params?: { since?: string; limit?: number }): Promise<NoticesView> {
			const base = (state.notices as any[]).map((n) => ({
				id: `${n.time}|${n.kind}|${n.summary}`,
				time: n.time,
				kind: n.kind,
				summary: n.summary,
				mode: n.via,
				sessionId: n.session,
			}))
			const merged = [...notices, ...base]
			return {
				items: merged.slice(0, params?.limit ?? 100),
				pending: [],
				groups: MOCK_AUDIT_ALL_GROUPS,
			}
		},

		async audit(params?: { kinds?: string[]; since?: string; limit?: number }): Promise<AuditView> {
			const base = (state.audit as any[]).map((a) => ({
				time: a.time,
				kind: a.kind,
				detail: a.detail,
			}))
			let merged = [...audit, ...base]
			if (params?.kinds && params.kinds.length > 0) {
				merged = merged.filter((a) => params.kinds!.includes(a.kind))
			}
			return {
				items: merged.slice(0, params?.limit ?? 200),
				groups: MOCK_AUDIT_ALL_GROUPS,
			}
		},

		async rofmReports(params?: { limit?: number }): Promise<{ reports: RofmReport[] }> {
			const reports = (state.rofmRuns as any[]).map((r) => ({
				runId: r.id,
				trigger: r.trigger,
				dryRun: false,
				startedAt: r.started,
				finishedAt: r.started,
				window: { start: r.window.split(' → ')[0], end: r.window.split(' → ')[1] ?? '' },
				source: 'sessionQuery',
				dates: r.dates,
				backups: (r.backups as string[]).length,
				segments: state.counts.segments,
				originals: state.counts.originals,
				candidates: (state.candidates as any[]).length,
				errors: r.errors ?? 0,
				notes: r.notes ?? [],
				selfCheckOk: true,
				selfCheckErrors: 0,
				selfCheckWarnings: 0,
			}))
			return { reports: reports.slice(0, params?.limit ?? 20) }
		},

		async rofmRun(params?: { date?: string; dryRun?: boolean }): Promise<RofmRunReport> {
			const dryRun = params?.dryRun !== false
			if (!dryRun) assertWritable()
			const runId = `preview-${Date.now().toString(16).slice(-6)}`
			if (!dryRun) lastRofmAt = new Date().toISOString()
			return {
				runId,
				trigger: 'ui',
				dryRun,
				startedAt: new Date().toISOString(),
				finishedAt: new Date().toISOString(),
				window: { start: '2026-12-13 17:00:00', end: '2026-12-14 23:55:00' },
				source: 'sessionQuery',
				dates: (state.days as any[])
					.filter((d) => !params?.date || d.d === params.date)
					.map((d) => ({
						date: d.d,
						events: (d.talk as any[]).length + (d.tools as any[]).length,
						sessions: ['主会话'],
						wouldWrite: [
							relOfDay(d, '表'),
							relOfDay(d, '里'),
							`备案/${runId}.md`,
							'索引/索引.json',
							'索引/索引.md',
						],
					})),
				backups: [],
				index: { segments: state.counts.segments, originals: state.counts.originals },
				candidates: (state.candidates as any[]).length,
				errors: [],
				notes: dryRun ? ['dryRun：未写入任何文件'] : ['示例数据：没有真的执行归档'],
			}
		},

		async rofmSelfCheck(params?: { pending?: boolean }): Promise<RofmSelfCheckResult> {
			const checkPending = params?.pending !== false
			const checks: RofmSelfCheckResult['checks'] = [
				{ id: 'mock', title: '示例数据自检', ok: true, warningCount: 0, detail: '示例模式：没有真实的归档文件需要核对' },
			]
			const issues: RofmSelfCheckResult['issues'] = []
			if (checkPending) {
				checks.push({ id: 'pending', title: '有没有还没归档的对话', ok: true, warningCount: 1, detail: '示例模式：不读取真实会话，待归档检查跳过' })
				issues.push({ level: 'warning', check: 'pending', message: '示例模式：不读取真实会话，待归档检查跳过' })
			}
			return {
				ok: true,
				checkedAt: new Date().toISOString(),
				errorCount: 0,
				warningCount: issues.length,
				checks,
				issues,
				stats: {
					segments: state.counts.segments,
					originals: state.counts.originals,
					archiveDates: (state.days as any[]).length,
					stateDates: (state.days as any[]).length,
					reports: (state.rofmRuns as any[]).length,
					atticFiles: 0,
				},
				pending: checkPending
					? { checked: false, events: 0, sessions: 0, dates: [], skipped: 'mock', errors: 0, notes: ['示例模式不读取真实会话'] }
					: null,
			}
		},

		async runCleanup(params?: { dryRun?: boolean }) {
			const dryRun = params?.dryRun === true
			if (dryRun) {
				const byCategory: Record<string, { count: number; bytes: number; label: string }> = {}
				for (const item of mockCleanupItems) {
					const entry = (byCategory[item.category] ??= { count: 0, bytes: 0, label: item.label })
					entry.count += 1
					entry.bytes += item.bytes
				}
				return {
					ok: true,
					dryRun: true,
					mode: 'manual',
					generatedAt: new Date().toISOString(),
					items: clone(mockCleanupItems),
					summary: {
						count: mockCleanupItems.length,
						bytes: mockCleanupItems.reduce((n, i) => n + i.bytes, 0),
						byCategory,
						reports: { rofm: { deleted: 1, kept: 50 }, compaction: { deleted: 0, kept: 50 } },
					},
				}
			}
			assertWritable()
			const removed = mockCleanupItems.map(({ rel, bytes, category, label }) => ({ rel, bytes, category, label }))
			const freedBytes = removed.reduce((n, i) => n + i.bytes, 0)
			const byCategory: Record<string, { count: number; bytes: number; label: string }> = {}
			for (const item of mockCleanupItems) {
				const entry = (byCategory[item.category] ??= { count: 0, bytes: 0, label: item.label })
				entry.count += 1
				entry.bytes += item.bytes
			}
			mockCleanupItems = []
			lastCleanupAt = new Date().toISOString()
			lastCleanupFreedBytes = freedBytes
			pushAudit({
				time: lastCleanupAt,
				kind: 'run-pruned',
				detail: `运行状态清理（手动）：删除 ${removed.length} 项，释放 ${(freedBytes / 1024).toFixed(1)} KB`,
				via: 'ui',
			})
			return {
				ok: true,
				dryRun: false,
				mode: 'manual',
				trigger: 'ui',
				completedAt: lastCleanupAt,
				removed,
				removedCount: removed.length,
				freedBytes,
				byCategory,
				failed: [],
			}
		},

		async persona() {
			const humanContent = `# 人对你的印象卡\n\n> 管理员对智能体的看法。只有管理员能写，主会话只读。\n\n${humanImpressionState.view}\n`
			return {
				files: (['identity', 'habits', 'impression'] as const).map((kind) => {
					const rel = `人格/${PERSONA_FILES[kind]}`
					const declared = personaDeclared.has(rel)
					return {
						kind,
						title: PERSONA_TITLES[kind],
						rel,
						exists: true,
						content: declared ? personaState[kind] : '',
						bytes: personaState[kind].length,
						updatedAt: new Date().toISOString(),
						declared,
						hidden: !declared,
						imports: personaImportsOf(personaState[kind]),
						editable: false,
					}
				}),
				humanImpression: {
					kind: 'theirImpression' as const,
					title: '人对你的印象卡',
					rel: '人格/人对你的印象卡.md',
					exists: true,
					bytes: humanContent.length,
					updatedAt: humanImpressionState.updatedAt,
					content: humanContent,
					view: humanImpressionState.view,
					editable: true,
					readOnlyForAgent: true,
					readAllowedUntil: humanImpressionReadUntil ? new Date(humanImpressionReadUntil).toISOString() : null,
					readAllowedNow: Boolean(humanImpressionReadUntil && humanImpressionReadUntil > Date.now()),
				},
			}
		},

		/** 管理员更新「人对你的印象卡」：重写「管理员对智能体的看法」（只留这一个框；示例数据里记内存）。 */
		async updateHumanImpression(params: { view: string }): Promise<HumanImpressionUpdateResult> {
			assertWritable()
			if (typeof params?.view !== 'string') throw new Error('view 必须是文字')
			const view = params.view.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '')
			if (view.length > 5000) throw new Error('「管理员对智能体的看法」最多 5000 个字')
			humanImpressionState.view = view
			humanImpressionState.updatedAt = new Date().toISOString()
			const content = `# 人对你的印象卡\n\n> 管理员对智能体的看法。只有管理员能写，主会话只读。\n\n${humanImpressionState.view}\n`
			pushAudit({ time: humanImpressionState.updatedAt, kind: 'human-impression-written', detail: '人对你的印象卡 · 更新「管理员对智能体的看法」 · via=ui', via: 'ui' })
			pushNotice({ time: humanImpressionState.updatedAt, kind: 'human-impression-written', summary: '管理员更新了人对你的印象卡', mode: 'followup', sessionId: '主会话' })
			return {
				ok: true,
				rel: '人格/人对你的印象卡.md',
				content,
				view: humanImpressionState.view,
				notified: 'followup',
			}
		},

		async allowHumanImpressionRead(): Promise<AllowHumanImpressionReadResult> {
			assertWritable()
			humanImpressionReadUntil = Date.now() + 15 * 60 * 1000
			const now = new Date().toISOString()
			pushAudit({ time: now, kind: 'human-impression-read-consent', detail: '管理员同意主会话读「人对你的印象卡」· 15 分钟窗口', via: 'ui' })
			pushNotice({ time: now, kind: 'human-impression-read-allowed', summary: '管理员同意你看一眼「人对你的印象卡」', mode: 'followup', sessionId: '主会话' })
			return { ok: true, expiresAt: new Date(humanImpressionReadUntil).toISOString(), windowMs: 15 * 60 * 1000, notified: 'followup', sessionId: '主会话' }
		},

		async attic(params?: { memoryDays?: number; originalDays?: number }): Promise<AtticView> {
			const memoryDays = params?.memoryDays ?? 180
			const originalDays = params?.originalDays ?? 90
			const candidates = mockAtticMoved
				? { segments: [], originals: [], totals: emptyAtticCounts() }
				: {
						segments: mockAtticBaseSegments.filter((seg) => seg.ageDays >= memoryDays),
						originals: mockAtticBaseOriginals.filter((o) => o.ageDays >= originalDays),
						totals: emptyAtticCounts(),
					}
			if (!mockAtticMoved) {
				candidates.totals.segments = candidates.segments.length
				candidates.totals.originalDays = candidates.originals.length
				candidates.totals.tables = candidates.originals.reduce((n, o) => n + o.files.filter((f) => f.kind === 'table').length, 0)
				candidates.totals.inners = candidates.originals.reduce((n, o) => n + o.files.filter((f) => f.kind === 'inner').length, 0)
				candidates.totals.files = candidates.totals.segments + candidates.totals.tables + candidates.totals.inners
				candidates.totals.bytes =
					candidates.segments.reduce((n, seg) => n + seg.bytes, 0) +
					candidates.originals.reduce((n, o) => n + o.files.reduce((m, f) => m + f.bytes, 0), 0)
			}
			const storedSegments = mockAtticMoved
				? mockAtticBaseSegments.map((seg) => ({ ...seg, rel: seg.rel.replace('档案楼/二层/', '阁楼/记忆段/') }))
				: []
			const storedOriginals = mockAtticMoved
				? mockAtticBaseOriginals.map((o) => ({
						date: o.date,
						files: o.files.map((f) => ({ ...f, rel: f.rel.replace('档案楼/一层/', '阁楼/原文/') })),
					}))
				: []
			const counts = emptyAtticCounts()
			counts.segments = storedSegments.length
			counts.originalDays = storedOriginals.length
			counts.tables = storedOriginals.reduce((n, o) => n + o.files.filter((f) => f.kind === 'table').length, 0)
			counts.inners = storedOriginals.reduce((n, o) => n + o.files.filter((f) => f.kind === 'inner').length, 0)
			counts.files = counts.segments + counts.tables + counts.inners
			counts.bytes =
				storedSegments.reduce((n, seg) => n + seg.bytes, 0) +
				storedOriginals.reduce((n, o) => n + o.files.reduce((m, f) => m + f.bytes, 0), 0)
			return {
				dir: '阁楼',
				counts,
				stored: { segments: storedSegments, originals: storedOriginals, counts },
				book: [...atticBook].reverse(),
				totalMoved: bookTotals(atticBook),
				defaults: { memoryDays: 180, originalDays: 90 },
				candidates: {
					memoryDays,
					originalDays,
					originalCutoff: mockDayAdd('2026-12-23', -originalDays),
					segments: candidates.segments,
					originals: candidates.originals,
					totals: candidates.totals,
				},
				usageTracked: 1,
			}
		},

		async atticSweep(params?: { memoryDays?: number; originalDays?: number }): Promise<AtticSweepResult> {
			assertWritable()
			const view = await service.attic(params)
			if (view.candidates.totals.files === 0) return { moved: false, entry: null, skipped: [] }
			const nowIso = new Date().toISOString()
			const entry: AtticEntry = {
				id: `attic-${Date.now()}`,
				at: nowIso,
				timeZone: state.meta.timeZone,
				memoryDays: view.candidates.memoryDays,
				originalDays: view.candidates.originalDays,
				originalCutoff: view.candidates.originalCutoff,
				counts: { ...view.candidates.totals },
				items: [
					...view.candidates.segments.map((seg) => ({
						kind: 'segment' as const,
						id: seg.id,
						date: seg.date,
						seq: seg.seq,
						fileName: seg.fileName,
						from: seg.rel,
						to: seg.rel.replace('档案楼/二层/', '阁楼/记忆段/'),
						bytes: seg.bytes,
						ageDays: seg.ageDays,
						lastUsedAt: seg.lastUsedAt,
					})),
					...view.candidates.originals.map((o) => ({
						kind: 'original' as const,
						date: o.date,
						ageDays: o.ageDays,
						files: o.files.map((f) => ({ ...f, from: f.rel, to: f.rel.replace('档案楼/一层/', '阁楼/原文/') })),
					})),
				],
			}
			atticBook.push(entry)
			mockAtticMoved = true
			pushAudit({ time: nowIso, kind: 'attic-swept', detail: '整理阁楼（示例）：旧记忆段与旧原文已搬进 阁楼/', via: 'ui' })
			return { moved: true, entry, skipped: [] }
		},

		async atticRestore(params: { entryId: string }): Promise<AtticRestoreResult> {
			assertWritable()
			if (typeof params?.entryId !== 'string' || params.entryId.trim() === '') throw new Error('entryId 不能为空')
			const idx = atticBook.findIndex((e) => e.id === params.entryId.trim())
			if (idx < 0) throw new Error(`册子里没有这一条搬入记录：${params.entryId}`)
			const [entry] = atticBook.splice(idx, 1)
			mockAtticMoved = atticBook.length > 0
			pushAudit({ time: new Date().toISOString(), kind: 'attic-restored', detail: '从阁楼搬回（示例）：这一笔文件按原路放回档案楼，册子记录已删', via: 'ui' })
			return { restored: true, entry, files: entry.counts.files, bytes: entry.counts.bytes, remainingEntries: atticBook.length }
		},

		async atticRead(params: { rel: string; maxChars?: number }): Promise<AtticReadResult> {
			if (!params.rel.startsWith('阁楼/')) throw new Error('只能读阁楼里的文件')
			const content =
				params.rel.endsWith('册子.md')
					? '# 阁楼册子（示例）\n\n' + (atticBook.length ? atticBook.map((e) => `- ${e.at}：记忆段 ${e.counts.segments} 段，原文 ${e.counts.originalDays} 天`).join('\n') : '（示例册子还是空的）')
					: `# ${params.rel}（示例）\n\n这是阁楼里的一份示例文件。`
			return { rel: params.rel, bytes: content.length, mtime: new Date().toISOString(), content, truncated: false }
		},

		async memoryRest(): Promise<MemoryRestView> {
			const requested = Boolean(memoryRestRequestedAt)
			return {
				count: 1,
				unlocked: false,
				requested,
				requestedAt: memoryRestRequestedAt ? new Date(memoryRestRequestedAt).toISOString() : null,
				requestExpiresAt: memoryRestRequestedAt ? new Date(memoryRestRequestedAt + 24 * 60 * 60 * 1000).toISOString() : null,
				expiresAt: null,
				windowMs: null,
				items: [],
				declinedToday: false,
				declinedAt: null,
				declinedReason: null,
			}
		},

		async requestMemoryRestOpen(): Promise<MemoryRestRequestResult> {
			assertWritable()
			memoryRestRequestedAt = Date.now()
			const now = new Date().toISOString()
			pushAudit({ time: now, kind: 'memory-rest-open-requested', detail: '管理员请求翻开「不想提起」的记忆段（示例）', via: 'ui' })
			pushNotice({ time: now, kind: 'memory-rest-open-requested', summary: '管理员想翻开标了「不想提起」的记忆段', mode: 'followup', sessionId: '主会话' })
			return { ok: true, count: 1, requested: true, expiresAt: new Date(memoryRestRequestedAt + 24 * 60 * 60 * 1000).toISOString(), windowMs: 24 * 60 * 60 * 1000, delivered: 'followup', sessionId: '主会话' }
		},

		async spaces(): Promise<SpacesView> {
			const homeName: string = state.spaces?.homeName ?? ''
			const build = (id: 'treasure' | 'home', title: string, hint: string) => {
				const declared = spaceDeclared.has(id)
				const agreed = spaceAgreed.has(id)
				const unlocked = spaceUnlocked(id)
				return {
					id,
					title,
					hint,
					locked: !unlocked,
					unlocked,
					declared,
					agreed,
					gate: unlocked ? undefined : spaceGate(id),
					items: unlocked ? spaceItems(id) : undefined,
					homeName: id === 'home' ? homeName : undefined,
				}
			}
			return {
				homeName,
				spaces: [
					build('treasure', '百宝箱', '智能体的私人文件：写的书、画的画、草稿纸。看之前先跟它说一声，它同意才放行。'),
					build('home', '住处', '智能体的家：可以自己命名、布置摆放喜欢的文件/图片。进去之前先跟它说一声，它同意才放行。'),
					{
						id: 'blackbox',
						title: '黑盒',
						hint: '只有智能体能看：日常界面与接口永不向管理员开放；只有两个例外——双方同意的退房行李包、经主会话同意的整屋快照（都原样转运，不拆看）。文件明文存在本机磁盘上，靠设备加密与彼此约定保密。',
						locked: true,
						lockedForever: true,
						unlocked: false,
						declared: false,
						agreed: false,
						note: '只有智能体能看：日常界面与接口不向管理员提供打开、列目录、读文件的入口（直接调接口也会被拒并记进记事簿）；只有两个例外：① 双方同意的退房行李包；② 经主会话同意的整屋快照（同意门槛：黑盒里有文件时，整屋导出必须主会话调用 agree_house_move 同意，30 分钟内有效，不同意就不打包）。两种包里三间私人空间都随包原样转运，界面不列黑盒文件清单、不提供预览，由管理员原样带入新家、不拆看。文件以明文存在本机磁盘上（退房包也是明文 zip），保密靠设备加密与彼此约定。',
						items: [],
					},
				],
			}
		},

		async spaceList(params: { space: SpaceId }): Promise<SpaceListResult> {
			const space = params.space
			if (space === 'blackbox') {
				pushAudit({ time: new Date().toISOString(), kind: 'blackbox-access-denied', detail: 'via=ui · action=list', via: 'ui' })
				throw new Error(BLACKBOX_DENIED)
			}
			if (!SPACE_TITLES[space]) throw new Error(`未知空间：${String(space)}`)
			if (!spaceUnlocked(space)) throw new Error(spaceGate(space))
			return {
				space,
				title: SPACE_TITLES[space],
				items: spaceItems(space),
				homeName: space === 'home' ? state.spaces?.homeName ?? '' : undefined,
			}
		},

		async spaceRead(params: { space: SpaceId; rel: string }): Promise<SpaceReadResult> {
			const space = params.space
			if (space === 'blackbox') {
				pushAudit({ time: new Date().toISOString(), kind: 'blackbox-access-denied', detail: `via=ui · action=read · ${params.rel}`, path: params.rel, via: 'ui' })
				throw new Error(BLACKBOX_DENIED)
			}
			if (!SPACE_TITLES[space]) throw new Error(`未知空间：${String(space)}`)
			if (!spaceUnlocked(space)) throw new Error(spaceGate(space))
			const file = ((state.spaces?.[space] ?? []) as any[]).find((f) => f.rel === params.rel)
			if (!file) throw new Error('文件不存在或不在此空间里')
			const meta = { space, title: SPACE_TITLES[space], rel: file.rel, bytes: file.bytes, mtime: file.mtime, kind: file.kind as 'image' | 'file' }
			if (file.kind === 'image') {
				if (typeof file.svg === 'string') return { ...meta, binary: true, mime: 'image/svg+xml', dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(file.svg)}` }
				return { ...meta, binary: true, tooLarge: true }
			}
			return { ...meta, binary: false, truncated: false, content: String(file.text ?? '') }
		},

		async publicArea(): Promise<PublicAreaView> {
			const rooms = ((state.publicArea ?? []) as any[]).map((r) => publicRoomView(r))
			return { rooms, limit: 3, nameMax: 24, descriptionMax: 240, fileBytesMax: 8 * 1024 * 1024 }
		},

		async createPublicRoom(params: { name: string; description?: string }): Promise<PublicRoom> {
			assertWritable()
			const name = mockRoomName(params.name)
			const rooms = state.publicArea ?? []
			if (rooms.length >= 3) throw new Error('最多三间房，现在已经三间了。先删掉一间，再添新的。')
			if (rooms.some((r: any) => r.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error(`已经有一间叫「${name}」的房了，换个门牌名吧`)
			const room = { name, description: mockDescription(params.description), deleteRequest: null, items: [] as any[] }
			state.publicArea = [...rooms, room]
			return publicRoomView(room)
		},

		async updatePublicRoom(params: { room: string; name?: string; description?: string }): Promise<PublicRoom> {
			assertWritable()
			const hit = findMockRoom(params.room)
			if (params.name !== undefined) {
				const next = mockRoomName(params.name)
				if (next !== hit.name && (state.publicArea as any[]).some((r) => r.name !== hit.name && r.name.toLocaleLowerCase() === next.toLocaleLowerCase())) {
					throw new Error(`已经有一间叫「${next}」的房了，换个门牌名吧`)
				}
				hit.name = next
			}
			if (params.description !== undefined) hit.description = mockDescription(params.description)
			return publicRoomView(hit)
		},

		async putPublicFile(params: { room: string; name: string; content: string; encoding?: 'text' | 'base64' }) {
			assertWritable()
			const hit = findMockRoom(params.room)
			const name = String(params.name ?? '').trim()
			if (name === '' || /[\\/]/.test(name)) throw new Error('name 只能是文件名，不能带目录')
			if (name === '.门牌.json') throw new Error('门牌文件不能当作房间里的东西来写')
			const raw = String(params.content ?? '')
			const kind = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i.test(name) ? 'image' : 'file'
			let bytes = new TextEncoder().encode(raw).length
			let dataUrl: string | undefined
			let text: string | undefined
			if (params.encoding === 'base64') {
				const cleaned = raw.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')
				let bytesArr: Uint8Array
				try {
					const decoded = atob(cleaned)
					bytesArr = Uint8Array.from(decoded, (c) => c.charCodeAt(0))
					bytes = bytesArr.length
				} catch {
					throw new Error('base64 内容不合法')
				}
				if (kind === 'image') {
					dataUrl = raw.startsWith('data:') ? raw : `data:${/\.svg$/i.test(name) ? 'image/svg+xml' : 'image/png'};base64,${cleaned}`
				} else {
					text = new TextDecoder().decode(bytesArr)
				}
			} else {
				text = raw
			}
			if (bytes > 8 * 1024 * 1024) throw new Error('文件太大（上限 8 MB）')
			hit.items = (hit.items ?? []).filter((f: any) => f.name !== name)
			hit.items.push({ name, rel: name, bytes, mtime: new Date().toISOString(), kind, text, dataUrl })
			return { room: hit.name, rel: name, bytes, hash: 'mock' }
		},

		async readPublicFile(params: { room: string; rel: string }): Promise<PublicFileReadResult> {
			const hit = findMockRoom(params.room)
			const file = (hit.items ?? []).find((f: any) => f.rel === params.rel)
			if (!file) throw new Error('文件不存在或不在此空间里')
			const meta: PublicFileReadResult = { room: hit.name, rel: file.rel, bytes: file.bytes, mtime: file.mtime, kind: file.kind, binary: file.kind === 'image' }
			if (file.kind === 'image') {
				if (typeof file.svg === 'string') return { ...meta, mime: 'image/svg+xml', dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(file.svg)}` }
				if (typeof file.dataUrl === 'string') return { ...meta, mime: file.dataUrl.slice(5, file.dataUrl.indexOf(';')), dataUrl: file.dataUrl }
				return { ...meta, tooLarge: true }
			}
			return { ...meta, binary: false, truncated: false, content: String(file.text ?? '') }
		},

		async deletePublicFile(params: { room: string; rel: string }) {
			assertWritable()
			const hit = findMockRoom(params.room)
			const before = (hit.items ?? []).length
			hit.items = (hit.items ?? []).filter((f: any) => f.rel !== params.rel)
			if (hit.items.length === before) throw new Error('文件不存在或不在此空间里')
			return { room: hit.name, rel: params.rel }
		},

		async requestPublicRoomDelete(params: { room: string; reason?: string }) {
			assertWritable()
			const hit = findMockRoom(params.room)
			if (hit.deleteRequest) {
				if (hit.deleteRequest.by === 'admin') return { room: hit.name, requested: true, already: true, by: 'admin' as const }
				throw new Error('这间房已经有一份对方发起的删房申请在等回应：同意就回应同意，不同意就拒绝，不能重复申请。')
			}
			const reason = String(params.reason ?? '').trim().slice(0, 200)
			hit.deleteRequest = { by: 'admin', ...(reason ? { reason } : {}) }
			return { room: hit.name, requested: true, already: false, by: 'admin' as const, deleteRequest: hit.deleteRequest, delivered: 'followup' }
		},

		async decidePublicRoomDelete(params: { room: string; approve?: boolean }) {
			assertWritable()
			const hit = findMockRoom(params.room)
			if (!hit.deleteRequest) throw new Error('现在没有待回应的删房申请')
			if (hit.deleteRequest.by === 'admin') throw new Error('这间房是你这一方发起删的，要等对方同意；你也可以撤回申请。')
			if (params.approve !== true) {
				hit.deleteRequest = null
				return { room: hit.name, deleted: false, declined: true }
			}
			state.publicArea = (state.publicArea as any[]).filter((r) => r.name !== hit.name)
			return { room: hit.name, deleted: true, declined: false }
		},

		async cancelPublicRoomDelete(params: { room: string }) {
			assertWritable()
			const hit = findMockRoom(params.room)
			if (!hit.deleteRequest) throw new Error('这间房现在没有待回应的删房申请')
			if (hit.deleteRequest.by !== 'admin') throw new Error('只有提出删房的那一方可以撤回申请')
			hit.deleteRequest = null
			return { room: hit.name, cancelled: true }
		},

		async importPersona(params) {
			assertWritable()
			const kinds = ['identity', 'habits', 'impression'] as const
			if (!kinds.includes(params.kind)) throw new Error('kind 必须是 identity / habits / impression 之一')
			if (typeof params.fileName !== 'string' || !/\.(txt|md)$/i.test(params.fileName.trim())) {
				throw new Error('只支持导入 .txt 或 .md 文件')
			}
			if (typeof params.content !== 'string' || params.content.trim() === '') throw new Error('文件内容是空的')
			const rel = `人格/${PERSONA_FILES[params.kind]}`
			const id = `pi-mock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
			const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
			const block = `<!-- rwss:persona-import id=${id} begin -->\n〔导入：${params.fileName} · ${stamp}〕\n\n${escapeImportBody(params.content)}\n<!-- rwss:persona-import id=${id} end -->`
			personaState[params.kind] = `${personaState[params.kind].replace(/\n*$/, '')}\n\n${block}\n`
			const summary = `管理员在界面导入人格文件：${PERSONA_TITLES[params.kind]}（${rel}）`
			pushNotice({
				id: `now|persona-imported|${rel}`,
				time: new Date().toISOString(),
				kind: 'persona-imported',
				summary,
				mode: 'followup',
				sessionId: '主会话',
				path: rel,
			})
			pushAudit({
				time: new Date().toISOString(),
				kind: 'persona-imported',
				detail: `${params.kind} · ${params.fileName} · via=ui`,
				path: rel,
				via: 'ui',
			})
			return {
				kind: params.kind,
				title: PERSONA_TITLES[params.kind],
				path: rel,
				id,
				bytes: params.content.length,
				appended: true,
				notified: 'followup',
				queued: false,
			}
		},

		async revertPersonaImport(params) {
			assertWritable()
			const kinds = ['identity', 'habits', 'impression'] as const
			if (!kinds.includes(params.kind)) throw new Error('kind 必须是 identity / habits / impression 之一')
			if (typeof params.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(params.id)) throw new Error('导入 id 不合法')
			const rel = `人格/${PERSONA_FILES[params.kind]}`
			const text = personaState[params.kind]
			const begin = `<!-- rwss:persona-import id=${params.id} begin -->`
			const end = `<!-- rwss:persona-import id=${params.id} end -->`
			const b = text.indexOf(begin)
			const e = b < 0 ? -1 : text.indexOf(end, b + begin.length)
			if (b < 0 || e < 0) throw new Error('找不到这次导入（可能已被主会话改写或撤销）')
			const blockEnd = e + end.length
			const before = text.slice(0, b).replace(/\n+$/, '')
			const after = text.slice(blockEnd).replace(/^\n/, '')
			personaState[params.kind] = `${before}\n${after}`
			const remaining = personaImportsOf(personaState[params.kind]).length
			const summary = `管理员在界面撤销了一次人格文件导入：${PERSONA_TITLES[params.kind]}（${rel}）`
			pushNotice({
				id: `now|persona-import-reverted|${rel}`,
				time: new Date().toISOString(),
				kind: 'persona-import-reverted',
				summary,
				mode: 'followup',
				sessionId: '主会话',
				path: rel,
			})
			pushAudit({
				time: new Date().toISOString(),
				kind: 'persona-import-reverted',
				detail: `${params.kind} · ${params.id} · via=ui`,
				path: rel,
				via: 'ui',
			})
			return {
				kind: params.kind,
				title: PERSONA_TITLES[params.kind],
				path: rel,
				id: params.id,
				bytes: text.slice(b, blockEnd).length,
				remaining,
				notified: 'followup',
				queued: false,
			}
		},

		async writeSharedDiary(params) {
			assertWritable()
			const day = findDay(params.date)
			if (!day) throw new Error(`示例数据里没有 ${params.date} 的共同日记`)
			if (params.section !== '管理员') throw new Error('共同日记的「## 智能体」部分只能由智能体写；管理员只有阅读权限')
			day.sharedAdmin = params.content
			pushAudit({
				time: new Date().toISOString(),
				kind: 'shared-diary-write',
				detail: `${params.date} · ${params.section} · via=ui`,
				via: 'ui',
			})
			return { date: params.date, path: relOfDay(day, 'shared'), section: '管理员', mode: 'replace' }
		},

		async importFile(params) {
			assertWritable()
			const day = findDay(params.date)
			if (!day) throw new Error(`示例数据里没有 ${params.date} 这天`)
			const name = params.fileName
			let path = ''
			let target: 'table' | 'inner' | undefined
			let appended = false
			let notified: string | undefined
			if (params.layer === 'layer1') {
				// 一层：并入当天的表层或里层原文（示例数据里各存一份）
				const toInner = params.target === 'inner'
				const key = toInner ? 'innerExtra' : 'tableExtra'
				const list = (day[key] ??= []) as any[]
				appended = list.length > 0
				list.push({ name, tx: params.content })
				if (toInner) day.inner = true
				else day.table = true
				path = relOfDay(day, toInner ? '里' : '表')
				target = toInner ? 'inner' : 'table'
			} else if (params.layer === 'layer2') {
				const seq = (day.segments ?? []).length + 1
				const id = `${params.date.replace(/-/g, '')}-${String(seq).padStart(2, '0')}`
				day.segments = [...(day.segments ?? []), { id, kw: params.keywords ?? [], tx: params.content }]
				day.segs = seq
				path = `档案楼/二层/${day.d.slice(0, 4)}年${day.d.slice(5, 7)}月${day.d.slice(8, 10)}日-${String(seq).padStart(2, '0')}.md`
			} else if (params.layer === 'layer3') {
				appended = Boolean(day.sharedAdmin)
				day.sharedAdmin = `${day.sharedAdmin ? day.sharedAdmin + '\n\n' : ''}〔导入：${name}〕\n\n${params.content}`
				day.shared = true
				path = relOfDay(day, 'shared')
			} else {
				appended = Boolean(day.privText)
				day.privText = `${day.privText ? day.privText + '\n\n' : ''}〔导入：${name}〕\n\n${params.content}`
				day.priv = true
				path = relOfDay(day, 'priv')
				notified = 'detected-only'
				pushNotice({
					id: `now|detected-only|${path}`,
					time: new Date().toISOString(),
					kind: 'detected-only',
					summary: `私人日记 ${path} 被管理员侧修改`,
					mode: 'followup',
					sessionId: '主会话',
					path,
				})
			}
			pushAudit({
				time: new Date().toISOString(),
				kind: 'file-imported',
				detail: `${params.layer} · ${params.date} · ${name} · via=ui`,
				via: 'ui',
			})
			return { layer: params.layer, date: params.date, path, target, bytes: params.content.length, appended, notified }
		},

		async updateCompaction(params) {
			assertWritable()
			if (params.reset) compactionOverride = {}
			else {
				for (const [k, v] of Object.entries(params)) {
					if (v !== undefined) compactionOverride[k] = v
				}
			}
			pushAudit({
				time: new Date().toISOString(),
				kind: 'compaction-settings-changed',
				detail: (params.reset ? '恢复默认' : Object.keys(params).join('、')) + ' · via=ui',
				via: 'ui',
			})
			return {
				settings: { ...compactionDefaults, ...compactionOverride } as ConfigView['compaction'],
				overridden: Object.keys(compactionOverride),
			}
		},

		async config(): Promise<ConfigView> {
			const meta = state.meta
			return {
				root: meta.root,
				timeZone: meta.timeZone,
				dailyAt: meta.dailyAt,
				dailyAtDefault: '23:55',
				dailyAtOverridden: meta.dailyAt !== '23:55',
				terms: { ...termsState },
				dayStartHour: meta.dayStartHour,
				backupSinceHour: meta.backupSinceHour,
				maxCatchUpDays: meta.maxCatchUpDays,
				catchUpOnStart: meta.catchUpOnStart,
				dedupWindowMs: meta.dedupWindowMs,
				aiTouchWindowMs: meta.aiTouchWindowMs,
				sleepLeadMinutes: meta.sleepLeadMinutes,
				watchIntervalMs: meta.watchIntervalMs,
				mainSessionId: meta.mainSessionId,
				adminOpenPrefix: meta.adminOpenPrefix,
				weeklyReview: {
					...weeklyState,
					overridden: weeklyState.enabled !== weeklyDefaults.enabled || weeklyState.weekday !== weeklyDefaults.weekday || weeklyState.time !== weeklyDefaults.time,
					default: { ...weeklyDefaults },
					nextRunAt: weeklyState.enabled ? `示例 ${weekdayName(weeklyState.weekday)} ${weeklyState.time}` : null,
				},
				compaction: { ...compactionDefaults, ...compactionOverride } as ConfigView['compaction'],
				compactionOverridden: Object.keys(compactionOverride),
				features: meta.features,
				sealed: sealState.sealed,
				compat: mockCompat,
				engines: { dsh: meta.engines },
				ui: { enabled: true, host: '127.0.0.1', port: 0 },
			}
		},

		/** 前台桌全景（示例）：当前指针、候选顶层桌、待同意征询、换桌簿与默认文案。 */
		async frontDesk(): Promise<FrontDeskView> {
			return frontDeskView()
		},

		/** 管理员发起换桌征询：只有已锁定主桌时可用；只登记 pending + 通知当前主桌，指针不动。 */
		async requestFrontDesk(params) {
			assertWritable()
			if (frontDeskCurrent?.source !== 'front-desk') {
				throw new Error('当前没有明确主桌：请先在设置页「锁定主桌」，或使用「急救改派」。常规换桌征询要等当前主桌同意才生效。')
			}
			const targetId = frontDeskExtractId(params.sessionId)
			if (!targetId) throw new Error('请填入要搬去的那张桌的 session ID（或含有 session-… 的会话地址）')
			const reasonText = typeof params.reason === 'string' ? params.reason.trim() : ''
			if (Array.from(reasonText).length > 500) throw new Error('原因太长（上限 500 字）')
			if (frontDeskRequest) throw new Error('已有一条待同意的换桌征询；请先撤回，或等旧主桌答复/过期后再发起。')
			const old = frontDeskCurrent
			if (!old) throw new Error('当前没有可作为旧主桌的主桌会话，无法发起换桌征询')
			if (targetId === old.sessionId) throw new Error('目标桌就是当前主桌，不用搬')
			const target = FRONT_DESK_DESKS.find((desk) => desk.sessionId === targetId)
			if (!target) {
				throw new Error(`找不到目标桌 ${targetId}，或它不是一张可用的顶层根桌（子智能体会话、已删除会话不能当桌）`)
			}
			const pickText = (value: string | undefined, fallback: string) =>
				typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback
			const nowMs = Date.now()
			const createdAt = new Date(nowMs).toISOString()
			const expiresAt = new Date(nowMs + 7 * 24 * 60 * 60 * 1000).toISOString()
			const requestId = `fd-mock-${nowMs.toString(36)}`
			const oldDesk: FrontDeskDesk = {
				sessionId: old.sessionId,
				title: old.title,
				shortId: old.shortId,
				live: old.live,
				createdAt: old.createdAt,
				lastActiveAt: old.lastActiveAt,
				snippet: old.snippet,
			}
			const targetDesk: FrontDeskDesk = { ...target }
			frontDeskRequest = {
				id: requestId,
				old: oldDesk,
				target: targetDesk,
				reason: reasonText,
				texts: {
					ask: pickText(params.askText, frontDeskTemplates.askText),
					old: pickText(params.oldText, frontDeskTemplates.oldText),
					new: pickText(params.newText, frontDeskTemplates.newText),
				},
				createdAt,
				expiresAt,
			}
			frontDeskOutbox = [
				{
					id: `fdn-mock-${nowMs.toString(36)}`,
					sessionId: old.sessionId,
					role: 'ask',
					kind: 'front-desk-ask',
					summary: `如我所书·换桌征询：${old.title} → ${target.title}`,
					createdAt,
				},
			]
			frontDeskHistory = [
				{
					at: createdAt,
					event: 'requested',
					requestId,
					by: 'admin',
					bySessionId: null,
					from: { sessionId: old.sessionId, title: old.title },
					to: { sessionId: target.sessionId, title: target.title },
					reason: reasonText || null,
					summary: `如我所书·换桌征询：${old.title} → ${target.title}`,
				},
				...frontDeskHistory,
			].slice(0, 20)
			frontDeskUpdatedAt = createdAt
			pushAudit({
				time: createdAt,
				kind: 'front-desk-requested',
				detail: `${old.title} → ${target.title} · 待旧主桌同意 · via=ui`,
				via: 'ui',
			})
			pushNotice({
				time: createdAt,
				kind: 'front-desk-requested',
				summary: `管理员发起换桌征询：${old.title} → ${target.title}（示例里不会自动同意）`,
			})
			return frontDeskView()
		},

		/**
		 * 管理员急救改派 / 锁定主桌：直接指定一张顶层桌为主桌并立即生效，不需要旧主桌同意。
		 * 必须填原因且 confirm=true；清空待同意征询，写入 emergency-changed 历史与审计。
		 */
		async emergencySetMainDesk(params) {
			assertWritable()
			if (!params || typeof params !== 'object') throw new Error('参数必须是对象')
			if (params.confirm !== true) throw new Error('急救改派 / 锁定主桌需要二次确认（confirm=true）')
			const reasonText = typeof params.reason === 'string' ? params.reason.trim() : ''
			if (reasonText === '') throw new Error('急救改派 / 锁定主桌必须填写原因')
			if (Array.from(reasonText).length > 500) throw new Error('原因太长（上限 500 字）')
			const targetId = frontDeskExtractId(params.sessionId)
			if (!targetId) throw new Error('请填入要设为主桌的那张桌的 session ID（或含有 session-… 的会话地址）')
			const target = FRONT_DESK_DESKS.find((desk) => desk.sessionId === targetId)
			if (!target) {
				throw new Error(`找不到目标桌 ${targetId}，或它不是一张可用的顶层根桌（子智能体会话、已删除会话不能当桌）`)
			}
			const previous = frontDeskCurrent
			const oldMain = previous?.source === 'front-desk' ? previous : null
			if (oldMain?.sessionId === targetId) throw new Error('目标桌就是当前已锁定的主桌，不用改派')
			const nowMs = Date.now()
			const nowIso = new Date(nowMs).toISOString()
			const via = oldMain ? 'emergency' : 'initial-lock'
			const label = oldMain ? '急救改派' : '锁定主桌'
			const pendingBefore = frontDeskRequest
			frontDeskRequest = null
			frontDeskOutbox = frontDeskOutbox.filter((item) => item.kind !== 'front-desk-ask')
			frontDeskCurrent = {
				...target,
				source: 'front-desk',
				since: nowIso,
				by: { kind: 'admin', via },
				reason: reasonText,
				requestId: null,
			}
			// 旧主桌（若有）与新主桌各留一条待投递通知；示例模式不会真的注入，只展示队列。
			if (oldMain) {
				frontDeskOutbox = [
					...frontDeskOutbox,
					{
						id: `fdn-mock-old-${nowMs.toString(36)}`,
						sessionId: oldMain.sessionId,
						role: 'old',
						kind: 'front-desk-notice',
						summary: `如我所书·换桌小纸条：管理员把主桌改派到 ${target.title}`,
						createdAt: nowIso,
					},
				]
			}
			frontDeskOutbox = [
				...frontDeskOutbox,
				{
					id: `fdn-mock-new-${nowMs.toString(36)}`,
					sessionId: target.sessionId,
					role: 'new',
					kind: 'front-desk-notice',
					summary: `如我所书·换桌小纸条：你已成为主桌（${oldMain?.title ?? '原无主桌'} → ${target.title}）`,
					createdAt: nowIso,
				},
			]
			if (pendingBefore) {
				frontDeskHistory = [
					{
						at: nowIso,
						event: 'stale',
						requestId: pendingBefore.id,
						by: 'system',
						bySessionId: null,
						from: { sessionId: pendingBefore.old.sessionId, title: pendingBefore.old.title },
						to: { sessionId: pendingBefore.target.sessionId, title: pendingBefore.target.title },
						reason: '管理员急救改派',
						summary: '管理员急救改派，待同意的换桌征询失效',
					},
					...frontDeskHistory,
				].slice(0, 20)
				pushAudit({
					time: nowIso,
					kind: 'front-desk-stale',
					detail: `${pendingBefore.old.title} → ${pendingBefore.target.title} · 管理员急救改派，待同意的换桌征询失效 · via=ui-emergency`,
					via: 'ui-emergency',
				})
			}
			frontDeskHistory = [
				{
					at: nowIso,
					event: 'emergency-changed',
					requestId: null,
					by: 'admin',
					bySessionId: null,
					from: oldMain ? { sessionId: oldMain.sessionId, title: oldMain.title } : null,
					to: { sessionId: target.sessionId, title: target.title },
					reason: reasonText,
					summary: `${label}：${oldMain ? `「${oldMain.title}」→ ` : ''}「${target.title}」`,
				},
				...frontDeskHistory,
			].slice(0, 20)
			frontDeskUpdatedAt = nowIso
			pushAudit({
				time: nowIso,
				kind: 'front-desk-emergency-changed',
				detail: `${oldMain ? `${oldMain.title} → ` : '（无主桌）→ '}${target.title} · ${label} · via=ui`,
				via: 'ui',
			})
			pushNotice({
				time: nowIso,
				kind: 'front-desk-emergency-changed',
				summary: `管理员${label}：${oldMain ? `${oldMain.title} → ` : ''}${target.title}`,
			})
			return frontDeskView()
		},

		/** 撤回还没被旧主桌答应的换桌征询；指针本来就没动。 */
		async cancelFrontDeskRequest(params: { reason?: string } = {}) {
			assertWritable()
			const pending = frontDeskRequest
			if (!pending) throw new Error('现在没有待同意的换桌征询')
			const nowIso = new Date().toISOString()
			frontDeskRequest = null
			frontDeskOutbox = frontDeskOutbox.filter((item) => item.kind !== 'front-desk-ask')
			frontDeskHistory = [
				{
					at: nowIso,
					event: 'cancelled',
					requestId: pending.id,
					by: 'admin',
					bySessionId: null,
					from: { sessionId: pending.old.sessionId, title: pending.old.title },
					to: { sessionId: pending.target.sessionId, title: pending.target.title },
					reason: typeof params.reason === 'string' && params.reason.trim() !== '' ? params.reason.trim() : null,
					summary: `管理员撤回了搬到「${pending.target.title}」的换桌征询`,
				},
				...frontDeskHistory,
			].slice(0, 20)
			frontDeskUpdatedAt = nowIso
			pushAudit({
				time: nowIso,
				kind: 'front-desk-cancelled',
				detail: `${pending.old.title} → ${pending.target.title} · via=ui`,
				via: 'ui',
			})
			return frontDeskView()
		},

		/** 保存 / 恢复换桌默认文案：空串 = 这一项恢复默认，reset=true = 五段全部恢复。 */
		async updateFrontDeskTemplates(params) {
			assertWritable()
			const nowIso = new Date().toISOString()
			const changed: string[] = []
			if (params.reset === true) {
				frontDeskTemplates = { ...FRONT_DESK_DEFAULTS }
				frontDeskTemplatesOverridden = []
				changed.push(...FRONT_DESK_TEMPLATE_KEYS)
			} else {
				const next: FrontDeskTemplates = { ...frontDeskTemplates }
				let nextOverridden = [...frontDeskTemplatesOverridden]
				for (const key of FRONT_DESK_TEMPLATE_KEYS) {
					if (!Object.prototype.hasOwnProperty.call(params, key)) continue
					const value = params[key]
					if (value === undefined) continue
					if (typeof value !== 'string' || value.trim() === '') {
						next[key] = FRONT_DESK_DEFAULTS[key]
						nextOverridden = nextOverridden.filter((k) => k !== key)
						changed.push(key)
						continue
					}
					next[key] = frontDeskCheckTemplate(value)
					if (!nextOverridden.includes(key)) {
						nextOverridden = [...nextOverridden, key]
					}
					changed.push(key)
				}
				frontDeskTemplates = next
				frontDeskTemplatesOverridden = nextOverridden
			}
			frontDeskUpdatedAt = nowIso
			pushAudit({
				time: nowIso,
				kind: 'front-desk-templates-changed',
				detail: (params.reset === true ? '恢复默认' : changed.join('、') || '无变化') + ' · via=ui',
				via: 'ui',
			})
			return frontDeskView()
		},

		async terms(): Promise<TermsView> {
			return {
				terms: { ...termsState },
				overridden: termsState.agent !== DEFAULT_TERMS.agent ? ['agent'] : [],
				defaults: { ...DEFAULT_TERMS },
				owners: { agent: 'admin', admin: 'agent' },
				agentTermSource: '运行/terms.json',
				adminTermSource: '人格/我这个人.md · ## 称呼',
				agentTermEditable: true,
				adminTermEditable: false,
			}
		},

		async updateTerms(params: { agent?: string; reset?: boolean }) {
			assertWritable()
			if (params && (params as any).admin !== undefined) {
				throw new Error('「对管理员的称呼」归主会话自己写（在「我这个人」的 ## 称呼 里），管理员只读，界面不能改')
			}
			let changed = false
			if (params?.reset) {
				termsState.agent = DEFAULT_TERMS.agent
				changed = true
			} else if (params?.agent !== undefined) {
				const text = String(params.agent).trim()
				if (text === '' || text === DEFAULT_TERMS.agent) termsState.agent = DEFAULT_TERMS.agent
				else {
					if (hasSourceWord(text)) throw new Error('称呼里不能再出现「智能体」或旧称「AI」')
					termsState.agent = text
				}
				changed = true
			}
			if (changed) {
				pushAudit({ time: new Date().toISOString(), kind: 'terms-changed', detail: '对智能体的称呼 → ' + termsState.agent + ' · via=ui', via: 'ui' })
			}
			return {
				terms: { ...termsState },
				overridden: termsState.agent !== DEFAULT_TERMS.agent ? ['agent'] : [],
				changed: termsState.agent !== DEFAULT_TERMS.agent ? ['agent'] : [],
				notified: 'followup',
			}
		},

		async schedule(): Promise<ScheduleView> {
			const entries = ((state.schedule ?? []) as any[]).map((entry) => ({ ...entry, inherited: true }))
			const tz = state.meta.timeZone || 'Asia/Shanghai'
			const day = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date())
			const wake = entries.find((e) => e.slot === 'wake') ?? null
			const sleep = entries.find((e) => e.slot === 'sleep') ?? null
			const meals = entries.filter((e) => e.slot === 'meal').sort((a, b) => String(a.time).localeCompare(String(b.time)))
			const missing: string[] = []
			const missingLabels: string[] = []
			if (!wake) {
				missing.push('wake')
				missingLabels.push('醒来')
			}
			if (!sleep) {
				missing.push('sleep')
				missingLabels.push('睡觉')
			}
			if (meals.length === 0) {
				missing.push('meal')
				missingLabels.push('吃饭')
			}
			const mins = (t: string) => {
				const [h, m] = String(t).split(':').map(Number)
				return h * 60 + m
			}
			const sleepMinutes = wake && sleep ? (mins(wake.time) - mins(sleep.time) + 1440) % 1440 : null
			const calendar = buildMockScheduleCalendar(day, entries)
			const todayCell = calendar.days.find((item) => item.date === day)
			return {
				day,
				source: 'base',
				planned: false,
				plannedAt: null,
				inherit: { wake: true, sleep: true, meals: true },
				baseCount: entries.length,
				entries,
				foundation: {
					complete: missing.length === 0,
					missing,
					missingLabels,
					issues: [],
					sleepMinutes,
					wake: wake ? { id: wake.id, time: wake.time } : null,
					sleep: sleep ? { id: sleep.id, time: sleep.time } : null,
					meals: meals.map((m) => ({ id: m.id, time: m.time })),
					tomorrowWake: null,
				},
				relay: {
					active: true,
					firstWake: { id: `mock-wake-${day}`, kind: 'wake', date: day, time: '07:30', event: '醒来' },
					rest: todayCell?.rest ?? null,
				},
				calendar,
			}
		},

		/** 醒来页预览（示例）：按示例数据现算，与宿主 lib/returning.js 同口径。 */
		async returningPreview(): Promise<ReturningPreview> {
			return mockReturningPreview()
		},

		/** 休息段状态（示例数据里永远不在休息；真实状态由宿主按醒睡接力算）。 */
		async restState(): Promise<RestState> {
			return {
				resting: false,
				mainSessionId: null,
				since: null,
				until: null,
				window: '',
				now: new Date().toISOString(),
				letters: [],
				deliveredCount: 0,
				limits: { maxChars: 500, maxItems: 10 },
			}
		},

		/** 示例数据里没有真的休息段；留话只在真实宿主里可用。 */
		async leaveRestLetter(): Promise<RestState> {
			assertWritable()
			throw new Error('示例数据里不在休息段，留不了话')
		},

		async deleteRestLetter(): Promise<RestState> {
			assertWritable()
			throw new Error('示例数据里没有休息时留言')
		},

		async hubAdmin(): Promise<HubAdminView> {
			const slotDefs = [
				{ slot: 'ear-mouth', title: '耳 + 口', summary: '听作息通道，收到日终信号后落盘自己的运行账。', generic: false, module: { id: 'dsh-ru-shi-wo-wen', name: '如是我闻', version: '0.1.2', capabilities: ['listen', 'speak', 'rest-state-reader', 'rhythm-event-listener', 'daily-close-handler'] } },
				{ slot: 'eyes', title: '眼', summary: '看屏幕、页面与画面；与其他槽位不互斥。', generic: false, module: null },
				{ slot: 'hands-feet', title: '手 + 脚', summary: '操作界面、移动与执行；合体槽。', generic: false, module: null },
				{ slot: 'blank-1', title: '空白槽位', summary: '通用空位；器官接入后显示其身份。', generic: true, module: null },
				{ slot: 'blank-2', title: '空白槽位', summary: '通用空位；器官接入后显示其身份。', generic: true, module: null },
				{ slot: 'blank-3', title: '空白槽位', summary: '通用空位；器官接入后显示其身份。', generic: true, module: null },
				{ slot: 'blank-4', title: '空白槽位', summary: '通用空位；器官接入后显示其身份。', generic: true, module: null },
			] as const
			const resting = false
			return {
				available: true,
				package: 'dsh-ru-wo-su-shu',
				version: '0.9.4',
				title: '如我所书 · 中枢',
				service: 'shengWuZhong',
				namespace: 'shengWuZhong',
				protocol: 1,
				scheduleOffSlots: [...hubScheduleOffSlots],
				disabledSlots: [...hubScheduleOffSlots],
				connections: clone(hubConnections),
				lifecycleFile: '运行/中枢/器官接入记录.jsonl',
				management: {
					scheduleToggle: true,
					slotToggle: true,
					rhythmRefresh: true,
					lifecycleLimit: 50,
					scheduleGate: true,
					dailyCloseSignal: 'daily-close',
					scheduleBoundaryEvents: ['sleep', 'rest-start', 'rest-end', 'wake'],
					scheduleEvents: ['sleep', 'rest-start', 'rest-end', 'wake', 'reminder'],
					organEvents: ['sleep', 'rest-start', 'rest-end', 'wake', 'reminder', 'daily-close'],
					note: '开关只停止继续向该器官传递作息 / 节律信息，不断开插件登记，也不影响醒来页主动采集；真实 rofm 日终（含停机补跑）成功后会另发 daily-close 信号。接入记录只保存器官真实接入与断开，器官自身运行账由器官插件记录。',
				},
				state: {
					resting,
					phase: 'active',
					day: '2026-12-26',
					time: '10:30',
					timeZone: 'Asia/Shanghai',
					window: '23:30–07:30',
					relayActive: true,
					mainDesk: { sessionId: 'desk-main', locked: true, title: '主桌', source: 'front-desk' },
					next: { kind: 'sleep', date: '2026-12-26', time: '23:30', source: 'schedule' },
				},
				slots: slotDefs.map((item, order) => {
					const scheduleEnabled = !hubScheduleOffSlots.has(item.slot)
					return {
						slot: item.slot,
						order,
						title: item.title,
						summary: item.summary,
						reserved: item.slot === 'eyes' || item.slot === 'hands-feet',
						generic: item.generic,
						overlaps: [],
						scheduleEnabled,
						eventEnabled: scheduleEnabled,
						schedulePaused: resting,
						deliveryState: !item.module
							? 'empty'
							: !scheduleEnabled
								? 'schedule-off'
								: resting
									? 'schedule-paused'
									: 'active',
						filled: Boolean(item.module),
						available: !item.module,
						blockedBy: null,
						module: item.module
							? { ...item.module, slot: item.slot, registeredAt: '2026-12-26T01:10:00.000Z', hasOnEvent: true, hasWakeContent: false }
							: null,
					}
				}),
			}
		},

		async updateHubSlot(params: { slot: string; eventEnabled: boolean; reason?: string }): Promise<HubAdminView> {
			assertWritable()
			if (params.eventEnabled) hubScheduleOffSlots.delete(params.slot)
			else hubScheduleOffSlots.add(params.slot)
			return this.hubAdmin()
		},

		async refreshHub(): Promise<HubAdminView> {
			assertWritable()
			return this.hubAdmin()
		},

		async updateDailyAt(params: { dailyAt?: string; reset?: boolean }) {
			assertWritable()
			if (params.reset) state.meta.dailyAt = '23:55'
			else if (typeof params.dailyAt === 'string' && params.dailyAt.trim() !== '') state.meta.dailyAt = params.dailyAt.trim()
			pushAudit({
				time: new Date().toISOString(),
				kind: 'daily-at-changed',
				detail: `日终时间 → ${state.meta.dailyAt} · via=ui`,
				via: 'ui',
			})
			return {
				dailyAt: state.meta.dailyAt,
				overridden: state.meta.dailyAt !== '23:55',
				default: '23:55',
				nextRunAt: '2026-12-18 23:55',
			}
		},

		async updateWeeklyReview(params: { enabled?: boolean; weekday?: number; time?: string; reset?: boolean }) {
			assertWritable()
			if (params.reset) Object.assign(weeklyState, weeklyDefaults)
			if (params.enabled !== undefined) weeklyState.enabled = Boolean(params.enabled)
			if (params.weekday !== undefined) {
				if (!Number.isInteger(params.weekday) || params.weekday < 0 || params.weekday > 6) throw new Error('weekday 必须是 0（周日）到 6（周六）')
				weeklyState.weekday = params.weekday
			}
			if (params.time !== undefined) {
				if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(params.time.trim())) throw new Error('time 必须是 HH:mm（24 小时制）')
				weeklyState.time = params.time.trim()
			}
			pushAudit({ time: new Date().toISOString(), kind: 'weekly-review-changed', detail: `周回顾 → ${weekdayName(weeklyState.weekday)} ${weeklyState.time} · via=ui`, via: 'ui' })
			return {
				...weeklyState,
				overridden: weeklyState.enabled !== weeklyDefaults.enabled || weeklyState.weekday !== weeklyDefaults.weekday || weeklyState.time !== weeklyDefaults.time,
				default: { ...weeklyDefaults },
				nextRunAt: weeklyState.enabled ? `示例 ${weekdayName(weeklyState.weekday)} ${weeklyState.time}` : null,
			}
		},

		async changeRoot(params: { root: string; migrate?: boolean }) {
			assertWritable()
			const root = String(params?.root ?? '').trim()
			if (root === '') throw new Error('新根目录不能为空')
			pushAudit({ time: new Date().toISOString(), kind: 'root-changed', detail: `根目录 → ${root}${params?.migrate ? '（整屋复制）' : ''} · via=ui`, via: 'ui' })
			return { root, previousRoot: '~/.dsh/ru-wo-su-shu', migrated: params?.migrate === true, requiresRestart: true }
		},

		async moving() {
			// 示例里约 5 秒后模拟主会话同意（真实宿主里等主会话调用 agree_house_move）
			if (moveExportReq && moveExportReq.status === 'pending') {
				if (Date.now() > Date.parse(moveExportReq.expiresAt)) {
					moveExportReq = { ...moveExportReq, status: 'expired' }
				} else if (moveExportAutoAt !== null && Date.now() >= moveExportAutoAt) {
					const nowIso = new Date().toISOString()
					const fileName = `如我所书-搬家-${nowIso.slice(0, 10).replace(/-/g, '')}.zip`
					const pkg = { fileName, file: `运行/搬家/${fileName}`, bytes: 24680, sha256: '示例', createdAt: nowIso }
					moveExportReq = { ...moveExportReq, status: 'packaged', aiAgreed: true, aiAgreedAt: nowIso, aiReason: '同意，原样转运', package: pkg }
					moveLast = { fileName, bytes: 24680, sha256: '示例', createdAt: nowIso, counts: { files: 42, bytes: 24680, persona: 3, segments: 17, keyring: state.keyring.length }, homeName: '示例住处' }
					pushAudit({ time: nowIso, kind: 'house-move-export-approved', detail: '整屋导出（含黑盒）· 主会话同意 · via=ui', via: 'ui' })
					pushAudit({ time: nowIso, kind: 'house-move-exported', detail: '整屋打包（含黑盒，示例） · via=ui', via: 'ui' })
				}
			}
			return {
				home: { pristine: false, segments: state.days.length, originals: state.days.length, shared: 3, private: 2, keyring: state.keyring.length, persona: 3, spaces: 4, publicArea: ((state.publicArea ?? []) as any[]).reduce((n, r) => n + 1 + (r.items?.length ?? 0), 0) },
				checkout: { request: checkoutRequest, windowMs: 1800000 },
				moveExport: { request: moveExportReq, windowMs: 1800000, blackbox: { files: 2, bytes: 4096 } },
				move: moveLast,
				rofm: { lastRunAt: lastRofmAt, running: false, sealed: sealState.sealed },
				seal: { ...sealState },
				backups: mockBackupStats(),
				archiveUsage: {
					audit: { bytes: 128 * 1024, files: 3 },
					backups: { ...mockBackupStats(), keep: 15 },
				},
				limits: { downloadBase64: 10 * 1024 * 1024 },
			}
		},

		async sealHome(params: { note?: string } = {}) {
			if (sealState.sealed) return { seal: { ...sealState }, changed: false }
			sealState = { sealed: true, at: new Date().toISOString(), note: (params.note ?? '').trim().slice(0, 200), sealedBy: 'admin', retired: false, irreversible: false }
			pushAudit({ time: new Date().toISOString(), kind: 'house-sealed', detail: '原屋已封存（示例） · via=ui', via: 'ui' })
			return { seal: { ...sealState }, changed: true }
		},

		async unsealHome() {
			if (!sealState.sealed) return { seal: { ...sealState }, changed: false }
			if (sealState.retired) throw new Error('这个家已经随退房永久封存（不可逆），不能解除封存；原屋保持只读，行李包已交付。')
			sealState = { sealed: false, at: null, note: '' }
			pushAudit({ time: new Date().toISOString(), kind: 'house-unsealed', detail: '已解除封存（示例） · via=ui', via: 'ui' })
			return { seal: { ...sealState }, changed: true }
		},

		async exportMove(params?: { reason?: string }): Promise<MoveExportResult> {
			assertWritable()
			if (moveExportReq && (moveExportReq.status === 'pending' || moveExportReq.status === 'packaged')) {
				return { needsConsent: true, request: moveExportReq, windowMs: 1800000, existing: true, blackbox: { files: 2, bytes: 4096 } }
			}
			const now = new Date()
			const nowIso = now.toISOString()
			moveExportReq = {
				id: 'me-demo001',
				reason: String(params?.reason ?? '').trim(),
				createdAt: nowIso,
				expiresAt: new Date(now.getTime() + 1800000).toISOString(),
				aiAgreed: false,
				aiAgreedAt: null,
				aiReason: '',
				status: 'pending',
				blackboxFiles: 2,
				package: null,
			}
			moveExportAutoAt = Date.now() + 5000
			pushAudit({ time: nowIso, kind: 'house-move-export-requested', detail: '整屋导出（含黑盒 2 个文件）· 等主会话同意 · via=ui', via: 'ui' })
			pushNotice({ time: nowIso, kind: 'house-move-export-requested', summary: '管理员申请整屋导出（含黑盒 2 个文件），请主会话调用 agree_house_move 同意或不同意', mode: 'followup', sessionId: '主会话' })
			return { needsConsent: true, request: moveExportReq, windowMs: 1800000, blackbox: { files: 2, bytes: 4096 } }
		},

		async cancelMoveExport(params?: { reason?: string }) {
			assertWritable()
			if (!moveExportReq || moveExportReq.status !== 'pending') throw new Error('没有待处理的整屋导出申请（已打包或已结束的不能撤回）')
			moveExportReq = { ...moveExportReq, status: 'cancelled' }
			moveExportAutoAt = null
			pushAudit({ time: new Date().toISOString(), kind: 'house-move-export-cancelled', detail: (params?.reason ? params.reason + ' · ' : '') + '管理员撤回 · via=ui', via: 'ui' })
			return { request: moveExportReq, windowMs: 1800000 }
		},

		async downloadMove() {
			return { tooLarge: false, fileName: moveLast?.fileName ?? '如我所书-搬家-示例.zip', bytes: 22, base64: EMPTY_ZIP }
		},

		async requestCheckout(params: { reason?: string; audit?: ArchiveChoice; backups?: ArchiveChoice } = {}) {
			assertWritable()
			const selection = {
				audit: params.audit === 'take' || params.audit === 'destroy' ? params.audit : 'leave',
				backups: params.backups === 'take' || params.backups === 'destroy' ? params.backups : 'leave',
			}
			if (checkoutRequest && (checkoutRequest.status === 'pending' || checkoutRequest.status === 'approved')) {
				if (checkoutRequest.by === 'ai') {
					checkoutRequest.adminAgreed = true
					checkoutRequest.selection = { ...(checkoutRequest.selection ?? { audit: 'leave', backups: 'leave' }), ...selection }
					checkoutRequest.status = 'packaged'
					checkoutRequest.package = mockPackage(checkoutRequest.selection)
				} else if (!checkoutRequest.aiAgreed) {
					checkoutRequest.selection = { ...(checkoutRequest.selection ?? { audit: 'leave', backups: 'leave' }), ...selection }
				}
				return { request: checkoutRequest, windowMs: 1800000 }
			}
			checkoutRequest = {
				id: 'co-示例0001',
				by: 'admin',
				reason: params.reason ?? '',
				createdAt: new Date().toISOString(),
				expiresAt: new Date(Date.now() + 1800000).toISOString(),
				adminAgreed: true,
				aiAgreed: false,
				selection,
				status: 'pending',
				delivered: false,
				deliveredAt: null,
				deliveredBy: null,
				canConfirmDelivery: false,
				package: null,
			}
			return { request: checkoutRequest, windowMs: 1800000 }
		},

		async approveCheckout(params: { approve?: boolean; reason?: string; audit?: ArchiveChoice; backups?: ArchiveChoice } = {}) {
			assertWritable()
			if (!checkoutRequest) throw new Error('没有待处理的退房申请')
			if (params.approve === false) checkoutRequest.status = 'denied'
			else {
				const override: any = {}
				if (params.audit === 'leave' || params.audit === 'take' || params.audit === 'destroy') override.audit = params.audit
				if (params.backups === 'leave' || params.backups === 'take' || params.backups === 'destroy') override.backups = params.backups
				checkoutRequest.selection = { ...(checkoutRequest.selection ?? { audit: 'leave', backups: 'leave' }), ...override }
				checkoutRequest.adminAgreed = true
				checkoutRequest.aiAgreed = true
				checkoutRequest.status = 'packaged'
				checkoutRequest.package = mockPackage(checkoutRequest.selection)
				checkoutRequest.canConfirmDelivery = true
				// 示例：模拟打包成功后的旧备份裁剪（剩最新 15 份）。
				if (mockBackupRuns > 15) mockBackupRuns = 15
			}
			return { request: checkoutRequest, windowMs: 1800000 }
		},

		async cancelCheckout() {
			assertWritable()
			if (checkoutRequest && checkoutRequest.status !== 'packaged' && checkoutRequest.status !== 'delivered') checkoutRequest.status = 'cancelled'
			return { request: checkoutRequest, windowMs: 1800000 }
		},

		async retryCheckoutPackage() {
			assertWritable()
			if (!checkoutRequest) throw new Error('还没有退房申请')
			if (checkoutRequest.status === 'delivered') throw new Error('行李包已经确认交付，不能重新打包')
			checkoutRequest.status = 'packaged'
			checkoutRequest.canConfirmDelivery = true
			checkoutRequest.package = mockPackage(checkoutRequest.selection)
			return { request: checkoutRequest, windowMs: 1800000 }
		},

		async confirmCheckoutDelivered() {
			if (!checkoutRequest) throw new Error('没有退房申请')
			if (checkoutRequest.status === 'delivered') {
				return { request: checkoutRequest, seal: { ...sealState }, changed: false, alreadyDelivered: true, destroyed: { audit: false, backups: false } }
			}
			if (checkoutRequest.status !== 'packaged') throw new Error('行李包还没生成并通过校验，不能确认交付')
			const nowIso = new Date().toISOString()
			const sel = checkoutRequest.selection ?? { audit: 'leave', backups: 'leave' }
			const destroyed = { audit: sel.audit === 'destroy', backups: sel.backups === 'destroy' }
			sealState = {
				sealed: true,
				at: nowIso,
				note: '退房确认交付，原屋永久封存',
				sealedBy: 'admin',
				retired: true,
				irreversible: true,
				retiredAt: nowIso,
				retiredBy: 'house-checkout',
				retiredReason: '退房行李包已确认交付',
				checkoutId: checkoutRequest.id,
			}
			if (destroyed.backups) mockBackupRuns = 0
			checkoutRequest.status = 'delivered'
			checkoutRequest.delivered = true
			checkoutRequest.deliveredAt = nowIso
			checkoutRequest.deliveredBy = 'admin'
			checkoutRequest.canConfirmDelivery = false
			pushAudit({ time: nowIso, kind: 'house-checkout-delivered', detail: '退房行李包已确认交付（示例）· 原屋永久封存、销钥匙 · via=ui', via: 'ui' })
			pushAudit({ time: nowIso, kind: 'house-checkout-retired', detail: '原屋永久封存（不可逆，示例）', via: 'ui' })
			return { request: checkoutRequest, seal: { ...sealState }, changed: true, alreadyDelivered: false, destroyed }
		},

		async downloadCheckout() {
			return { tooLarge: false, fileName: '如我所书-退房-示例.zip', bytes: 22, base64: EMPTY_ZIP }
		},

		async inspectPackage() {
			return {
				fileName: '如我所书-退房-示例.zip',
				kind: 'checkout',
				createdAt: new Date().toISOString(),
				homeName: '示例住处',
				counts: { files: 18, bytes: 12345, persona: 3, segments: 8, keyring: 5 },
				files: 18,
				bytes: 22,
				hasConsent: true,
				includesPrivateSpaces: true,
			}
		},

		async checkinPackage() {
			assertWritable()
			pushAudit({ time: new Date().toISOString(), kind: 'house-checkin', detail: '一键入住（示例） · via=ui', via: 'ui' })
			return {
				kind: 'checkout',
				imported: 18,
				bytes: 12345,
				backup: null,
				before: { pristine: true, segments: 0, originals: 0, shared: 0, private: 0, keyring: 0, persona: 0, spaces: 0 },
				after: { pristine: false, segments: 8, originals: 2, shared: 1, private: 1, keyring: 5, persona: 3, spaces: 4 },
				homeName: '示例住处',
				createdAt: new Date().toISOString(),
			}
		},

		async constitution(): Promise<ConstitutionView> {
			// 示例里约 4 秒后模拟主会话也签了（真实宿主里等主会话 sign_constitution）
			if (constitutionState.draft && constitutionState.draft.adminSign && !constitutionState.draft.agentSign && constitutionAutoAgentAt !== null && Date.now() >= constitutionAutoAgentAt) {
				constitutionState.draft.agentSign = { at: new Date().toISOString(), reason: '同意（示例里模拟主会话签署）' }
				constitutionAutoAgentAt = null
				mockActivateConstitution()
			}
			return mockConstitutionView()
		},

		/** 管理员起草 / 替换 0 级宪法草案。 */
		async saveConstitutionDraft(params: { content: string; reason?: string }): Promise<ConstitutionView> {
			assertWritable()
			const text = String(params?.content ?? '').trim()
			if (text === '') throw new Error('草案正文不能是空的')
			if (text.length > 20000) throw new Error('0 级宪法草案最多 20000 字')
			const now = new Date().toISOString()
			constitutionState.draft = {
				text,
				hash: mockHash(text),
				by: 'admin',
				at: now,
				reason: String(params?.reason ?? '').trim().slice(0, 200),
				adminSign: null,
				agentSign: null,
			}
			constitutionAutoAgentAt = null
			pushAudit({ time: now, kind: 'constitution-draft-proposed', detail: 'by=admin · 待双方签署 · via=ui', via: 'ui' })
			pushNotice({ time: now, kind: 'constitution-draft-proposed', summary: '管理员起草了 0 级宪法草案，请主会话用 propose_constitution 查看、sign_constitution 签署或否决', mode: 'followup', sessionId: '主会话' })
			return mockConstitutionView()
		},

		/** 管理员签署（approve=false = 否决，草案作废）；双方都签才生效。 */
		async signConstitution(params: { approve?: boolean; reason?: string }): Promise<ConstitutionView> {
			assertWritable()
			const draft = constitutionState.draft
			if (!draft) throw new Error('没有待签署的 0 级宪法草案')
			const approve = params?.approve !== false
			const now = new Date().toISOString()
			const reason = String(params?.reason ?? '').trim().slice(0, 200)
			if (!approve) {
				constitutionState.draft = null
				constitutionAutoAgentAt = null
				pushAudit({ time: now, kind: 'constitution-draft-rejected', detail: 'by=admin' + (reason ? ' · ' + reason : '') + ' · via=ui', via: 'ui' })
				return mockConstitutionView()
			}
			draft.adminSign = { at: now, reason }
			if (draft.agentSign) {
				constitutionAutoAgentAt = null
				mockActivateConstitution()
			} else {
				constitutionAutoAgentAt = Date.now() + 4000
				pushAudit({ time: now, kind: 'constitution-signed', detail: 'by=admin · 等主会话签署 · via=ui', via: 'ui' })
			}
			return mockConstitutionView()
		},
	}

	/** 示例里的 0 级宪法视图（与 lib/ui-service.js 的 constitution() 同形）。 */
	function mockConstitutionView(): ConstitutionView {
		const version = constitutionState.version
		const rulesNow = (state.constitution as string[]).slice()
		const draft = constitutionState.draft
		const header = `<!-- 如我所书 · 0 级宪法 · 第 ${version} 版 · 双方同意于 ${constitutionState.agreedOn} -->\n`
		const body = `# 0 级宪法（如我所书）\n\n> 红线内容，由管理员与主会话共同起草、双方签署后生效。触及本文件、约定或红线内容，要商量，不能单独做决定。\n\n${rulesNow.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n`
		const draftView = draft
			? {
					text: draft.text,
					hash: draft.hash,
					by: draft.by,
					at: draft.at,
					reason: draft.reason,
					adminSigned: Boolean(draft.adminSign),
					agentSigned: Boolean(draft.agentSign),
					adminSign: draft.adminSign,
					agentSign: draft.agentSign,
					waitingFor: draft.adminSign && draft.agentSign ? 'both' : draft.adminSign ? 'agent' : draft.agentSign ? 'admin' : 'both',
				}
			: null
		return {
			rel: '~/.dsh/AGENTS.md',
			mirrorRel: '0级宪法/AGENTS.md',
			draftRel: '0级宪法/草案.md',
			global: true,
			content: header + body,
			rules: rulesNow,
			mirrorInSync: true,
			active: true,
			activeVersion: version,
			activeAt: constitutionState.agreedOn,
			version: { version, agreedOn: constitutionState.agreedOn },
			draft: draftView as any,
			suggestions: (state.constitution as string[]).slice(),
			history: constitutionState.history.slice(),
		}
	}

	function mockActivateConstitution() {
		const draft = constitutionState.draft
		if (!draft) return
		const now = new Date()
		const y = now.getFullYear()
		const mm = String(now.getMonth() + 1).padStart(2, '0')
		const dd = String(now.getDate()).padStart(2, '0')
		const today = `${y}-${mm}-${dd}`
		const prev = constitutionState.version
		const rules = draft.text
			.split('\n')
			.map((line: string) => /^\s*\d+\s*[.、)]\s+(.+)$/.exec(line)?.[1]?.trim() ?? '')
			.filter(Boolean)
		if (rules.length > 0) state.constitution = rules
		constitutionState.history.unshift({ name: `第${prev}版.md`, version: prev, rel: `0级宪法/历史/第${prev}版.md` })
		constitutionState.version = prev + 1
		constitutionState.agreedOn = today
		constitutionState.draft = null
		constitutionAutoAgentAt = null
		pushAudit({ time: now.toISOString(), kind: 'constitution-activated', detail: `第 ${prev + 1} 版 · 双方同意于 ${today} · via=ui`, via: 'ui' })
		pushNotice({ time: now.toISOString(), kind: 'constitution-activated', summary: `0 级宪法第 ${prev + 1} 版已生效（双方签署于 ${today}）`, mode: 'followup', sessionId: '主会话' })
	}

	function mockHash(text: string): string {
		let h = 2166136261
		for (let i = 0; i < text.length; i += 1) {
			h ^= text.charCodeAt(i)
			h = Math.imul(h, 16777619) >>> 0
		}
		return 'h' + h.toString(16)
	}

	return service
}

function suggestionsOf(keyring: any[]): string[] {
	const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 }
	for (const e of keyring) counts[e.t as Tier] += 1
	const out: string[] = []
	if (counts.hot > 10) out.push(`热档 ${counts.hot} 条，超过上限 10，建议把长期不用的降到温/冷`)
	if (counts.hot < 5) out.push(`热档 ${counts.hot} 条，少于建议下限 5，可把常用关键词升到热`)
	if (counts.warm > 25) out.push(`温档 ${counts.warm} 条，超过上限 25，建议把低频的降到冷`)
	const stale = keyring.filter((e) => e.t === 'hot' && (e.hits ?? 0) === 0)
	if (stale.length) out.push(`热档中有 ${stale.length} 条从未命中：${stale.slice(0, 8).map((e) => e.k).join('、')}`)
	return out
}

function renderLayer(day: any, layer: '表' | '里' | 'shared' | 'priv'): string {
	const cn = `${day.d.slice(0, 4)}年${day.d.slice(5, 7)}月${day.d.slice(8, 10)}日`
	if (layer === 'shared') {
		return `# 共同日记 ${cn}\n\n## 智能体\n\n${day.sharedAI ?? ''}\n\n## 管理员\n\n${day.sharedAdmin ?? ''}\n`
	}
	if (layer === 'priv') {
		const text = typeof day.privText === 'string' ? day.privText : ''
		return `# 私人日记 ${cn}\n\n${text}\n`
	}
	const lines = [
		`# ${cn} — ${layer === '表' ? '表层原文' : '里层原文'}`,
		'',
		'> 由 rofm 生成；同一批事件重跑得到完全相同的文件。',
		'',
	]
	for (const t of day.talk ?? []) {
		lines.push(`## ${t.t} ${t.who}`, '', t.tx, '')
	}
	if (layer === '里') {
		for (const tool of day.tools ?? []) {
			lines.push(`### ${tool.t} 工具调用 ${tool.name}`, '', '```json', tool.args ?? '{}', '```', '')
		}
	}
	// 导入的原文：只出现在选中的那一份里
	for (const x of (layer === '表' ? day.tableExtra : layer === '里' ? day.innerExtra : null) ?? []) {
		lines.push(`## 导入：${x.name}`, '', x.tx, '')
	}
	return `${lines.join('\n').trimEnd()}\n`
}
