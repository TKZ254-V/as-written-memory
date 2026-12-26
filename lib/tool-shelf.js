/**
 * 智能体自己的工具单（0.3.0）。
 *
 * 不再把 48 个工具一次全摆在桌上：开局只有「工具单」和 core 一小把；其余工具按场景成组
 * 挂在架上。拿哪组、收哪组，由智能体自己决定，本会话有效（同一 sessionId 跨插件重载/压缩
 * 仍保留），新会话重新开局。没有管理员档位、没有锁定，也不写进人格或档案。
 *
 * 实现走 DSH 的公开工具作用域：工具仍由 ctx.tools.register() 注册，再对每个 agent 的
 * agent.ctx.tools.restrict({ deny: 未在手边的工具 }) 打掩码。这样不需要 import 任何
 * @deepseek-ai/* 包；老宿主没有 restrict 或 agent.ctx.tools 时退回全量工具表，不报错。
 * 待答应的同意 / 待签的草案由 pendingConsents() 从现有状态现读，自动加进手边。
 *
 * 这个模块只依赖本地模块与 agent.ctx 的公共方法，便于用假 agent 单测。
 * @module
 */
import { join } from 'node:path'
import { readConstitutionState } from './constitution.js'
import { listPublicRooms } from './public-area.js'
import { constitutionPair } from './paths.js'
import { isRecord, readJson, writeJson } from './util.js'

export const SHELF_TOOL_NAME = 'tool_shelf'
export const SHELF_STATE_FILE = 'tool-shelf.json'
export const CORE_GROUP_ID = 'core'

/**
 * 分组：core 是开局手边那一小把；其余按场景成组。必须覆盖全部基础工具（不含 tool_shelf）。
 * tools 名称有变时，未分组的工具会保持常驻并告警，避免悄悄消失。
 */
export const TOOL_GROUPS = Object.freeze([
	{
		id: CORE_GROUP_ID,
		title: '手边',
		purpose: '开局放在手边的一小把：读写人格、记忆、日记、给自己的话、作息与桌况',
		tools: Object.freeze([
			'read_persona',
			'write_persona',
			'recall',
			'write_memory_segment',
			'write_diary',
			'leave_self_note',
			'diary_review',
			'list_schedule',
			'set_next_wake_sleep',
			'front_desk_status',
		]),
	},
	{
		id: 'schedule',
		title: '作息编排',
		purpose: '改今天的安排、定明天醒来，或改长期底表',
		tools: Object.freeze(['add_schedule', 'update_schedule', 'remove_schedule', 'plan_today', 'set_tomorrow_wake']),
	},
	{
		id: 'home',
		title: '看看家里',
		purpose: '看公共区域的房间与文件，也看三间私人空间里有什么',
		tools: Object.freeze(['list_public_rooms', 'read_public_file', 'list_space_files', 'read_space_file']),
	},
	{
		id: 'rooms',
		title: '房间与空间',
		purpose: '开 / 改 / 删公共区域的房间、放东西，往私人空间放文件，或给住处起名',
		tools: Object.freeze([
			'write_public_room',
			'put_public_file',
			'delete_public_file',
			'request_delete_public_room',
			'cancel_delete_public_room',
			'put_space_file',
			'name_home',
		]),
	},
	{
		id: 'memory',
		title: '钥匙扣与记忆边界',
		purpose: '翻看 / 登记 / 调整钥匙扣，标「不想提起」，撤销人格导入',
		tools: Object.freeze(['keyring_list', 'keyring_register', 'keyring_set_tier', 'set_memory_rest', 'revert_persona_import']),
	},
	{
		id: 'desks',
		title: '桌与出行',
		purpose: '去别的桌办事、自己换主桌，或给主桌留一张侧桌小纸条',
		tools: Object.freeze(['go_to_desk', 'move_front_desk', 'leave_side_note']),
	},
	{
		id: 'upkeep',
		title: '维护',
		purpose: '手动跑一次 rofm 归档，或压缩当前桌的上下文',
		tools: Object.freeze(['rofm_run', 'compact_now']),
	},
	{
		id: 'contracts',
		title: '契约与离开',
		purpose: '起草 / 签署 0 级宪法，或发起退房',
		tools: Object.freeze(['propose_constitution', 'sign_constitution', 'request_checkout']),
	},
	{
		id: 'consent',
		title: '应答与同意',
		purpose: '回应别人的同意请求（有待答应的会自动浮到手边）',
		tools: Object.freeze([
			'agree_checkout',
			'agree_constitution',
			'agree_front_desk',
			'agree_house_move',
			'agree_memory_rest_open',
			'agree_open',
			'agree_public_room_delete',
			'agree_schedule',
			'agree_tier_change',
		]),
	},
])

/** 只有当前主桌能用；由工具里的主桌门 / 前台桌校验决定，不靠工具单「猜」。 */
export const MAIN_ONLY_TOOLS = Object.freeze(
	new Set([
		'set_memory_rest',
		'agree_memory_rest_open',
		'write_persona',
		'leave_self_note',
		'revert_persona_import',
		'go_to_desk',
		'move_front_desk',
		'agree_front_desk',
		'propose_constitution',
		'sign_constitution',
		'agree_house_move',
		'set_next_wake_sleep',
		'add_schedule',
		'update_schedule',
		'set_tomorrow_wake',
		'remove_schedule',
		'plan_today',
		'agree_schedule',
	]),
)

/** 只有非主桌的顶层桌能用（主桌用不着，子智能体也不行）。 */
export const SIDE_ONLY_TOOLS = Object.freeze(new Set(['leave_side_note']))

const GROUP_BY_ID = new Map(TOOL_GROUPS.map((g) => [g.id, g]))
const GROUP_BY_TOOL = new Map()
for (const group of TOOL_GROUPS) {
	for (const tool of group.tools) GROUP_BY_TOOL.set(tool, group.id)
}

/** 组名或 id 都能认：模型说「把作息编排拿上来」也行。 */
export function normalizeGroupId(raw) {
	const text = typeof raw === 'string' ? raw.trim() : ''
	if (text === '') return undefined
	if (GROUP_BY_ID.has(text)) return text
	const byTitle = TOOL_GROUPS.find((g) => g.title === text)
	return byTitle?.id
}

/** 某张桌此刻能拿到的工具集合：主桌门 + 顶层桌门按现有工具实际约束来。 */
export function isToolAvailableFor(agent, tool, { frontDesk, isRoot } = {}) {
	if (tool === SHELF_TOOL_NAME) return true
	// 没有 frontDesk 的旧宿主 / 单测装配：不做主桌门过滤，保持旧行为。
	const main = typeof frontDesk?.isCurrentMainAgent === 'function' ? Boolean(frontDesk.isCurrentMainAgent(agent)) : undefined
	if (main === false && MAIN_ONLY_TOOLS.has(tool)) return false
	if (SIDE_ONLY_TOOLS.has(tool)) {
		if (main === true) return false
		if (typeof isRoot === 'function' && !isRoot(agent)) return false
	}
	return true
}

function readShelfState(paths) {
	const raw = readJson(join(paths.runDir, SHELF_STATE_FILE), undefined)
	const sessions = {}
	if (isRecord(raw) && isRecord(raw.sessions)) {
		for (const [id, value] of Object.entries(raw.sessions)) {
			if (!isRecord(value)) continue
			const groups = Array.isArray(value.groups)
				? [...new Set(value.groups.filter((g) => typeof g === 'string' && g !== CORE_GROUP_ID && GROUP_BY_ID.has(g)))]
				: []
			sessions[id] = { core: value.core !== false, groups }
		}
	}
	return { version: 1, sessions }
}

function sessionStateOf(state, sessionId) {
	if (!state.sessions[sessionId]) state.sessions[sessionId] = { core: true, groups: [] }
	return state.sessions[sessionId]
}

/**
 * 待答应的同意 / 待签草案：从现有状态现读。只有当前主桌会拿到（这些事都等着主桌）。
 * 返回 [{ tool, why }]，去重、顺序稳定。
 */
export function collectPendingConsents(agent, { paths, guard, frontDesk, now = Date.now() } = {}) {
	const out = []
	if (!agent || !paths || !frontDesk?.isCurrentMainAgent) return out
	let isMain = false
	try {
		isMain = Boolean(frontDesk.isCurrentMainAgent(agent))
	} catch {
		isMain = false
	}
	if (!isMain) return out
	const add = (tool, why) => {
		if (!out.some((item) => item.tool === tool)) out.push({ tool, why })
	}
	const notExpired = (value) => {
		const t = Date.parse(String(value ?? ''))
		return !Number.isFinite(t) || t > now
	}
	const readState = (name) => {
		try {
			return readJson(join(paths.runDir, name), undefined)
		} catch {
			return undefined
		}
	}

	// 退房：管理员发起的申请还没得到智能体这边的同意
	try {
		const request = readState('checkout.json')?.request
		if (request && request.by === 'admin' && !request.aiAt && (request.status === 'pending' || request.status === 'approved') && notExpired(request.expiresAt)) {
			add('agree_checkout', '管理员发起了退房申请，等你回应')
		}
	} catch {
		// 状态文件坏了不影响其它待办
	}

	// 整屋导出：含黑盒时等主桌同意
	try {
		const request = readState('move-export.json')?.request
		if (request && !request.aiAt && (request.status === 'pending' || request.status === 'approved') && notExpired(request.expiresAt)) {
			add('agree_house_move', '管理员请求整屋导出（含黑盒），等你回应')
		}
	} catch {
		// 同上
	}

	// 换桌征询：只有被征询的旧主桌能答
	try {
		const state = frontDesk.readState?.()
		const request = state?.request
		if (request && request.old?.sessionId === agent.id && notExpired(request.expiresAt)) {
			add('agree_front_desk', '管理员向你发起了换桌征询，等你回应')
		}
	} catch {
		// 同上
	}

	// 不想提起：管理员请求翻开
	try {
		const request = guard?.activeMemoryRestRequest?.(now)
		if (request) add('agree_memory_rest_open', '管理员请求翻开标了「不想提起」的记忆段，等你回应')
	} catch {
		// 同上
	}

	// 钥匙扣改档：管理员申请，档位由智能体定
	try {
		const requests = guard?.listTierRequests?.(now)
		if (Array.isArray(requests) && requests.length > 0) {
			add('agree_tier_change', `有 ${requests.length} 条钥匙扣改档申请等你放行`)
		}
	} catch {
		// 同上
	}

	// 打开百宝箱 / 住处：管理员声明了、还没等到同意
	try {
		for (const space of ['treasure', 'home']) {
			const decl = guard?.activeSpaceDeclaration?.(space)
			if (decl && decl.abs && !guard?.hasOpenConsent?.(decl.abs)) {
				add('agree_open', `管理员想看一眼${space === 'treasure' ? '百宝箱' : '住处'}里的东西，等你回应`)
			}
		}
	} catch {
		// 同上
	}

	// 作息表某一条：管理员声明了、还没等到同意
	try {
		const decls = guard?.listActiveScheduleDeclarations?.(now)
		if (Array.isArray(decls) && decls.length > 0) {
			add('agree_schedule', `管理员想看作息表里的 ${decls.length} 条安排，等你同意`)
		}
	} catch {
		// 同上
	}

	// 公共区域删房：管理员发起，等智能体同意
	try {
		const rooms = listPublicRooms(paths)
		const pending = rooms.filter((room) => room?.deleteRequest?.by === 'admin')
		if (pending.length > 0) {
			add('agree_public_room_delete', `管理员想删掉公共区域的「${pending.map((r) => r.name).join('」「')}」，等你同意`)
		}
	} catch {
		// 同上
	}

	// 0 级宪法草案：有待你签的，或管理员直接改时缺你这一把钥匙
	try {
		const state = readConstitutionState(paths)
		const draft = state?.draft
		if (draft && !draft.agentSign) {
			add('propose_constitution', '有一份 0 级宪法草案，可以先看看')
			add('sign_constitution', draft.adminSign ? '管理员已经签了这份 0 级宪法草案，等你签' : '有一份 0 级宪法草案等你签')
		}
	} catch {
		// 同上
	}
	try {
		const pair = constitutionPair(paths)
		const declared = pair.some((abs) => guard?.hasActiveDeclaration?.(abs))
		const consented = Boolean(guard?.activeConstitutionConsent?.(now))
		if (declared && !consented) add('agree_constitution', '管理员想直接改 0 级宪法，等你写明同意')
	} catch {
		// 同上
	}

	return out
}

/**
 * 建工具单控制器。
 * @param {{
 *   ctx: any,
 *   paths: any,
 *   toolNames: string[],
 *   frontDesk?: any,
 *   guard?: any,
 *   notifier?: any,
 *   logger?: any,
 *   audit?: any,
 *   now?: () => number,
 *   isRoot?: (agent:any) => boolean,
 * }} deps
 */
export function createToolShelf({ ctx, paths, toolNames, frontDesk, guard, notifier, logger, audit, now = Date.now, isRoot }) {
	const baseNames = [...new Set((Array.isArray(toolNames) ? toolNames : []).filter((n) => typeof n === 'string' && n !== ''))]
	const managed = new Set(baseNames)
	const grouped = new Set()
	for (const group of TOOL_GROUPS) for (const tool of group.tools) grouped.add(tool)
	const ungrouped = baseNames.filter((name) => !grouped.has(name))
	if (ungrouped.length > 0) {
		logger?.warn?.(`工具单：有 ${ungrouped.length} 个工具还没分组，先让它们常驻：${ungrouped.join(', ')}`)
	}

	/** 当前挂在手边的工具名（不含 tool_shelf 本身）。 */
	function activeNamesFor(agent, state = readShelfState(paths)) {
		const sessionId = agent?.id
		const entry = sessionId ? sessionStateOf(state, sessionId) : { core: true, groups: [] }
		const wanted = new Set(ungrouped)
		const allowed = (name) => isToolAvailableFor(agent, name, { frontDesk, isRoot })
		if (entry.core) {
			for (const name of GROUP_BY_ID.get(CORE_GROUP_ID).tools) if (managed.has(name) && allowed(name)) wanted.add(name)
		}
		for (const groupId of entry.groups) {
			const group = GROUP_BY_ID.get(groupId)
			if (!group) continue
			for (const name of group.tools) if (managed.has(name) && allowed(name)) wanted.add(name)
		}
		// 有待答应的同意 / 签署：自动浮到手边，不占「拿过的组」，也不写进状态。
		if (sessionId && frontDesk?.isCurrentMainAgent) {
			for (const { tool } of collectPendingConsents(agent, { paths, guard, frontDesk, now: now() })) {
				if (managed.has(tool) && allowed(tool)) wanted.add(tool)
			}
		}
		return wanted
	}

	/** 某个 agent 此刻可见的分组（按权限过滤后；空组不出现）。 */
	function visibleGroupsFor(agent) {
		const groups = []
		for (const group of TOOL_GROUPS) {
			const tools = group.tools.filter((name) => managed.has(name) && isToolAvailableFor(agent, name, { frontDesk, isRoot }))
			if (tools.length === 0) continue
			groups.push({ ...group, tools })
		}
		return groups
	}

	function pendingFor(agent) {
		const pending = collectPendingConsents(agent, { paths, guard, frontDesk, now: now() })
		return pending
			.filter((item) => managed.has(item.tool) && isToolAvailableFor(agent, item.tool, { frontDesk, isRoot }))
			.map((item) => ({ tool: item.tool, why: item.why }))
	}

	/* ─────────────────────────── 每个 agent 的 restrict 掩码 ─────────────────────────── */

	const applied = new Map() // agent id → { agent, key, dispose }
	let warnedNoRestrict = false

	function disposeAgent(agentId) {
		const rec = applied.get(agentId)
		if (!rec) return
		applied.delete(agentId)
		try {
			rec.dispose?.()
		} catch {
			// 已经随 agent 作用域释放
		}
	}

	function applyForAgent(agent) {
		if (!agent?.id) return
		const prev = applied.get(agent.id)
		const active = activeNamesFor(agent)
		const deny = [...managed].filter((name) => !active.has(name)).sort()
		const key = deny.join('\n')
		if (prev && prev.agent === agent && prev.key === key) return
		if (prev) disposeAgent(agent.id)
		let dispose = null
		if (deny.length > 0) {
			const restrict = agent?.ctx?.tools?.restrict
			if (typeof restrict === 'function') {
				try {
					const result = agent.ctx.tools.restrict({ deny })
					if (typeof result === 'function') dispose = result
				} catch (e) {
					logger?.warn?.(`工具单：给 ${agent.id} 收紧工具失败（保留全量工具）：${String(e?.message ?? e)}`)
				}
			} else if (!warnedNoRestrict) {
				warnedNoRestrict = true
				logger?.warn?.('工具单：当前宿主没有 agent.ctx.tools.restrict，工具单仍可用，但无法隐藏未拿取的工具')
			}
		}
		applied.set(agent.id, { agent, key, dispose })
	}

	function listAgents() {
		const service = ctx?.agents ?? (() => {
			try {
				return ctx?.get?.('agents')
			} catch {
				return undefined
			}
		})()
		try {
			const list = service?.list?.()
			return Array.isArray(list) ? list : []
		} catch {
			return []
		}
	}

	function syncAgent(agent) {
		if (!agent?.id) return
		applyForAgent(agent)
	}

	function syncAll() {
		for (const agent of listAgents()) syncAgent(agent)
	}

	/* ─────────────────────────── 工具单工具本体 ─────────────────────────── */

	const parameters = {
		type: 'object',
		properties: {
			action: {
				type: 'string',
				enum: ['show', 'take', 'put'],
				description: 'show=看单（默认）；take=拿到手边；put=收回去',
			},
			groups: {
				type: 'array',
				items: { type: 'string' },
				description: "组名或组 id（take/put 时至少一个）；core 是开局那一小把，也可以拿/收",
			},
		},
		additionalProperties: false,
	}

	const description =
		'你的工具单：手边默认是 core 一小把（读写人格、记忆、日记、作息、桌况）；其余工具按组挂在架上。action=show（默认）看单；take 把几组拿到手边；put 把几组收回去（core 也能收，工具单本身不收）。本会话有效，新会话重新开局；只列此刻拿得到的；有待答应的同意或待签草案时，对应工具会自动浮到手边。'

	function viewFor(agent) {
		const state = readShelfState(paths)
		const entry = agent?.id ? sessionStateOf(state, agent.id) : { core: true, groups: [] }
		const groups = visibleGroupsFor(agent)
		const visibleIds = new Set(groups.map((g) => g.id))
		const loaded = new Set(entry.groups.filter((id) => visibleIds.has(id)))
		if (entry.core) loaded.add(CORE_GROUP_ID)
		return {
			groups: groups.map((g) => ({
				id: g.id,
				title: g.title,
				purpose: g.purpose,
				tools: [...g.tools],
				loaded: loaded.has(g.id),
			})),
			hand: [...loaded],
			auto: pendingFor(agent),
		}
	}

	function parseGroups(args) {
		if (!Array.isArray(args.groups)) throw new Error('请传 groups：一个组名或组 id 的数组（如 ["schedule"]）')
		const ids = []
		for (const raw of args.groups) {
			const id = normalizeGroupId(raw)
			if (!id) throw new Error(`没有这个组：${String(raw)}。先用 tool_shelf 看单里的组名 / id`)
			if (GROUP_BY_ID.get(id).tools.length === 0) continue
			if (!ids.includes(id)) ids.push(id)
		}
		if (ids.length === 0) throw new Error('groups 里至少要有一个组名或组 id')
		return ids
	}

	async function execute(args, exec) {
		const agent = exec?.agent
		const action = args.action ?? 'show'
		if (!['show', 'take', 'put'].includes(action)) throw new Error('action 必须是 show / take / put 之一')
		const state = readShelfState(paths)
		const sessionId = agent?.id ?? '__ephemeral__'
		const entry = sessionStateOf(state, sessionId)
		let added = []
		let removed = []
		if (action !== 'show') {
			const ids = parseGroups(args)
			const visible = new Set(visibleGroupsFor(agent).map((g) => g.id))
			for (const id of ids) {
				if (action === 'take') {
					if (!visible.has(id)) throw new Error(`这张桌现在拿不到「${GROUP_BY_ID.get(id).title}」里的工具（权限或主桌门不允许）`)
					if (id === CORE_GROUP_ID) {
						if (entry.core === false) added.push(id)
						entry.core = true
					} else if (!entry.groups.includes(id)) {
						entry.groups.push(id)
						added.push(id)
					}
				} else if (id === CORE_GROUP_ID) {
					if (entry.core !== false) removed.push(id)
					entry.core = false
				} else if (entry.groups.includes(id)) {
					entry.groups = entry.groups.filter((x) => x !== id)
					removed.push(id)
				}
			}
			// 清理已不存在/无权限的旧组，避免从旧会话带进来
			entry.groups = entry.groups.filter((id) => visible.has(id))
			writeJson(join(paths.runDir, SHELF_STATE_FILE), { version: 1, updatedAt: new Date(now()).toISOString(), sessions: state.sessions })
			if (agent?.id) syncAgent(agent)
		}
		const view = viewFor(agent)
		const names = new Set(view.hand.map((id) => GROUP_BY_ID.get(id)?.title ?? id))
		const notes = []
		if (action === 'take') notes.push(added.length ? `拿到手边：${added.map((id) => GROUP_BY_ID.get(id)?.title ?? id).join('、')}。下一轮起可用。` : '这些组本来就在手边。')
		if (action === 'put') notes.push(removed.length ? `收回去：${removed.map((id) => GROUP_BY_ID.get(id)?.title ?? id).join('、')}。下一轮起不可见。` : '这些组本来就不在手边。')
		if (action === 'show') notes.push('手边：' + (names.size ? [...names].join('、') : '（空，只剩工具单）'))
		if (view.auto.length) notes.push('有待回应的事，对应工具已自动浮到手边；处理完会自己回去。')
		audit?.append?.({
			kind: 'tool-shelf',
			action,
			sessionId: agent?.id ?? null,
			added,
			removed,
			hand: view.hand,
			auto: view.auto.map((x) => x.tool),
		})
		return {
			ok: true,
			action,
			added,
			removed,
			hand: view.hand,
			auto: view.auto,
			groups: view.groups,
			notes,
		}
	}

	const tool = {
		name: SHELF_TOOL_NAME,
		description,
		parameters,
		output: {
			schema: { type: 'object', additionalProperties: true },
			render(_args, value) {
				return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
			},
		},
		async execute(args, exec) {
			exec?.signal?.throwIfAborted?.()
			return execute(isRecord(args) ? args : {}, exec)
		},
	}

	/* ─────────────────────────── 生命周期 ─────────────────────────── */

	const eventDisposers = []
	let started = false
	let originalNotify = null
	let notifyWrapped = false

	function start() {
		if (started) return
		started = true
		const on = (event, fn) => {
			try {
				const d = ctx?.on?.(event, fn)
				if (typeof d === 'function') eventDisposers.push(d)
			} catch {
				// 老宿主没有这个事件
			}
		}
		on('agent/created', ({ agent } = {}) => {
			syncAgent(agent)
			return undefined
		})
		on('agent/disposed', ({ agent } = {}) => {
			if (agent?.id) disposeAgent(agent.id)
			return undefined
		})
		on('agent/status', (payload = {}) => {
			const agent = payload?.agent
			// 状态进入 running 时 ToolStep 还没捕获：在这里同步，才能让“有待同意”自动浮出的工具赶上这一步。
			if (agent?.id) syncAgent(agent)
			return undefined
		})
		on('agent/pre-step', (payload, next) => {
			// 这一路的 ToolStep 已在事件前捕获；同步只影响下一步，但能兜住本步中途变化。
			if (payload?.agent?.id) syncAgent(payload.agent)
			return typeof next === 'function' ? next() : undefined
		})
		if (notifier && typeof notifier.notify === 'function') {
			originalNotify = notifier.notify
			try {
				notifier.notify = (notice) => {
					// 通知递出前先刷新：待同意 / 待签的工具要赶在主桌被叫醒的第一步之前出现。
					try {
						syncAll()
					} catch {
						// 同步失败不影响通知
					}
					const result = originalNotify.call(notifier, notice)
					try {
						syncAll()
					} catch {
						// 同上
					}
					return result
				}
				notifyWrapped = true
			} catch {
				// notify 不可写就不包，靠 agent/status 同步
			}
		}
		// 插件重载时已经有活着的 agent：先把现有会话的掩码打上。
		syncAll()
	}

	function dispose() {
		for (const d of eventDisposers.splice(0)) {
			try {
				d()
			} catch {
				// 自动释放
			}
		}
		for (const id of [...applied.keys()]) disposeAgent(id)
		if (notifyWrapped && notifier && originalNotify) {
			try {
				notifier.notify = originalNotify
			} catch {
				// 忽略
			}
			notifyWrapped = false
		}
		started = false
	}

	return {
		tool,
		start,
		dispose,
		syncAll,
		syncAgent,
		viewFor,
		activeNamesFor,
		collectPending: (agent) => pendingFor(agent),
		_managed: managed,
	}
}
