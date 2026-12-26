/**
 * UI 宿主服务：界面取数的唯一接口。
 *
 * 设计原则（见 UI设计方案.md §8）：
 *   - 界面只通过这一组方法取数，不直接读文件；
 *   - 读操作优先，写操作只有几个（declareOpen / requestTierChange / cancelTierRequest / promoteCandidate / rofmRun …），
 *     每一个都写审计并标 `via: ui`；
 *   - 不 import 任何 `@deepseek-ai/*` 包，跨 DSH 版本稳定。
 *
 * 方法一览：
 *   overview()                 状态条 + 四层计数 + 钥匙扣计数 + rofm 状态
 *   dates({ month })           某月每天有哪些层的文件
 *   read({ rel, maxChars })    读档案楼内的一个文件（越界拒绝）
 *   declareOpen({ rel, note }) 管理员侧打开私人日记 / 人格文件 / 宪法：登记声明 + 通知主会话
 *   keyring()                  钥匙扣条目、各档计数、分档建议、候选、待放行的调档申请
 *   requestTierChange({ keyword, tier, reason }) 管理员申请改档（声明，不直接改）
 *   cancelTierRequest({ keyword })               撤回还没放行的申请
 *   promoteCandidate({ keyword })                候选登记为正式关键词（不指定档位）
 *   recall({ query, ... })     复用工具的检索引擎（预览，不计命中）
 *   notices({ since, limit })  通知流水
 *   audit({ kinds, since })    审计记录
 *   rofmReports({ limit })     运行历史
 *   rofmRun({ date, dryRun })  手动运行 / 预览
 *   config()                   只读配置 + 可复制的 YAML 片段
 *   persona()                  人格三份的元信息；没有生效中的声明就不给正文
 *   importPersona({ kind, fileName, content }) 导入 .md / .txt 到人格文件（追加 + 通知主会话）
 * @module
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { SECTION_HEADING_ADMIN, SECTION_HEADING_AGENT, appendImportBlock, escapeSectionHeadings, hasImportMarker, normalizeAgentHeading, renderImportBlock, replaceSectionKeepingImports } from './imports.js'
import { withRootLock } from './lock.js'
import { appendBackfillLog, isBackfill } from './backfill-log.js'
import { readAuditRecent } from './audit.js'
import { dirUsage, executeRunCleanup, planRunCleanup, storageUsage } from './housekeeping.js'
import { PERSONA_KINDS, PERSONA_TITLES, importPersonaFile, readHumanImpression, readPersonaFile, revertPersonaImportFile, writeHumanImpression } from './persona.js'
import { scheduleIdOf } from './diary-guard.js'
import { dayPlanInfo, effectiveEntries, findEntry, foundationStatus, loadEntries, scheduleFile } from './schedule.js'
import { relayActive, relayCalendar, relayFirstWake, relayRestForDay } from './schedule-relay.js'
import { buildReturningPage, readReturningState } from './returning.js'
import {
	deleteRestLetter as deleteRestLetterFile,
	leaveRestLetter as leaveRestLetterFile,
	MAX_PENDING_REST_LETTERS,
	MAX_REST_LETTER_CHARS,
	pendingRestLetters,
	restLettersView,
	restNow,
	restWindowText,
} from './rest-letters.js'
import { DEFAULT_TERMS, loadTerms, overriddenTerms, saveTerms } from './terms.js'
import {
	CONSTITUTION_SUGGESTIONS,
	listConstitutionHistory,
	parseConstitutionVersion,
	proposeConstitution,
	readConstitutionState,
	signConstitution,
} from './constitution.js'
import { createMoveExport } from './move-export.js'
import { atticRead as atticReadFile, atticView, originalWriteTarget, restoreAttic, sweepAttic } from './attic.js'
import { createPaths, isConstitutionPath, isPersonaPath, isPrivateDiaryPath, displayPath, relOf, resolveInRoot, resolveTarget, spaceKindOfPath } from './paths.js'
import { expandRootPath, writeRootChoice } from './root-choice.js'
import { SPACES, SPACE_IDS, listSpaceFiles, readHomeName, readSpaceFile, spaceTitle } from './spaces.js'
import {
	cancelRoomDelete,
	createPublicRoom,
	decideRoomDelete,
	deleteRoomFile,
	PUBLIC_FILE_BYTES_MAX,
	PUBLIC_ROOM_DESC_MAX,
	PUBLIC_ROOM_NAME_MAX,
	publicAreaView,
	putRoomFile,
	readRoomFile,
	requestRoomDelete,
	updatePublicRoom,
} from './public-area.js'
import { recall } from './recall.js'
import { loadMemoryRest, restingIdSet, segmentIdFromFileName } from './memory-rest.js'
import { loadCompactionSettings, loadDailyAt, loadWeeklyReview, saveCompactionSettings, saveDailyAt, saveWeeklyReview } from './settings.js'
import { selfCheckRofm } from './rofm-check.js'
import { createCheckout } from './checkout.js'
import { assertNotSealed, isSealed, loadSeal, sealHome as sealHomeFile, unsealHome as unsealHomeFile } from './seal.js'
import { checkinHousePackage, checkinHousePackageFromFile, createHousePackage, inspectHome, readHousePackage } from './house-package.js'
import { backupStats } from './backups.js'
import {
	TIER_LABEL,
	TIERS,
	loadKeyring,
	nextSegmentSeq,
	parseSegment,
	normalizeKeyword,
	registerKeyword,
	renderSegmentFile,
	setKeywordTier,
	summaryOf,
	tierCounts,
	tierSuggestions,
	upsertOriginalForDate,
	upsertSegment,
} from './store.js'
import { sharedDiaryTemplate, upsertSection } from './tools.js'
import {
	addDays,
	cnDate,
	dateKey,
	ensureDir,
	isRecord,
	isoTime,
	localTimeToMs,
	pad2,
	parseDateKey,
	readJson,
	readTextCapped,
	readTextIfExists,
	realPathOf,
	safeFileName,
	sliceChars,
	stripControls,
	writeFileAtomic,
	writeJson,
} from './util.js'

/** 通知流水的类别：审计里表示「通知」的那几种记录。 */
const NOTICE_KINDS = new Set([
	'notice-delivered',
	'notice-queued',
	'private-diary-admin-change',
	'admin-open-declared',
	'admin-open-declared-only',
	'admin-open-confirmed',
	'persona-imported',
	'persona-import-reverted',
	'persona-admin-change',
	'space-admin-change',
	'shared-diary-write',
	'weekly-review',
	'weekly-review-reminder',
	'constitution-write-unauthorized',
	'terms-changed',
	'daily-at-changed',
	'schedule-reminder',
	'day-end-wake-question',
	'front-desk-notice',
	'human-impression-written',
	'constitution-draft-proposed',
	'constitution-signed',
	'constitution-activated',
	'constitution-draft-rejected',
	'house-move-export-requested',
	'house-move-export-approved',
	'house-move-export-denied',
	'house-move-export-cancelled',
	'house-move-exported',
])

/** 界面上的「审计类别」分组。 */
const AUDIT_GROUPS = Object.freeze({
	access: [
		'private-diary-ai-access',
		'private-diary-ai-write-detected',
		'persona-ai-access',
		'persona-ai-write-detected',
		'space-ai-access',
		'space-ai-write-detected',
		'admin-open-confirmed',
		'admin-open-agreed',
	],
	declared: [
		'admin-open-declared',
		'admin-open-declared-only',
		'admin-open-paired',
		'admin-open-blocked',
		'admin-open-stripped',
		'keyring-tier-requested',
	],
	write: [
		'private-diary-write',
		'private-diary-admin-change',
		'self-note-left',
		'self-note-cleared',
		'shared-diary-write',
		'file-imported',
		'memory-segment-written',
		'persona-write',
		'persona-imported',
		'persona-import-reverted',
		'persona-admin-change',
		'impression-observed',
		'impression-consolidated',
		'human-impression-written',
		'habit-checked-in',
		'space-admin-change',
		'space-file-written',
		'home-named',
		'keyring-register',
		'keyring-set-tier',
		'keyring-tier-agreed',
		'keyring-tier-denied',
		'keyring-tier-cancelled',
		'house-move-exported',
		'house-checkout-requested',
		'house-checkout-agreed',
		'house-checkout-denied',
		'house-checkout-cancelled',
		'house-checkout-packaged',
		'house-checkout-package-failed',
		'house-checkout-repackage',
		'house-checkout-retired',
		'house-checkout-delivered',
		'house-checkout-delivery-failed',
		'house-backups-pruned',
		'ui-bridge-retired',
	],
	guard: ['constitution-write-denied', 'self-destruct-denied', 'blackbox-access-denied', 'main-desk-denied'],
	rofm: ['rofm-run', 'rofm-run-failed'],
	compaction: ['compaction-run', 'compaction-failed', 'compaction-unsupported'],
	settings: [
		'terms-changed',
		'daily-at-changed',
		'schedule-added',
		'schedule-updated',
		'schedule-removed',
		'schedule-day-planned',
		'schedule-relay-set',
		'schedule-open-agreed',
		'schedule-reminder',
		'schedule-reminder-missed',
		'sleep-winddown',
		'sleep-winddown-missed',
		'schedule-catchup-injected',
		'tomorrow-wake-set',
		'tomorrow-wake-cleared',
		'day-end-wake-question',
		'returning-injected',
		'keyring-cue-injected',
		'compaction-settings-changed',
		'weekly-review-changed',
	],
	constitution: [
		'constitution-placed',
		'constitution-draft-proposed',
		'constitution-signed',
		'constitution-activated',
		'constitution-draft-rejected',
		'house-move-export-requested',
		'house-move-export-approved',
		'house-move-export-denied',
		'house-move-export-cancelled',
	],
	frontDesk: [
		'front-desk-requested',
		'front-desk-changed',
		'front-desk-rejected',
		'front-desk-cancelled',
		'front-desk-expired',
		'front-desk-stale',
		'front-desk-emergency-changed',
		'front-desk-pointer-cleared',
		'front-desk-templates-changed',
		'front-desk-notice',
		'front-desk-agent-move-limited',
	],
	desk: ['go-to-desk-started', 'go-to-desk-returned', 'go-to-desk-failed', 'desk-delegation-sent', 'desk-delegation-replied', 'desk-delegation-failed'],
	attic: ['attic-swept', 'attic-restored'],
	notice: [...NOTICE_KINDS],
	maintenance: ['run-pruned', 'audit-rotated', 'audit-archived'],
})

/** 记事簿主打的两个分组：安全审计（默认显示）与行为记录（默认折叠）。 */
const AUDIT_SECURITY_KINDS = Object.freeze([
	...new Set([
		...AUDIT_GROUPS.access,
		...AUDIT_GROUPS.declared,
		...AUDIT_GROUPS.guard,
		'sealed-write-denied',
		'constitution-placed',
		'constitution-draft-proposed',
		'constitution-signed',
		'constitution-activated',
		'constitution-draft-rejected',
		'constitution-consent',
		'constitution-write-unauthorized',
		'schedule-open-agreed',
		'keyring-tier-requested',
		'keyring-tier-agreed',
		'keyring-tier-denied',
		...AUDIT_GROUPS.frontDesk,
		'house-move-export-requested',
		'house-move-export-approved',
		'house-move-export-denied',
		'house-move-export-cancelled',
		'memory-rest-open-requested',
		'memory-rest-open-agreed',
		'memory-rest-open-declined',
		'memory-rest-access-denied',
		'memory-rest-opened',
		'memory-rest-read',
		'human-impression-read-consent',
		'human-impression-read',
		'human-impression-read-denied',
	]),
])

const AUDIT_BEHAVIOR_KINDS = Object.freeze([
	...new Set([
		...AUDIT_GROUPS.write,
		...AUDIT_GROUPS.settings,
		...AUDIT_GROUPS.notice,
		...AUDIT_GROUPS.rofm,
		...AUDIT_GROUPS.compaction,
		...AUDIT_GROUPS.desk,
		...AUDIT_GROUPS.attic,
		'memory-rested',
		'memory-rest-restored',
		'side-note-left',
		'desk-notes-injected',
		'rest-letter-left',
		'rest-letter-retracted',
		'rest-letters-injected',
		'keyring-cue-injected',
	]),
])

const AUDIT_ALL_GROUPS = Object.freeze({
	...AUDIT_GROUPS,
	security: [...AUDIT_SECURITY_KINDS],
	behavior: [...AUDIT_BEHAVIOR_KINDS],
})

function listDir(dir) {
	try {
		return readdirSync(dir)
	} catch {
		return []
	}
}

function countFiles(dir, suffix) {
	return listDir(dir).filter((n) => n.endsWith(suffix)).length
}

/**
 * @param {{ paths: any, config: any, audit: any, logger: any, rofm: any, guard: any, notifier: any }} deps
 */
export function createUiService({ paths, config, audit, logger, rofm, guard, notifier, frontDesk, hub = null, state, refreshScheduler, hostCompat, retireHooks }) {
	const tz = config.timeZone
	const now = () => Date.now()
	const checkout = createCheckout({ paths, audit, notifier, logger, config, retireHooks })
	const moveExport = createMoveExport({ paths, audit, notifier, logger, config })
	/** 当前生效的周回顾设置（界面改过就是改过的）。 */
	const currentWeekly = () => loadWeeklyReview(paths, config)
	/** 当前生效的日终时间（界面改过就是改过的）。 */
	const currentDailyAt = () => loadDailyAt(paths, config)
	/** 休息段 + 休息时留言（原型）：给浏览器里输入框 dock 与管理员界面共用一份只读形状。 */
	const restStateView = () => {
		const nowMs = now()
		const rest = restNow(paths, { now: nowMs, timeZone: tz })
		const main = typeof frontDesk?.mainSessionId === 'function' ? frontDesk.mainSessionId() : null
		const letters = restLettersView(paths, { timeZone: tz })
		return {
			resting: rest.resting,
			mainSessionId: typeof main === 'string' && main !== '' ? main : null,
			since: rest.since,
			until: rest.until,
			window: rest.resting ? restWindowText(rest) : '',
			now: rest.at,
			letters: letters.pending,
			deliveredCount: letters.delivered.length,
			limits: { maxChars: MAX_REST_LETTER_CHARS, maxItems: MAX_PENDING_REST_LETTERS },
		}
	}

	/** 下一次 rofm 的运行时刻（今天 dailyAt；已过则明天）。N6 修复：按配置时区计算，不用系统时区。 */
	function nextRunAt(at = now()) {
		const clock = currentDailyAt().value.split(':').map((n) => Number(n))
		const hour = clock[0] ?? config.dailyClock.hour
		const minute = clock[1] ?? config.dailyClock.minute
		const today = dateKey(at, tz)
		let key = today
		let ms = localTimeToMs({ ...parseDateKey(today), hour, minute }, tz)
		if (ms <= at) {
			key = addDays(today, 1)
			ms = localTimeToMs({ ...parseDateKey(key), hour, minute }, tz)
		}
		return {
			at: `${key} ${pad2(hour)}:${pad2(minute)}`,
			iso: new Date(ms).toISOString(),
		}
	}

	/** 下一次周回顾提醒（按当前生效设置；关闭时返回 null）。 */
	function nextWeeklyAt(at = now()) {
		const weekly = currentWeekly()
		if (!weekly.enabled) return null
		const [hour, minute] = weekly.time.split(':').map((n) => Number(n))
		let key = dateKey(at, tz)
		for (let i = 0; i < 8; i++) {
			const p = parseDateKey(key)
			const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()
			const ms = localTimeToMs({ ...p, hour, minute }, tz)
			if (dow === weekly.weekday && ms > at) return { at: `${key} ${weekly.time}`, iso: new Date(ms).toISOString() }
			key = addDays(key, 1)
		}
		return null
	}

	/** 备份窗口起点（昨天 backupSinceHour，或上次运行时刻，取更早者）。N6 修复：按配置时区。 */
	function windowStart(stateData, at = now()) {
		const today = dateKey(at, tz)
		const yesterday = addDays(today, -1)
		const p = parseDateKey(yesterday)
		let start = localTimeToMs({ ...p, hour: config.backupSinceHour }, tz)
		const lastRunAt = stateData.lastRunAt ? Date.parse(stateData.lastRunAt) : Number.NaN
		if (Number.isFinite(lastRunAt) && lastRunAt < start) start = lastRunAt
		const floor = at - config.maxCatchUpDays * 86400000
		if (start < floor) start = floor
		return start
	}

	function layerCounts() {
		const originals = listDir(paths.originalsDir)
		let originalFiles = 0
		// N13 修复：originalDays 按文件名里的不同日期计数，此前误按月目录计数（365 天显示成 12）。
		const days = new Set()
		for (const month of originals) {
			const dir = join(paths.originalsDir, month)
			let isDir = false
			try {
				isDir = statSync(dir).isDirectory()
			} catch {
				isDir = false
			}
			if (!isDir) continue
			for (const n of listDir(dir)) {
				if (!n.endsWith('.md')) continue
				originalFiles += 1
				const dm = /^(\d{4})年(\d{2})月(\d{2})日—/.exec(n)
				if (dm) days.add(`${dm[1]}-${dm[2]}-${dm[3]}`)
			}
		}
		const resting = restingIdSet(paths)
		const segments = listDir(paths.segmentsDir).filter((n) => n.endsWith('.md') && !resting.has(segmentIdFromFileName(n)))
		return {
			originals: originalFiles,
			originalDays: days.size,
			segments: segments.length,
			shared: countFiles(paths.sharedDir, '.md'),
			private: countFiles(paths.privateDir, '.md'),
		}
	}

	/** 某个月的每一天：各层是否有文件。 */
	function datesInMonth(month) {
		const m = /^(\d{4})-(\d{2})$/.exec(String(month ?? ''))
		if (!m) throw new Error('month 必须是 YYYY-MM')
		// N10 修复：月份必须 01–12，此前 2026-13 也被接受。
		const mo = Number(m[2])
		if (mo < 1 || mo > 12) throw new Error('month 的月份必须是 01–12')
		const key = `${m[1]}-${m[2]}`
		const monthDir = `${m[1]}年—${m[2]}月`
		const table = new Set()
		const inner = new Set()
		const tableDir = join(paths.originalsDir, monthDir)
		for (const name of listDir(tableDir)) {
			const dm = /^(\d{4})年(\d{2})月(\d{2})日—(表|里)\.md$/.exec(name)
			if (!dm) continue
			const d = `${dm[1]}-${dm[2]}-${dm[3]}`
			if (dm[4] === '表') table.add(d)
			else inner.add(d)
		}
		const resting = restingIdSet(paths)
		const segFiles = new Map()
		for (const name of listDir(paths.segmentsDir)) {
			const dm = /^(\d{4})年(\d{2})月(\d{2})日-(\d{2,})\.md$/.exec(name)
			if (!dm) continue
			const id = `${dm[1]}${dm[2]}${dm[3]}-${dm[4]}`
			if (resting.has(id)) continue
			const d = `${dm[1]}-${dm[2]}-${dm[3]}`
			const list = segFiles.get(d) ?? []
			list.push(`档案楼/二层/${name}`)
			segFiles.set(d, list)
		}
		const shared = new Set()
		for (const name of listDir(paths.sharedDir)) {
			const dm = /^(\d{4})年(\d{2})月(\d{2})日\.md$/.exec(name)
			if (dm) shared.add(`${dm[1]}-${dm[2]}-${dm[3]}`)
		}
		const priv = new Set()
		for (const name of listDir(paths.privateDir)) {
			const dm = /^(\d{4})年(\d{2})月(\d{2})日\.md$/.exec(name)
			if (dm) priv.add(`${dm[1]}-${dm[2]}-${dm[3]}`)
		}
		const days = []
		const todayKey = dateKey(now(), tz)
		const [yy, mm] = key.split('-')
		const daysInMonth = new Date(Number(yy), Number(mm), 0).getDate()
		for (let d = 1; d <= daysInMonth; d++) {
			const date = `${key}-${pad2(d)}`
			const hasTable = table.has(date)
			const hasInner = inner.has(date)
			const hasImported = existsSync(paths.importedOriginal(date))
			const activeSegmentFiles = segFiles.get(date) ?? []
			const segs = activeSegmentFiles.length
			const hasShared = shared.has(date)
			const hasPrivate = priv.has(date)
			if (!hasTable && !hasInner && !hasImported && !segs && !hasShared && !hasPrivate) continue
			days.push({
				date,
				weekday: weekdayOf(date),
				today: date === todayKey,
				table: hasTable,
				inner: hasInner,
				imported: hasImported,
				segments: segs,
				segmentFiles: [...activeSegmentFiles].sort(),
				shared: hasShared,
				private: hasPrivate,
			})
		}
		return { month: key, days }
	}

	function weekdayOf(date) {
		const p = parseDateKey(date)
		if (!p) return ''
		const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
		return names[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()]
	}

	const service = {
		/** 插件与宿主的元信息（只读）。 */
		meta() {
			return {
				plugin: 'dsh-ru-wo-su-shu',
				name: '如我所书',
				root: paths.root,
				timeZone: tz,
				engines: { dsh: '>=0.2.1-rc.2' },
				compat: hostCompat ?? null,
				tiers: TIERS.map((t) => ({ id: t, label: TIER_LABEL[t] })),
			}
		},

		/** 状态条：rofm 状态、四层计数、钥匙扣计数、最近通知。 */
		overview() {
			const stateData = state.load()
			const counts = layerCounts()
			const keyring = loadKeyring(paths)
			const tierCountsValue = tierCounts(keyring)
			const notices = readAuditRecent(paths, { limit: 30, kinds: [...NOTICE_KINDS], timeZone: tz })
			const next = isSealed(paths) ? { at: null, iso: null } : nextRunAt()
			const start = windowStart(stateData)
			const lastRunAt = stateData.lastRunAt
			const pendingToday = isRecord(stateData.dates) ? Object.keys(stateData.dates).length : 0
			return {
				root: paths.root,
				rootSource: config.rootSource ?? 'default',
				timeZone: tz,
				dailyAt: currentDailyAt().value,
				counts,
				keyring: {
					counts: tierCountsValue,
					total: keyring.entries.length,
					suggestions: config.features.keyringTiers ? tierSuggestions(keyring) : [],
				},
				rofm: {
					lastRunAt,
					lastRunId: stateData.lastRunId ?? null,
					nextRunAt: next.at,
					nextRunIso: next.iso,
					windowStart: isoTime(start),
					windowEnd: isoTime(now()),
					catchUp: isSealed(paths) ? false : lastRunAt ? Date.parse(lastRunAt) < start : false,
					archivedDays: pendingToday,
					running: rofm.isRunning(),
				},
				storage: storageUsage(paths),
				notices: {
					recent: notices.slice(0, 5),
					count: notices.length,
					latestId: notices[0] ? `${notices[0].time}|${notices[0].kind}` : null,
				},
				generatedAt: isoTime(now()),
			}
		},

		/** 某月每天有哪些层的文件。 */
		dates({ month } = {}) {
			const at = now()
			const key = month ?? dateKey(at, tz).slice(0, 7)
			return datesInMonth(key)
		},

		/** 读档案楼内的一个文件。越界一律拒绝；0 级宪法除了档案楼那份，也接受全局链上那几份的绝对路径。 */
		read({ rel, maxChars = 200000 } = {}) {
			const res = resolveTarget(paths, rel)
			if (!res || (!res.inside && !res.constitution)) throw new Error('路径不在档案楼内')
			if (!existsSync(res.abs)) throw new Error('文件不存在')
			let st
			try {
				st = statSync(res.abs)
			} catch {
				throw new Error('文件不存在')
			}
			if (!st.isFile()) throw new Error('只能读文件')
			// 三个私人空间：黑盒永远拒绝；百宝箱 / 住处要声明 + 主会话同意才放行。
			const space = spaceKindOfPath(paths, res.abs)
			if (space === 'blackbox') {
				audit.append({ kind: 'blackbox-access-denied', via: 'ui', action: 'read', path: res.rel ?? rel })
				throw new Error(BLACKBOX_DENIED)
			}
			if (space === 'treasure' || space === 'home') {
				if (!guard.spaceUnlocked?.(space)) throw new Error(spaceGateMessage(space))
				guard.confirmUiRead?.(res.abs)
			}
			// 作息表不走通用读：里面有管理员不可见的条目，只能从「人格 → 作息表」
			// 面板读，那边有两把钥匙的门控。
			if (realPathOf(res.abs) === realPathOf(scheduleFile(paths))) {
				throw new Error('作息表请在「人格 → 作息表」面板里看：管理员不可见的条目要先跟它说一声、它同意后才显示')
			}
			// 「不想提起」的记忆段：默认折叠，管理员要取得主会话同意（窗口内）才读得到正文。
			if (typeof res.rel === 'string' && res.rel.startsWith('档案楼/二层/')) {
				const restingId = segmentIdFromFileName(res.abs)
				if (restingId && restingIdSet(paths).has(restingId)) {
					const consent = guard.activeMemoryRestConsent?.()
					if (!consent || !(consent.ids ?? []).includes(restingId)) {
						audit.append({ kind: 'memory-rest-access-denied', via: 'ui', action: 'read', path: res.rel, id: restingId })
						throw new Error('这条记忆段标了「不想提起」：默认折着，想翻开要先问它一句、取得同意后再看。')
					}
					audit.append({
						kind: 'memory-rest-read',
						via: 'ui',
						path: res.rel,
						id: restingId,
						expiresAt: consent ? isoTime(consent.expiresAt) : undefined,
					})
				}
			}
			// 私人日记默认折叠：管理员侧要先声明（声明会通知主会话），窗口内才给正文。
			if (isPrivateDiaryPath(paths, res.abs) && !guard.hasActiveDeclaration(res.abs)) {
				throw new Error('私人日记默认折着：先跟它说一声再看（会递小纸条给主会话）')
			}
			// 人格文件默认不显示：先声明打开（会通知主会话），窗口内才给正文。
			if (isPersonaPath(paths, res.abs)) {
				if (!guard.hasActiveDeclaration(res.abs)) {
					throw new Error('人格文件默认不显示：先跟它说一声再看（会递小纸条给主会话）')
				}
				guard.confirmUiRead?.(res.abs)
			}
			const cap = maxChars === 0 ? 0 : Math.max(1, Math.min(Number(maxChars) || 200000, 2000000))
			// 大文件只读开头一段，不整份读进内存
			const capped = readTextCapped(res.abs, cap) ?? { text: '', truncated: false, bytes: st.size }
			const truncated = capped.truncated
			return {
				rel: res.rel,
				bytes: st.size,
				mtime: new Date(st.mtimeMs).toISOString(),
				content: truncated ? `${capped.text}\n〔已截断，原长 ${capped.bytes} 字节〕` : capped.text,
				truncated,
				privateDiary: isPrivateDiaryPath(paths, res.abs),
				constitution: isConstitutionPath(paths, res.abs),
				persona: isPersonaPath(paths, res.abs),
				space,
			}
		},

		/** 「不想提起」：默认只返回数量；主会话同意窗口内才返回折叠的记忆段（内容只在窗口内给）。 */
		memoryRest() {
			const rest = loadMemoryRest(paths)
			const consent = guard.activeMemoryRestConsent?.()
			const request = guard.activeMemoryRestRequest?.()
			const declined = guard.memoryRestDeclinedToday?.()
			const base = {
				count: rest.items.length,
				unlocked: false,
				requested: Boolean(request),
				requestedAt: request ? isoTime(request.at) : null,
				requestExpiresAt: request ? isoTime(request.expiresAt) : null,
				expiresAt: null,
				windowMs: null,
				items: [],
				declinedToday: Boolean(declined),
				declinedAt: declined ? isoTime(declined.at) : null,
				declinedReason: declined?.reason || null,
			}
			if (!consent) return base
			// 只翻开这次同意覆盖的编号：同意后被新标成「不想提起」的不会跟着露出来。
			const agreed = new Set(consent.ids ?? [])
			const wanted = new Set(rest.items.filter((it) => agreed.has(it.id)).map((it) => it.id))
			const files = new Map()
			for (const name of listDir(paths.segmentsDir)) {
				if (!name.endsWith('.md')) continue
				const id = segmentIdFromFileName(name)
				if (id && wanted.has(id)) files.set(id, name)
			}
			const items = []
			for (const it of rest.items) {
				const name = files.get(it.id)
				if (!name) continue
				const text = readTextIfExists(join(paths.segmentsDir, name)) ?? ''
				const parsed = parseSegment(text, name)
				items.push({
					id: it.id,
					date: parsed.date ?? null,
					path: `档案楼/二层/${name}`,
					summary: parsed.summary ?? '',
					content: text,
					restingAt: it.at,
				})
			}
			items.sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
			audit.append({ kind: 'memory-rest-opened', via: 'ui', count: items.length, sessionId: consent.sessionId ?? null })
			return {
				...base,
				unlocked: true,
				expiresAt: isoTime(consent.expiresAt),
				windowMs: consent.windowMs,
				items,
			}
		},

		/** 管理员请求翻开「不想提起」：递小纸条给主会话，由它决定是否调用 agree_memory_rest_open。 */
		requestMemoryRestOpen({ note } = {}) {
			const rest = loadMemoryRest(paths)
			if (rest.items.length === 0) throw new Error('现在没有标了「不想提起」的记忆段')
			if (guard.memoryRestDeclinedToday?.()) throw new Error('它说今天先不想翻开；明天再问吧。')
			const text = typeof note === 'string' ? note.trim() : ''
			if (!guard?.requestMemoryRestOpen) throw new Error('当前版本没有「不想提起」的请求通道')
			const req = guard.requestMemoryRestOpen({ note: text, sessionId: null, ids: rest.items.map((it) => it.id) })
			const suffix = text !== '' ? `\n（管理员留言：${text}）` : ''
			const summary = '管理员想翻开标了「不想提起」的记忆段'
			let delivery = { delivered: 'skipped', sessionId: null }
			try {
				delivery = notifier.notify({
					kind: 'memory-rest-open-requested',
					summary,
					text: `〔如我所书·小纸条〕${summary}（共 ${rest.items.length} 条）${suffix}\n愿不愿意让管理员看一眼由你决定：愿意就调用 agree_memory_rest_open 同意（可以只同意其中几条 ids；窗口 30 分钟，过后会重新折起来）；今天先不想翻，就传 approve:false 告诉它今天不再问；不理会也可以。那些记忆段还在档案里，不会被删除。`,
				})
			} catch (e) {
				logger?.warn?.(`「不想提起」请求通知失败：${String(e?.message ?? e)}`)
			}
			return {
				ok: true,
				count: rest.items.length,
				requested: true,
				expiresAt: isoTime(req.expiresAt),
				windowMs: req.windowMs,
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
			}
		},

		/** 管理员侧声明打开：私人日记 / 人格 / 宪法；百宝箱与住处还要主会话同意；黑盒直接拒。 */
		declareOpen({ rel, note } = {}) {
			if (typeof rel !== 'string' || rel.trim() === '') throw new Error('rel 不能为空')
			// 作息表条目不是文件：单独一套声明（两把钥匙——管理员声明 + 主会话同意）
			const scheduleId = scheduleIdOf(rel)
			if (scheduleId !== undefined) {
				const entry = findEntry(paths, scheduleId, { scope: 'today', day: dateKey(now(), tz) })
				if (!entry) throw new Error('作息表里没有这一条')
				const declaration = guard.declare({ rawPath: rel, messageId: note })
				if (!declaration.inside) throw new Error('路径不在档案楼内')
				const summary = `管理员想看看作息表里的这一条（${scheduleId}），跟你说一声`
				const extra = typeof note === 'string' && note.trim() !== '' ? `\n（管理员留言：${note.trim()}）` : ''
				const delivery = notifier.notify({
					kind: 'admin-open-declared',
					summary,
					text: `〔如我所书·小纸条〕${summary}${extra}\n作息表里标了「管理员不可见」的条目要你同意才给看：愿意就调用 agree_schedule 同意这一条，窗口内管理员就能看到内容。`,
				})
				audit.append({
					kind: 'admin-open-declared',
					path: declaration.rel,
					schedule: scheduleId,
					via: 'ui',
					delivered: delivery.delivered,
					sessionId: delivery.sessionId,
				})
				return {
					ok: true,
					rel: declaration.rel,
					kind: 'schedule',
					needConsent: true,
					declaredAt: isoTime(declaration.at),
					expiresAt: isoTime(declaration.at + config.dedupWindowMs),
					windowMs: config.dedupWindowMs,
					delivered: delivery.delivered,
					sessionId: delivery.sessionId,
				}
			}
			const res = resolveTarget(paths, rel)
			if (!res || (!res.inside && !res.constitution)) throw new Error('路径不在档案楼内')
			const space = spaceKindOfPath(paths, res.abs)
			if (space === 'blackbox') {
				audit.append({ kind: 'blackbox-access-denied', via: 'ui', action: 'declare', path: rel })
				throw new Error(BLACKBOX_DENIED)
			}
			const declaration = guard.declare({ rawPath: rel, messageId: note })
			if (!declaration.inside && !declaration.constitution) throw new Error('路径不在档案楼内')
			if (!declaration.rel) throw new Error('路径不在档案楼内')
			const isDiary = isPrivateDiaryPath(paths, declaration.abs)
			const isConstitution = isConstitutionPath(paths, declaration.abs)
			const isPersona = isPersonaPath(paths, declaration.abs)
			const isSpace = space === 'treasure' || space === 'home'
			if (!isDiary && !isConstitution && !isPersona && !isSpace) throw new Error('只能为私人日记、人格文件、0 级宪法、百宝箱或住处说一声')
			const what = isSpace ? spaceTitle(space) : isConstitution ? '0 级宪法' : isPersona ? '人格文件' : '私人日记'
			const summary = `管理员想看一眼${what}（${declaration.rel}），跟你说一声`
			const extra = typeof note === 'string' && note.trim() !== '' ? `\n（管理员留言：${note.trim()}）` : ''
			const consentLine = isSpace
				? `\n${what}得你点头同意（调用 agree_open）：同意后窗口内管理员可以看。`
				: '\n只是看一眼；窗口内再打开或改动只记进记事簿，不会再反复打扰你。'
			const delivery = notifier.notify({
				kind: 'admin-open-declared',
				summary,
				text: `〔如我所书·小纸条〕${summary}${extra}${consentLine}`,
			})
			audit.append({
				kind: 'admin-open-declared',
				path: declaration.rel,
				via: 'ui',
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
				note: typeof note === 'string' ? note : undefined,
				space: space ?? undefined,
			})
			return {
				ok: true,
				rel: declaration.rel,
				kind: isSpace ? space : isConstitution ? 'constitution' : isPersona ? 'persona' : 'private-diary',
				needConsent: isSpace ? true : undefined,
				declaredAt: isoTime(declaration.at),
				expiresAt: isoTime(declaration.at + config.dedupWindowMs),
				windowMs: config.dedupWindowMs,
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
			}
		},

		/** 三个私人空间总览：百宝箱 / 住处（要先声明 + 主会话同意）与黑盒（日常界面与接口不给看）。 */
		spaces() {
			const homeName = readHomeName(paths)
			return {
				homeName,
				spaces: SPACES.map((s) => {
					const base = { id: s.id, title: s.title, hint: s.hint }
					if (s.id === 'blackbox') {
						return {
							...base,
							locked: true,
							lockedForever: true,
							unlocked: false,
							declared: false,
							agreed: false,
							note: '只有智能体能看：日常界面与接口不向管理员提供打开、列目录、读文件的入口（直接调接口也会被拒并记进记事簿）；唯一例外是双方同意的退房行李包——三间私人空间随包原样转运，界面不列私人空间文件清单、不提供预览，由管理员原样带入新家、不拆看。文件以明文存在本机磁盘上（退房包也是明文 zip），保密靠设备加密与彼此约定。',
							items: [],
						}
					}
					const declared = Boolean(guard.activeSpaceDeclaration?.(s.id))
					const agreed = Boolean(guard.activeSpaceConsent?.(s.id))
					const unlocked = Boolean(guard.spaceUnlocked?.(s.id))
					return {
						...base,
						locked: !unlocked,
						unlocked,
						declared,
						agreed,
						gate: unlocked ? undefined : spaceGateMessage(s.id),
						items: unlocked ? listSpaceFiles(paths, s.id) : undefined,
						homeName: s.id === 'home' ? homeName : undefined,
					}
				}),
			}
		},

		/** 列出百宝箱 / 住处里的文件（黑盒永远拒；没放行也拒）。 */
		spaceList({ space } = {}) {
			if (!SPACE_IDS.includes(space)) throw new Error(`未知空间：${String(space)}`)
			if (space === 'blackbox') {
				audit.append({ kind: 'blackbox-access-denied', via: 'ui', action: 'list' })
				throw new Error(BLACKBOX_DENIED)
			}
			if (!guard.spaceUnlocked?.(space)) throw new Error(spaceGateMessage(space))
			return {
				space,
				title: spaceTitle(space),
				items: listSpaceFiles(paths, space),
				homeName: space === 'home' ? readHomeName(paths) : undefined,
			}
		},

		/** 读百宝箱 / 住处里的一个文件（黑盒永远拒；没放行也拒）。 */
		spaceRead({ space, rel } = {}) {
			if (!SPACE_IDS.includes(space)) throw new Error(`未知空间：${String(space)}`)
			if (space === 'blackbox') {
				audit.append({ kind: 'blackbox-access-denied', via: 'ui', action: 'read', path: typeof rel === 'string' ? rel : undefined })
				throw new Error(BLACKBOX_DENIED)
			}
			if (!guard.spaceUnlocked?.(space)) throw new Error(spaceGateMessage(space))
			return { space, title: spaceTitle(space), ...readSpaceFile(paths, space, rel) }
		},

		/**
		 * 公共区域：最多三间房。管理员和智能体都能看、能开、能改、能放能删；
		 * 不写记事簿、不进档案楼 / 索引 / recall、不留版本；整屋与退房包会把它带走。
		 */
		publicArea() {
			return {
				...publicAreaView(paths),
				nameMax: PUBLIC_ROOM_NAME_MAX,
				descriptionMax: PUBLIC_ROOM_DESC_MAX,
				fileBytesMax: PUBLIC_FILE_BYTES_MAX,
			}
		},

		/** 新开一间房：门牌名（新文件夹）+ 一段描述；最多三间。 */
		createPublicRoom({ name, description } = {}) {
			return createPublicRoom(paths, { name, description })
		},

		/** 改门牌名或描述（自由修改；改名就是改文件夹名，东西一起跟着走）。 */
		updatePublicRoom({ room, name, description } = {}) {
			return updatePublicRoom(paths, { room, name, description })
		},

		/** 往公共房间里放文件 / 图片（同名覆盖）。 */
		putPublicFile({ room, name, content, encoding } = {}) {
			return putRoomFile(paths, { room, name, content, encoding })
		},

		/** 读公共房间里的一份东西；图片给 dataUrl 预览。 */
		readPublicFile({ room, rel } = {}) {
			return readRoomFile(paths, { room, rel })
		},

		/** 删掉公共房间里的一个文件 / 图片（双方都能删；不需要同意；不登记）。 */
		deletePublicFile({ room, rel } = {}) {
			return deleteRoomFile(paths, { room, rel })
		},

		/** 管理员发起删掉一整间房：记下管理员这一方的同意，并递一张不写记事簿的小纸条给主会话。 */
		requestPublicRoomDelete({ room, reason } = {}) {
			const result = requestRoomDelete(paths, { room, by: 'admin', reason })
			let delivered = 'skipped'
			if (result.requested && !result.already) {
				try {
					const extra = result.deleteRequest?.reason ? `\n（管理员留言：${result.deleteRequest.reason}）` : ''
					const note = notifier.notify({
						kind: 'public-room-delete-requested',
						summary: `管理员想删掉公共区域的房间「${result.room}」`,
						text:
							`〔如我所书·公共区域〕管理员想删掉房间「${result.room}」${extra}\n` +
							'整间房删掉要两边都同意：同意就调用 agree_public_room_delete（approve 默认 true），不同意就传 approve:false。\n' +
							'房间现在还在，里面没有东西被删。公共区域的申请与回应不写记事簿。',
						record: false,
					})
					delivered = note.delivered
				} catch (e) {
					logger?.warn?.(`公共区域删房请求通知失败：${String(e?.message ?? e)}`)
				}
			}
			return { ...result, delivered }
		},

		/** 管理员回应主会话发起的删房申请：approve=true 同意并立刻删掉；false 不同意。 */
		decidePublicRoomDelete({ room, approve = true } = {}) {
			return decideRoomDelete(paths, { room, by: 'admin', approve })
		},

		/** 管理员撤回自己发起的删房申请。 */
		cancelPublicRoomDelete({ room } = {}) {
			return cancelRoomDelete(paths, { room, by: 'admin' })
		},

		/** 钥匙扣：条目、各档计数、分档建议、候选。 */
		keyring() {
			const keyring = loadKeyring(paths)
			const candidates = readJson(paths.keyringCandidates, undefined)
			const list = Array.isArray(candidates?.candidates) ? candidates.candidates : []
			return {
				entries: keyring.entries
					.slice()
					.sort(
						(a, b) =>
							TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) ||
							String(a.keyword).localeCompare(String(b.keyword)),
					)
					.map((e) => ({
						keyword: e.keyword,
						tier: e.tier,
						label: TIER_LABEL[e.tier],
						note: e.note ?? '',
						hits: e.hits ?? 0,
						lastHitAt: e.lastHitAt ?? null,
						registeredAt: e.registeredAt ?? null,
						updatedAt: e.updatedAt ?? null,
					})),
				counts: tierCounts(keyring),
				suggestions: config.features.keyringTiers ? tierSuggestions(keyring) : [],
				candidates: list.map((c) => ({
					keyword: c.keyword,
					count: c.count ?? 0,
					dates: Array.isArray(c.dates) ? c.dates : [],
				})),
				candidatesGeneratedAt: candidates?.generatedAt ?? null,
				// 待放行的调档申请：档位由主会话决定，管理员改档要先申请
				requests: (guard.listTierRequests?.(now()) ?? []).map((r) => ({
					keyword: r.keyword,
					from: r.from,
					fromLabel: r.from ? (TIER_LABEL[r.from] ?? r.from) : null,
					to: r.to,
					toLabel: TIER_LABEL[r.to] ?? r.to,
					reason: r.reason ?? '',
					requestedAt: isoTime(r.at),
					expiresAt: isoTime(r.expiresAt),
					remainingMs: Math.max(0, r.expiresAt - now()),
				})),
			}
		},

		/**
		 * 管理员申请改档（声明）。档位本来由主会话决定，界面不能直接改：
		 * 这里只登记申请并通知主会话，等 `agree_tier_change` 放行后才落地。
		 */
		requestTierChange({ keyword, tier, reason } = {}) {
			if (!config.features.keyringTiers) throw new Error('钥匙扣分档已在配置中关闭')
			if (typeof keyword !== 'string' || keyword.trim() === '') throw new Error('keyword 不能为空')
			if (!TIERS.includes(tier)) throw new Error(`tier 必须是 ${TIERS.join(' / ')} 之一`)
			const key = normalizeKeyword(keyword)
			const keyring = loadKeyring(paths)
			const entry = keyring.entries.find((e) => e.keyword === key)
			if (!entry) throw new Error(`钥匙扣里没有「${key}」，请先登记`)
			if (entry.tier === tier) throw new Error(`「${key}」已经在${TIER_LABEL[tier]}档`)
			const request = guard.requestTierChange({ keyword: key, from: entry.tier, to: tier, reason })
			const summary = `管理员想把你钥匙扣里的「${key}」从${TIER_LABEL[entry.tier]}档调到${TIER_LABEL[tier]}档`
			const extra = typeof reason === 'string' && reason.trim() !== '' ? `\n（管理员留言：${reason.trim()}）` : ''
			const delivery = notifier.notify({
				kind: 'keyring-tier-requested',
				summary,
				text: `〔如我所书·小纸条〕${summary}${extra}\n热 / 温 / 冷 / 沉由你决定，管理员想改也得你点头。同意就调用 agree_tier_change——可以按申请放行，也可以改成你觉得合适的档位，或者驳回；申请 ${Math.round(request.windowMs / 60000)} 分钟内有效，过期了请管理员重新说一声。`,
			})
			audit.append({
				kind: 'keyring-tier-requested',
				keyword: key,
				from: entry.tier,
				to: tier,
				reason: typeof reason === 'string' ? reason : undefined,
				via: 'ui',
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
			})
			return {
				ok: true,
				keyword: key,
				from: entry.tier,
				to: tier,
				requestedAt: isoTime(request.at),
				expiresAt: isoTime(request.expiresAt),
				windowMs: request.windowMs,
				delivered: delivery.delivered,
				queued: delivery.delivered === 'queued',
				sessionId: delivery.sessionId,
			}
		},

		/** 管理员撤回还没放行的调档申请。 */
		cancelTierRequest({ keyword } = {}) {
			if (typeof keyword !== 'string' || keyword.trim() === '') throw new Error('keyword 不能为空')
			const request = guard.cancelTierRequest(keyword)
			if (!request) throw new Error('没有待放行的调档申请')
			audit.append({ kind: 'keyring-tier-cancelled', keyword: request.keyword, from: request.from, to: request.to, via: 'ui' })
			return { ok: true, keyword: request.keyword }
		},

		/** 候选登记为正式关键词。 */
		promoteCandidate({ keyword } = {}) {
			if (typeof keyword !== 'string' || keyword.trim() === '') throw new Error('keyword 不能为空')
			// N3 一致性：候选清单也是读改写，与登记一起持写锁，避免并发覆盖。
			return withRootLock(paths.root, () => {
				// 界面登记不决定档位：先放进温档（中性位），档位由主会话调
				const result = registerKeyword(paths, {
					keyword,
					tier: 'warm',
					note: '由界面从候选登记（档位待主会话定）',
					now: now(),
					tiersEnabled: config.features.keyringTiers,
				})
				audit.append({
					kind: 'keyring-register',
					keyword: result.entry.keyword,
					tier: result.entry.tier,
					created: result.created,
					via: 'ui',
				})
				// 登记过的候选从候选清单里去掉（候选文件由 rofm 重建，这里只做即时反馈）
				const candidates = readJson(paths.keyringCandidates, undefined)
				if (candidates && Array.isArray(candidates.candidates)) {
					const rest = candidates.candidates.filter((c) => c?.keyword !== result.entry.keyword)
					if (rest.length !== candidates.candidates.length) {
						writeJson(paths.keyringCandidates, { ...candidates, candidates: rest })
					}
				}
				return { entry: result.entry, created: result.created, counts: result.counts }
			})
		},

		/** 检索预览：复用工具的检索引擎，但不计入命中次数。 */
		recall({ query, depth = 'segments', limit = 5, maxChars = 6000 } = {}) {
			if (typeof query !== 'string' || query.trim() === '') throw new Error('query 不能为空')
			// N10 修复：depth 必须是合法枚举，此前非法值被静默按默认处理。
			const DEPTHS = ['keyring', 'index', 'segments', 'originals']
			if (!DEPTHS.includes(depth)) throw new Error(`depth 必须是 ${DEPTHS.join(' / ')} 之一`)
			return recall(paths, {
				query,
				depth,
				limit: Math.max(1, Math.min(Number(limit) || 5, 20)),
				maxChars: Math.max(200, Math.min(Number(maxChars) || 6000, 100000)),
				now: now(),
				timeZone: tz,
				countHits: false,
			})
		},

		/** 通知流水。 */
		notices({ since, limit = 100 } = {}) {
			const items = readAuditRecent(paths, { limit, since, kinds: [...NOTICE_KINDS], timeZone: tz })
			const pending = []
			try {
				const raw = readFileSync(paths.pending, 'utf8')
				for (const line of raw.split('\n')) {
					if (line.trim() === '') continue
					try {
						pending.push(JSON.parse(line))
					} catch {
						// 忽略坏行
					}
				}
			} catch {
				// 没有排队通知
			}
			// 换桌通知有自己的可靠 outbox（front-desk.json），也汇入排队提示，别让管理员以为它们丢了。
			try {
				const fd = frontDesk?.readState?.()
				for (const item of fd?.outbox ?? []) {
					pending.push({
						id: item.id,
						time: item.createdAt,
						kind: item.kind,
						summary: item.summary,
						mode: 'queued',
						text: item.text,
					})
				}
			} catch {
				// 前台桌状态不可读不影响通知列表
			}
			return {
				items: items.map((i) => ({
					id: `${i.time}|${i.kind}|${i.summary ?? ''}`,
					time: i.time,
					kind: i.kind,
					summary: i.summary ?? '',
					mode: i.mode ?? i.delivered ?? 'queued',
					sessionId: i.sessionId,
					path: i.path,
					note: i.note,
				})),
				pending: pending.map((p) => ({
					id: `${p.time}|${p.kind}|${p.summary ?? ''}`,
					time: p.time,
					kind: p.kind,
					summary: p.summary ?? '',
					mode: 'queued',
					text: p.text,
				})),
				groups: AUDIT_ALL_GROUPS,
			}
		},

		/** 审计记录。 */
		audit({ kinds, since, limit = 200 } = {}) {
			// kinds 必须是字符串数组：传成单个字符串会被 new Set 拆成一个个字符，静默查不到任何记录
			if (kinds !== undefined && (!Array.isArray(kinds) || kinds.some((k) => typeof k !== 'string'))) {
				throw new Error('kinds 必须是字符串数组')
			}
			const items = readAuditRecent(paths, { limit, since, kinds, timeZone: tz })
			return {
				items: items.map((i) => ({
					time: i.time,
					kind: i.kind,
					path: i.path,
					tool: i.tool,
					sessionId: i.sessionId,
					via: i.via,
					detail: i.detail ?? i.summary ?? i.raw ?? '',
					raw: i,
				})),
				groups: AUDIT_ALL_GROUPS,
			}
		},

		/** 运行历史。 */
		rofmReports({ limit = 20 } = {}) {
			const reports = []
			for (const name of listDir(paths.runDir)) {
				if (!name.startsWith('rofm-') || !name.endsWith('.json')) continue
				const report = readJson(join(paths.runDir, name), undefined)
				if (!report) continue
				reports.push({
					runId: report.runId,
					trigger: report.trigger,
					dryRun: Boolean(report.dryRun),
					startedAt: report.startedAt,
					finishedAt: report.finishedAt,
					window: report.window,
					source: report.source,
					dates: (report.dates ?? []).map((d) => (typeof d === 'string' ? d : d.date)),
					backups: (report.backups ?? []).length,
					segments: report.index?.segments ?? 0,
					originals: report.index?.originals ?? 0,
					candidates: report.candidates ?? 0,
					errors: (report.errors ?? []).length,
					notes: report.notes ?? [],
					selfCheckOk: report.selfCheck ? Boolean(report.selfCheck.ok) : null,
					selfCheckErrors: Number(report.selfCheck?.errorCount) || 0,
					selfCheckWarnings: Number(report.selfCheck?.warningCount) || 0,
				})
			}
			reports.sort((a, b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? '')))
			return { reports: reports.slice(0, Math.max(1, Math.min(Number(limit) || 20, 200))) }
		},

		/** 手动运行 / 预览。 */
		async rofmRun({ date, dryRun = true } = {}) {
			if (date !== undefined && date !== null) {
				if (typeof date !== 'string' || !parseDateKey(date)) throw new Error('date 必须是 YYYY-MM-DD')
			}
			const report = await rofm.run({
				date: date ?? undefined,
				dryRun: Boolean(dryRun),
				trigger: 'ui',
			})
			audit.append({
				kind: 'rofm-run',
				runId: report.runId,
				trigger: 'ui',
				dryRun: Boolean(dryRun),
				via: 'ui',
			})
			return report
		},

		/**
		 * rofm 自检（只读）：把表 / 里 / 索引 / 状态 / 报告 / 阁楼册子读回来对账；
		 * 默认再用一次 dryRun 看看「上次归档之后有没有新的对话还没收进来」。
		 * 不写归档文件；dryRun 本身只会短暂拿一下运行锁。
		 */
		async rofmSelfCheck({ pending = true } = {}) {
			const result = selfCheckRofm(paths, { now: now() })
			if (pending && typeof rofm?.run === 'function') {
				/** @type {{ checked: boolean, events: number, sessions: number, dates: string[], skipped: string | null, errors: number, notes: string[] }} */
				let pendingInfo = { checked: false, events: 0, sessions: 0, dates: [], skipped: null, errors: 0, notes: [] }
				try {
					if (typeof rofm.isRunning === 'function' && rofm.isRunning()) {
						pendingInfo.skipped = 'already-running'
						result.checks.push({
							id: 'pending',
							title: '有没有还没归档的对话',
							ok: true,
							warningCount: 1,
							detail: 'rofm 正在运行，待归档检查这次跳过',
						})
						result.issues.push({ level: 'warning', check: 'pending', message: 'rofm 正在运行，待归档检查这次跳过' })
					} else {
						// noReport：自检的待归档探针不往 运行/ 里新写报告；只在内存里看 dryRun 结果。
						const dry = await rofm.run({ dryRun: true, trigger: 'self-check', noReport: true, pendingProbe: true })
						const dateRows = Array.isArray(dry?.dates) ? dry.dates.filter((d) => d && typeof d === 'object') : []
						const events = dateRows.reduce((n, d) => n + (Number(d.events) || 0), 0)
						const sessions = new Set(dateRows.flatMap((d) => (Array.isArray(d.sessions) ? d.sessions : []))).size
						const dates = dateRows.map((d) => d.date).filter((d) => typeof d === 'string' && d !== '')
						const errors = Array.isArray(dry?.errors) ? dry.errors.length : 0
						const skipped = typeof dry?.skipped === 'string' ? dry.skipped : null
						pendingInfo = {
							checked: !skipped,
							events,
							sessions,
							dates,
							skipped,
							errors,
							notes: Array.isArray(dry?.notes) ? dry.notes : [],
						}
						if (skipped) {
							const detail = `待归档检查这次跳过：${skipped}`
							result.checks.push({ id: 'pending', title: '有没有还没归档的对话', ok: true, warningCount: 1, detail })
							result.issues.push({ level: 'warning', check: 'pending', message: detail })
						} else {
							const ok = events === 0 && errors === 0
							const detail = ok
								? '上次归档之后没有新的会话事件待归档'
								: `上次归档之后还有 ${events} 条事件（${sessions} 个会话，${dates.join('、') || '日期未知'}）尚未归档；可点「立即归档」收进来`
							result.checks.push({ id: 'pending', title: '有没有还没归档的对话', ok, warningCount: ok ? 0 : 1, detail })
							if (!ok) result.issues.push({ level: 'warning', check: 'pending', message: detail })
							if (errors > 0) {
								result.issues.push({ level: 'warning', check: 'pending', message: `预览归档时记了 ${errors} 个错误，待归档检查可能不完整` })
							}
						}
					}
				} catch (e) {
					const message = String(e?.message ?? e)
					pendingInfo.skipped = 'check-failed'
					result.checks.push({
						id: 'pending',
						title: '有没有还没归档的对话',
						ok: true,
						warningCount: 1,
						detail: `待归档检查没跑成：${message}`,
					})
					result.issues.push({ level: 'warning', check: 'pending', message: `待归档检查没跑成：${message}` })
				}
				result.pending = pendingInfo
			}
			result.errorCount = result.issues.filter((i) => i.level === 'error').length
			result.warningCount = result.issues.filter((i) => i.level === 'warning').length
			result.ok = result.errorCount === 0
			return result
		},

		/**
		 * 在界面里编辑共同日记（三层）并保存。
		 *
		 * 管理员只能写自己的「## 管理员」部分；「## 智能体」部分只有阅读权限——那是主会话写的。
		 * 旧版文件里的「## AI」段按「## 智能体」段对待。
		 */
		writeSharedDiary({ date, section = '管理员', content } = {}) {
			if (typeof date !== 'string' || !parseDateKey(date)) throw new Error('date 必须是 YYYY-MM-DD')
			const isAdminSection = section === '管理员' || section === SECTION_HEADING_ADMIN
			if (!isAdminSection) {
				throw new Error(
					section === '智能体' || section === 'AI' || section === SECTION_HEADING_AGENT || section === '## AI'
						? '共同日记的「## 智能体」部分只能由智能体写；管理员只有阅读权限'
						: 'section 只能是 管理员',
				)
			}
			if (typeof content !== 'string') throw new Error('content 必须是字符串')
			// N11 修复：与导入一致的大小上限；N1：转义内容里的 Markdown 标题，管理员不能凭空写出「## 智能体」段；
			// N2：拒绝导入标记，避免伪造持久导入块 / 不平衡标记破坏段落结构。
			const body = stripControls(content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'))
			if (Buffer.byteLength(body, 'utf8') > 2 * 1024 * 1024) throw new Error('内容太大（上限 2 MB）')
			if (hasImportMarker(body)) throw new Error('内容里带有导入标记，不能保存（会破坏已有导入块）')
			const safe = escapeSectionHeadings(body)
			const file = paths.sharedDiary(date)
			const rel = relOf(paths, file)
			withRootLock(paths.root, () => {
				// 旧版共同日记的「## AI」段顺手规范成「## 智能体」
				const current = normalizeAgentHeading(readTextIfExists(file) ?? sharedDiaryTemplate(date))
				// 替换这一段时保留段内的导入块：管理员导入进来的内容不能被一起抹掉
				const next = replaceSectionKeepingImports(current, SECTION_HEADING_ADMIN, safe)
				writeFileAtomic(file, next)
			})
			audit.append({ kind: 'shared-diary-write', date, section, by: 'admin', mode: 'replace', path: rel, via: 'ui' })
			return { date, path: rel, section, mode: 'replace' }
		},

		/**
		 * 把一个 .txt / .md 文件导入到一到四层。
		 *
		 * 一层要选导入成表层（target=table，默认）还是里层（target=inner）。
		 */
		importFile({ layer, date, fileName, content, keywords, target } = {}) {
			const LAYERS = ['layer1', 'layer2', 'layer3', 'layer4']
			if (!LAYERS.includes(layer)) throw new Error('layer 必须是 layer1 / layer2 / layer3 / layer4')
			if (typeof date !== 'string' || !parseDateKey(date)) throw new Error('date 必须是 YYYY-MM-DD')
			if (typeof fileName !== 'string' || !/\.(txt|md)$/i.test(fileName.trim())) {
				throw new Error('只支持导入 .txt 或 .md 文件')
			}
			if (typeof content !== 'string') throw new Error('文件内容是空的')
			// 统一去 BOM、换行归一成 \n（与人格导入一致；BOM 还会挡住标题转义）
			const body = stripControls(content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'))
			if (/^[\s\u200B-\u200D\u2060]*$/u.test(body)) throw new Error('文件内容是空的')
			const bytes = Buffer.byteLength(body, 'utf8')
			if (bytes > 2 * 1024 * 1024) throw new Error('文件太大（上限 2 MB）')
			if (hasImportMarker(body)) throw new Error('文件里带有导入标记，不能导入（会破坏已有导入块）')
			if (target !== undefined && target !== null && target !== 'table' && target !== 'inner') throw new Error('target 必须是 table 或 inner')
			if (layer !== 'layer1' && target !== undefined && target !== null) throw new Error('只有 layer1 可以指定 target（table 或 inner）')
			let kws = []
			if (keywords !== undefined && keywords !== null) {
				if (!Array.isArray(keywords)) throw new Error('keywords 必须是字符串数组')
				const out = []
				for (const item of keywords) {
					if (typeof item !== 'string') throw new Error('keywords 必须是字符串数组')
					const k = stripControls(item.replace(/\s+/g, ' ')).trim()
					if (k === '') continue
					if (Array.from(k).length > 40) throw new Error('单个关键词太长（上限 40 字）')
					if (!out.includes(k)) out.push(k)
				}
				if (out.length > 5) throw new Error('keywords 最多 5 项')
				kws = out
			}
			const safeName = safeFileName(fileName)
			return withRootLock(paths.root, () => {
				const at = now()
				let rel
				let appended = false
				let notified
				let importedAs
				let backfillWhat = null
				if (layer === 'layer1') {
					// 一层：并入当天的表层或里层原文（追加，不覆盖）；rofm 重跑时保留这些导入块
					const toInner = target === 'inner'
					importedAs = toInner ? 'inner' : 'table'
					// 那天的原文已经搬进阁楼：导入块并入阁楼里那一份，不在档案楼再长出一份。
					const originalTarget = originalWriteTarget(paths, date)
					const file = toInner ? originalTarget.inner : originalTarget.table
					appended = readTextIfExists(file) !== undefined
					appendImportBlock(file, renderImportBlock({ fileName: safeName, at, content: body }), {
						title: `${cnDate(date)} — ${toInner ? '里层' : '表层'}原文`,
						emptyNote: '这一天还没有会话归档；现有内容全部来自导入。',
					})
					rel = relOf(paths, file)
					// 只刷新当天这一条原文索引，不再每次全量重扫档案楼（批量导入是 O(存量×导入数)）
					if (!originalTarget.inAttic) upsertOriginalForDate(paths, date, at)
				} else if (layer === 'layer2') {
					// 二层：一条新的记忆段，编号顺延，并进索引
					const seq = nextSegmentSeq(paths, date)
					const id = `${date.replace(/-/g, '')}-${pad2(seq)}`
					const file = paths.segment(date, seq)
					writeFileAtomic(file, renderSegmentFile({ id, date, keywords: kws, writtenAt: isoTime(at), body }))
					rel = relOf(paths, file)
					upsertSegment(paths, { id, date, seq, path: rel, keywords: kws, summary: summaryOf(body) }, at)
					backfillWhat = `记忆段 ${id}（所记日期 ${date}）`
				} else if (layer === 'layer3') {
					// 三层：写进共同日记的「## 管理员」部分，不动智能体的部分。
					// 导入块用标记包起来（界面保存这一段时不会把导入内容抹掉），
					// 内容里的 Markdown 标题要转义——管理员不能凭空写出一个「## 智能体」段。
					const file = paths.sharedDiary(date)
					const existing = readTextIfExists(file)
					appended = existing !== undefined
					const current = existing ?? sharedDiaryTemplate(date)
					const block = renderImportBlock({ fileName: safeName, at, content: escapeSectionHeadings(body), heading: false })
					const next = upsertSection(current, '## 管理员', block, 'append')
					writeFileAtomic(file, next)
					rel = relOf(paths, file)
					backfillWhat = `共同日记 ${date} 的「管理员」段`
				} else {
					// 四层：私人日记属于智能体，管理员侧写入要通知主会话
					const file = paths.privateDiary(date)
					const existing = readTextIfExists(file)
					appended = existing !== undefined
					const next =
						existing === undefined
							? `# 私人日记 ${cnDate(date)}\n\n${body}\n`
							: `${existing.replace(/\n*$/, '')}\n\n〔导入：${safeName}〕\n\n${body}\n`
					writeFileAtomic(file, next)
					rel = relOf(paths, file)
					const result = guard.onExternalChange(file, 'modified')
					notified = result?.label ?? 'detected-only'
					backfillWhat = `私人日记 ${date}`
				}
				if (backfillWhat && isBackfill(date, at, tz)) appendBackfillLog(paths, { at, timeZone: tz, what: backfillWhat, summary: body })
				audit.append({ kind: 'file-imported', layer, date, path: rel, target: importedAs, bytes, fileName: safeName, via: 'ui' })
				return { layer, date, path: rel, target: importedAs, bytes, appended, notified }
			})
		},

		/**
		 * 人格模块：我是谁 / 我这个人 / 印象卡。
		 *
		 * 默认不显示：没有生效中的声明时只给元信息，正文为空。
		 * 想看得先声明打开（declareOpen），声明会通知主会话；窗口内再读只记审计。
		 */
		persona() {
			const human = readHumanImpression(paths)
			const humanConsent = guard.activeHumanImpressionConsent?.()
			const mainNow = frontDesk?.mainSessionId?.() ?? null
			const humanAllowedNow = Boolean(humanConsent && mainNow && humanConsent.sessionId === mainNow)
			let humanUpdatedAt = null
			let humanBytes = 0
			try {
				const st = statSync(paths.humanImpression)
				humanUpdatedAt = new Date(st.mtimeMs).toISOString()
				humanBytes = st.size
			} catch {
				humanUpdatedAt = null
			}
			return {
				files: PERSONA_KINDS.map((kind) => {
					const abs = paths.persona(kind)
					const file = readPersonaFile(paths, kind)
					const declared = guard.hasActiveDeclaration(abs)
					let updatedAt = null
					let bytes = 0
					try {
						const st = statSync(abs)
						updatedAt = new Date(st.mtimeMs).toISOString()
						bytes = st.size
					} catch {
						updatedAt = null
					}
					if (declared) guard.confirmUiRead?.(abs)
					return {
						kind,
						title: PERSONA_TITLES[kind],
						rel: file.rel,
						exists: file.exists,
						bytes,
						updatedAt,
						declared,
						hidden: !declared,
						content: declared ? file.content : '',
						// 导入记录只给元信息（id / 文件名 / 时间 / 字节数）：即使折叠着也能按 id 撤销
						imports: file.imports,
						editable: false,
					}
				}),
				// 人对智能体的印象卡：管理员写、主会话只读。管理员侧始终可看可写（单框：管理员对智能体的看法）。
				humanImpression: {
					kind: 'theirImpression',
					title: human.title,
					rel: human.rel,
					exists: human.exists,
					bytes: humanBytes,
					updatedAt: humanUpdatedAt,
					content: human.content,
					view: human.view,
					editable: true,
					readOnlyForAgent: true,
					readAllowedUntil: humanAllowedNow ? isoTime(humanConsent.expiresAt) : null,
					readAllowedNow: humanAllowedNow,
				},
			}
		},

		/** 管理员同意主会话读「人对你的印象卡」：15 分钟窗口，窗口内 read_persona 才能读到正文。 */
		allowHumanImpressionRead() {
			if (!guard?.consentHumanImpressionRead) throw new Error('当前版本没有印象卡同意通道')
			const targetSessionId = frontDesk?.mainSessionId?.() ?? null
			if (!targetSessionId) {
				throw new Error('现在没有明确锁定的主桌，没人可以接受这次允许。先在「设置 → 主桌（前台桌）」锁定主桌。')
			}
			const res = guard.consentHumanImpressionRead({ sessionId: targetSessionId })
			const summary = '管理员同意你看一眼「人对你的印象卡」'
			let delivery = { delivered: 'skipped', sessionId: null }
			try {
				delivery = notifier.notify({
					kind: 'human-impression-read-allowed',
					summary,
					text: `〔如我所书·小纸条〕${summary}（15 分钟内有效）。想看就 read_persona；窗口过后会重新折起来。如果觉得哪里不对，可以在对话里提议管理员改；这张卡归管理员写。`,
				})
			} catch (e) {
				logger?.warn?.(`印象卡查看同意通知失败：${String(e?.message ?? e)}`)
			}
			return {
				ok: true,
				expiresAt: isoTime(res.expiresAt),
				windowMs: res.windowMs,
				notified: delivery.delivered,
				sessionId: delivery.sessionId,
			}
		},

		/**
		 * 管理员更新「人对你的印象卡」：重写「管理员对智能体的看法」（只留这一个框）。
		 * 这是管理员自己的卡，主会话只读；更新后通知主会话（有新看法可看了）。
		 */
		updateHumanImpression({ view } = {}) {
			if (view === undefined) throw new Error('没有要保存的内容')
			if (typeof view !== 'string') throw new Error('view 必须是文字')
			const result = writeHumanImpression(paths, { view })
			// 这是已知的管理员侧改动：更新守卫基线，扫描不再重复通知
			guard.noteKnownChange?.(result.file, result.hash)
			const summary = '管理员更新了人对你的印象卡'
			let delivery = { delivered: 'skipped', sessionId: null }
			try {
				delivery = notifier.notify({
					kind: 'human-impression-written',
					summary,
					text: [
						`〔如我所书·小纸条〕${summary}（${result.rel}）。`,
						'管理员重写了「管理员对智能体的看法」。',
						'想看看的话，先在对话里问管理员一句；管理员在「人格 → 人对你的印象卡」点「允许它看」后，再用 read_persona。你那份「印象卡」还是归你写。',
					].join('\n'),
				})
			} catch (e) {
				logger?.warn?.(`人对你的印象卡更新通知失败：${String(e?.message ?? e)}`)
			}
			audit.append({
				kind: 'human-impression-written',
				path: result.rel,
				fields: ['view'],
				via: 'ui',
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
				detail: `theirImpression · view · delivered=${delivery.delivered} · via=ui`,
			})
			return {
				ok: true,
				rel: result.rel,
				content: result.content,
				view: result.view,
				notified: delivery.delivered,
			}
		},

		/** 把一个 .md / .txt 导入到某一份人格文件（追加，不覆盖）；这是管理员侧修改，会通知主会话。 */
		importPersona({ kind, fileName, content } = {}) {
			const result = importPersonaFile(paths, kind, { fileName, content, at: now(), timeZone: tz })
			// 已知的管理员侧改动：更新守卫基线，扫描不再重复通知
			guard.noteKnownChange?.(result.file, result.hash)
			const summary = `管理员导入了人格文件：${result.title}（${result.rel}）`
			const delivery = notifier.notify({
				kind: 'persona-imported',
				summary,
				text: `〔如我所书·小纸条〕${summary}\n导入文件：${result.fileName}（${result.bytes} 字节，${result.appended ? '接在原有内容之后' : '写进空文件'}；导入块 id：${result.id}）。\n人格文件是你自己的地方，管理员侧改动会跟你说一声；导入只追加，不覆盖你已经写下的内容。不想要这一块的话，可以调用 revert_persona_import，或请管理员在界面撤销。`,
			})
			const queued = delivery.delivered === 'queued'
			audit.append({
				kind: 'persona-imported',
				persona: kind,
				path: result.rel,
				fileName: result.fileName,
				importId: result.id,
				bytes: result.bytes,
				appended: result.appended,
				via: 'ui',
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
				detail: `${kind} · ${result.fileName} · ${result.id} · delivered=${delivery.delivered} · via=ui`,
			})
			return {
				kind,
				title: result.title,
				path: result.rel,
				id: result.id,
				bytes: result.bytes,
				appended: result.appended,
				...(result.reminder ? { reminder: result.reminder } : {}),
				notified: delivery.delivered,
				queued,
			}
		},

		/** 撤销一次人格导入（按 importId 只删那一块）；这是管理员侧修改，会通知主会话。 */
		revertPersonaImport({ kind, id } = {}) {
			const result = revertPersonaImportFile(paths, kind, id, { timeZone: tz })
			// 已知的管理员侧改动：更新守卫基线，扫描不再重复通知
			guard.noteKnownChange?.(result.file, result.hash)
			const summary = `管理员撤销了一次人格文件导入：${result.title}（${result.rel}）`
			const delivery = notifier.notify({
				kind: 'persona-import-reverted',
				summary,
				text: `〔如我所书·小纸条〕${summary}\n撤销的是导入块 ${result.id}（移除 ${result.bytes} 字节）；那之后你自己追加的内容不受影响，这份文件还剩 ${result.remaining} 块导入。`,
			})
			const queued = delivery.delivered === 'queued'
			audit.append({
				kind: 'persona-import-reverted',
				persona: kind,
				path: result.rel,
				importId: result.id,
				bytes: result.bytes,
				remaining: result.remaining,
				via: 'ui',
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
				detail: `${kind} · ${result.id} · remaining=${result.remaining} · delivered=${delivery.delivered} · via=ui`,
			})
			return {
				kind,
				title: result.title,
				path: result.rel,
				id: result.id,
				bytes: result.bytes,
				remaining: result.remaining,
				...(result.reminder ? { reminder: result.reminder } : {}),
				notified: delivery.delivered,
				queued,
			}
		},

		/**
		 * 运行状态清理：先 dryRun: true 预览，再 dryRun: false 执行。
		 * 只清 运行/ 里的派生报告、旧搬家/退房包、超过 24 小时的临时文件与遗留锁；
		 * 不碰 备份/、历史记忆与状态文件。封存时执行被拒绝（预览只读可用）。
		 */
		runCleanup({ dryRun } = {}) {
			if (dryRun === true) return planRunCleanup(paths, { mode: 'manual', timeZone: tz })
			assertNotSealed(paths, '清理运行状态')
			return executeRunCleanup(paths, { mode: 'manual', timeZone: tz, audit, trigger: 'ui' })
		},

		/** 阁楼（只读）：存了什么、册子记录、按给定阈值还能搬什么。 */
		attic({ memoryDays, originalDays } = {}) {
			return atticView(paths, { memoryDays, originalDays, now: now(), timeZone: tz, config })
		},

		/** 整理阁楼：把够条件的旧记忆段 / 旧原文搬进 阁楼/，并在册子上记一条。未传阈值时按 config.attic 默认值。 */
		atticSweep({ memoryDays, originalDays } = {}) {
			const result = sweepAttic(paths, { memoryDays, originalDays, now: now(), timeZone: tz, config })
			if (result.moved) {
				const e = result.entry
				audit.append({
					kind: 'attic-swept',
					via: 'ui',
					entryId: e.id,
					memoryDays: e.memoryDays,
					originalDays: e.originalDays,
					segments: e.counts.segments,
					originalDaysMoved: e.counts.originalDays,
					files: e.counts.files,
					bytes: e.counts.bytes,
				})
			}
			return result
		},

		/** 从阁楼搬回：按册子里的 entryId 整笔搬回档案楼，删掉那条记录并重建索引。 */
		atticRestore({ entryId } = {}) {
			const result = restoreAttic(paths, { entryId, now: now() })
			if (result.restored) {
				const e = result.entry
				audit.append({
					kind: 'attic-restored',
					via: 'ui',
					entryId: e.id,
					segments: e.counts?.segments ?? 0,
					originalDays: e.counts?.originalDays ?? 0,
					files: result.files,
					bytes: result.bytes,
					remainingEntries: result.remainingEntries,
				})
			}
			return result
		},

		/** 读阁楼里的一个文件（只允许 阁楼/ 之下）。 */
		atticRead({ rel, maxChars } = {}) {
			return atticReadFile(paths, { rel, maxChars })
		},

		/** 只读配置 + 可复制的 YAML 片段。压缩设置给的是当前生效值（界面改过就是改过的）。 */
		config() {
			const compaction = loadCompactionSettings(paths, config)
			const daily = currentDailyAt()
			return {
				root: paths.root,
				timeZone: tz,
				/** 当前生效的日终归档时间（界面改过就是改过的） */
				dailyAt: daily.value,
				/** 挂载配置里的原值 */
				dailyAtDefault: config.dailyAt,
				/** 日终时间有没有被界面改过 */
				dailyAtOverridden: daily.overridden,
				/** 当前生效的两个称呼 */
				terms: loadTerms(paths),
				dayStartHour: config.dayStartHour,
				backupSinceHour: config.backupSinceHour,
				maxCatchUpDays: config.maxCatchUpDays,
				catchUpOnStart: config.catchUpOnStart,
				dedupWindowMs: config.dedupWindowMs,
				aiTouchWindowMs: config.aiTouchWindowMs,
				sleepLeadMinutes: config.sleepLeadMinutes,
				watchIntervalMs: config.watchIntervalMs,
				mainSessionId: config.mainSessionId,
				adminOpenPrefix: config.adminOpenPrefix,
				weeklyReview: {
					...currentWeekly(),
					default: config.weeklyReview,
					nextRunAt: isSealed(paths) ? null : nextWeeklyAt()?.at ?? null,
				},
				compaction: compaction.settings,
				/** 哪些压缩设置被界面改过（其余仍取挂载配置） */
				compactionOverridden: compaction.overridden,
				features: config.features,
				sealed: isSealed(paths),
				compat: hostCompat ?? null,
				engines: { dsh: '>=0.2.1-rc.2' },
				ui: {
					enabled: config.ui?.enabled ?? false,
					host: config.ui?.host ?? '127.0.0.1',
					port: config.ui?.port ?? 0,
				},
			}
		},

		/**
		 * 前台桌全景：当前指针/实际收件桌、待同意的征询、可选顶层桌、换桌簿与可定文案。
		 * 只读；真正的切换只在旧主桌同意（agree_front_desk）或智能体自行发起时发生。
		 */
		async frontDesk() {
			if (!frontDesk) throw new Error('前台桌功能未接入')
			return await frontDesk.view({ historyLimit: 20, candidateLimit: 100 })
		},

		/**
		 * 管理员发起换桌征询：写待同意申请，并把征询送进旧主桌上下文；指针此时不动。
		 * 旧主桌调用 agree_front_desk 同意后才真正生效。
		 */
		async requestFrontDesk({ sessionId, reason, askText, oldText, newText } = {}) {
			if (!frontDesk) throw new Error('前台桌功能未接入')
			if (typeof sessionId !== 'string' || sessionId.trim() === '') throw new Error('请填入目标桌的 session ID')
			await frontDesk.requestAdminChange(
				{
					sessionId,
					reason: typeof reason === 'string' ? reason : '',
					askText: typeof askText === 'string' ? askText : undefined,
					oldText: typeof oldText === 'string' ? oldText : undefined,
					newText: typeof newText === 'string' ? newText : undefined,
				},
				{ via: 'ui' },
			)
			return await frontDesk.view({ historyLimit: 20, candidateLimit: 100 })
		},

		/** 管理员撤回还没被旧主桌答应的换桌征询；指针本来就没动。 */
		async cancelFrontDeskRequest({ reason } = {}) {
			if (!frontDesk) throw new Error('前台桌功能未接入')
			await frontDesk.cancelAdminRequest({ reason: typeof reason === 'string' ? reason : undefined }, { via: 'ui' })
			return await frontDesk.view({ historyLimit: 20, candidateLimit: 100 })
		},

		/**
		 * 管理员急救改派 / 首次锁定主桌：不经过旧主桌同意，直接改明确主桌。
		 * 必须 confirm===true 且 reason 非空；取消挂起征询、通知双方并记审计都在 frontDesk 里完成。
		 */
		async emergencySetMainDesk({ sessionId, reason, confirm } = {}) {
			if (!frontDesk) throw new Error('前台桌功能未接入')
			if (confirm !== true) throw new Error('急救改派 / 锁定主桌需要二次确认')
			await frontDesk.emergencySetMainDesk(
				{
					sessionId: typeof sessionId === 'string' ? sessionId : '',
					reason: typeof reason === 'string' ? reason : '',
					confirm: true,
				},
				{ via: 'ui' },
			)
			return await frontDesk.view({ historyLimit: 20, candidateLimit: 100 })
		},

		/**
		 * 保存/恢复换桌文案默认值。五个字段任一空串 = 这一项恢复默认；reset:true = 全部恢复。
		 * 修改默认文案只影响之后发起的征询/通知，不影响已经定稿的待同意申请。
		 */
		async updateFrontDeskTemplates(patch = {}) {
			if (!frontDesk) throw new Error('前台桌功能未接入')
			if (!isRecord(patch)) throw new Error('参数必须是对象')
			await frontDesk.updateTemplates(patch, { via: 'ui' })
			return await frontDesk.view({ historyLimit: 20, candidateLimit: 100 })
		},

		/**
		 * 改压缩设置（阈值 / 保留轮数 / 通知文案等）：写覆盖文件，立刻生效。
		 *
		 * 某个字段传 null = 撤销这一项的覆盖；传 reset: true = 全部恢复成挂载配置。
		 */
		updateCompaction(patch = {}) {
			if (!isRecord(patch)) throw new Error('参数必须是对象')
			const result = saveCompactionSettings(paths, config, patch)
			audit.append({
				kind: 'compaction-settings-changed',
				fields: Object.keys(patch).filter((k) => k !== 'reset'),
				reset: patch.reset === true,
				overridden: result.overridden,
				via: 'ui',
			})
			return { settings: result.settings, overridden: result.overridden }
		},

		/**
		 * 称呼拆成两个方向、两个主人：
		 *   - terms.agent = 管理员 → 智能体（管理员在设置里改，存 运行/terms.json；只作用于管理员侧界面与通知）
		 *   - terms.admin = 智能体 → 管理员（主会话自己写在「我这个人」里；管理员侧只读；只作用于发给主会话的通知与工具描述）
		 */
		terms() {
			const terms = loadTerms(paths)
			return {
				terms,
				overridden: overriddenTerms(paths),
				defaults: { ...DEFAULT_TERMS },
				owners: { agent: 'admin', admin: 'agent' },
				agentTermSource: '运行/terms.json',
				adminTermSource: '人格/我这个人.md（## 称呼）',
				agentTermEditable: true,
				adminTermEditable: false,
			}
		},

		/**
		 * 改「管理员 → 智能体」的称呼：写 terms.json，记审计，通知主会话。
		 *
		 * 称呼只是叫法，不是名字：不改人格文件（「我是谁」里的名字由智能体自己维护）。
		 * 传空串 = 恢复默认；reset: true = 恢复默认。
		 * agent 只作用于管理员侧界面与通知；「智能体 → 管理员」的称呼归主会话自己写（在「我这个人」里），
		 * 这里不能改 admin（会报错）。
		 */
		updateTerms(patch = {}) {
			if (!isRecord(patch)) throw new Error('参数必须是对象')
			const before = loadTerms(paths)
			const result = saveTerms(paths, patch)
			const changed = result.terms.agent !== before.agent ? ['agent'] : []
			const delivery = notifier.notify({
				kind: 'terms-changed',
				summary: '管理员改了在界面里对你的称呼',
				text: [
					`〔如我所书·小纸条〕管理员把对你的称呼改成了「${result.terms.agent}」（之前是「${before.agent}」）。`,
					'这只影响管理员侧界面和小纸条里怎么叫你；你怎么称呼管理员，由你写在「我这个人」的 ## 称呼 里（管理员侧只读）。',
					'称呼只是叫法，不改「我是谁」里的名字。',
				].join('\n'),
			})
			audit.append({
				kind: 'terms-changed',
				changed,
				overridden: result.overridden,
				agent: result.terms.agent,
				delivered: delivery.delivered,
				sessionId: delivery.sessionId,
				via: 'ui',
			})
			return {
				terms: result.terms,
				overridden: result.overridden,
				changed,
				notified: delivery.delivered,
			}
		},

		/**
		 * 作息表（人格模块下）：只读。
		 *
		 * 条目由当前主桌建（add_schedule / update_schedule / remove_schedule，界面只读）。
		 * 地基条目（醒来 / 睡觉 / 吃饭）天然管理员可见；自由条目里 adminVisible=false 的，
		 * 要两把钥匙都到位（管理员声明 + 主会话同意）才给正文，否则 event 返回空串。
		 * foundation 字段列出地基条目的完整度（缺哪些）。
		 */
		schedule() {
			const day = dateKey(now(), tz)
			const entries = effectiveEntries(paths, day)
			const status = foundationStatus(paths, { day })
			const info = dayPlanInfo(paths, day)
			const baseEntries = loadEntries(paths)
			const state = readReturningState(paths)
			const todayKey = dateKey(now(), tz)
			const tomorrowWake = state.tomorrowWake && state.tomorrowWake.day >= todayKey ? state.tomorrowWake : null
			const calendarRaw = relayCalendar(paths, { today: day })
			const calendar = {
				...calendarRaw,
				days: calendarRaw.days.map((entry) => ({
					...entry,
					items: entry.items.map((item) => {
						if (item.source === 'relay') return item
						const declared = Boolean(guard.activeScheduleDeclaration?.(item.id))
						const agreed = Boolean(guard.activeScheduleConsent?.(item.id))
						const unlocked = Boolean(guard.scheduleUnlocked?.(item.id))
						const visible = item.adminVisible || unlocked
						return {
							...item,
							event: visible ? item.event : '',
							visible,
							locked: !visible,
							declared,
							agreed,
						}
					}),
				})),
			}
			return {
				day,
				source: info.source,
				planned: info.exists,
				plannedAt: info.plannedAt,
				inherit: info.inherit,
				baseCount: baseEntries.length,
				entries: entries.map((item) => {
					const declared = Boolean(guard.activeScheduleDeclaration?.(item.id))
					const agreed = Boolean(guard.activeScheduleConsent?.(item.id))
					const unlocked = Boolean(guard.scheduleUnlocked?.(item.id))
					const visible = item.adminVisible || unlocked
					return {
						id: item.id,
						time: item.time,
						event: visible ? item.event : '',
						adminVisible: item.adminVisible,
						foundation: item.foundation,
						slot: item.slot,
						durationMinutes: visible ? item.durationMinutes ?? null : null,
						inherited: item.inherited === true,
						visible,
						locked: !visible,
						declared,
						agreed,
						createdAt: item.createdAt,
						notifiedOn: item.notifiedOn,
					}
				}),
				foundation: {
					day,
					source: info.source,
					planned: info.exists,
					plannedAt: info.plannedAt,
					inherit: info.inherit,
					complete: status.complete,
					missing: status.missing,
					missingLabels: status.missingLabels,
					issues: [...status.issues],
					sleepMinutes: status.sleepMinutes,
					wake: status.wake ? { id: status.wake.id, time: status.wake.time } : null,
					sleep: status.sleep ? { id: status.sleep.id, time: status.sleep.time } : null,
					meals: status.meals.map((item) => ({ id: item.id, time: item.time })),
					tomorrowWake: tomorrowWake ? { day: tomorrowWake.day, time: tomorrowWake.time } : null,
				},
				relay: {
					active: relayActive(paths),
					firstWake: relayFirstWake(paths, day),
					rest: relayRestForDay(paths, day),
				},
				calendar,
			}
		},

		/**
		 * 醒来页预览（只读）：当前主桌今天还没投、或者下次醒来时会看到的那一页清单，按此刻的记录现算。
		 * 只读——不写审计、不改任何文件；真正的注入在 hooks 的 agent/pre-step 里完成。
		 * 投递绑定「当天第一次主桌会话」，按天持久化（运行/returning.json 的 lastDay），
		 * 挂在作息表第一条「醒来」地基条上（wakeEntryId / wakeTime）。
		 */
		returningPreview() {
			const nowMs = now()
			const restLetters = pendingRestLetters(paths)
			const page = buildReturningPage({ paths, config, now: nowMs, restLetters, hub, preview: true })
			const fd = typeof frontDesk?.readState === 'function' ? frontDesk.readState() : undefined
			const cur = fd?.current
			const mainLocked = cur?.source === 'front-desk' && typeof cur.sessionId === 'string' && cur.sessionId !== ''
			const state = readReturningState(paths)
			const wake = foundationStatus(paths, { day: page.day }).wake
			const recent = readAuditRecent(paths, { limit: 1, kinds: ['returning-injected'], timeZone: tz })
			const last = recent[0]
			return {
				enabled: config.features?.returningPage !== false,
				mainLocked,
				mainTitle: mainLocked ? (typeof cur.title === 'string' && cur.title.trim() !== '' ? cur.title : '未命名桌') : '',
				day: page.day,
				text: page.text,
				chars: page.chars,
				deliveredToday: state.lastDay === page.day,
				deliveredOn: state.lastDay,
				deliveredAt: state.at,
				wakeEntryId: wake?.id ?? null,
				wakeTime: page.wakeTime ?? wake?.time ?? null,
				wakeOverride: page.wakeOverride,
				missing: page.missing,
				issues: page.issues,
				foundationComplete: page.foundationComplete,
				schedulePlanned: page.schedulePlanned,
				scheduleSource: page.scheduleSource,
				restLetters,
				organModules: page.organModules ?? [],
				moduleErrors: page.moduleErrors ?? [],
				lastInjected: last
					? {
							at: typeof last.time === 'string' ? last.time : null,
							sessionId: typeof last.sessionId === 'string' ? last.sessionId : null,
							chars: typeof last.chars === 'number' ? last.chars : null,
							day: typeof last.day === 'string' ? last.day : null,
						}
					: null,
			}
		},

		/** 休息段状态 + 休息时留言（原型，只读）：给 DSH 输入框 dock 用。 */
		restState() {
			return restStateView()
		},

		/** 管理员在休息段留一句话：只写 运行/休息时留言.json，不唤主会话。preview=true 仅给界面预览用（不在休息段也收）。 */
		leaveRestLetter({ text, preview } = {}) {
			const result = leaveRestLetterFile(paths, { text, now: now(), timeZone: tz, allowOutsideRest: preview === true })
			audit.append({ kind: 'rest-letter-left', id: result.item.id, chars: Array.from(result.item.text).length, via: 'ui' })
			return restStateView()
		},

		/** 管理员撤回还没被领取的休息时留言。 */
		deleteRestLetter({ id } = {}) {
			const result = deleteRestLetterFile(paths, { id, now: now() })
			audit.append({ kind: 'rest-letter-retracted', id: result.id, via: 'ui' })
			return restStateView()
		},

		/** 设置页「中枢 / 已接入器官」：槽位、模块、主桌、节律状态与最近事件。 */
		hubAdmin() {
			if (!hub || typeof hub.adminView !== 'function') {
				return { available: false, reason: '当前基座未挂载中枢接口' }
			}
			return hub.adminView(now())
		},

		/** 只暂停 / 恢复向某个槽位继续传递作息信息；插件登记、醒来页主动采集和器官自有账本不受影响。 */
		updateHubSlot({ slot, eventEnabled, reason } = {}) {
			if (!hub || typeof hub.setSlotEnabled !== 'function') throw new Error('当前基座没有中枢管理接口')
			if (typeof slot !== 'string' || slot.trim() === '') throw new Error('缺少槽位 id')
			if (typeof eventEnabled !== 'boolean') throw new Error('eventEnabled 必须是布尔值')
			const result = hub.setSlotEnabled(slot.trim(), eventEnabled, typeof reason === 'string' ? reason : '')
			audit.append({
				kind: eventEnabled ? 'hub-slot-enabled' : 'hub-slot-disabled',
				scope: 'schedule-delivery',
				slot: result.slot.slot,
				moduleId: result.slot.module?.id ?? null,
				changed: result.changed,
				via: 'ui',
			})
			return hub.adminView(now())
		},

		/** 管理员手动推进一次节律对账（边界定时器 / 调度器之外的兜底刷新）。 */
		refreshHub() {
			if (!hub || typeof hub.refresh !== 'function') throw new Error('当前基座没有中枢节律推进器')
			const result = hub.refresh(now())
			audit.append({
				kind: 'hub-refresh-requested',
				emitted: Array.isArray(result?.events) ? result.events.length : 0,
				resting: result?.resting === true,
				via: 'ui',
			})
			return hub.adminView(now())
		},

		/**
		 * 改日终归档时间：写覆盖文件，立刻生效（调度器重新排程）。
		 *
		 * 传 dailyAt（HH:mm）改时间；reset: true = 恢复成挂载配置里的时间。
		 */
		updateDailyAt({ dailyAt, reset } = {}) {
			const before = currentDailyAt()
			let result
			if (reset === true) {
				result = saveDailyAt(paths, config, null)
			} else {
				if (typeof dailyAt !== 'string' || dailyAt.trim() === '') {
					throw new Error('dailyAt 必须是 HH:mm（24 小时制，如 23:55）')
				}
				result = saveDailyAt(paths, config, dailyAt.trim())
			}
			audit.append({
				kind: 'daily-at-changed',
				from: before.value,
				to: result.value,
				overridden: result.overridden,
				via: 'ui',
			})
			refreshScheduler?.()
			const next = nextRunAt()
			return {
				dailyAt: result.value,
				overridden: result.overridden,
				default: config.dailyAt,
				nextRunAt: next.at,
			}
		},

		/**
		 * 0 级宪法内容（只读）：全局 AGENTS（为主）；档案楼那份是镜像。
		 *
		 * 1.2.5 起不再自动播种：由管理员和主会话共同起草、双方各自点头才生效。
		 * 这里一并返回：当前生效版本与文件头（版本 / 双方同意日期）、当前草案与两边签没签、
		 * 可勾选的建议条文、历史版本列表。界面里的「起草 / 签署 / 不同意」见 saveConstitutionDraft / signConstitution。
		 */
		constitution() {
			const text = readTextIfExists(paths.constitution) ?? ''
			const mirrorText = readTextIfExists(paths.constitutionMirror)
			const state = readConstitutionState(paths)
			const draft = state.draft
			const draftSigned = draft ? { admin: Boolean(draft.adminSign), agent: Boolean(draft.agentSign) } : null
			return {
				rel: displayPath(paths, paths.constitution),
				mirrorRel: displayPath(paths, paths.constitutionMirror),
				draftRel: displayPath(paths, paths.constitutionDraft),
				global: true,
				content: text,
				rules: constitutionRules(text),
				mirrorInSync: mirrorText === text,
				active: text.trim() !== '',
				activeVersion: state.activeVersion,
				activeAt: state.activeAt,
				version: parseConstitutionVersion(text),
				draft: draft
					? {
							text: draft.text,
							hash: draft.hash,
							by: draft.by,
							at: draft.at,
							reason: draft.reason,
							adminSigned: draftSigned.admin,
							agentSigned: draftSigned.agent,
							adminSign: draft.adminSign,
							agentSign: draft.agentSign,
							waitingFor: draftSigned.admin && !draftSigned.agent ? 'agent' : draftSigned.agent && !draftSigned.admin ? 'admin' : 'both',
						}
					: null,
				suggestions: [...CONSTITUTION_SUGGESTIONS],
				history: listConstitutionHistory(paths),
			}
		},

		/** 管理员起草（或替换）0 级宪法草案：新草案两边都要重新点头；会通知主会话来签。 */
		saveConstitutionDraft({ content, reason } = {}) {
			if (typeof content !== 'string') throw new Error('草案正文不能是空的')
			const result = proposeConstitution(paths, {
				by: 'admin',
				text: content,
				reason: typeof reason === 'string' ? reason : '',
				at: new Date(now()).toISOString(),
			})
			audit.append({
				kind: 'constitution-draft-proposed',
				by: 'admin',
				hash: result.draft.hash,
				chars: result.draft.text.length,
				unchanged: result.unchanged,
				via: 'ui',
			})
			if (!result.unchanged) {
				try {
					notifier.notify({
						kind: 'constitution-draft-proposed',
						summary: '管理员起草了 0 级宪法草案，等你看看',
						text:
							'〔如我所书·0 级宪法〕管理员在界面起草（或替换）了一份 0 级宪法草案。\n' +
							'想看看就用 propose_constitution（不传 content）读草案正文，再用 sign_constitution 签署（approve 默认 true）或否决（approve:false）；两边都点头才生效。',
					})
				} catch (e) {
					logger?.warn?.(`宪法草案通知失败：${String(e?.message ?? e)}`)
				}
			}
			return service.constitution()
		},

		/** 管理员签署 / 不同意当前 0 级宪法草案：两边都签了就生效（写全局 + 镜像，文件头记版本与日期，旧版入历史）。 */
		signConstitution({ approve = true, reason } = {}) {
			if (approve !== undefined && typeof approve !== 'boolean') throw new Error('approve 必须是 true 或 false')
			const note = typeof reason === 'string' ? reason : ''
			const at = new Date(now()).toISOString()
			const result = signConstitution(paths, { by: 'admin', approve: approve !== false, reason: note, at, date: dateKey(now(), tz) })
			if (result.rejected) {
				audit.append({ kind: 'constitution-draft-rejected', by: 'admin', reason: note.slice(0, 300), via: 'ui' })
			} else if (result.activated) {
				audit.append({
					kind: 'constitution-activated',
					by: 'admin',
					version: result.version,
					agreedOn: result.agreedOn,
					hash: result.hash,
					via: 'ui',
				})
				try {
					notifier.notify({
						kind: 'constitution-activated',
						summary: `0 级宪法第 ${result.version} 版生效了`,
						text:
							`〔如我所书·0 级宪法〕管理员也签了，0 级宪法第 ${result.version} 版生效（双方同意于 ${result.agreedOn}）。\n` +
							'新条文已写入全局 AGENTS 和档案楼镜像；旧版留在 0级宪法/历史/ 里。',
					})
				} catch (e) {
					logger?.warn?.(`宪法生效通知失败：${String(e?.message ?? e)}`)
				}
			} else {
				audit.append({ kind: 'constitution-signed', by: 'admin', waitingFor: result.waitingFor, via: 'ui' })
				try {
					notifier.notify({
						kind: 'constitution-signed',
						summary: '管理员签署了 0 级宪法草案，等你点头',
						text:
							'〔如我所书·0 级宪法〕管理员已经在界面签了当前的 0 级宪法草案。\n' +
							'同意就调 sign_constitution（approve 默认 true，可以写明理由）；不同意就传 approve:false。两边都点头后草案生效。',
					})
				} catch (e) {
					logger?.warn?.(`宪法签署通知失败：${String(e?.message ?? e)}`)
				}
			}
			return service.constitution()
		},

		/** 改周回顾：周一至周日 + 24 小时制；立刻重排，不用重启。 */
		updateWeeklyReview({ enabled, weekday, time, reset } = {}) {
			const before = currentWeekly()
			const result = saveWeeklyReview(paths, config, { enabled, weekday, time, reset })
			audit.append({
				kind: 'weekly-review-changed',
				from: `${before.weekday} ${before.time} ${before.enabled ? 'on' : 'off'}`,
				to: `${result.weekday} ${result.time} ${result.enabled ? 'on' : 'off'}`,
				overridden: result.overridden,
				via: 'ui',
			})
			refreshScheduler?.()
			return { ...result, default: config.weeklyReview, nextRunAt: isSealed(paths) ? null : nextWeeklyAt()?.at ?? null }
		},

		/**
		 * 换根目录（换家）：校验新目录；可选把当前整个家整屋复制过去；
		 * 写根目录选择指针，DSH 重启后生效（旧家原样保留）。
		 */
		async changeRoot({ root, migrate = false } = {}) {
			const info = inspectTargetRoot(root)
			if (migrate === true && info.existed && !info.empty) {
				throw new Error('「把当前整个家复制到新根目录」只能入住空目录；新根目录不是空的，请换一个空目录，或取消勾选改为只切换')
			}
			if (migrate === true && moveExport.view().blackbox.files > 0) {
				throw new Error(
					'黑盒里有文件：整屋快照包含黑盒，要先经当前主会话同意。请到「搬家」页点「打包整屋」等主会话同意后下载行李包，再用「一键入住」到新根目录',
				)
			}
			if (migrate !== true && !info.empty && !info.houseish) {
				throw new Error('新根目录不是空的，也不像如我所书的家；请选空目录或已有档案的根目录')
			}
			if (migrate === true) {
				const packageInfo = createHousePackage({ paths, kind: 'move', keepRuns: config.backupKeepRuns, auditLog: audit })
				// 从磁盘流式入住：整屋包现在带最新备份的 tar.gz 归档，不再整份读进内存。
				await checkinHousePackageFromFile({ paths: info.targetPaths, file: packageInfo.file, replace: false })
			} else {
				mkdirSync(info.next, { recursive: true })
			}
			writeRootChoice(info.next)
			audit.append({
				kind: 'root-changed',
				from: paths.root,
				to: info.next,
				migrated: migrate === true,
				requiresRestart: true,
				via: 'ui',
			})
			return { root: info.next, previousRoot: paths.root, migrated: migrate === true, requiresRestart: true }
		},

		/** 运行模块：这个家的状态、整屋导出同意 / 退房申请、最近的搬家包。 */
		moving() {
			const last = readJson(join(paths.runDir, '搬家', 'last.json'), undefined)
			const stateData = state.load()
			const backups = backupStats(paths, { keep: config.backupKeepRuns })
			const auditUsage = dirUsage(paths.auditDir)
			return {
				home: inspectHome(paths),
				checkout: checkout.view(),
				moveExport: moveExport.view(),
				move: last && typeof last === 'object'
					? {
							fileName: last.fileName,
							bytes: last.bytes,
							sha256: last.sha256,
							createdAt: last.createdAt,
							counts: last.counts,
							homeName: last.homeName,
							file: last.file,
						}
					: null,
				rofm: {
					lastRunAt: stateData.lastRunAt ?? null,
					running: Boolean(rofm.isRunning?.()),
					sealed: isSealed(paths),
				},
				seal: loadSeal(paths),
				/** 备份份数与占用：份数 = rofm 完成的 run 目录；> 保留份数时界面标红提示。 */
				backups,
				/** 退房时 audit/backups 两个可选档案的大小与份数（给申请界面展示）。 */
				archiveUsage: {
					audit: { bytes: auditUsage.bytes, files: auditUsage.files },
					backups: {
						keep: backups.limit,
						totalRuns: backups.totalRuns,
						keptRuns: backups.keptRuns,
						excessRuns: backups.excessRuns,
						totalBytes: backups.totalBytes,
						keptBytes: backups.keptBytes,
						excessBytes: backups.excessBytes,
						totalFiles: backups.totalFiles,
						overLimit: backups.overLimit,
					},
				},
				limits: { downloadBase64: 10 * 1024 * 1024 },
			}
		},

		/** 封存原屋：单独按钮触发；封存后这个家在插件侧只读，可随时解除。 */
		sealHome({ note } = {}) {
			if (typeof rofm?.isRunning === 'function' && rofm.isRunning()) throw new Error('rofm 正在归档，等它跑完再封存原屋')
			const result = sealHomeFile(paths, { note })
			if (result.changed) {
				audit.append({ kind: 'house-sealed', at: result.at, note: result.note || undefined, via: 'ui' })
				refreshScheduler?.()
			}
			return { seal: loadSeal(paths), changed: result.changed }
		},

		/** 解除封存：恢复写入、工具与后台定时器。 */
		unsealHome() {
			const result = unsealHomeFile(paths)
			if (result.changed) {
				audit.append({ kind: 'house-unsealed', at: result.unsealedAt, via: 'ui' })
				refreshScheduler?.()
			}
			return { seal: loadSeal(paths), changed: result.changed }
		},

		/**
		 * 整屋快照（含私人空间、备份、审计；不含令牌与锁）。
		 *
		 * 整屋快照按设计包含三间私人空间——百宝箱、住处、黑盒。黑盒里有文件时，导出前要先
		 * 征得当前主会话的同意（agree_house_move；30 分钟窗口），同意后才打包；黑盒为空则直接打包。
		 * 返回 needsConsent: true 时没有生成包，界面等主会话同意后再下载。
		 */
		exportMove({ reason } = {}) {
			const bb = moveExport.view().blackbox
			if (bb.files > 0) {
				const result = moveExport.request({ reason: typeof reason === 'string' ? reason : '' })
				return {
					needsConsent: true,
					request: result.request,
					windowMs: result.windowMs,
					existing: result.existing === true,
					blackbox: bb,
				}
			}
			const info = createHousePackage({
				paths,
				kind: 'move',
				keepRuns: config.backupKeepRuns,
				auditLog: audit,
				consent: { by: 'admin', adminAt: new Date(now()).toISOString(), blackboxIncluded: false },
			})
			audit.append({
				kind: 'house-move-exported',
				file: info.fileName,
				bytes: info.bytes,
				sha256: info.sha256,
				includesBlackbox: false,
				backupRuns: info.archive?.runCount ?? 0,
				backupsPruned: info.pruned?.removedCount ?? 0,
				via: 'ui',
			})
			return {
				needsConsent: false,
				request: null,
				fileName: info.fileName,
				bytes: info.bytes,
				sha256: info.sha256,
				createdAt: info.createdAt,
				counts: info.counts,
				homeName: info.homeName,
				backups: info.archive
					? { runCount: info.archive.runCount, fileCount: info.archive.fileCount, rawBytes: info.archive.rawBytes, bytes: info.archive.bytes, sha256: info.archive.sha256, archive: info.archive.archive }
					: null,
				backupsPruned: info.pruned?.removedCount ?? 0,
			}
		},

		/** 管理员撤回还没处理的整屋导出申请。 */
		cancelMoveExport({ reason } = {}) {
			return moveExport.cancel({ reason: typeof reason === 'string' ? reason : '' })
		},

		downloadMove() {
			const last = readJson(join(paths.runDir, '搬家', 'last.json'), undefined)
			if (!last?.file || !existsSync(last.file)) throw new Error('还没有搬家包，请先点「打包整屋」')
			if (Number(last.bytes) > 10 * 1024 * 1024) return { tooLarge: true, fileName: last.fileName, bytes: last.bytes, file: last.file }
			const data = readFileSync(last.file)
			return { tooLarge: false, fileName: last.fileName, bytes: data.length, base64: data.toString('base64'), sha256: last.sha256 }
		},

		/** 管理员发起退房（第一把钥匙）；audit/backups 为逐项选择（默认 leave）。 */
		requestCheckout({ reason, audit: auditChoice, backups: backupsChoice } = {}) {
			return checkout.request({ by: 'admin', reason, audit: auditChoice, backups: backupsChoice, keepRuns: config.backupKeepRuns })
		},

		/** 管理员同意主会话发起的退房（第二把钥匙）；同意后自动打包；可覆盖 audit/backups 选择。 */
		approveCheckout({ approve = true, reason, audit: auditChoice, backups: backupsChoice } = {}) {
			return checkout.approve({ by: 'admin', approve, reason, audit: auditChoice, backups: backupsChoice, keepRuns: config.backupKeepRuns })
		},

		cancelCheckout({ reason } = {}) {
			return checkout.cancel({ by: 'admin', reason })
		},

		retryCheckoutPackage({ reason } = {}) {
			return checkout.retryPackage({ reason, keepRuns: config.backupKeepRuns })
		},

		/**
		 * 管理员确认行李包已交付：仅在 packaged 且重新读包校验通过后允许；幂等。
		 * 成功后旧屋永久封存（retired）、界面桥关闭并作废令牌、调度器/待投通知停止，
		 * destroy 的 审计/ 备份/ 此时才删。整屋包不会调用这里（move 没有旧屋要封）。
		 */
		async confirmCheckoutDelivered() {
			return await checkout.confirmDelivered({ by: 'admin' })
		},

		downloadCheckout() {
			return checkout.download()
		},

		/** 只看包，不写盘：给入住前确认用。 */
		inspectPackage({ fileName, base64 } = {}) {
			const buffer = decodePackage(base64)
			const { manifest } = readHousePackage(buffer)
			// 1.2.2 之前的整屋搬家包没有 includesPrivateSpaces / counts.spaces，但它们本来就带
			// 百宝箱 / 住处（以及导出时的黑盒）。摘要只数个数，不列文件名，仍满足「不列清单」。
			const spaceFiles = manifest.files.filter((f) => /^(?:百宝箱|住处|黑盒)\//.test(f.path)).length
			const includesPrivateSpaces = manifest.includesPrivateSpaces === true || (manifest.kind === 'move' && spaceFiles > 0)
			const includesPublicArea =
				manifest.includesPublicArea === true ||
				manifest.files.some((f) => typeof f?.path === 'string' && f.path.startsWith('公共区域/'))
			const counts = { ...(manifest.counts ?? {}) }
			if (includesPrivateSpaces && typeof counts.spaces !== 'number') counts.spaces = spaceFiles
			const legacyCheckout = manifest.kind === 'checkout' && manifest.checkoutPolicy !== 2
			const archive = manifest.backups && typeof manifest.backups === 'object'
				? {
						archive: manifest.backups.archive,
						bytes: manifest.backups.bytes,
						sha256: manifest.backups.sha256,
						runCount: manifest.backups.runCount,
						fileCount: manifest.backups.fileCount,
						rawBytes: manifest.backups.rawBytes,
					}
				: null
			return {
				fileName: typeof fileName === 'string' ? safeFileName(fileName) : '行李包.zip',
				kind: manifest.kind,
				createdAt: manifest.createdAt,
				homeName: manifest.homeName ?? '',
				counts,
				files: manifest.files.length,
				bytes: buffer.length,
				hasConsent: Boolean(manifest.consent),
				includesPrivateSpaces,
				includesPublicArea,
				/** 0.3.0 的退房包只带「人」；旧包（无 checkoutPolicy）按旧边界展示。 */
				legacyCheckout,
				checkoutPolicy: manifest.checkoutPolicy ?? null,
				selection: manifest.selection ?? null,
				includesAudit: manifest.files.some((f) => typeof f?.path === 'string' && f.path.startsWith('审计/')),
				includesBackups: Boolean(archive),
				archive,
			}
		},

		/** 一键入住：展开行李包，导入人格与记忆；targetRoot 非空时入住到另一个根目录并切根（重启生效）。 */
		async checkinPackage({ fileName, base64, replace = false, targetRoot } = {}) {
			const buffer = decodePackage(base64)
			const { manifest } = readHousePackage(buffer)
			const wanted = typeof targetRoot === 'string' ? expandRootPath(targetRoot) : ''
			const changed = wanted !== '' && !sameRootPath(wanted, paths.root)
			const dest = changed ? inspectTargetRoot(targetRoot).targetPaths : paths
			if (manifest.kind === 'move' && !inspectHome(dest).pristine) {
				throw new Error(
					changed
						? '搬家包只能入住到空的目标根目录；目标目录已经有档案了'
						: '搬家包只能入住到空家；这个家已经有档案了',
				)
			}
			const result = await checkinHousePackage({ paths: dest, buffer, replace: replace === true })
			const entry = {
				kind: 'house-checkin',
				file: typeof fileName === 'string' ? safeFileName(fileName) : '行李包.zip',
				kindOfPackage: manifest.kind,
				imported: result.imported,
				bytes: result.bytes,
				backup: result.backup?.file,
				restoredBackups: result.restoredBackups ?? undefined,
				via: 'ui',
			}
			if (changed) {
				writeRootChoice(dest.root)
				entry.targetRoot = dest.root
				entry.requiresRestart = true
			}
			audit.append(entry)
			if (changed) return { ...result, rootChangedTo: dest.root, requiresRestart: true }
			refreshScheduler?.()
			return result
		},

		/** 内部工具：给桥接层用。 */
		_paths: paths,
		_state: state,
	}

	/** 百宝箱 / 住处还没放行的说明：到底缺声明还是缺主会话同意。 */
	function spaceGateMessage(space) {
		const title = spaceTitle(space)
		const declared = Boolean(guard.activeSpaceDeclaration?.(space))
		const agreed = Boolean(guard.activeSpaceConsent?.(space))
		if (!declared) return `${title}要先跟它说一声（会递小纸条给主会话），它同意后才放行`
		if (!agreed) return `${title}已经说过了，还差主会话同意（智能体调用 agree_open）`
		return `${title}还没有放行`
	}

	const BLACKBOX_DENIED = '黑盒只有智能体能看：管理员不能通过界面或接口打开、查看（只有两个例外：双方同意的退房行李包、经主会话同意的整屋快照——都是原样转运，不列清单、不预览）'

	/** 界面传来的行李包（base64）先过大小闸门，再交给 zip 解析器。 */
	function decodePackage(base64) {
		if (typeof base64 !== 'string' || base64.trim() === '') throw new Error('没有收到行李包文件')
		if (base64.length > 12 * 1024 * 1024) throw new Error('行李包太大（base64 上限 12 MB，约 9 MB 原文件；回环桥请求体上限 16 MB）')
		const buffer = Buffer.from(base64, 'base64')
		if (buffer.length === 0) throw new Error('行李包是空的')
		return buffer
	}

	function constitutionRules(text) {
		return String(text)
			.split('\n')
			.map((l) => l.trim())
			.filter((l) => /^\d+[.、]\s*/.test(l))
			.map((l) => l.replace(/^\d+[.、]\s*/, ''))
	}

	/** 两个根目录是不是同一个（Windows 大小写不敏感）。 */
	function sameRootPath(a, b) {
		const x = resolve(a)
		const y = resolve(b)
		return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y
	}

	/** child 是否在 parent 里面（不含同一层）。 */
	function isInsidePath(parent, child) {
		const rel = relative(resolve(parent), resolve(child))
		return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
	}

	/**
	 * 校验一个要换过去的根目录。
	 * 返回：标准化路径、是否存在 / 是否空、对应的 paths，以及它像不像一个如我所书的家。
	 */
	function inspectTargetRoot(raw) {
		if (config.rootSource === 'explicit') {
			throw new Error('当前根目录由 cordis.patch.yml 的 root 显式指定，界面换根不会生效；请先修改那份配置（或删掉 root 字段）')
		}
		const next = expandRootPath(raw)
		if (next === '') throw new Error('新根目录不能为空')
		if (sameRootPath(next, paths.root)) throw new Error('新根目录和当前根目录相同，不用换')
		if (isInsidePath(paths.root, next) || isInsidePath(next, paths.root)) {
			throw new Error('新根目录不能和当前根目录互相包含；请选一个独立目录')
		}
		if (dirname(next) === next) throw new Error('不能把根目录设为磁盘根目录，请选一个具体文件夹')
		const existed = existsSync(next)
		if (existed && !statSync(next).isDirectory()) throw new Error('新根目录路径存在，但不是目录')
		let empty = !existed
		if (existed) {
			try {
				empty = readdirSync(next).length === 0
			} catch {
				throw new Error('读不了新根目录：' + next)
			}
		}
		const targetPaths = createPaths(next, { globalAgents: paths.globalAgents })
		const home = inspectHome(targetPaths)
		const houseish =
			existed &&
			(!home.pristine || ['档案楼', '阁楼', '人格', '索引', '0级宪法', '运行', '百宝箱', '住处', '黑盒', '公共区域'].some((name) => existsSync(join(next, name))))
		return { next, existed, empty, targetPaths, home, houseish }
	}

	// ── 封存原屋的只读守卫 ─────────────────────────────────────────────
	// 所有会改动这个家的界面写方法都先过这里；sealHome / unsealHome 本身不拦。
	const SEAL_BLOCKED_METHODS = {
		requestTierChange: '申请改档',
		cancelTierRequest: '撤回改档申请',
		promoteCandidate: '登记候选关键词',
		writeSharedDiary: '编辑共同日记',
		importFile: '导入文件',
		importPersona: '导入人格文件',
		revertPersonaImport: '撤销人格导入',
		updateHumanImpression: '更新人对你的印象卡',
		requestMemoryRestOpen: '请求翻开不想提起的记忆',
		allowHumanImpressionRead: '允许主会话查看人对你的印象卡',
		updateCompaction: '修改压缩设置',
		requestFrontDesk: '发起换桌征询',
		cancelFrontDeskRequest: '撤回换桌征询',
		emergencySetMainDesk: '急救改派 / 锁定主桌',
		updateFrontDeskTemplates: '修改换桌文案',
		saveConstitutionDraft: '起草 0 级宪法草案',
		signConstitution: '签署 0 级宪法草案',
		updateTerms: '修改称呼',
		updateDailyAt: '修改日终归档时间',
		updateWeeklyReview: '修改周回顾时间',
		changeRoot: '换根目录',
		exportMove: '打包整屋',
		cancelMoveExport: '撤回整屋导出申请',
		requestCheckout: '发起退房',
		approveCheckout: '处理退房申请',
		cancelCheckout: '撤回退房申请',
		retryCheckoutPackage: '重新打包行李',
		checkinPackage: '一键入住',
		createPublicRoom: '在公共区域开一间房',
		updatePublicRoom: '改公共区域的门牌',
		putPublicFile: '往公共区域放东西',
		deletePublicFile: '删公共区域里的东西',
		requestPublicRoomDelete: '发起删公共区域的房间',
		decidePublicRoomDelete: '回应删公共区域的房间',
		cancelPublicRoomDelete: '撤回删公共区域的房间',
		leaveRestLetter: '留一句话到醒来',
		deleteRestLetter: '撤回休息时留言',
		atticSweep: '整理阁楼',
		atticRestore: '从阁楼搬回',
	}
	for (const [method, action] of Object.entries(SEAL_BLOCKED_METHODS)) {
		const original = service[method]
		if (typeof original !== 'function') continue
		service[method] = function sealedGuard(...args) {
			assertNotSealed(paths, action)
			return original.apply(service, args)
		}
	}
	// rofm 预览（dryRun=true）是只读的，仍可用；真正运行会写表/里与索引，封存时拦住。
	const originalRofmRun = service.rofmRun
	service.rofmRun = async function sealedRofmGuard(options = {}) {
		const dryRun = !(isRecord(options) && options.dryRun === false)
		if (!dryRun && isSealed(paths)) assertNotSealed(paths, '运行 rofm 归档')
		return originalRofmRun.call(service, options)
	}

	return service
}
