#!/usr/bin/env node
/**
 * 0.3.0 自检：智能体自己的工具单。
 *
 * 用临时目录 + 假 agent / 假工具注册表；不碰真机、不需要 DSH 包。
 * 验证：开局手边、拿/收、会话内持久、新会话重开、权限过滤、待同意自动浮出、notify 前同步、释放。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CORE_GROUP_ID, MAIN_ONLY_TOOLS, SHELF_TOOL_NAME, TOOL_GROUPS, collectPendingConsents, createToolShelf } from '../lib/tool-shelf.js'
import { createPaths } from '../lib/paths.js'
import { createAudit } from '../lib/audit.js'
import { readJson, writeJson } from '../lib/util.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

const silent = { info() {}, warn() {}, error() {} }
const baseToolNames = TOOL_GROUPS.flatMap((g) => [...g.tools])

/** 假 agent：ctx.tools.restrict 记录每次 deny 列表，并返回一个可观察的 disposer。 */
function makeAgent(id, { title = id, main = false } = {}) {
	const calls = []
	let active = []
	const agent = {
		id,
		status: 'idle',
		session: { id, header: { id, title } },
		isMain: main,
		calls,
		get activeDeny() {
			return [...active]
		},
		ctx: {
			tools: {
				restrict(filter) {
					calls.push([...(filter?.deny ?? [])])
					active = [...(filter?.deny ?? [])]
					let disposed = false
					return () => {
						if (disposed) return
						disposed = true
						active = []
					}
				},
			},
		},
	}
	return agent
}

function makeWorld() {
	const root = mkdtempSync(join(tmpdir(), 'rwss-shelf-'))
	const paths = createPaths(root)
	mkdirSync(paths.runDir, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	const audit = createAudit(paths)
	const handlers = new Map()
	const agents = new Map()
	const ctx = {
		on(event, fn) {
			const list = handlers.get(event) ?? []
			list.push(fn)
			handlers.set(event, list)
			return () => {
				const now = handlers.get(event) ?? []
				handlers.set(event, now.filter((f) => f !== fn))
			}
		},
		agents: { list: () => [...agents.values()] },
		get(name) {
			if (name === 'agents') return ctx.agents
			return undefined
		},
	}
	const emit = (event, payload) => {
		for (const fn of [...(handlers.get(event) ?? [])]) fn(payload)
	}
	const guardState = {
		memoryRest: undefined,
		tierRequests: [],
		declarations: { treasure: undefined, home: undefined },
		scheduleDecls: [],
		constitutionConsent: undefined,
		constitutionDeclared: false,
	}
	const guard = {
		activeMemoryRestRequest: () => guardState.memoryRest,
		listTierRequests: () => guardState.tierRequests,
		activeSpaceDeclaration: (space) => guardState.declarations[space],
		hasOpenConsent: () => false,
		listActiveScheduleDeclarations: () => guardState.scheduleDecls,
		activeConstitutionConsent: () => guardState.constitutionConsent,
		hasActiveDeclaration: () => guardState.constitutionDeclared,
	}
	const frontState = { request: null }
	const frontDesk = {
		isCurrentMainAgent: (agent) => Boolean(agent?.isMain),
		readState: () => frontState,
	}
	const notifications = []
	const notifier = {
		notify(notice) {
			notifications.push(notice)
			return { delivered: 'queued' }
		},
		isRoot: (agent) => !String(agent?.id ?? '').startsWith('sub-'),
	}
	const makeShelf = () =>
		createToolShelf({
			ctx,
			paths,
			toolNames: baseToolNames,
			frontDesk,
			guard,
			notifier,
			logger: silent,
			audit,
			isRoot: notifier.isRoot,
		})
	return { root, paths, audit, ctx, agents, emit, guard, guardState, frontState, frontDesk, notifier, notifications, makeShelf }
}

const worlds = []
try {
	// ── 1. 分组覆盖与描述 ─────────────────────────────────────────────
	check('工具单分组覆盖 48 个基础工具、互不重复', baseToolNames.length === 48 && new Set(baseToolNames).size === 48)
	check('core 有 10 个开局工具', TOOL_GROUPS.find((g) => g.id === CORE_GROUP_ID)?.tools.length === 10)
	check('分组共 9 组（core + 8 组按需）', TOOL_GROUPS.length === 9)
	check('主桌专用清单含 write_persona / set_next_wake_sleep / move_front_desk', MAIN_ONLY_TOOLS.has('write_persona') && MAIN_ONLY_TOOLS.has('set_next_wake_sleep') && MAIN_ONLY_TOOLS.has('move_front_desk'))

	// ── 2. 开局手边 / 权限过滤 / 拿与收 ─────────────────────────────
	{
		const w = makeWorld()
		worlds.push(w.root)
		const main = makeAgent('session-main', { title: '主桌', main: true })
		const side = makeAgent('session-side', { title: '侧桌' })
		const sub = makeAgent('sub-1', { title: '子智能体' })
		w.agents.set(main.id, main)
		w.agents.set(side.id, side)
		w.agents.set(sub.id, sub)
		const shelf = w.makeShelf()
		check('tool_shelf 说明不超过 400 字', [...shelf.tool.description].length <= 400, String([...shelf.tool.description].length))
		check('tool_shelf 的参数结构最小：action + groups', JSON.stringify(Object.keys(shelf.tool.parameters.properties)) === JSON.stringify(['action', 'groups']))
		w.notifier.notify = (notice) => {
			w.notifications.push(notice)
			return { delivered: 'queued' }
		}
		const notifyBefore = w.notifier.notify
		shelf.start()
		check('start() 立即给现有 agent 打掩码', main.calls.length === 1 && side.calls.length === 1 && sub.calls.length === 1)
		check('start() 包装 notifier.notify 并在 dispose 后可还原', w.notifier.notify !== notifyBefore)

		const mainShow = await shelf.tool.execute({}, { name: SHELF_TOOL_NAME, agent: main })
		check('主桌 show：9 组都在，core 是 loaded', mainShow.groups.length === 9 && mainShow.hand.includes(CORE_GROUP_ID) && mainShow.groups.find((g) => g.id === CORE_GROUP_ID)?.loaded === true)
	check('主桌开局可见 core 的 10 个工具', mainShow.groups.find((g) => g.id === CORE_GROUP_ID)?.tools.length === 10)
		check('主桌开局：core 不被 deny，schedule 被 deny', !main.activeDeny.includes('read_persona') && !main.activeDeny.includes('write_persona') && !main.activeDeny.includes('recall') && main.activeDeny.includes('add_schedule') && main.activeDeny.includes('go_to_desk'))
		check('主桌不能拿侧桌专用 leave_side_note', !mainShow.groups.find((g) => g.id === 'desks')?.tools.includes('leave_side_note'))

		const sideShow = await shelf.tool.execute({}, { name: SHELF_TOOL_NAME, agent: side })
		check('侧桌 show：不出现整组主桌专用的作息编排', !sideShow.groups.some((g) => g.id === 'schedule'))
		check('侧桌 show：core 只剩 7 个（没有 write_persona / set_next_wake_sleep）', sideShow.groups.find((g) => g.id === CORE_GROUP_ID)?.tools.length === 7 && !side.activeDeny.includes('read_persona') && side.activeDeny.includes('write_persona') && side.activeDeny.includes('set_next_wake_sleep'))
		check('侧桌 show：desks 只剩 leave_side_note；contracts 只剩 request_checkout', JSON.stringify(sideShow.groups.find((g) => g.id === 'desks')?.tools) === JSON.stringify(['leave_side_note']) && JSON.stringify(sideShow.groups.find((g) => g.id === 'contracts')?.tools) === JSON.stringify(['request_checkout']))
		check('子智能体不能拿 leave_side_note', !(await shelf.tool.execute({}, { name: SHELF_TOOL_NAME, agent: sub })).groups.some((g) => g.id === 'desks'))
		let sideErr = ''
		try {
			await shelf.tool.execute({ action: 'take', groups: ['schedule'] }, { name: SHELF_TOOL_NAME, agent: side })
		} catch (e) {
			sideErr = e.message
		}
		check('侧桌拿 作息编排 被明确拒绝', sideErr.includes('拿不到') && sideErr.includes('作息编排'), sideErr)

		const taken = await shelf.tool.execute({ action: 'take', groups: ['作息编排'] }, { name: SHELF_TOOL_NAME, agent: main })
		check('take 支持中文组名：作息编排 上桌', JSON.stringify(taken.added) === JSON.stringify(['schedule']) && taken.hand.includes('schedule') && !main.activeDeny.includes('add_schedule') && !main.activeDeny.includes('plan_today'))
		check('take 之后写进 运行/tool-shelf.json', readJson(join(w.paths.runDir, 'tool-shelf.json'), null)?.sessions?.['session-main']?.groups?.includes('schedule') === true)
		const put = await shelf.tool.execute({ action: 'put', groups: ['schedule'] }, { name: SHELF_TOOL_NAME, agent: main })
		check('put 把作息编排收回去', put.hand.includes('schedule') === false && main.activeDeny.includes('add_schedule'))
		const noCore = await shelf.tool.execute({ action: 'put', groups: ['core'] }, { name: SHELF_TOOL_NAME, agent: main })
		check('连开局 core 也能收：只剩工具单，但工具单本身从不被 deny', noCore.hand.length === 0 && noCore.groups.find((g) => g.id === CORE_GROUP_ID)?.loaded === false && main.activeDeny.includes('read_persona') && main.activeDeny.includes('write_persona'))
		const coreBack = await shelf.tool.execute({ action: 'take', groups: ['core'] }, { name: SHELF_TOOL_NAME, agent: main })
		check('core 还能拿回来', coreBack.hand.includes('core') && !main.activeDeny.includes('read_persona'))

		// 同一会话跨插件重载：新控制器照样记得拿过的组；新会话不继承。
		const stored = readJson(join(w.paths.runDir, 'tool-shelf.json'), null)
		stored.sessions['session-main'].groups = ['schedule', 'home']
		writeJson(join(w.paths.runDir, 'tool-shelf.json'), stored)
		shelf.dispose()
		const notifyBeforeShelf2 = w.notifier.notify
		const shelf2 = w.makeShelf()
		shelf2.start()
		const mainNew = makeAgent('session-main', { title: '主桌', main: true })
		w.agents.set(mainNew.id, mainNew)
		shelf2.syncAgent(mainNew)
		const reload = await shelf2.tool.execute({}, { name: SHELF_TOOL_NAME, agent: mainNew })
		check('同一会话重载后记得：schedule / home 仍拿着', reload.hand.includes('schedule') && reload.hand.includes('home') && !mainNew.activeDeny.includes('add_schedule') && !mainNew.activeDeny.includes('list_public_rooms'))
		const fresh = makeAgent('session-fresh', { title: '新桌', main: true })
		w.agents.set(fresh.id, fresh)
		shelf2.syncAgent(fresh)
		const freshShow = await shelf2.tool.execute({}, { name: SHELF_TOOL_NAME, agent: fresh })
		check('新会话不继承：只拿到 core', JSON.stringify(freshShow.hand) === JSON.stringify(['core']) && fresh.activeDeny.includes('add_schedule') && fresh.activeDeny.includes('list_public_rooms'))

		// notify 前同步：待答应的同意自动浮出（主桌），通知发出前掩码已经更新。
		const beforeNotify = w.notifier.notify
		await shelf2.tool.execute({ action: 'take', groups: ['schedule'] }, { name: SHELF_TOOL_NAME, agent: fresh })
		check('（准备）此时 agree_memory_rest_open 还不在手边', fresh.activeDeny.includes('agree_memory_rest_open'))
		w.guardState.memoryRest = { ids: ['20261222-01'], at: Date.now() }
		w.notifier.notify({ kind: 'memory-rest-open-requested', summary: 'x', text: 'x' })
		check('notify 发出前就同步：agree_memory_rest_open 已从 deny 移除', !fresh.activeDeny.includes('agree_memory_rest_open'))
		const autoShow = await shelf2.tool.execute({}, { name: SHELF_TOOL_NAME, agent: fresh })
		check('show 的 auto 列出 agree_memory_rest_open 与原因', autoShow.auto.some((x) => x.tool === 'agree_memory_rest_open' && x.why.includes('不想提起')) && autoShow.notes.some((n) => n.includes('自动浮到')))
		check('pending 工具不写进拿过的组（auto 不占 hand）', autoShow.hand.includes('schedule') && !autoShow.hand.includes('consent'))
		check('侧桌不会因为主桌待同意而拿到 agree_*', (() => {
			const sideAuto = shelf2.activeNamesFor(side)
			return !sideAuto.has('agree_memory_rest_open')
		})())

		// 同意处理完，自动浮出的工具回去
		w.guardState.memoryRest = undefined
		shelf2.syncAll()
		check('待同意结束后 agree_memory_rest_open 回到 deny', fresh.activeDeny.includes('agree_memory_rest_open'))
		check('dispose 后所有掩码被释放、notify 还原', (() => {
			shelf2.dispose()
			return mainNew.activeDeny.length === 0 && fresh.activeDeny.length === 0 && w.notifier.notify === notifyBeforeShelf2
		})())
	}

	// ── 3. collectPendingConsents：从状态文件与 guard 现读 ────────────
	{
		const w = makeWorld()
		worlds.push(w.root)
		const main = makeAgent('session-main', { title: '主桌', main: true })
		w.agents.set(main.id, main)
		const now = Date.parse('2026-12-22T12:00:00+08:00')
		writeJson(join(w.paths.runDir, 'checkout.json'), { version: 1, request: { by: 'admin', status: 'pending', aiAt: null, expiresAt: new Date(now + 60000).toISOString() } })
		writeJson(join(w.paths.runDir, 'move-export.json'), { version: 1, request: { by: 'admin', status: 'pending', aiAt: null, expiresAt: new Date(now + 60000).toISOString() } })
		w.frontState.request = { old: { sessionId: main.id }, expiresAt: new Date(now + 60000).toISOString() }
		w.guardState.tierRequests = [{ keyword: '海', from: 'warm', to: 'hot' }]
		w.guardState.memoryRest = { ids: ['20261222-01'], at: now }
		w.guardState.declarations.treasure = { abs: join(w.paths.treasureDir, 'a.md') }
		w.guardState.scheduleDecls = [{ id: 's-1' }]
		mkdirSync(join(w.paths.publicAreaDir, '茶室'), { recursive: true })
		writeJson(join(w.paths.publicAreaDir, '茶室', '.门牌.json'), { description: '', deleteRequest: { by: 'admin', reason: 'x' } })
		writeJson(w.paths.constitutionState, {
			version: 1,
			activeVersion: null,
			activeAt: null,
			draft: { text: 'x', by: 'admin', at: new Date(now).toISOString(), reason: '', adminSign: null, agentSign: null },
		})
		w.guardState.constitutionDeclared = true
		const pending = collectPendingConsents(main, { paths: w.paths, guard: w.guard, frontDesk: w.frontDesk, now })
		const tools = pending.map((x) => x.tool)
		check('collectPendingConsents：退房 / 整屋导出 / 换桌 / 记忆 / 改档 / 打开 / 作息 / 删房', ['agree_checkout', 'agree_house_move', 'agree_front_desk', 'agree_memory_rest_open', 'agree_tier_change', 'agree_open', 'agree_schedule', 'agree_public_room_delete'].every((t) => tools.includes(t)), tools.join(','))
		check('collectPendingConsents：草案有待签 → propose + sign；直改草案 → agree_constitution', tools.includes('propose_constitution') && tools.includes('sign_constitution') && tools.includes('agree_constitution'), tools.join(','))
		const side = makeAgent('session-side', { title: '侧桌' })
		check('collectPendingConsents：非主桌不拿自动同意', collectPendingConsents(side, { paths: w.paths, guard: w.guard, frontDesk: w.frontDesk, now }).length === 0)
		check('collectPendingConsents：已过期请求不浮出', (() => {
			writeJson(join(w.paths.runDir, 'checkout.json'), { version: 1, request: { by: 'admin', status: 'pending', aiAt: null, expiresAt: new Date(now - 1).toISOString() } })
			return !collectPendingConsents(main, { paths: w.paths, guard: w.guard, frontDesk: w.frontDesk, now }).some((x) => x.tool === 'agree_checkout')
		})())
	}

	// ── 4. 未分组的工具保持常驻（防止以后加工具被悄悄藏掉） ──────────
	{
		const w = makeWorld()
		worlds.push(w.root)
		const main = makeAgent('session-main', { main: true })
		w.agents.set(main.id, main)
		const shelf = createToolShelf({ ctx: w.ctx, paths: w.paths, toolNames: [...baseToolNames, 'brand_new_tool'], frontDesk: w.frontDesk, guard: w.guard, notifier: w.notifier, logger: silent, audit: w.audit, isRoot: w.notifier.isRoot })
		shelf.start()
		check('未分组的新工具默认常驻，不会悄悄消失', !main.activeDeny.includes('brand_new_tool'))
		shelf.dispose()
		check('未分组工具告警不会让 shelf 失效（start 仍给掩码）', main.calls.length >= 1)
	}
} finally {
	for (const root of worlds) {
		try {
			rmSync(root, { recursive: true, force: true })
		} catch {
			// 忽略清理失败
		}
	}
}

console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
