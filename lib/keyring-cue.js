/**
 * 钥匙扣线索（Keyring Cue）：真人消息里出现钥匙扣上的温 / 冷档关键词时，
 * 就在这条真人消息后面挂一句话线索——只递指针，不附正文。
 *
 * 规则（2026-12-25 定稿）：
 *   - 只挂在新增的真人消息上（走 agent/pre-step，与休息段标注同一条轨），
 *     历史回合一个字节都不动；系统注入、小纸条、合成消息（source.kind !== 'user'）不参与匹配。
 *   - 只递一句话线索，不附记忆段正文；措辞不带计数、不带时间戳：
 *     「这句话提到了钥匙扣上的“海边”，要不要翻由你。」
 *   - 算一次，冻住：同一条消息只标注一次（状态记录 + 文内标记双重幂等），
 *     重载 / 重试 / 补投都不重算、不重写。
 *   - 仅温 / 冷档关键词命中才递；热档与沉档静默。
 *   - 标「不想提起」的记忆段所挂关键词、只存在于阁楼（或已没有可翻记忆段）的关键词不触发，
 *     与 recall 默认口径一致。
 *   - 节流：同词每天最多递一次；每天最多递 dailyLimit 条（默认 3，建议 3–5）；跨天重置。
 *   - 纯字符串匹配，不调模型，确定性、可对账。
 *
 * 并发：领取（claim）持写锁原子完成「读状态 → 规划 → 写状态」，投递失败再归还（release），
 * 多张桌同时进来也守住每日上限与同词每天一次。
 *
 * 状态文件：运行/keyring-cue.json（按天重置的计数与已递词 + 最近投递过的消息标识）。
 * @module
 */
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { restingIdSet } from './memory-rest.js'
import { loadIndex, loadKeyring, normalizeKeyword, parseSegment } from './store.js'
import { dateKey, isRecord, isoTime, readJson, readTextIfExists, writeJson } from './util.js'

export const KEYRING_CUE_FILE = 'keyring-cue.json'
/** 每日上限默认值（设计建议 3–5）。 */
export const KEYRING_CUE_DAILY_LIMIT = 3
/** 已投递消息记录保留天数（只用于幂等查重，过期自然清理）。 */
export const KEYRING_CUE_KEEP_DAYS = 30
/** 只有温 / 冷档触发线索；热档与沉档静默。 */
export const KEYRING_CUE_TIERS = Object.freeze(['warm', 'cold'])
const CUE_TIER_SET = new Set(KEYRING_CUE_TIERS)
/** 文内标记：同一条消息标过即跳过（状态文件丢失时兜底）。 */
export const CUE_MARK = '（钥匙扣线索：'
export const KEYRING_CUE_AUDIT_KIND = 'keyring-cue-injected'
const SEGMENT_FILE_RE = /^(\d{4})年(\d{2})月(\d{2})日-(\d{2,})\.md$/
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 线索状态文件：`运行/keyring-cue.json`。 */
export function keyringCueFile(paths) {
	return paths.keyringCue ?? join(paths.runDir, KEYRING_CUE_FILE)
}

/** 线索的一句话（不带计数、不带时间戳；词本身就是全部线索）。 */
export function buildCueLine(keyword) {
	return `这句话提到了钥匙扣上的“${keyword}”，要不要翻由你。`
}

/** 挂在真人消息后面的整句标注。 */
export function buildCueAnnotation(keyword) {
	return `${CUE_MARK}${buildCueLine(keyword)}）`
}

/** 把线索追加到真人原话后面（原话一字不改）。 */
export function appendCue(text, keyword) {
	return `${text}\n\n${buildCueAnnotation(keyword)}`
}

function wordKeyOf(keyword) {
	return normalizeKeyword(keyword).toLowerCase()
}

function emptyState() {
	return { version: 1, updatedAt: null, day: null, count: 0, words: [], messages: {} }
}

function cloneState(state) {
	return {
		version: 1,
		updatedAt: state.updatedAt,
		day: state.day,
		count: state.count,
		words: [...state.words],
		messages: { ...state.messages },
	}
}

function normalizeMessageEntry(raw) {
	if (!isRecord(raw) || typeof raw.at !== 'string' || !Number.isFinite(Date.parse(raw.at))) return null
	return {
		at: raw.at,
		day: typeof raw.day === 'string' && DAY_RE.test(raw.day) ? raw.day : null,
		keyword: typeof raw.keyword === 'string' ? raw.keyword : '',
		tier: typeof raw.tier === 'string' ? raw.tier : '',
		text: typeof raw.text === 'string' ? raw.text : '',
	}
}

/** 读当前线索状态（归一化；坏文件当作空状态）。 */
export function loadKeyringCueState(paths) {
	const raw = readJson(keyringCueFile(paths), undefined)
	if (!isRecord(raw)) return emptyState()
	const day = typeof raw.day === 'string' && DAY_RE.test(raw.day) ? raw.day : null
	const count = Number.isInteger(raw.count) && raw.count >= 0 ? raw.count : 0
	const words = []
	if (Array.isArray(raw.words)) {
		for (const w of raw.words) {
			if (typeof w !== 'string') continue
			const key = wordKeyOf(w)
			if (key !== '' && !words.includes(key)) words.push(key)
		}
	}
	const messages = {}
	if (isRecord(raw.messages)) {
		for (const [id, entry] of Object.entries(raw.messages)) {
			const normalized = normalizeMessageEntry(entry)
			if (id !== '' && normalized) messages[id] = normalized
		}
	}
	return {
		version: 1,
		updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
		day,
		count,
		words,
		messages,
	}
}

/** 某一天生效的状态：跨天清空当日计数与已递词；消息幂等记录保留。 */
function stateForDay(state, day) {
	const next = cloneState(state)
	if (next.day !== day) {
		next.day = day
		next.count = 0
		next.words = []
	}
	return next
}

function pruneMessages(messages, now) {
	const cutoff = now - KEYRING_CUE_KEEP_DAYS * 86400000
	const out = {}
	for (const [id, entry] of Object.entries(messages)) {
		const at = Date.parse(entry.at)
		if (!Number.isFinite(at) || at >= cutoff) out[id] = entry
	}
	return out
}

function saveState(paths, state, now) {
	const payload = {
		version: 1,
		updatedAt: isoTime(now),
		day: state.day,
		count: state.count,
		words: [...new Set(state.words)],
		messages: pruneMessages(state.messages, now),
	}
	writeJson(keyringCueFile(paths), payload)
	return payload
}

const ELIGIBLE_CACHE_MAX_ROOTS = 32
/** root → { key, keywords }：索引 / 钥匙扣 / 不想提起 三份文件的 (mtime,size) 变了就重算。 */
const eligibleCache = new Map()

function fileStamp(file) {
	try {
		const st = statSync(file)
		return `${st.mtimeMs}:${st.ctimeMs}:${st.size}`
	} catch {
		return '-'
	}
}

function eligibleCacheKey(paths) {
	const indexStamp = fileStamp(paths.indexJson)
	if (indexStamp === '-') return null
	const restFile = paths.memoryRest ?? join(paths.runDir, 'memory-rest.json')
	return `${indexStamp}|${fileStamp(paths.keyring)}|${fileStamp(restFile)}`
}

/**
 * 档案楼二层里可翻的关键词（索引优先；索引为空时只读扫一遍二层，不写索引）。
 * @returns {{ allowed: Set<string>, indexed: boolean }} indexed=false 时结果不进缓存（只读扫描依赖目录内容，不做失效判断）
 */
function liveSegmentKeywords(paths) {
	const index = loadIndex(paths)
	let segments = index.segments
	let indexed = segments.length > 0
	if (!indexed) {
		segments = []
		let names = []
		try {
			names = readdirSync(paths.segmentsDir).filter((name) => SEGMENT_FILE_RE.test(name))
		} catch {
			return { allowed: new Set(), indexed: false }
		}
		for (const name of names) {
			const parsed = parseSegment(readTextIfExists(join(paths.segmentsDir, name)) ?? '', name)
			if (parsed.id) segments.push({ id: parsed.id, keywords: parsed.keywords })
		}
	}
	const resting = restingIdSet(paths)
	const live = new Set()
	const blocked = new Set()
	for (const seg of segments) {
		const keys = (Array.isArray(seg.keywords) ? seg.keywords : []).map(wordKeyOf).filter(Boolean)
		if (resting.has(seg.id)) for (const key of keys) blocked.add(key)
		else for (const key of keys) live.add(key)
	}
	return { allowed: new Set([...live].filter((key) => !blocked.has(key))), indexed }
}

/**
 * 此刻有资格触发线索的关键词：钥匙扣里温 / 冷档，并且挂在至少一段可翻的记忆段上
 * （没标「不想提起」、也没进阁楼）。同词挂在任何一段「不想提起」上就整词不触发。
 * 索引 / 钥匙扣 / 不想提起三个文件都没变时复用上次结果，避免每一步都解析整份索引。
 * @returns {{ keyword: string, tier: 'warm' | 'cold' }[]}
 */
export function eligibleCueKeywords(paths) {
	const cacheKey = eligibleCacheKey(paths)
	const cached = cacheKey ? eligibleCache.get(paths.root) : undefined
	if (cached && cached.key === cacheKey) return cached.keywords.map((entry) => ({ ...entry }))
	const { keywords, cacheable } = computeEligibleCueKeywords(paths)
	if (cacheKey && cacheable) {
		if (eligibleCache.size >= ELIGIBLE_CACHE_MAX_ROOTS) eligibleCache.clear()
		eligibleCache.set(paths.root, { key: cacheKey, keywords: keywords.map((entry) => ({ ...entry })) })
	}
	return keywords
}

function computeEligibleCueKeywords(paths) {
	const keyring = loadKeyring(paths)
	const candidates = []
	const seen = new Set()
	for (const entry of keyring.entries) {
		if (!CUE_TIER_SET.has(entry.tier)) continue
		const keyword = normalizeKeyword(entry.keyword)
		const key = wordKeyOf(keyword)
		if (key === '' || seen.has(key)) continue
		seen.add(key)
		candidates.push({ keyword, tier: entry.tier })
	}
	if (candidates.length === 0) return { keywords: [], cacheable: fileStamp(paths.indexJson) !== '-' }
	const { allowed, indexed } = liveSegmentKeywords(paths)
	return { keywords: candidates.filter((entry) => allowed.has(wordKeyOf(entry.keyword))), cacheable: indexed }
}

function tierRank(tier) {
	return tier === 'warm' ? 0 : 1
}

/**
 * 从一条真人消息里挑一个线索词：只看字面包含（不区分大小写）。
 * 多个词同时出现时：出现位置靠前的优先；同位置温档优先、词更长优先、钥匙扣登记顺序靠前优先。
 * 已递过的词（servedWords）跳过，可以落到下一个还没递过的词。
 * @returns {{ keyword: string, tier: string } | null}
 */
export function pickCueHit(text, candidates, servedWords = []) {
	const lower = String(text ?? '').toLowerCase()
	if (lower === '' || !Array.isArray(candidates)) return null
	const served = new Set(Array.isArray(servedWords) ? servedWords : [])
	const hits = []
	for (let order = 0; order < candidates.length; order++) {
		const c = candidates[order]
		if (!isRecord(c) || typeof c.keyword !== 'string') continue
		const key = wordKeyOf(c.keyword)
		if (key === '' || served.has(key)) continue
		const pos = lower.indexOf(key)
		if (pos < 0) continue
		hits.push({ keyword: c.keyword, tier: c.tier, order, pos })
	}
	if (hits.length === 0) return null
	hits.sort(
		(a, b) =>
			a.pos - b.pos ||
			tierRank(a.tier) - tierRank(b.tier) ||
			b.keyword.length - a.keyword.length ||
			a.order - b.order,
	)
	return { keyword: hits[0].keyword, tier: hits[0].tier }
}

function normalizeLimit(dailyLimit) {
	return Number.isInteger(dailyLimit) && dailyLimit > 0 ? dailyLimit : KEYRING_CUE_DAILY_LIMIT
}

/** 这批真人消息里还有没有需要算的（没标过、没记过、今天还没到上限）。 */
function hasCueWork(state, items, limit) {
	if (!Array.isArray(items) || items.length === 0) return false
	if (state.count >= limit) return false
	for (const item of items) {
		if (!isRecord(item) || typeof item.text !== 'string' || item.text === '') continue
		const messageId = typeof item.id === 'string' && item.id !== '' ? item.id : null
		if (messageId && state.messages[messageId]) continue
		if (item.text.includes(CUE_MARK)) continue
		return true
	}
	return false
}

function planCuesOnState(state, items, pool, { now, day, limit }) {
	const plans = []
	if (!Array.isArray(items) || items.length === 0 || !Array.isArray(pool) || pool.length === 0) return plans
	if (state.count >= limit) return plans
	for (let key = 0; key < items.length; key++) {
		const item = items[key]
		if (!isRecord(item) || typeof item.text !== 'string' || item.text === '') continue
		const messageId = typeof item.id === 'string' && item.id !== '' ? item.id : null
		if (messageId && state.messages[messageId]) continue
		if (item.text.includes(CUE_MARK)) continue
		if (state.count >= limit) break
		const hit = pickCueHit(item.text, pool, state.words)
		if (!hit) continue
		const entry = { at: isoTime(now), day, keyword: hit.keyword, tier: hit.tier, text: buildCueLine(hit.keyword) }
		state.count += 1
		state.words.push(wordKeyOf(hit.keyword))
		if (messageId) state.messages[messageId] = entry
		plans.push({
			key,
			messageId,
			keyword: hit.keyword,
			tier: hit.tier,
			text: entry.text,
			annotation: buildCueAnnotation(hit.keyword),
		})
	}
	return plans
}

/**
 * 为一组真人消息规划线索（只算、不写盘；自检 / 预览用）。
 *
 * @param {any} paths
 * @param {{ id?: string, text: string }[]} items 真人消息（id 用于幂等，text 是真人自己的原话）
 * @param {{ now?: number, timeZone?: string, dailyLimit?: number, candidates?: {keyword:string,tier:string}[] }} [options]
 * @returns {{ day: string, plans: { key: number, messageId: string | null, keyword: string, tier: string, text: string, annotation: string }[], state: any }}
 */
export function planKeyringCues(paths, items, { now = Date.now(), timeZone = 'UTC', dailyLimit = KEYRING_CUE_DAILY_LIMIT, candidates } = {}) {
	const day = dateKey(now, timeZone)
	const limit = normalizeLimit(dailyLimit)
	const state = stateForDay(loadKeyringCueState(paths), day)
	const pool = hasCueWork(state, items, limit) ? (Array.isArray(candidates) ? candidates : eligibleCueKeywords(paths)) : []
	const plans = planCuesOnState(state, items, pool, { now, day, limit })
	return { day, plans, state }
}

/**
 * 领取线索：持写锁原子完成「读状态 → 规划 → 写状态」。
 *
 * 同步执行，并发的 pre-step 会排队串行，所以多张桌同一时刻进来也不会超过每日上限、
 * 不会把同一个词一天递两次。领取后下游没能进入步骤时由 releaseKeyringCueClaims 归还；
 * 进程若在两步之间崩溃没来得及归还，视作这条消息已经算过一次（宁可少投，不重复投）。
 *
 * @returns {{ day: string, plans: { key: number, messageId: string | null, keyword: string, tier: string, text: string, annotation: string }[], state: any }}
 */
export function claimKeyringCues(paths, items, { now = Date.now(), timeZone = 'UTC', dailyLimit = KEYRING_CUE_DAILY_LIMIT, candidates } = {}) {
	const day = dateKey(now, timeZone)
	const limit = normalizeLimit(dailyLimit)
	return withRootLock(paths.root, () => {
		const state = stateForDay(loadKeyringCueState(paths), day)
		if (!hasCueWork(state, items, limit)) return { day, plans: [], state }
		const pool = Array.isArray(candidates) ? candidates : eligibleCueKeywords(paths)
		const plans = planCuesOnState(state, items, pool, { now, day, limit })
		if (plans.length > 0) saveState(paths, state, now)
		return { day, plans, state }
	})
}

/**
 * 归还领取了但没能投出去的线索：删掉对应的 messageId 记录、退回当日计数与已递词
 * （同词当天还另有投递记录时保留该词，不误放行第二次）。
 * @returns {number} 实际归还的条数
 */
export function releaseKeyringCueClaims(paths, plans, { day } = {}) {
	if (!Array.isArray(plans) || plans.length === 0) return 0
	return withRootLock(paths.root, () => {
		const stored = loadKeyringCueState(paths)
		const state = cloneState(stored)
		let released = 0
		for (const plan of plans) {
			if (!isRecord(plan) || typeof plan.keyword !== 'string' || plan.keyword === '') continue
			if (plan.messageId) {
				const entry = state.messages[plan.messageId]
				if (!entry) continue
				if (wordKeyOf(entry.keyword) !== wordKeyOf(plan.keyword)) continue
				delete state.messages[plan.messageId]
			}
			if (!day || state.day === day) {
				state.count = Math.max(0, state.count - 1)
				const key = wordKeyOf(plan.keyword)
				const stillUsed = Object.values(state.messages).some(
					(entry) => entry.day === state.day && wordKeyOf(entry.keyword) === key,
				)
				if (!stillUsed) state.words = state.words.filter((word) => word !== key)
			}
			released += 1
		}
		if (released > 0) saveState(paths, state, Date.now())
		return released
	})
}

/** 给管理员界面 / 自检看的形状：今日已递多少、上限、已递过的词与最近投递记录。 */
export function keyringCueView(paths, { now = Date.now(), timeZone = 'UTC', dailyLimit = KEYRING_CUE_DAILY_LIMIT } = {}) {
	const day = dateKey(now, timeZone)
	const state = stateForDay(loadKeyringCueState(paths), day)
	const messages = Object.entries(state.messages)
		.map(([id, entry]) => ({ messageId: id, ...entry }))
		.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
	return {
		day,
		count: state.count,
		dailyLimit: Number.isInteger(dailyLimit) && dailyLimit > 0 ? dailyLimit : KEYRING_CUE_DAILY_LIMIT,
		words: [...state.words],
		messages,
	}
}