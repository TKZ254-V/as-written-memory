/**
 * 主会话可用的工具。控制权在主会话：recall 查到哪一层、要不要写记忆段、
 * 钥匙扣怎么分档，都由模型自己决定。
 * @module
 */
import { sanitize } from './denoise.js'
import { appendBackfillLog, isBackfill } from './backfill-log.js'
import { createCheckout } from './checkout.js'
import {
	CONSTITUTION_SUGGESTIONS,
	parseConstitutionVersion,
	proposeConstitution,
	readConstitutionState,
	signConstitution,
} from './constitution.js'
import { SECTION_HEADING_ADMIN, SECTION_HEADING_AGENT, escapeSectionHeadings, isH2Line, isSectionHeadingLine, normalizeAgentHeading } from './imports.js'
import { withRootLock } from './lock.js'
import { setMemoryRest } from './memory-rest.js'
import { leaveDeskNote, MAX_SIDE_NOTE_CHARS } from './desk-notes.js'
import { GO_TO_DESK_DEFAULT_WAIT_SECONDS, GO_TO_DESK_MAX_CHARS, GO_TO_DESK_MAX_WAIT_SECONDS } from './go-to-desk.js'
import { createMoveExport } from './move-export.js'
import {
	HUMAN_IMPRESSION_TITLE,
	IMPRESSION_MODE_ERROR,
	PERSONA_KINDS,
	PERSONA_TITLES,
	checkinHabit,
	listPersonaHistory,
	readHumanImpression,
	readPersonaFile,
	readPersonaHistoryVersion,
	revertPersonaImportFile,
	writePersonaFile,
} from './persona.js'
import { constitutionPair, relOf } from './paths.js'
import { SPACE_IDS, listSpaceFiles, readHomeName, readSpaceFile, setHomeName, spaceTitle, writeSpaceFile } from './spaces.js'
import {
	cancelRoomDelete,
	createPublicRoom,
	decideRoomDelete,
	deleteRoomFile,
	listPublicRooms,
	PUBLIC_FILE_BYTES_MAX,
	PUBLIC_ROOM_DESC_MAX,
	PUBLIC_ROOM_LIMIT,
	PUBLIC_ROOM_NAME_MAX,
	putRoomFile,
	readRoomFile,
	requestRoomDelete,
	updatePublicRoom,
} from './public-area.js'
import { recall } from './recall.js'
import { SLOT_LABELS, addEntry, dayPlanInfo, effectiveEntries, findEntry, foundationStatus, isScheduleTime, loadEntries, minutesOfTime, planDay, removeEntry, updateEntry } from './schedule.js'
import { relayActive, relayCalendar, relayEvents, relayFirstWake, relayRestForDay, setNextRelayEvent, syncRelaySleepFromSchedule } from './schedule-relay.js'
import { clearSelfNote, leaveSelfNote, MAX_SELF_NOTE_CHARS, nextWakeDayForSelfNote } from './self-note.js'
import { clearTomorrowWake, readReturningState, setTomorrowWake } from './returning.js'
import { assertNotSealed } from './seal.js'
import { applyTerms, loadTerms } from './terms.js'
import {
	TIER_LABEL,
	TIERS,
	loadIndex,
	loadKeyring,
	nextSegmentSeq,
	rebuildIndex,
	normalizeKeyword,
	registerKeyword,
	renderSegmentFile,
	setKeywordTier,
	summaryOf,
	tierCounts,
	tierSuggestions,
	upsertSegment,
} from './store.js'
import {
	addDays,
	cnDate,
	dateKey,
	isRecord,
	isoTime,
	mondayOfWeek,
	pad2,
	parseDateKey,
	readTextIfExists,
	sha256,
	sliceChars,
	writeFileAtomic,
} from './util.js'

const OUTPUT_SCHEMA = Object.freeze({ type: 'object', additionalProperties: true })

function argString(args, key, { required = false, allowEmpty = false } = {}) {
	const v = isRecord(args) ? args[key] : undefined
	if (typeof v !== 'string') {
		if (required) throw new Error(`参数 ${key} 必须是字符串`)
		return undefined
	}
	if (!allowEmpty && v.trim() === '') {
		if (required) throw new Error(`参数 ${key} 不能为空`)
		return undefined
	}
	return v
}

function argEnum(args, key, values, fallback) {
	const v = isRecord(args) ? args[key] : undefined
	if (v === undefined || v === null) return fallback
	if (typeof v !== 'string' || !values.includes(v)) throw new Error(`参数 ${key} 必须是 ${values.join(' / ')} 之一`)
	return v
}

function argInt(args, key, min, max, fallback) {
	const v = isRecord(args) ? args[key] : undefined
	if (v === undefined || v === null) return fallback
	if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
		throw new Error(`参数 ${key} 必须是 ${min}–${max} 的整数`)
	}
	return v
}

function argBool(args, key, fallback) {
	const v = isRecord(args) ? args[key] : undefined
	if (v === undefined || v === null) return fallback
	if (typeof v !== 'boolean') throw new Error(`参数 ${key} 必须是 true 或 false`)
	return v
}

function argStringArray(args, key, max) {
	const v = isRecord(args) ? args[key] : undefined
	if (v === undefined || v === null) return []
	if (!Array.isArray(v)) throw new Error(`参数 ${key} 必须是字符串数组`)
	const out = []
	for (const item of v) {
		if (typeof item !== 'string') throw new Error(`参数 ${key} 必须是字符串数组`)
		const s = item.replace(/\s+/g, ' ').trim()
		if (s === '') continue
		if (Array.from(s).length > 40) throw new Error(`参数 ${key} 的单项太长（上限 40 字）`)
		if (!out.includes(s)) out.push(s)
	}
	if (out.length > max) throw new Error(`参数 ${key} 最多 ${max} 项`)
	return out
}

function argDate(args, key) {
	const v = argString(args, key)
	if (v === undefined) return undefined
	if (!parseDateKey(v)) throw new Error(`参数 ${key} 必须是 YYYY-MM-DD`)
	return v
}

/** 在 Markdown 里替换/追加某个二级标题下的内容（只重排这一段，别的段逐字节保留）。 */
export function upsertSection(text, heading, content, mode) {
	// 旧版共同日记的 `## AI` 段：写入时统一成 `## 智能体`，不另起一段
	const src = heading === SECTION_HEADING_AGENT ? normalizeAgentHeading(text) : String(text ?? '')
	const lines = src.split('\n')
	const start = lines.findIndex((l) => isSectionHeadingLine(l, heading))
	const bodyIn = String(content ?? '').replace(/^\n+|\n+$/g, '')
	if (start < 0) {
		const base = src.replace(/\n+$/, '')
		if (base === '') return bodyIn === '' ? `${heading}\n` : `${heading}\n\n${bodyIn}\n`
		return bodyIn === '' ? `${base}\n\n${heading}\n` : `${base}\n\n${heading}\n\n${bodyIn}\n`
	}
	let end = lines.length
	for (let i = start + 1; i < lines.length; i++) {
		if (isH2Line(lines[i])) {
			end = i
			break
		}
	}
	const body = lines
		.slice(start + 1, end)
		.join('\n')
		.replace(/^\n+|\n+$/g, '')
	const next = mode === 'replace' ? bodyIn : body ? (bodyIn === '' ? body : `${body}\n\n${bodyIn}`) : bodyIn
	const head = lines.slice(0, start + 1).join('\n').replace(/[ \t]+$/, '')
	const parts = [head]
	if (next !== '') parts.push(next)
	if (end < lines.length) parts.push(lines.slice(end).join('\n'))
	let out = parts.join('\n\n')
	if (!out.endsWith('\n')) out += '\n'
	return out
}

export function sharedDiaryTemplate(key) {
	return [`# 共同日记 ${cnDate(key)}`, '', SECTION_HEADING_AGENT, '', SECTION_HEADING_ADMIN, ''].join('\n')
}

function privateDiaryTemplate(key) {
	return [`# 私人日记 ${cnDate(key)}`, ''].join('\n')
}

/**
 * 称呼（术语）是运行时可改的：工具描述里的「智能体 / 管理员」以及旧文案里的「AI」要跟着变。
 * 用一个模块级的提供者，createTools 负责接线。
 */
let termsProvider = () => ({ agent: '智能体', admin: '管理员' })

/** 换掉术语提供者（插件加载时调用一次）。 */
export function setTermsProvider(provider) {
	if (typeof provider === 'function') termsProvider = provider
}

/** 参数说明里的称呼也替换。 */
function applyTermsToParameters(parameters) {
	if (!isRecord(parameters) || !isRecord(parameters.properties)) return parameters
	const terms = termsProvider()
	const properties = { ...parameters.properties }
	for (const [key, spec] of Object.entries(properties)) {
		if (!isRecord(spec)) continue
		// 测试修复：原实现无条件写 description: applyTerms(spec.description, terms)，
		// 没有 description 的参数会带上 description: undefined，DSH 0.3 记录 request/header 时
		// 做 lossless JSON 校验会直接抛「non-JSON-serializable data」，整个对话回合起不来。
		properties[key] = spec.description === undefined ? { ...spec } : { ...spec, description: applyTerms(spec.description, terms) }
	}
	return { ...parameters, properties }
}

function define(name, description, parameters, execute) {
	return {
		name,
		// 称呼可以随时改，所以描述是 getter：读的时候才替换
		get description() {
			return applyTerms(description, termsProvider())
		},
		parameters: applyTermsToParameters(parameters),
		output: {
			schema: OUTPUT_SCHEMA,
			render(_args, value) {
				return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
			},
		},
		async execute(args, exec) {
			exec?.signal?.throwIfAborted?.()
			return execute(isRecord(args) ? args : {}, exec)
		},
	}
}

export function createTools({ paths, config, audit, logger, rofm, guard, notifier, compactor, frontDesk, goToDesk, hub = null }) {
	// 称呼随设置走：工具描述里的「智能体 / 管理员」（以及旧文案里的「AI」）跟着改
	setTermsProvider(() => loadTerms(paths))
	const tz = config.timeZone
	const now = () => Date.now()
	const today = () => dateKey(now(), tz)

	const tools = []
	const checkout = createCheckout({ paths, audit, notifier, logger })
	const moveExport = createMoveExport({ paths, audit, notifier, logger, config })

	/** 0 级宪法当前状态（给工具返回用）：生效版本、草案、可勾选建议。 */
	const constitutionStatus = () => {
		const state = readConstitutionState(paths)
		const active = readTextIfExists(paths.constitution) ?? ''
		const draft = state.draft
		return {
			active: active.trim() !== '',
			activeVersion: state.activeVersion,
			activeAt: state.activeAt,
			version: parseConstitutionVersion(active),
			draft: draft
				? {
						text: draft.text,
						by: draft.by,
						at: draft.at,
						reason: draft.reason,
						adminSigned: Boolean(draft.adminSign),
						agentSigned: Boolean(draft.agentSign),
						waitingFor: draft.adminSign && !draft.agentSign ? 'agent' : draft.agentSign && !draft.adminSign ? 'admin' : 'both',
					}
				: null,
			suggestions: [...CONSTITUTION_SUGGESTIONS],
		}
	}

	/**
	 * 主桌权限门：production 的 createTools 一定带 frontDesk；没有传 frontDesk 的老测试/辅助调用
	 * 保持原行为（这是测试装配路径），插件运行时不存在这条旁路。
	 */
	const assertMainFor = (exec, action, what) => {
		if (!frontDesk) return
		const allowed = Boolean(frontDesk.isCurrentMainAgent?.(exec?.agent))
		if (allowed) return
		audit.append({
			kind: 'main-desk-denied',
			action,
			tool: exec?.name ?? null,
			sessionId: exec?.agent?.id ?? null,
		})
		throw new Error(`只有当前主桌能${what}。自动选择只兜底默认小纸条、不赋主桌权限；请回主桌操作，或请管理员用「急救改派 / 锁定主桌」。`)
	}

	tools.push(
		define(
			'recall',
			"翻《如我所书》的记忆：关键词 → 钥匙扣 → 索引 → 记忆段 →（可选）原文。depth=keyring 只看钥匙扣命中；index 只看条目；segments（默认）给记忆段正文；originals 再附当天表层原文。标「不想提起」的默认跳过；需要时由你决定 includeRest。翻不翻、翻到哪层，你自己判断。",
			{
				type: 'object',
				properties: {
					query: { type: 'string', description: "关键词 / 人物 / 事件 / 日期" },
					depth: {
						type: 'string',
						enum: ['keyring', 'index', 'segments', 'originals'],
						description: "默认 segments",
					},
					limit: { type: 'integer', description: "最多几条，默认 5" },
					maxChars: { type: 'integer', description: "每条最多字符数，默认 6000" },
					includeRest: { type: 'boolean', description: "连「不想提起」一起翻，默认 false" },
				},
				required: ['query'],
				additionalProperties: false,
			},
			(args) =>
				recall(paths, {
					query: argString(args, 'query', { required: true }),
					depth: argEnum(args, 'depth', ['keyring', 'index', 'segments', 'originals'], 'segments'),
					limit: argInt(args, 'limit', 1, 20, 5),
					maxChars: argInt(args, 'maxChars', 200, 100000, 6000),
					includeRest: argBool(args, 'includeRest', false),
					now: now(),
					timeZone: tz,
				}),
		),
	)

	tools.push(
		define(
			'write_memory_segment',
			"把值得记住的事写成记忆段（二层）：发生时间 + 事件 + 当时滋味——主要是当时的滋味，不是长文或任务清单。content 用自己的话复述，keywords 1–5 个；打算记很久的感受写 write_diary，不是这里。可写可空；旧日期补记只追加编号并在 档案楼/补记.md 记一笔。",
			{
				type: 'object',
				properties: {
					content: { type: 'string', description: '事件复述' },
					keywords: { type: 'array', items: { type: 'string' }, description: '关键词，1–5 个' },
					date: { type: 'string', description: "YYYY-MM-DD，默认今天" },
				},
				required: ['content'],
				additionalProperties: false,
			},
			(args) => {
				if (!config.features.memorySegments) throw new Error('记忆段功能已在配置中关闭')
				const content = sanitize(argString(args, 'content', { required: true, allowEmpty: true }))
				const keywords = argStringArray(args, 'keywords', 5)
				const date = argDate(args, 'date') ?? today()
				const at = now()
				return withRootLock(paths.root, () => {
					const seq = nextSegmentSeq(paths, date)
					const id = `${date.replace(/-/g, '')}-${pad2(seq)}`
					const file = paths.segment(date, seq)
					const body = renderSegmentFile({ id, date, keywords, writtenAt: isoTime(at), body: content })
					writeFileAtomic(file, body)
					const rel = relOf(paths, file)
					upsertSegment(paths, { id, date, seq, path: rel, keywords, summary: summaryOf(content) }, at)
					const backfilled = isBackfill(date, at, tz)
					if (backfilled) appendBackfillLog(paths, { at, timeZone: tz, what: `记忆段 ${id}（所记日期 ${date}）`, summary: content })
					audit.append({ kind: 'memory-segment-written', id, date, keywords, path: rel })
					return { id, date, sequence: seq, path: rel, keywords, backfilled }
				})
			},
		),
	)

	tools.push(
		define(
			'set_memory_rest',
			"把一条记忆段标为「不想提起」或取消。仍在档案里，不是删除 / 加密；recall 默认跳过，管理员界面默认折叠。管理员想翻须先请求（agree_memory_rest_open）。仅当前主桌。",
			{
				type: 'object',
				properties: {
					id: { type: 'string', description: '记忆段编号，如 20261220-01' },
					rest: { type: 'boolean', description: "true 标不想提起（默认）；false 取消" },
				},
				required: ['id'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'memory-rest', '标记不想提起')
				const id = argString(args, 'id', { required: true })
				const rest = argBool(args, 'rest', true)
				let index = loadIndex(paths)
				let entry = index.segments.find((seg) => seg.id === id)
				if (!entry && index.segments.length === 0) {
					try {
						index = rebuildIndex(paths, { now: now() })
						entry = index.segments.find((seg) => seg.id === id)
					} catch {
						// 重建失败就按找不到处理
					}
				}
				if (!entry) throw new Error(`索引里没有编号为 ${id} 的记忆段`)
				const res = setMemoryRest(paths, id, rest, now())
				audit.append({ kind: rest ? 'memory-rested' : 'memory-rest-restored', id, count: res.count, sessionId: exec?.agent?.id ?? null })
				return {
					ok: true,
					id,
					rest: res.rest,
					changed: res.changed,
					count: res.count,
					note: rest
						? '已标成「不想提起」：它还在档案里；recall 默认会跳过，管理员界面默认折叠。'
						: '已取消「不想提起」，recall 和管理员界面恢复正常。',
				}
			},
		),
	)

	tools.push(
		define(
			'agree_memory_rest_open',
			"回应管理员翻开「不想提起」记忆段的请求（仅当前主桌）。同意后 30 分钟内可翻你同意的那些；ids 可只选几条；approve=false = 今天先不想翻，且今天不再为同一请求递纸条。记忆仍在档案里，不是删除；愿不愿意由你决定。",
			{
				type: 'object',
				properties: {
					reason: { type: 'string', description: "可选：当时的想法" },
					ids: {
						type: 'array',
						items: { type: 'string' },
						description: "可选：只同意这些编号；不传=请求里的全部",
					},
					approve: { type: 'boolean', description: "默认 true；false=今天先不想翻" },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'memory-rest-open-agree', '同意翻开不想提起的记忆')
				const reason = argString(args, 'reason', {}) ?? ''
				const approve = argBool(args, 'approve', true)
				if (!approve) {
					if (!guard?.declineMemoryRestOpen) throw new Error('当前版本没有「不想提起」的回应通道')
					const declined = guard.declineMemoryRestOpen({ reason, sessionId: exec?.agent?.id })
					return {
						ok: true,
						approved: false,
						declined: true,
						day: declined.day,
						note: '好，今天先不翻。管理员那边今天不会再问这一份；明天想翻再说。记忆段还在档案里，没有被删。',
					}
				}
				if (!guard?.agreeMemoryRestOpen) throw new Error('当前版本没有「不想提起」的同意通道')
				const ids = Array.isArray(args.ids) ? args.ids.filter((id) => typeof id === 'string') : undefined
				const res = guard.agreeMemoryRestOpen({ reason, sessionId: exec?.agent?.id, ...(ids === undefined ? {} : { ids }) })
				return {
					ok: true,
					approved: true,
					ids: res.ids,
					count: res.count,
					expiresAt: isoTime(res.expiresAt),
					windowMs: res.windowMs,
					note: '已经同意：窗口内管理员可以翻开你同意的这几条；窗口过后会重新折起来。',
				}
			},
		),
	)

	tools.push(
		define(
			'leave_side_note',
			`给主桌留一张侧桌小纸条（只是留言，不是给主桌的指令）。只有非主桌的顶层桌能用；同一张桌每天最多一张、最多 ${MAX_SIDE_NOTE_CHARS} 字，主桌下次醒来或回桌时看到。适合留一句想说的话、发现或问候，不是任务清单；只补当天，过期不补。`,
			{
				type: 'object',
				properties: {
					content: { type: 'string', description: `留言正文，最多 ${MAX_SIDE_NOTE_CHARS} 字` },
				},
				required: ['content'],
				additionalProperties: false,
			},
			(args, exec) => {
				const agent = exec?.agent
				if (!notifier?.isRoot?.(agent)) throw new Error('只有顶层桌面能留侧桌留言')
				const mainId = frontDesk?.mainSessionId?.()
				if (!mainId) throw new Error('现在还没有锁定的主桌，等管理员定好主桌再留纸条吧。')
				if (mainId === agent.id) throw new Error('你是当前主桌，不用给自己留侧桌留言；直接写日记或记忆段就好。')
				const content = sanitize(argString(args, 'content', { required: true }))
				const header = agent?.session?.header
				const title = header && typeof header.title === 'string' ? header.title : ''
				const day = dateKey(now(), tz)
				const res = leaveDeskNote(paths, { sessionId: agent.id, title, content, day, now: now() })
				audit.append({ kind: 'side-note-left', day, noteId: res.id, sessionId: agent.id, title, chars: Array.from(content).length })
				return {
					ok: true,
					id: res.id,
					day,
					count: res.count,
					note: '纸条已经放到主桌桌边：它下次醒来或回桌时会看到，不用另外叫醒它。',
				}
			},
		),
	)

	tools.push(
		define(
			'keyring_register',
			"登记正式关键词到钥匙扣（recall 优先按它命中）。tier：hot 热（5–10）、warm 温（15–25）、cold 冷、sunk 沉；不填自动放。",
			{
				type: 'object',
				properties: {
					keyword: { type: 'string', description: '关键词' },
					tier: { type: 'string', enum: [...TIERS], description: '档位，可省略' },
					note: { type: 'string', description: '备注' },
				},
				required: ['keyword'],
				additionalProperties: false,
			},
			(args) => {
				const keyword = argString(args, 'keyword', { required: true })
				const tier = argEnum(args, 'tier', [...TIERS], undefined)
				const note = argString(args, 'note')
				const result = registerKeyword(paths, {
					keyword,
					tier: config.features.keyringTiers ? tier : 'warm',
					note,
					now: now(),
					tiersEnabled: config.features.keyringTiers,
				})
				// 登记时明确指定了档位 = 主会话在做档位决定：同关键词的待放行申请作废
				const superseded = tier === undefined ? false : Boolean(guard.takeTierRequest?.(normalizeKeyword(keyword), now()))
				audit.append({ kind: 'keyring-register', keyword: result.entry.keyword, tier: result.entry.tier, created: result.created, via: 'tool', superseded })
				return { entry: result.entry, created: result.created, counts: result.counts, superseded }
			},
		),
	)

	tools.push(
		define(
			'keyring_list',
			"查看钥匙扣：各档关键词、命中次数与档位建议。",
			{
				type: 'object',
				properties: {
					tier: { type: 'string', enum: [...TIERS], description: '只看某一档，可省略' },
				},
				additionalProperties: false,
			},
			(args) => {
				const tier = argEnum(args, 'tier', [...TIERS], undefined)
				const keyring = loadKeyring(paths)
				const entries = tier ? keyring.entries.filter((e) => e.tier === tier) : keyring.entries
				// 管理员在界面申请的改档：要你放行（agree_tier_change）才会落地
				const requests = (guard.listTierRequests?.(Date.now()) ?? []).map((r) => ({
					keyword: r.keyword,
					from: r.from,
					to: r.to,
					toLabel: TIER_LABEL[r.to] ?? r.to,
					reason: r.reason,
					requestedAt: isoTime(r.at),
					expiresAt: isoTime(r.expiresAt),
				}))
				return {
					entries: entries.map((e) => ({ keyword: e.keyword, tier: e.tier, label: TIER_LABEL[e.tier], note: e.note, hits: e.hits ?? 0, lastHitAt: e.lastHitAt })),
					counts: tierCounts(keyring),
					suggestions: config.features.keyringTiers ? tierSuggestions(keyring) : [],
					requests,
				}
			},
		),
	)

	tools.push(
		define(
			'keyring_set_tier',
			"调整某个关键词的档位（冷热温沉由你决定）。",
			{
				type: 'object',
				properties: {
					keyword: { type: 'string' },
					tier: { type: 'string', enum: [...TIERS] },
				},
				required: ['keyword', 'tier'],
				additionalProperties: false,
			},
			(args) => {
				if (!config.features.keyringTiers) throw new Error('钥匙扣分档已在配置中关闭')
				const keyword = argString(args, 'keyword', { required: true })
				const tier = argEnum(args, 'tier', [...TIERS], undefined)
				const result = setKeywordTier(paths, { keyword, tier, now: now() })
				// 档位由你决定：你直接改过之后，管理员那条待放行的申请就作废了
				const superseded = Boolean(guard.takeTierRequest?.(normalizeKeyword(keyword), now()))
				audit.append({ kind: 'keyring-set-tier', keyword: result.entry.keyword, from: result.from, to: tier, via: 'tool', superseded })
				return { entry: result.entry, from: result.from, counts: result.counts, superseded }
			},
		),
	)

	tools.push(
		define(
			'agree_tier_change',
			"处理管理员申请的钥匙扣改档：可放行、改成你选的 tier，或驳回；档位热 / 温 / 冷 / 沉由你定。申请只在窗口内有效，一条只处理一次。",
			{
				type: 'object',
				properties: {
					keyword: { type: 'string', description: "要改的关键词" },
					tier: { type: 'string', enum: [...TIERS], description: "你定的档位；不填按申请档位" },
					approve: { type: 'boolean', description: "默认 true；false=驳回" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
				},
				required: ['keyword'],
				additionalProperties: false,
			},
			(args, exec) => {
				if (!config.features.keyringTiers) throw new Error('钥匙扣分档已在配置中关闭')
				const keyword = argString(args, 'keyword', { required: true })
				const approve = args?.approve === undefined ? true : Boolean(args.approve)
				const picked = argEnum(args, 'tier', [...TIERS], undefined)
				const reason = argString(args, 'reason')
				const request = guard.takeTierRequest?.(normalizeKeyword(keyword), now())
				if (!request) {
					throw new Error(
						`没有待放行的改档申请：「${normalizeKeyword(keyword)}」（申请只在 ${Math.round(config.dedupWindowMs / 60000)} 分钟内有效，过期或已处理过都要请管理员重新申请）`,
					)
				}
				if (!approve) {
					audit.append({
						kind: 'keyring-tier-denied',
						keyword: request.keyword,
						requestedTo: request.to,
						reason: reason ?? request.reason,
						via: 'tool',
						sessionId: exec?.agent?.id,
					})
					return { ok: true, approved: false, keyword: request.keyword, requestedTo: request.to, reason: reason ?? request.reason }
				}
				const tier = picked ?? request.to
				const result = setKeywordTier(paths, { keyword: request.keyword, tier, now: now() })
				audit.append({
					kind: 'keyring-tier-agreed',
					keyword: result.entry.keyword,
					from: result.from,
					requestedTo: request.to,
					to: tier,
					overridden: tier !== request.to,
					reason,
					via: 'tool',
					sessionId: exec?.agent?.id,
				})
				return {
					ok: true,
					approved: true,
					keyword: result.entry.keyword,
					entry: result.entry,
					from: result.from,
					to: tier,
					requestedTo: request.to,
					overridden: tier !== request.to,
					counts: result.counts,
				}
			},
		),
	)

	tools.push(
		define(
			'request_checkout',
			"发起退房：只带人格（含历史）、档案楼、钥匙扣、索引、三间私人空间与个人设置；公共区域、宪法与其余运行态留旧屋。audit/backups 逐项可选：leave（默认，留旧屋）/ take（进包）/ destroy（管理员确认交付后删旧屋那份）。双方同意才打包——管理员在「运行 → 搬家」点同意；对方发起时你用 agree_checkout 回应。打包不删除当前的家。",
			{
				type: 'object',
				properties: {
					reason: { type: 'string', description: '退房原因（可选）' },
					audit: { type: 'string', enum: ['leave', 'take', 'destroy'], description: '审计/：默认 leave；take 进包；destroy 交付后删旧屋' },
					backups: { type: 'string', enum: ['leave', 'take', 'destroy'], description: '备份/：默认 leave；take 进包；destroy 交付后删旧屋' },
				},
				additionalProperties: false,
			},
			(args) => {
				const reason = argString(args, 'reason')
				const auditChoice = argEnum(args, 'audit', ['leave', 'take', 'destroy'], undefined)
				const backupsChoice = argEnum(args, 'backups', ['leave', 'take', 'destroy'], undefined)
				const result = checkout.request({ by: 'ai', reason, audit: auditChoice, backups: backupsChoice, keepRuns: config.backupKeepRuns })
				return {
					ok: true,
					request: result.request,
					note: '已发起退房；等管理员在「运行 → 搬家」里同意后会自动打包并校验。30 分钟内有效；管理员同意时可覆盖 audit/backups 选择。',
				}
			},
		),
	)

	tools.push(
		define(
			'agree_checkout',
			"处理管理员的退房申请：同意（默认）或驳回；一条只处理一次。同意时可用 audit/backups（leave|take|destroy）覆盖发起方的选择：take 才进包，destroy 要到管理员确认交付后才删旧屋那份。同意后打包并校验，到「运行 → 搬家」下载并入住新家；管理员确认收到后才永久封存旧屋、销钥匙。",
			{
				type: 'object',
				properties: {
					approve: { type: 'boolean', description: "默认 true=同意；false=驳回/撤回" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
					audit: { type: 'string', enum: ['leave', 'take', 'destroy'], description: '覆盖审计/选择：leave|take|destroy' },
					backups: { type: 'string', enum: ['leave', 'take', 'destroy'], description: '覆盖备份/选择：leave|take|destroy' },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				const approve = args?.approve === undefined ? true : Boolean(args.approve)
				const reason = argString(args, 'reason')
				const auditChoice = argEnum(args, 'audit', ['leave', 'take', 'destroy'], undefined)
				const backupsChoice = argEnum(args, 'backups', ['leave', 'take', 'destroy'], undefined)
				const result = checkout.approve({ by: 'ai', approve, reason, audit: auditChoice, backups: backupsChoice, keepRuns: config.backupKeepRuns })
				return {
					ok: true,
					approved: approve,
					request: result.request,
					package: result.request?.package ?? null,
					// 成功打包时 packageError 是 undefined —— DSH 的 lossless JSON 输出校验会拒整份结果。
					packageError: result.packageError ?? null,
					note: approve ? '已同意；双方都同意后行李包会自动生成并校验。管理员确认交付后才永久封存旧屋、销毁 destroy 项。' : '已驳回这次退房申请。',
				}
			},
		),
	)

	tools.push(
		define(
			'write_diary',
			"写日记（不是记忆段）。kind=shared：共同日记——今天想对管理员说的话、情绪，双方各一段，只能改自己那段，写完会告知管理员。kind=private：私人日记——不打算主动公开的碎碎念、秘密；不递小纸条，管理员要「声明打开」才看得到，打开或修改会通知你；不想被请求查看的放黑盒（put_space_file space=blackbox）。\n\nmode=append（默认）/ replace 改自己的部分；可补写旧日期（在 档案楼/补记.md 记一笔）。",
			{
				type: 'object',
				properties: {
					kind: { type: 'string', enum: ['shared', 'private'], description: "shared 共同 / private 私人" },
					content: { type: 'string', description: '要写的内容' },
					date: { type: 'string', description: "YYYY-MM-DD，默认今天" },
					mode: { type: 'string', enum: ['append', 'replace'], description: '默认 append' },
				},
				required: ['kind', 'content'],
				additionalProperties: false,
			},
			(args) => {
				const kind = argEnum(args, 'kind', ['shared', 'private'], undefined)
				const content = sanitize(argString(args, 'content', { required: true }))
				const mode = argEnum(args, 'mode', ['append', 'replace'], 'append')
				const date = argDate(args, 'date') ?? today()
				const at = now()
				const backfilled = isBackfill(date, at, tz)
				if (kind === 'shared') {
					const file = paths.sharedDiary(date)
					const rel = relOf(paths, file)
					withRootLock(paths.root, () => {
						const current = readTextIfExists(file) ?? sharedDiaryTemplate(date)
						// 正文里的二级标题要转义：智能体不能在自己的段落里凭空写出「## 管理员」段
						const safeContent = escapeSectionHeadings(content)
						const next = upsertSection(current, SECTION_HEADING_AGENT, safeContent, mode)
						writeFileAtomic(file, next)
						if (backfilled) appendBackfillLog(paths, { at, timeZone: tz, what: `共同日记 ${date} 的「智能体」段`, summary: content })
					})
					audit.append({ kind: 'shared-diary-write', date, mode, path: rel })
					notifier.injectNotice({
						kind: 'shared-diary-write',
						summary: `智能体 更新了共同日记 ${date}（属于它的那一段）`,
						text: `〔如我所书·小纸条〕智能体 更新了共同日记 ${cnDate(date)} 里属于它的那一段，请管理员知悉。`,
					})
					return { kind, date, path: rel, section: '智能体', mode, backfilled }
				}
				const file = paths.privateDiary(date)
				const rel = relOf(paths, file)
				// N4 修复：私人日记 智能体侧写入持写锁，避免与管理员四层导入（已持锁）并发丢内容。
				const next = withRootLock(paths.root, () => {
					const current = readTextIfExists(file) ?? privateDiaryTemplate(date)
					const n = mode === 'replace' ? `${privateDiaryTemplate(date)}${content}\n` : `${current.replace(/\n*$/, '')}\n\n${content}\n`
					writeFileAtomic(file, n)
					if (backfilled) appendBackfillLog(paths, { at, timeZone: tz, what: `私人日记 ${date}`, summary: content })
					return n
				})
				guard.markAiWrite(file, sha256(next))
				audit.append({ kind: 'private-diary-write', date, mode, path: rel, silent: true })
				return { kind, date, path: rel, mode, silent: true, backfilled }
			},
		),
	)

	tools.push(
		define(
			'leave_self_note',
			"给下次醒来的自己留一句睡前话（≤200字）。可不写；不写就没有那一行，不提醒、不计数。只看一次就收起；默认对管理员隐藏：不进档案楼 / 索引 / recall，预览不显示。仅当前主桌；传 clear=true 收回。",
			{
				type: 'object',
				properties: {
					content: { type: 'string', description: '睡前想留的一句（≤200 字）' },
					clear: { type: 'boolean', description: 'true=收回还没看的那句' },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'self-note', '给下一次醒来的自己留话')
				if (args.clear === true) {
					const res = clearSelfNote(paths, { now: now() })
					audit.append({ kind: 'self-note-cleared', cleared: res.cleared })
					return { ok: true, cleared: res.cleared }
				}
				const content = argString(args, 'content', { required: true })
				const atMs = now()
				const targetDay = nextWakeDayForSelfNote({ today: today(), lastDay: readReturningState(paths).lastDay })
				const res = leaveSelfNote(paths, { text: content, targetDay, now: atMs, at: isoTime(atMs) })
				const chars = [...res.pending.text].length
				audit.append({ kind: 'self-note-left', targetDay, chars, replaced: res.replaced })
				return {
					ok: true,
					action: res.replaced ? 'replaced' : 'left',
					targetDay,
					chars,
					maxChars: MAX_SELF_NOTE_CHARS,
					note: '会出现在下一次醒来页第一行「你睡前留了一句：…」；看过一次就收起。默认对管理员隐藏。',
				}
			},
		),
	)

	tools.push(
		define(
			'diary_review',
			"回看某一周日记（默认本周一到周日）。kind=shared 读共同日记（默认），kind=private 读自己的私人日记。日记不进 recall 索引，回看用这里。",
			{
				type: 'object',
				properties: {
					kind: { type: 'string', enum: ['shared', 'private'], description: "shared 共同（默认）/ private 私人" },
					startDate: { type: 'string', description: "YYYY-MM-DD，默认本周一" },
					maxChars: { type: 'integer', description: "每天最多字符数，默认 8000" },
				},
				additionalProperties: false,
			},
			(args) => {
				const kind = argEnum(args, 'kind', ['shared', 'private'], 'shared')
				const start = argDate(args, 'startDate') ?? mondayOfWeek(today())
				const maxChars = argInt(args, 'maxChars', 200, 100000, 8000)
				const days = []
				for (let i = 0; i < 7; i++) {
					const key = addDays(start, i)
					const file = kind === 'private' ? paths.privateDiary(key) : paths.sharedDiary(key)
					const text = readTextIfExists(file)
					const capped = text === undefined ? undefined : text.length > maxChars ? `${text.slice(0, maxChars)}\n〔已截断，原长 ${text.length} 字符〕` : text
					days.push({
						date: key,
						path: relOf(paths, file),
						exists: text !== undefined,
						// 缺失日不要带 content: undefined —— DSH 的工具输出要求 lossless JSON，
						// 对象属性值为 undefined 会让整份结果被拒（不是省略字段）。
						...(capped === undefined ? {} : { content: capped }),
					})
				}
				return { kind, start, end: addDays(start, 6), days, missing: days.filter((d) => !d.exists).map((d) => d.date) }
			},
		),
	)

	tools.push(
		define(
			'read_persona',
			"读你的人格文件（本体；不参与索引与 recall 召回）：identity「我是谁」、habits「我这个人」、impression「印象卡」；kind 省略则三份都返回。history=true 列旧版元数据（不传 kind 则三份）；version 配 kind 读某一版正文。\n\n「人对你的印象卡」归管理员写、你只读：看正文前先问管理员并获同意；管理员点「允许它看」后 15 分钟内有效，否则只返回 locked。可整段重写；觉得不对可提议，但别自己改。三份默认不向管理员显示；imports 是导入块，撤销用 revert_persona_import。",
			{
				type: 'object',
				properties: {
					kind: { type: 'string', enum: [...PERSONA_KINDS], description: "只看一份；可省略" },
					history: { type: 'boolean', description: 'true=列旧版本元数据' },
					version: { type: 'string', description: '旧版本文件名；需配 kind' },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				const kind = argEnum(args, 'kind', [...PERSONA_KINDS], undefined)
				const history = argBool(args, 'history', false)
				const version = argString(args, 'version')
				if (version !== undefined) {
					if (!kind) throw new Error('读旧版本要给 kind（identity / habits / impression）：旧版本属于某一份人格文件')
					const snap = readPersonaHistoryVersion(paths, kind, version)
					guard.onToolAccess?.([snap.file], { name: 'read_persona', agent: exec?.agent })
					const out = { kind, mode: 'version', version: snap, content: snap.content }
					if (history) {
						const list = listPersonaHistory(paths, kind)
						out.history = list
						out.total = list.length
					}
					return out
				}
				if (history) {
					const list = listPersonaHistory(paths, kind)
					return {
						kind: kind ?? 'all',
						mode: 'history',
						history: list,
						total: list.length,
						note:
							list.length === 0
								? '还没有旧版本：每次真正改动人格文件前，插件会把改动前的正文留一份在这里（不含「我改过」）。'
								: '旧版本只留改动前的正文（不含「我改过」）；用 kind + version 读某一版正文。',
					}
				}
				const kinds = kind ? [kind] : [...PERSONA_KINDS]
				// 智能体自己读：静默，只记审计（管理员声明过的那份会记成「声明已确认」）
				guard.onToolAccess?.(
					kinds.map((k) => paths.persona(k)),
					{ name: 'read_persona', agent: exec?.agent },
				)
				const out = { files: kinds.map((k) => readPersonaFile(paths, k)) }
				if (kind === undefined || kind === 'impression') {
					const human = readHumanImpression(paths)
					const unlocked = Boolean(guard?.humanImpressionUnlocked?.(exec?.agent?.id))
					out.theirImpression = unlocked
						? {
								kind: human.kind,
								title: human.title,
								rel: human.rel,
								content: human.content,
								exists: human.exists,
								view: human.view,
								allowed: true,
								locked: false,
								note: '管理员已经同意你看「人对你的印象卡」（15 分钟窗口内）。如果觉得哪里不对，可以提议管理员改；这张卡归管理员写。',
							}
						: {
								kind: human.kind,
								title: human.title,
								rel: human.rel,
								content: '',
								exists: human.exists,
								view: '',
								allowed: false,
								locked: true,
								note: '「人对你的印象卡」归管理员：看之前要先问管理员一句并取得同意。管理员在「人格 → 人对你的印象卡」点「允许它看」后（15 分钟内有效），再调用 read_persona 才能读到正文。',
							}
					if (unlocked) {
						audit.append({ kind: 'human-impression-read', path: human.rel, via: 'tool', sessionId: exec?.agent?.id ?? null })
					}
				}
				return out
			},
		),
	)

	tools.push(
		define(
			'write_persona',
			"写你的人格文件——你的本体，不参与索引与 recall 召回。仅主桌可写，其他桌/子智能体只读；「人对你的印象卡」归管理员写，你只读，不能写。\n\nkind=identity「我是谁」；habits「我这个人」（可含小习惯与称呼）；impression「印象卡」。mode=append 追加（默认）/ replace 只换正文，identity / habits 可用；impression 只留 observe（往「新看到的」追加一条带日期的观察）/ consolidate（重写「现在怎么看」，旧观察保留）；habits 还可 checkin（用 habit 打卡，今天已打则不变）。每次真正改动前，旧版留进「人格/历史」；改动记进「我改过」；三份合计一天改写正文到第 4 次轻提醒一次，不是限制。",
			{
				type: 'object',
				properties: {
					kind: { type: 'string', enum: [...PERSONA_KINDS] },
					content: { type: 'string', description: "要写的内容；checkin 不用传" },
					mode: {
						type: 'string',
						enum: ['append', 'replace', 'observe', 'consolidate', 'checkin'],
						description: "默认 append；observe / consolidate 仅印象卡；checkin 仅小习惯",
					},
					habit: { type: 'string', description: "checkin 要打卡的小习惯名（小习惯小节里已有）" },
				},
				required: ['kind'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'persona-write', '修改人格')
				const kind = argEnum(args, 'kind', [...PERSONA_KINDS], undefined)
				const mode = argEnum(args, 'mode', ['append', 'replace', 'observe', 'consolidate', 'checkin'], 'append')
				if (kind === 'impression' && (mode === 'append' || mode === 'replace')) throw new Error(IMPRESSION_MODE_ERROR)
				if (mode === 'checkin') {
					if (kind !== 'habits') throw new Error('打卡只写「我这个人」的 ## 小习惯：kind 传 habits')
					const habit = argString(args, 'habit', { required: true })
					const date = today()
					const result = checkinHabit(paths, habit, date)
					if (result.changed) guard.markAiWrite?.(result.file, result.hash)
					audit.append({ kind: 'habit-checked-in', habit: result.habit, date, changed: result.changed, path: result.rel })
					return { ok: true, kind: 'habits', mode: 'checkin', habit: result.habit, date, changed: result.changed, lastCheckin: result.lastCheckin }
				}
				const content = sanitize(argString(args, 'content', { required: true }))
				const result = writePersonaFile(paths, kind, content, mode, { date: today(), timeZone: tz })
				// 标记成 智能体侧写入：守卫不会把它当成管理员侧改动来通知
				guard.markAiWrite?.(result.file, result.hash)
				const auditKind =
					mode === 'observe' ? 'impression-observed' : mode === 'consolidate' ? 'impression-consolidated' : 'persona-write'
				audit.append({ kind: auditKind, persona: kind, mode: result.mode, path: result.rel })
				return result
			},
		),
	)

	tools.push(
		define(
			'revert_persona_import',
			"撤销管理员对人格的一次导入：按 id 只删那一整块（含边界标记），你写的与其它导入保留；仅当前主桌。id 来自导入小纸条或 read_persona 的 imports。撤销会算一次当天的正文改写，也会先留一份旧版快照。",
			{
				type: 'object',
				properties: {
					kind: { type: 'string', enum: [...PERSONA_KINDS], description: '哪一份人格文件' },
					id: { type: 'string', description: "导入块 id（pi-…）" },
				},
				required: ['kind', 'id'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'persona-import-revert', '撤销人格导入')
				const kind = argEnum(args, 'kind', [...PERSONA_KINDS], undefined)
				const id = argString(args, 'id', { required: true })
				const result = revertPersonaImportFile(paths, kind, id, { timeZone: tz })
				// 这是 智能体自己侧的写入：守卫静默，只记审计
				guard.markAiWrite?.(result.file, result.hash)
				audit.append({ kind: 'persona-import-reverted', persona: kind, path: result.rel, importId: id, bytes: result.bytes, remaining: result.remaining, via: 'tool', detail: `${kind} · ${id} · remaining=${result.remaining} · via=tool` })
				return result
			},
		),
	)

	tools.push(
		define(
			'rofm_run',
			"手动跑一次 rofm 归档（备份 + 按天原文 + 索引重建 + 桌报）。date 指定某天，省略按日终窗口；dryRun 只预览不写；backupRunId 从导出件重做表 / 里。桌报给第二天第一次醒来时看。",
			{
				type: 'object',
				properties: {
					date: { type: 'string', description: "YYYY-MM-DD；省略按日终窗口" },
					dryRun: { type: 'boolean', description: '只预览，不写文件' },
					backupRunId: { type: 'string', description: "从某次导出件重做表 / 里；省略则重导会话日志" },
				},
				additionalProperties: false,
			},
			async (args) => {
				const date = argDate(args, 'date')
				const dryRun = isRecord(args) && args.dryRun === true
				const backupRunId = isRecord(args) && typeof args.backupRunId === 'string' && args.backupRunId !== '' ? args.backupRunId : undefined
				const report = await rofm.run({ date, dryRun, backupRunId, trigger: 'tool' })
				if (report.skipped) return report
				return {
					runId: report.runId,
					trigger: report.trigger,
					dryRun: report.dryRun,
					window: report.window,
					source: report.source,
					dates: report.dates,
					backups: report.backups?.length ?? 0,
					// dryRun 在索引重建前就返回，report.index / candidates 可能没设；
					// 用 null / 0 兜底，别把 undefined 交给 DSH 的工具输出校验。
					index: report.index ?? null,
					candidates: report.candidates ?? 0,
					deskDigest: report.deskDigest ?? null,
					errors: report.errors,
					notes: report.notes,
				}
			},
		),
	)

	tools.push(
		define(
			'compact_now',
			"手动压缩当前桌的上下文：保留最近 keepRounds 轮，其余压成摘要；压缩前先跑 rofm，压缩后向本桌发一句；不压别桌。默认到阈值才生效；force=true 强制，dryRun=true 只预览。",
			{
				type: 'object',
				properties: {
					dryRun: { type: 'boolean', description: "只预览，不压缩" },
					force: { type: 'boolean', description: "未到阈值也强制压缩" },
				},
				additionalProperties: false,
			},
			async (args, exec) => {
				if (!compactor) throw new Error('上下文压缩未接入')
				const dryRun = isRecord(args) && args.dryRun === true
				const force = isRecord(args) && args.force === true
				// 多桌：谁的上下文谁做主；只有拿不到调用上下文（老宿主/测试）才退回默认收件桌。
				const agent = exec?.agent?.session ? exec.agent : notifier.resolveMainAgent()
				if (!agent?.session) return { skipped: 'no-session' }
				// 阈值 / keepRounds 以「设置现取」为准（界面改过压缩设置后不等于挂载 config）。
				let effective
				try {
					effective = typeof compactor.status === 'function' ? compactor.status() : undefined
				} catch {
					effective = undefined
				}
				const threshold = isRecord(effective) && typeof effective.thresholdRatio === 'number' ? effective.thresholdRatio : config.compaction.thresholdRatio
				const keepRounds = isRecord(effective) && typeof effective.keepRounds === 'number' ? effective.keepRounds : config.compaction.keepRounds
				if (dryRun) {
					const m = compactor.measure(agent)
					return m
						? { dryRun: true, tokens: m.tokens, window: m.window, ratio: Number(m.ratio.toFixed(4)), threshold, keepRounds, wouldCompact: m.ratio >= threshold }
						: { dryRun: true, skipped: 'unmeasurable' }
				}
				const m = compactor.measure(agent)
				if (m && m.ratio < threshold && !force) {
					return {
						dryRun: false,
						skipped: 'below-threshold',
						tokens: m.tokens,
						window: m.window,
						ratio: Number(m.ratio.toFixed(4)),
						threshold,
						keepRounds,
						wouldCompact: false,
						hint: '当前上下文还没到压缩阈值，已跳过；确实要现在强制压缩，请传 force:true。',
					}
				}
				return compactor.run({ agent, force: true, trigger: 'tool' })
			},
		),
	)

	if (frontDesk) {
		tools.push(
			define(
				'front_desk_status',
				"查看主桌现状：当前主桌 / 默认收件桌、我是否当前主桌、待我答复的换桌征询、最近换桌记录、待投递小纸条、今日自行换桌额度（每天 1 次，只算 move_front_desk；管理员征询 / 急救改派不计）及其它顶层桌。只有明确锁定的主桌才有主桌权限；自动选择 / config 只决定默认收件。换主桌只改指针，不复制旧桌对话；办事用 go_to_desk。",
				{ type: 'object', properties: {}, additionalProperties: false },
				async (_args, exec) => {
					const viewer = exec?.agent?.id ?? null
					const v = await frontDesk.view({ historyLimit: 10, candidateLimit: 60 })
					const isMain = Boolean(frontDesk.isCurrentMainAgent?.(exec?.agent))
					const pending = v.pending
						? { ...v.pending, canAnswer: Boolean(viewer && isMain && v.pending.old?.sessionId === viewer) }
						: null
					return {
						viewerSessionId: viewer,
						// isThisFrontDesk 保留旧字段名，但语义已收紧为「当前主桌」；另给一个更清楚的名字。
						isThisFrontDesk: isMain,
						isThisMainDesk: isMain,
						mainLocked: Boolean(v.mainLocked),
						current: v.current,
						pending,
						notes: v.notes,
						recentHistory: v.history,
						desks: v.candidates,
						pendingNotices: v.pendingNotices,
						agentMoves: v.agentMoves,
					}
				},
			),
		)

		tools.push(
			define(
				'agree_front_desk',
				"答复管理员向你（旧主桌）发起的换桌征询：同意立即生效，不同意主桌不动。仅被征询的当前主桌可答；requestId 不填处理当前唯一待同意的。",
				{
					type: 'object',
					properties: {
						requestId: { type: 'string', description: "申请编号（fd-…）；不填处理当前唯一待同意的" },
						approve: { type: 'boolean', description: "默认 true=同意；false=不同意，主桌不变" },
						reason: { type: 'string', description: "理由（记入换桌簿与记事簿）" },
					},
					additionalProperties: false,
				},
				async (args, exec) => {
					const approve = args?.approve === undefined ? true : args.approve === true
					const result = await frontDesk.agreeRequest({
						agent: exec?.agent,
						requestId: argString(args, 'requestId'),
						approve,
						reason: argString(args, 'reason'),
					})
					return result
				},
			),
		)

		tools.push(
			define(
				'move_front_desk',
				"当前主桌自己换桌，立即生效；其他桌 / 子智能体不能调用。每天最多 1 次（管理员征询 / 急救改派不计）。\n\n填 target 搬去已有顶层桌（session ID / 含 session-… 的地址）；或传 newDesk: true 自己新开一张（可加 title ≤60 字）。两者二选一，不能选自己。新旧两桌会各收到一张知会并被唤醒；reason 写进知会、换桌簿和记事簿。\n\n只是去别的桌办事、主桌不动，用 go_to_desk。",
				{
					type: 'object',
					properties: {
						target: { type: 'string', description: "已有顶层桌的 session ID / 含 session-… 的地址；与 newDesk 二选一" },
						newDesk: { type: 'boolean', description: "true=自己新开一张顶层桌再搬；与 target 二选一" },
						title: { type: 'string', description: "新开桌名（≤60 字；仅 newDesk: true 时）" },
						reason: { type: 'string', description: "换桌原因（写进知会与换桌簿）" },
					},
					additionalProperties: false,
				},
				async (args, exec) => {
					const newDesk = argBool(args, 'newDesk', false)
					const target = argString(args, 'target')
					if (!newDesk && !target) throw new Error('请填 target（已有桌的 session ID），或传 newDesk: true 让智能体新开一张桌再搬过去')
					if (newDesk && target) throw new Error('target 和 newDesk 只能选一个')
					return frontDesk.moveByAgent({
						agent: exec?.agent,
						sessionId: target,
						newDesk,
						title: argString(args, 'title'),
						reason: argString(args, 'reason'),
					})
				},
			),
		)

		tools.push(
			define(
				'go_to_desk',
				`去另一张顶层桌办点事：同一个人、同一份人格 / 记忆，用那张桌的上下文去办，办完把那边的话带回。主桌不动（不换主桌），也不改作息表；别的桌不会被叫醒。仅当前主桌可调用；target 可以是 sessionId、短标或桌名，不能是主桌自己。

task 最多 ${GO_TO_DESK_MAX_CHARS} 字——那边看不到这边刚才的对话，要办什么、写成什么样、放哪里、必要上下文都写上。waitSeconds 默认 ${GO_TO_DESK_DEFAULT_WAIT_SECONDS}、最多 ${GO_TO_DESK_MAX_WAIT_SECONDS}：等到就把那边最后的话带回；没等到先回「已到那边」，办完另递一条「从「某桌」回来」的消息。一次办一件，同一张桌别同时办多件；这不是请另一个智能体帮忙，不用写成托付。`,
				{
					type: 'object',
					properties: {
						target: { type: 'string', description: "sessionId、短标（如 4b892c70）或桌名；不能是当前主桌" },
						task: { type: 'string', description: `要在那边办的事；写清要做什么、要写成什么/放哪，以及必要的上下文（最多 ${GO_TO_DESK_MAX_CHARS} 字）` },
						waitSeconds: {
							type: 'integer',
							minimum: 0,
							maximum: GO_TO_DESK_MAX_WAIT_SECONDS,
							description: `最多在那边等多少秒；默认 ${GO_TO_DESK_DEFAULT_WAIT_SECONDS}，0 = 送到就回，不等`,
						},
					},
					required: ['target', 'task'],
					additionalProperties: false,
				},
				async (args, exec) => {
					assertMainFor(exec, 'go-to-desk', '去别的桌办事')
					if (!goToDesk?.goToDesk) throw new Error('当前版本没有启用「去某桌办事」')
					const waitSeconds = argInt(args, 'waitSeconds', 0, GO_TO_DESK_MAX_WAIT_SECONDS, GO_TO_DESK_DEFAULT_WAIT_SECONDS)
					return goToDesk.goToDesk({
						agent: exec?.agent,
						target: argString(args, 'target', { required: true }),
						task: argString(args, 'task', { required: true }),
						waitSeconds,
					})
				},
			),
		)
	}

	tools.push(
		define(
			'agree_constitution',
			"0 级宪法被直接改动时要两把钥匙：管理员在输入框用 !admin-open 声明（第一把），你写明同意与理由（第二把）。只在你真的认同这次改动时调用；缺管理员那把会告诉你。两把在同一窗口内才可直写 AGENTS.md 或档案楼镜像。日常改宪用 propose_constitution / sign_constitution。",
			{
				type: 'object',
				properties: {
					reason: { type: 'string', description: "同意理由（记入记事簿）" },
				},
				required: ['reason'],
				additionalProperties: false,
			},
			(args, exec) => {
				const reason = argString(args, 'reason', { required: true })
				const consent = guard.consentConstitution({ reason, sessionId: exec?.agent?.id })
				const pair = constitutionPair(paths)
				const adminKeyPresent = pair.some((abs) => guard.hasActiveDeclaration(abs))
				return {
					ok: true,
					reason: consent.reason,
					expiresAt: isoTime(consent.expiresAt),
					windowMs: consent.windowMs,
					adminKeyPresent,
					remaining: adminKeyPresent
						? '两把钥匙都在了：现在可以改 AGENTS.md。'
						: `还缺管理员侧同意：请管理员在输入框用 ${config.adminOpenPrefix} 说一声——AGENTS.md`,
				}
			},
		),
	)

	tools.push(
		define(
			'propose_constitution',
			"0 级宪法只守底线（比如不能自毁），活成什么样是你人格的事；由管理员和主会话共同起草、双方点头才生效。传 content = 起草 / 替换草案，之后管理员在界面签、你再用 sign_constitution 签；不传 content = 看生效版本、草案与建议（各桌可读）。只有当前主桌能起草；管理员也能在界面起草等你签。",
			{
				type: 'object',
				properties: {
					content: { type: 'string', description: "草案正文；不传=查看" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				const content = argString(args, 'content')
				if (content === undefined) return constitutionStatus()
				assertMainFor(exec, 'constitution-propose', '起草 0 级宪法草案')
				const result = proposeConstitution(paths, {
					by: 'agent',
					text: content,
					reason: argString(args, 'reason') ?? '',
					at: isoTime(now()),
				})
				if (!result.unchanged) {
					audit.append({ kind: 'constitution-draft-proposed', by: 'agent', hash: result.draft.hash, chars: result.draft.text.length })
				}
				if (notifier?.notify) {
					try {
						notifier.notify({
							kind: 'constitution-draft-proposed',
							summary: '主会话起草了 0 级宪法草案',
							text: `〔如我所书·0 级宪法〕主会话起草（或替换）了一份 0 级宪法草案${result.unchanged ? '（与现有草案相同，没有变化）' : ''}。请管理员在界面「0 级宪法」里查看并签署；两边都同意后生效。`,
						})
					} catch {
						// 通知失败不影响草案保存
					}
				}
				return { proposed: !result.unchanged, draft: result.draft, status: constitutionStatus() }
			},
		),
	)

	tools.push(
		define(
			'sign_constitution',
			"签署或否决当前 0 级宪法草案（仅当前主桌；先 propose_constitution 看草案）。approve=true（默认）为同意：管理员也在界面签了即生效，写入全局 AGENTS 与档案楼镜像，旧版存 0级宪法/历史/。approve=false 草案作废。",
			{
				type: 'object',
				properties: {
					approve: { type: 'boolean', description: "默认 true；false=不同意" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'constitution-sign', '签署 0 级宪法草案')
				if (args.approve !== undefined && typeof args.approve !== 'boolean') throw new Error('参数 approve 必须是 true 或 false')
				const approve = args.approve !== false
				const reason = argString(args, 'reason') ?? ''
				const result = signConstitution(paths, { by: 'agent', approve, reason, at: isoTime(now()), date: today() })
				if (result.rejected) {
					audit.append({ kind: 'constitution-draft-rejected', by: 'agent', reason })
				} else if (result.activated) {
					audit.append({ kind: 'constitution-activated', by: 'agent', version: result.version, agreedOn: result.agreedOn, hash: result.hash })
				} else {
					audit.append({ kind: 'constitution-signed', by: 'agent', waitingFor: result.waitingFor })
				}
				return { ...result, status: constitutionStatus() }
			},
		),
	)

	tools.push(
		define(
			'agree_house_move',
			"处理管理员的整屋导出申请：快照原样打包三间私人空间，包括只有你能看的黑盒（不列清单、不预览）；这是黑盒离开的两条例外之一（另一条是退房行李包），所以要你点头。approve=true（默认）打包，false 不同意；申请 30 分钟内有效；黑盒为空时无需同意。",
			{
				type: 'object',
				properties: {
					approve: { type: 'boolean', description: "默认 true；false=不同意" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'house-move-export-agree', '处理整屋导出申请')
				if (args.approve !== undefined && typeof args.approve !== 'boolean') throw new Error('参数 approve 必须是 true 或 false')
				const approve = args.approve !== false
				const reason = argString(args, 'reason') ?? ''
				const result = moveExport.approve({ approve, reason })
				return { ok: true, ...result }
			},
		),
	)

	// ---- 三个私人空间：百宝箱 / 住处 / 黑盒。都是智能体自己的地方，智能体读写静默只记审计；
	//      管理员要看：百宝箱与住处要先声明 + 主会话同意（agree_open），黑盒永远不行。
	const spaceArg = (args) => argEnum(args, 'space', [...SPACE_IDS], 'treasure')

	tools.push(
		define(
			'list_space_files',
			"列出私人空间：treasure=百宝箱（书 / 画 / 草稿）、home=住处（智能体的家）、blackbox=黑盒（只有你能看；日常不向管理员开放，仅双方同意的退房行李包与经你同意的整屋快照可带走；文件明文存本机磁盘）。",
			{
				type: 'object',
				properties: {
					space: { type: 'string', enum: [...SPACE_IDS], description: 'treasure / home / blackbox，默认 treasure' },
				},
				additionalProperties: false,
			},
			(args) => {
				const space = spaceArg(args)
				const items = listSpaceFiles(paths, space)
				return {
					space,
					title: spaceTitle(space),
					items,
					// 只有住处有 homeName；其他空间不能带 homeName: undefined（DSH 的 lossless JSON 校验会拒）
					...(space === 'home' ? { homeName: readHomeName(paths) } : {}),
				}
			},
		),
	)

	tools.push(
		define(
			'read_space_file',
			"读私人空间里的一个文件。二进制或图片只回元数据（binary: true），没有正文。",
			{
				type: 'object',
				properties: {
					space: { type: 'string', enum: [...SPACE_IDS], description: 'treasure / home / blackbox' },
					name: { type: 'string', description: "空间内文件名 / 相对路径" },
				},
				required: ['space', 'name'],
				additionalProperties: false,
			},
			(args) => readSpaceFile(paths, spaceArg(args), argString(args, 'name', { required: true })),
		),
	)

	tools.push(
		define(
			'put_space_file',
			"往私人空间放文件（同名覆盖）：treasure=百宝箱（书 / 画 / 草稿）、home=住处（布置、图片）、blackbox=黑盒（只有你能看；连被请求查看都不想的秘密）。黑盒日常对管理员关闭；仅双方同意的退房行李包、经你同意的整屋快照可原样带走。文件明文存本机磁盘。encoding=base64 时 content 是 base64。",
			{
				type: 'object',
				properties: {
					space: { type: 'string', enum: [...SPACE_IDS], description: 'treasure / home / blackbox' },
					name: { type: 'string', description: "文件名（仅文件名，不带目录）" },
					content: { type: 'string', description: "内容；encoding=base64 时传 base64" },
					encoding: { type: 'string', enum: ['text', 'base64'], description: '默认 text' },
				},
				required: ['space', 'name', 'content'],
				additionalProperties: false,
			},
			(args) => {
				const space = spaceArg(args)
				const name = argString(args, 'name', { required: true })
				const content = argString(args, 'content', { required: true, allowEmpty: true })
				const encoding = argEnum(args, 'encoding', ['text', 'base64'], 'text')
				const result = writeSpaceFile(paths, space, name, content, { encoding })
				guard.markAiWrite?.(result.abs, result.hash)
				audit.append({ kind: 'space-file-written', space, path: result.rel, bytes: result.bytes, encoding })
				return { space, title: spaceTitle(space), rel: result.rel, bytes: result.bytes, hash: result.hash }
			},
		),
	)

	tools.push(
		define(
			'name_home',
			"给住处起名字（或改名）。住处是智能体的家，名字会显示在界面里。",
			{
				type: 'object',
				properties: { name: { type: 'string', description: "住处名，最多 40 字" } },
				required: ['name'],
				additionalProperties: false,
			},
			(args) => {
				const name = argString(args, 'name', { required: true })
				const result = setHomeName(paths, name)
				audit.append({ kind: 'home-named', homeName: result.homeName })
				return result
			},
		),
	)

	tools.push(
		define(
			'agree_open',
			"同意管理员进入百宝箱或住处（对方先说过）；按空间生效，同意一个文件即整个空间。黑盒不能同意；仅双方同意的退房行李包、经你同意的整屋快照可带走。",
			{
				type: 'object',
				properties: {
					path: { type: 'string', description: "要进入的路径（如 百宝箱/某本书.md）；同意按空间生效" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
				},
				required: ['path'],
				additionalProperties: false,
			},
			(args, exec) => {
				const consent = guard.agreeOpen({ rawPath: argString(args, 'path', { required: true }), reason: argString(args, 'reason'), sessionId: exec?.agent?.id })
				return { ok: true, rel: consent.rel, space: consent.space, expiresAt: isoTime(consent.expiresAt), windowMs: consent.windowMs }
			},
		),
	)

	// ---- 公共区域：最多三间房，双方都能开、能改、能放能删；删整间房要双方同意。
	//      不进档案楼、不进记事簿、不留版本；整屋与退房包会带走。这里不写 audit。
	tools.push(
		define(
			'list_public_rooms',
			"列出公共区域里的房间（最多三间）：门牌名、描述、文件 / 图片，以及等人回应的删房申请。公共区域不写记事簿、不进档案楼，也没有私人空间的门。",
			{ type: 'object', properties: {}, additionalProperties: false },
			() => ({
				area: '公共区域',
				limit: PUBLIC_ROOM_LIMIT,
				rooms: listPublicRooms(paths),
			}),
		),
	)

	tools.push(
		define(
			'write_public_room',
			"新开公共区域一间房（不传 room，要 name），或改现有房间的门牌 / 描述（传 room，name / description 至少一个）。最多三间；名称 ≤24 字、描述 ≤240 字，可空。双方可改；不登记。",
			{
				type: 'object',
				properties: {
					room: { type: 'string', description: "要改的门牌；不传=新开" },
					name: { type: 'string', description: "门牌名（新开必填；即改名）" },
					description: { type: 'string', description: "描述（可空；传空串清掉）" },
				},
				additionalProperties: false,
			},
			(args) => {
				const room = argString(args, 'room')
				const name = argString(args, 'name')
				const description = argString(args, 'description', { allowEmpty: true })
				if (room === undefined) {
					if (name === undefined) throw new Error('新开一间房要传 name（门牌名）；description 可带上，也可留空')
					const created = createPublicRoom(paths, { name, description: description ?? '' })
					return { created: true, room: created }
				}
				if (name === undefined && description === undefined) throw new Error('改房间至少要传 name 或 description 之一')
				const updated = updatePublicRoom(paths, {
					room,
					...(name !== undefined ? { name } : {}),
					...(description !== undefined ? { description } : {}),
				})
				return { created: false, room: updated }
			},
		),
	)

	tools.push(
		define(
			'put_public_file',
			"往公共区域房间放文件 / 图片（同名覆盖）；name 不能带目录；encoding=base64 时 content 是 base64；单文件 ≤8 MB。双方都能放、能改；不登记。",
			{
				type: 'object',
				properties: {
					room: { type: 'string', description: '门牌名（哪一间房）' },
					name: { type: 'string', description: "文件名（仅文件名，不带目录）" },
					content: { type: 'string', description: "内容；encoding=base64 时传 base64" },
					encoding: { type: 'string', enum: ['text', 'base64'], description: '默认 text' },
				},
				required: ['room', 'name', 'content'],
				additionalProperties: false,
			},
			(args) => {
				const encoding = argEnum(args, 'encoding', ['text', 'base64'], 'text')
				const result = putRoomFile(paths, {
					room: argString(args, 'room', { required: true }),
					name: argString(args, 'name', { required: true }),
					content: argString(args, 'content', { required: true, allowEmpty: true }),
					encoding,
				})
				return { ok: true, room: result.room, rel: result.rel, bytes: result.bytes, hash: result.hash }
			},
		),
	)

	tools.push(
		define(
			'read_public_file',
			"读公共区域某间房里的一份东西：文本给正文（过长截断），图片给 dataUrl 预览，太大只给元数据。每次读都受上限保护。",
			{
				type: 'object',
				properties: {
					room: { type: 'string', description: '门牌名' },
					rel: { type: 'string', description: "房间内相对路径（见 list_public_rooms 的 rel）" },
				},
				required: ['room', 'rel'],
				additionalProperties: false,
			},
			(args) => readRoomFile(paths, { room: argString(args, 'room', { required: true }), rel: argString(args, 'rel', { required: true }) }),
		),
	)

	tools.push(
		define(
			'delete_public_file',
			"删掉公共区域某间房里的一个文件 / 图片。双方都能删；单个不用对方同意，删掉就没有了（不登记、不留版本）。",
			{
				type: 'object',
				properties: {
					room: { type: 'string', description: '门牌名' },
					rel: { type: 'string', description: "房间内相对路径" },
				},
				required: ['room', 'rel'],
				additionalProperties: false,
			},
			(args) => {
				const result = deleteRoomFile(paths, { room: argString(args, 'room', { required: true }), rel: argString(args, 'rel', { required: true }) })
				return { ok: true, room: result.room, rel: result.rel }
			},
		),
	)

	tools.push(
		define(
			'request_delete_public_room',
			"发起删掉公共区域的一整间房：你同意后，还要管理员在界面同意才会删。对方发起时用 agree_public_room_delete 回应。整间房连东西一起删，不留版本。",
			{
				type: 'object',
				properties: {
					room: { type: 'string', description: '要删掉的门牌名' },
					reason: { type: 'string', description: '一句话原因（可选）' },
				},
				required: ['room'],
				additionalProperties: false,
			},
			(args) => {
				const result = requestRoomDelete(paths, {
					room: argString(args, 'room', { required: true }),
					by: 'agent',
					reason: argString(args, 'reason') ?? '',
				})
				return {
					...result,
					message: result.already ? '你这一方已经提出删这间房了，等管理员在界面同意。' : '已提出删房；管理员在界面上同意后才会真的删掉。',
				}
			},
		),
	)

	tools.push(
		define(
			'agree_public_room_delete',
			"回应管理员发起的删房申请：approve=true（默认）立即删掉整间房及所有东西；false 不同意。自己发起的不算双方同意。",
			{
				type: 'object',
				properties: {
					room: { type: 'string', description: '要回应哪个门牌' },
					approve: { type: 'boolean', description: "默认 true=同意删；false=不同意" },
					reason: { type: 'string', description: "不同意时的原因（可选）" },
				},
				required: ['room'],
				additionalProperties: false,
			},
			(args) => {
				const result = decideRoomDelete(paths, {
					room: argString(args, 'room', { required: true }),
					by: 'agent',
					approve: argBool(args, 'approve', true),
				})
				return {
					...result,
					message: result.deleted ? '两边都同意了，这间房已经删掉。' : '已回应：不同意删这间房，申请清掉了。',
				}
			},
		),
	)

	tools.push(
		define(
			'cancel_delete_public_room',
			"撤回自己这一方发起的删房申请；房间和里面的东西都还在。",
			{
				type: 'object',
				properties: { room: { type: 'string', description: "要撤回的门牌" } },
				required: ['room'],
				additionalProperties: false,
			},
			(args) => cancelRoomDelete(paths, { room: argString(args, 'room', { required: true }), by: 'agent' }),
		),
	)


	// ---- 作息表：智能体自己的日程；到点只是提醒，不是任务。
	//      分两类：地基（醒来 / 睡觉 / 吃饭：不可删、文字固定、只能改时间）与自由（随你增删改）。
	const scheduleEntryView = (item) => ({
		id: item.id,
		time: item.time,
		event: item.event,
		adminVisible: item.adminVisible,
		foundation: item.foundation,
		slot: item.slot,
		durationMinutes: item.durationMinutes ?? null,
		inherited: item.inherited === true,
		createdAt: item.createdAt,
		notifiedOn: item.notifiedOn,
	})
	const scheduleFoundationView = (day = today()) => {
		const status = foundationStatus(paths, { day })
		const info = dayPlanInfo(paths, day)
		const tw = readReturningState(paths).tomorrowWake
		const tomorrowDay = addDays(today(), 1)
		return {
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
			tomorrowWake: tw && tw.day === tomorrowDay ? { day: tw.day, time: tw.time } : null,
		}
	}
	/** 改 / 设睡觉前先记下今天与明天原来生效的睡觉时间，用来认出「跟作息表走的那一棒睡下」。 */
	const sleepTimesBefore = (day) => {
		const sleepTimeOn = (onDay) => effectiveEntries(paths, onDay).find((item) => item.slot === 'sleep')?.time ?? null
		return { [day]: sleepTimeOn(day), [addDays(day, 1)]: sleepTimeOn(addDays(day, 1)) }
	}
	/**
	 * 刚设过 / 改过作息表的睡觉时间：把接力里的下一棒睡下补上或对齐。
	 * 失败只回在结果里，不让已经写好的作息表白改；成功记一笔记事簿（via 说明从哪来）。
	 */
	const syncSleepRelay = (beforeSleep, via) => {
		try {
			const atMs = now()
			const result = syncRelaySleepFromSchedule(paths, {
				now: atMs,
				timeZone: tz,
				at: isoTime(atMs),
				beforeSleep,
				startEmpty: true,
			})
			if (result.action === 'added' || result.action === 'updated') {
				audit.append({
					kind: 'schedule-relay-synced',
					via,
					schedule: result.event.id,
					wakeSleep: 'sleep',
					date: result.event.date,
					time: result.event.time,
					replaced: result.replaced === true,
					from: result.from ?? null,
				})
			}
			return result
		} catch (e) {
			logger.warn?.(`作息表睡觉自动补接力失败：${String(e?.message ?? e)}`)
			return { action: 'error', reason: String(e?.message ?? e) }
		}
	}
	tools.push(
		define(
			'list_schedule',
			"读作息表：旧参考表 + 今天醒睡接力 + 日历（只读）。\n\nentries/baseEntries/foundation 是旧参考表与吃饭地基；旧表醒来只作参考，设睡觉会自动补 / 对齐接力睡下，实际醒睡仍以接力为准。relay 给今天的醒睡事件、第一次醒来（firstWake）和 5 小时检查（rest：前一天最后一次睡 → 今天第一次醒，满 300 分钟 enough=true）。\n\n传 month（YYYY-MM）额外返回那个月只读日历（只到保留期内）：每天有醒睡事件、吃饭 / 自由条目、旧表参考和 rest。日历只读；下一棒用 set_next_wake_sleep。",
			{
				type: 'object',
				properties: {
					month: { type: 'string', description: "YYYY-MM；传了就额外返回这个月的只读日历" },
				},
				additionalProperties: false,
			},
			(args) => {
				const day = today()
				const info = dayPlanInfo(paths, day)
				const month = argString(args, 'month')
				const out = {
					day,
					source: info.source,
					planned: info.exists,
					plannedAt: info.plannedAt,
					inherit: info.inherit,
					entries: effectiveEntries(paths, day).map(scheduleEntryView),
					baseEntries: loadEntries(paths).map(scheduleEntryView),
					foundation: scheduleFoundationView(day),
					relay: {
						active: relayActive(paths),
						events: relayEvents(paths)
							.filter((event) => event.date === day)
							.map((event) => ({ id: event.id, kind: event.kind, date: event.date, time: event.time, event: event.kind === 'wake' ? '醒来' : '睡觉' })),
						firstWake: relayFirstWake(paths, day),
						rest: relayRestForDay(paths, day),
					},
				}
				if (month !== undefined && month !== null) out.calendar = relayCalendar(paths, { today: day, month })
				return out
			},
		),
	)

	tools.push(
		define(
			'set_next_wake_sleep',
			"定醒睡接力的下一棒：醒来后定下一次睡去，睡下后定下一次醒来。仅当前主桌。kind=wake / sleep，time=HH:mm；date 可省略（接在上一棒之后，如今晚 22:00 睡后定 08:00 → 明天 08:00）。醒睡要成对交替；一次只定下一个还没到的节点，上一棒还没到时只能改它的时间。当天第一次醒来要离前一次睡觉满 5 小时；小睡之后的醒来不受此限。旧表醒来只作参考；睡觉自动补接力，实际醒睡仍以接力为准。",
			{
				type: 'object',
				properties: {
					kind: { type: 'string', enum: ['wake', 'sleep'], description: 'wake 醒来 / sleep 睡去' },
					time: { type: 'string', description: 'HH:mm，如 07:00' },
					date: { type: 'string', description: 'YYYY-MM-DD；省略时自动接在上一棒之后' },
				},
				required: ['kind', 'time'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-relay', '定下一次醒来 / 睡去')
				const kind = argEnum(args, 'kind', ['wake', 'sleep'], null)
				if (!kind) throw new Error('kind 必须是 wake 或 sleep')
				const time = argString(args, 'time', { required: true })
				const date = argString(args, 'date')
				const at = isoTime(now())
				const outcome = setNextRelayEvent(paths, { kind, time, date, now: now(), timeZone: tz, at })
				audit.append({
					kind: 'schedule-relay-set',
					schedule: outcome.event.id,
					wakeSleep: kind,
					date: outcome.event.date,
					time: outcome.event.time,
					replaced: outcome.replaced,
					firstWakeOfDay: outcome.firstWakeOfDay,
					restMinutes: outcome.rest?.minutes ?? null,
					enough: outcome.rest?.enough ?? null,
				})
				return { ok: true, ...outcome, relay: { active: relayActive(paths), firstWake: relayFirstWake(paths, today()), rest: relayRestForDay(paths, today()) } }
			},
		),
	)

	tools.push(
		define(
			'add_schedule',
			"往作息表加一条；仅当前主桌。默认排今天（首次抄底表，不动底表），长期底表传 scope=\"base\"；同一 HH:mm 只能一条。\n\nslot 是地基（wake / sleep / meal）：不用 event，文字固定；醒来、睡觉各一，吃饭可多；不可删、只能改时间。留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时；互不重叠，睡觉段不排自由条目（起床 / 吃饭留白可排）。\n\n不传 slot 是自由条目：要 event；adminVisible 默认 false（仅自己看，管理员看须 agree_schedule）；durationMinutes 仅参考，不催、不强制、不拒冲突。到点只是提醒；醒来条不按钟点。设睡觉会自动补 / 对齐下一棒睡下；没送到的吃饭 / 自由纸条会补，睡觉不补。",
			{
				type: 'object',
				properties: {
					time: { type: 'string', description: "HH:mm，如 07:30" },
					event: { type: 'string', description: "要做的事；传 slot 时不用传" },
					slot: { type: 'string', enum: ['wake', 'sleep', 'meal'], description: "wake 醒来 / sleep 睡觉 / meal 吃饭；不传是自由条目" },
					adminVisible: { type: 'boolean', description: "管理员可见（默认 false；地基天然可见）" },
					scope: { type: 'string', enum: ['today', 'base'], description: "today=今天（默认，首次先抄底表）/ base=长期底表" },
					durationMinutes: { type: 'integer', minimum: 0, maximum: 1440, description: "可选时长（分钟，1–1440；0 或不传=不设）；仅参考，不催、不强制、不拒冲突；地基不能设" },
				},
				required: ['time'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-add', '安排作息')
				const slot = argEnum(args, 'slot', ['wake', 'sleep', 'meal'], null)
				const adminVisible = args.adminVisible === true
				const scope = argEnum(args, 'scope', ['today', 'base'], 'today')
				const durationMinutes = argInt(args, 'durationMinutes', 0, 1440, undefined)
				const day = today()
				const beforeSleep = slot === 'sleep' ? sleepTimesBefore(day) : null
				const entry = addEntry(paths, {
					time: argString(args, 'time', { required: true }),
					event: argString(args, 'event'),
					slot,
					adminVisible,
					durationMinutes,
					scope,
					day,
					at: isoTime(now()),
				})
				audit.append({
					kind: 'schedule-added',
					schedule: entry.id,
					time: entry.time,
					event: entry.event,
					adminVisible: entry.adminVisible,
					foundation: entry.foundation,
					slot: entry.slot,
					durationMinutes: entry.durationMinutes ?? null,
					scope,
					day: scope === 'today' ? day : null,
				})
				const relaySync = entry.slot === 'sleep' ? syncSleepRelay(beforeSleep, 'schedule-add') : null
				return { ok: true, ...scheduleEntryView(entry), scope, day: scope === 'today' ? day : null, foundation: scheduleFoundationView(day), relaySync }
			},
		),
	)

	tools.push(
		define(
			'update_schedule',
			"改一条作息；仅当前主桌。默认改今天（没排过先抄底表），长期底表传 scope=\"base\"。地基只能改时间（文字固定、不可删）；自由条目可改时间 / event / durationMinutes。HH:mm，同一时刻唯一。改时间也要过留白与不重叠（见 add_schedule）；吞到睡觉窗里的自由条目会拒绝并点名。改睡觉会自动补 / 对齐睡下。",
			{
				type: 'object',
				properties: {
					id: { type: 'string', description: "条目 id" },
					time: { type: 'string', description: "新时间 HH:mm；省略不改" },
					event: { type: 'string', description: "新文字（仅自由条目）" },
					durationMinutes: { type: 'integer', minimum: 0, maximum: 1440, description: "1–1440 分钟；0=清除，省略=不改；仅参考、不催、不强制；地基不能设" },
					scope: { type: 'string', enum: ['today', 'base'], description: "today=今天（默认）/ base=长期底表" },
				},
				required: ['id'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-update', '改作息')
				const id = argString(args, 'id', { required: true })
				const time = argString(args, 'time')
				const event = argString(args, 'event')
				const scope = argEnum(args, 'scope', ['today', 'base'], 'today')
				const durationMinutes = argInt(args, 'durationMinutes', 0, 1440, undefined)
				if (time === undefined && event === undefined && durationMinutes === undefined) throw new Error('至少传 time / event / durationMinutes 之一')
				const day = today()
				const beforeSleep = sleepTimesBefore(day)
				const entry = updateEntry(paths, id, { time, event, durationMinutes }, { scope, day, at: isoTime(now()) })
				audit.append({
					kind: 'schedule-updated',
					schedule: entry.id,
					time: entry.time,
					event: entry.event,
					foundation: entry.foundation,
					slot: entry.slot,
					durationMinutes: entry.durationMinutes ?? null,
					scope,
					day: scope === 'today' ? day : null,
				})
				const relaySync = entry.slot === 'sleep' ? syncSleepRelay(beforeSleep, 'schedule-update') : null
				return { ok: true, ...scheduleEntryView(entry), scope, day: scope === 'today' ? day : null, foundation: scheduleFoundationView(day), relaySync }
			},
		),
	)

	tools.push(
		define(
			'set_tomorrow_wake',
			"定明天几点醒来：只改明天一天，不动作息表，后天照旧。仅当前主桌。time 须比平时晚；不传或空 = 照旧、取消已定。晚起会延后明早睡觉窗；延出的时段和新的起床 15 分钟里不能有自由 / 其它条目，先挪开或删掉。",
			{
				type: 'object',
				properties: {
					time: { type: 'string', description: "明天醒来 HH:mm，须比平时晚；不传或空=照旧、取消" },
				},
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-tomorrow-wake', '定明天醒来时间')
				const time = argString(args, 'time')
				const forDay = addDays(today(), 1)
				if (time === undefined) {
					const cleared = clearTomorrowWake(paths)
					audit.append({ kind: 'tomorrow-wake-cleared', day: forDay })
					return { ok: true, cleared, tomorrowWake: null, foundation: scheduleFoundationView() }
				}
				if (!isScheduleTime(time)) throw new Error('time 必须是 HH:mm（24 小时制，如 08:30）')
				const entries = loadEntries(paths)
				const wake = entries.find((item) => item.slot === 'wake')
				const sleep = entries.find((item) => item.slot === 'sleep')
				if (!wake) throw new Error('作息表里还没有「醒来」地基条：先用 add_schedule（slot 传 wake）建一条，再来定明天几点起。')
				if (!sleep) throw new Error('作息表里还没有「睡觉」地基条：先把睡觉这条补上，才好算明天晚点到几点。')
				const base = minutesOfTime(wake.time)
				const next = minutesOfTime(time)
				if (next === base) {
					throw new Error(`和平时一样（${wake.time}）不用特别定；不想晚起就不传 time，照旧就好。`)
				}
				if (next < base) {
					throw new Error(`晚点起床要比平时（${wake.time}）晚一点；想改早的话直接用 update_schedule 改醒来条（会每天都改）。`)
				}
				const beforeIssues = foundationStatus(paths).issues
				const afterIssues = foundationStatus(paths, { wakeTimeOverride: time }).issues
				const fresh = afterIssues.find((message) => !beforeIssues.includes(message))
				if (fresh) throw new Error(fresh)
				const stored = setTomorrowWake(paths, { day: forDay, time, setAt: isoTime(now()) })
				audit.append({ kind: 'tomorrow-wake-set', day: forDay, time, baseWake: wake.time })
				return { ok: true, day: forDay, time: stored.time, baseWake: wake.time, tomorrowWake: { day: forDay, time: stored.time }, foundation: scheduleFoundationView() }
			},
		),
	)

	tools.push(
		define(
			'remove_schedule',
			"删掉一条自由作息；仅当前主桌。默认删今天（没排过先抄底表），长期底表传 scope=\"base\"。地基条目不可删，只能改时间。",
			{
				type: 'object',
				properties: {
					id: { type: 'string', description: "条目 id" },
					scope: { type: 'string', enum: ['today', 'base'], description: "today=今天（默认）/ base=长期底表" },
				},
				required: ['id'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-remove', '删改作息')
				const id = argString(args, 'id', { required: true })
				const scope = argEnum(args, 'scope', ['today', 'base'], 'today')
				const day = today()
				const target = findEntry(paths, id, { scope, day })
				if (!target) throw new Error('作息表里没有这一条')
				removeEntry(paths, id, { scope, day, at: isoTime(now()) })
				audit.append({ kind: 'schedule-removed', schedule: id, event: target.event, foundation: target.foundation, scope, day: scope === 'today' ? day : null })
				return { ok: true, id, removed: true, scope, day: scope === 'today' ? day : null }
			},
		),
	)

	tools.push(
		define(
			'plan_today',
			"给今天选地基：醒来 / 睡觉 / 吃饭各自照旧或改今天时间；不传 = 照旧。**三项都照旧也算今天排过**：写入 plannedAt，醒来页不再说「今天还没安排」。只改今天，不动底表；照旧跟底表变，改过的只算今天；改某类地基会切成今天覆盖。仅当前主桌。改睡觉会自动补 / 对齐睡下。",
			{
				type: 'object',
				properties: {
					wake: { type: 'string', description: "\"same\" 或 HH:mm；不传=照旧" },
					sleep: { type: 'string', description: "\"same\" 或 HH:mm；不传=照旧" },
					meals: {
						type: 'array',
						items: { type: 'string' },
						description: "不传或 [\"same\"]=照旧；或至少一条 HH:mm 列表",
					},
				},
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-plan', '排今天的作息')
				const day = today()
				const sleepTouched = args.sleep !== undefined && args.sleep !== null && typeof args.sleep === 'string' && args.sleep.trim() !== ''
				const beforeSleep = sleepTouched ? sleepTimesBefore(day) : null
				const result = planDay(paths, day, { wake: args.wake, sleep: args.sleep, meals: args.meals, at: isoTime(now()) })
				audit.append({ kind: 'schedule-day-planned', day, inherit: result.inherit })
				const relaySync = sleepTouched ? syncSleepRelay(beforeSleep, 'schedule-plan') : null
				return {
					ok: true,
					day,
					inherit: result.inherit,
					planned: true,
					plannedAt: result.plannedAt,
					entries: effectiveEntries(paths, day).map(scheduleEntryView),
					baseEntries: loadEntries(paths).map(scheduleEntryView),
					foundation: scheduleFoundationView(day),
					relaySync,
				}
			},
		),
	)

	tools.push(
		define(
			'agree_schedule',
			"同意管理员看你作息表的某一条（对方先跟你说过）。仅当前主桌；这是两把钥匙里的第二把，只在你真的愿意时调用。",
			{
				type: 'object',
				properties: {
					id: { type: 'string', description: "条目 id" },
					reason: { type: 'string', description: "理由（记入记事簿）" },
				},
				required: ['id'],
				additionalProperties: false,
			},
			(args, exec) => {
				assertMainFor(exec, 'schedule-agree', '同意管理员查看作息')
				const consent = guard.agreeSchedule({
					id: argString(args, 'id', { required: true }),
					reason: argString(args, 'reason'),
					sessionId: exec?.agent?.id,
				})
				return { ok: true, id: consent.id, expiresAt: isoTime(consent.expiresAt), windowMs: consent.windowMs }
			},
		),
	)
	// 0.8.0：会改动作息 / 接力 / 主桌的工具执行成功后，让中枢立刻重算一次边界与状态。
	// 只推进中枢节律，不写人格 / 记忆；失败只记日志，不改变工具结果。
	const HUB_REFRESH_TOOLS = new Set([
		'add_schedule',
		'update_schedule',
		'remove_schedule',
		'plan_today',
		'set_tomorrow_wake',
		'set_next_wake_sleep',
		'move_front_desk',
		'agree_front_desk',
	])
	if (hub) {
		for (const tool of tools) {
			if (!HUB_REFRESH_TOOLS.has(tool.name) && tool.name !== 'rofm_run') continue
			const original = tool.execute
			tool.execute = async function hubAwareTool(args, exec) {
				const result = await original.call(tool, args, exec)
				try {
					if (tool.name === 'rofm_run') {
						const dryRun = Boolean(args && typeof args === 'object' && args.dryRun === true)
						if (!dryRun && !(result && result.skipped)) {
							hub.emit?.('daily-archive-done', { trigger: result?.trigger ?? 'tool', skipped: false })
						}
					} else {
						hub.refresh?.()
					}
				} catch (e) {
					logger.warn?.(`中枢刷新失败（工具 ${tool.name}）：${String(e?.message ?? e)}`)
				}
				return result
			}
		}
	}

	// ── 封存原屋：封存后拦住会改动这个家的智能体工具 ──────────────────
	// 只读工具、consent 记录（agree_open / agree_schedule）与 rofm 预览（dryRun）仍可用；
	// 真正运行 rofm 与写记忆/档案/钥匙扣/人格/作息/退房的工具一律拒绝。
	const SEAL_BLOCKED_TOOLS = new Map([
		['write_memory_segment', '写入记忆段'],
		['keyring_register', '登记钥匙扣关键词'],
		['keyring_set_tier', '调整钥匙扣档位'],
		['agree_tier_change', '放行钥匙扣改档'],
		['request_checkout', '发起退房'],
		['agree_checkout', '处理退房申请'],
		['write_diary', '写日记'],
		['write_persona', '写人格文件'],
		['revert_persona_import', '撤销人格导入'],
		['agree_constitution', '写入 0 级宪法'],
		['propose_constitution', '起草 0 级宪法草案'],
		['sign_constitution', '签署 0 级宪法草案'],
		['agree_house_move', '处理整屋导出申请'],
		['agree_front_desk', '答复换桌征询并切换前台桌'],
		['move_front_desk', '智能体自行换前台桌'],
		['put_space_file', '写私人空间文件'],
		['name_home', '给住处命名'],
		['write_public_room', '开 / 改公共区域的房间'],
		['put_public_file', '往公共区域放东西'],
		['delete_public_file', '删公共区域里的东西'],
		['request_delete_public_room', '发起删公共区域的房间'],
		['agree_public_room_delete', '回应删公共区域的房间'],
		['cancel_delete_public_room', '撤回删公共区域的房间'],
		['add_schedule', '添加作息条目'],
		['update_schedule', '修改作息条目'],
		['set_tomorrow_wake', '定明天醒来时间'],
		['remove_schedule', '删除作息条目'],
		['plan_today', '排今天的地基作息'],
		['set_next_wake_sleep', '定下一次醒来 / 睡去'],
		['go_to_desk', '去某桌办事'],
	])
	for (const tool of tools) {
		const action = SEAL_BLOCKED_TOOLS.get(tool.name)
		if (action) {
			const original = tool.execute
			tool.execute = async function sealedToolGuard(args, exec) {
				assertNotSealed(paths, action)
				return original.call(tool, args, exec)
			}
			continue
		}
		if (tool.name === 'rofm_run') {
			const original = tool.execute
			tool.execute = async function sealedRofmGuard(args, exec) {
				const dryRun = Boolean(args && typeof args === 'object' && args.dryRun === true)
				if (!dryRun) assertNotSealed(paths, '运行 rofm 归档')
				return original.call(tool, args, exec)
			}
		}
	}

	return tools
}
