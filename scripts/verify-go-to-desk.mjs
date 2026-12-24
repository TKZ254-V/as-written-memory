#!/usr/bin/env node
/**
 * 1.7.1 自检：去某张桌办点事（go_to_desk）。
 * 不依赖测试框架，跑在临时目录里；只测「主桌不动、侧桌被叫醒、回话带回来」这条新链路。
 *
 *   node scripts/verify-go-to-desk.mjs
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_CONFIG } from '../lib/config.js'
import { createGoToDesk } from '../lib/go-to-desk.js'
import { createFrontDesk, readFrontDeskState } from '../lib/front-desk.js'
import { createPaths } from '../lib/paths.js'
import { sealHome } from '../lib/seal.js'
import { createTools } from '../lib/tools.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}
const TZ = 'Asia/Shanghai'
const NOW = Date.parse('2026-12-21T05:00:00.000Z')

const MAIN = 'session-11111111-1111-4111-8111-111111111111'
const SIDE_A = 'session-22222222-2222-4222-8222-222222222222'
const SIDE_B = 'session-33333333-3333-4333-8333-333333333333'
const SIDE_C = 'session-44444444-4444-4444-8444-444444444444'

function waitResult(reason, cursor, text = undefined, empty = false) {
	if (empty) return { reason, state: { cursor, active: true, running: false, queue: [], pendingInput: [] }, output: { records: [], truncated: false } }
	const records = []
	if (text !== undefined) {
		records.push({
			type: 'event',
			event: { type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } },
		})
	}
	return {
		reason,
		state: { cursor, active: true, running: reason !== 'idle', queue: [], pendingInput: reason === 'input-required' ? ['question'] : [] },
		output: { records, truncated: false },
	}
}

function makeWorld() {
	const root = mkdtempSync(join(tmpdir(), 'rws170-ask-'))
	const paths = createPaths(root, { globalAgents: [join(root, 'global', 'AGENTS.md')] })
	for (const dir of [paths.runDir, paths.auditDir]) mkdirSync(dir, { recursive: true })
	const config = { ...DEFAULT_CONFIG, timeZone: TZ }
	const logger = { info() {}, warn() {} }
	const audit = { entries: [], append(e) { this.entries.push(e) } }
	writeFileSync(
		paths.frontDesk,
		JSON.stringify(
			{
				version: 1,
				current: { sessionId: MAIN, title: '测试主桌', source: 'front-desk', since: '2026-12-21T00:00:00.000Z' },
				request: null,
				outbox: [],
				history: [],
				updatedAt: '2026-12-21T00:00:00.000Z',
			},
			null,
			2,
		),
		'utf8',
	)

	const meta = new Map([
		[MAIN, { title: '测试主桌', seq: 20 }],
		[SIDE_A, { title: '海边新桌', seq: 10 }],
		[SIDE_B, { title: 'Negative one', seq: 10 }],
		[SIDE_C, { title: '测试刚安装的插件', seq: 10 }],
	])
	for (const [id, m] of meta) {
		m.header = { version: 4, id, createdAt: NOW, isSeeded: true, cwd: root, delegationDepth: 0 }
	}
	const agents = new Map()
	const resolved = []
	const failResolve = new Set()
	const waitCalls = []
	const scriptedWaits = new Map()
	const pendingWaiters = new Map()
	const turnEnds = new Map()

	function materialize(id) {
		if (agents.has(id)) return agents.get(id)
		const m = meta.get(id)
		if (!m) return undefined
		const agent = {
			id,
			status: 'idle',
			session: { id, header: m.header, seq: m.seq },
			followed: [],
			steered: [],
			injected: [],
			followup(message) {
				this.followed.push(message)
			},
			steer(message) {
				this.steered.push(message)
			},
			inject(message) {
				this.injected.push(message)
			},
		}
		agents.set(id, agent)
		return agent
	}
	materialize(MAIN)
	materialize(SIDE_A)

	const agentsSvc = { get: (id) => agents.get(id), list: () => [...agents.values()] }
	const sq = {
		async listSessions() {
			return [...meta.values()].map((m) => ({ header: m.header, live: agents.has(m.header.id), persisted: true }))
		},
		async readTitleSnapshots(ids) {
			return ids.map((id) => {
				const m = meta.get(id)
				return { sessionId: id, status: 'fulfilled', value: { session: m?.header ?? { id }, title: m ? { title: m.title, updatedAt: NOW, eventSeq: 1, messageSeqs: [], source: { kind: 'user' } } : undefined } }
			})
		},
		async readTitle(id) {
			const m = meta.get(id)
			return m ? { title: m.title, updatedAt: NOW } : undefined
		},
		async readSurface() {
			return { events: [] }
		},
		async readSession(id) {
			const end = turnEnds.get(id)
			return {
				session: meta.get(id)?.header ?? { id },
				events: end ? [{ type: 'turn/end', seq: 99, data: { reason: { kind: end } } }] : [],
			}
		},
		getListMetadata: () => ({ blank: false, lastPromptAt: null }),
	}

	const controller = {
		async resolveAgent(sessionId) {
			resolved.push(sessionId)
			if (failResolve.has(sessionId)) return { error: { message: `cannot wake ${sessionId}` } }
			const a = materialize(sessionId)
			return a ? { agent: a } : { error: { message: `session "${sessionId}" not found` } }
		},
		async wait(request, signal) {
			waitCalls.push({ ...request })
			const queue = scriptedWaits.get(request.sessionId) ?? []
			if (queue.length > 0) {
				const next = queue.shift()
				return typeof next === 'function' ? next(request) : next
			}
			return await new Promise((resolve, reject) => {
				const list = pendingWaiters.get(request.sessionId) ?? []
				list.push(resolve)
				pendingWaiters.set(request.sessionId, list)
				if (signal) {
					try {
						signal.addEventListener('abort', () => reject(new Error('wait aborted')), { once: true })
					} catch {
						// 忽略
					}
				}
			})
		},
		/** 把一条等待中的 wait 结果交给后台等待者。 */
		deliverWait(sessionId, result) {
			const list = pendingWaiters.get(sessionId) ?? []
			const resolve = list.shift()
			if (resolve) resolve(result)
			return Boolean(resolve)
		},
	}

	const ctx = {
		get(name) {
			if (name === 'agents') return agentsSvc
			if (name === 'sessionQuery') return sq
			if (name === 'sessionController') return controller
			return undefined
		},
	}

	const calls = []
	const notifier = {
		isRoot: (a) => Boolean(a?.id),
		notify(n) {
			calls.push(n)
			const target = agents.get(n.sessionId)
			if (!target) return { delivered: 'missed' }
			const message = {
				id: `test-msg-${calls.length}`,
				role: 'user',
				content: [{ type: 'text', text: n.text }],
				source: { kind: 'ru-wo-su-shu', form: 'notice', summary: n.summary },
			}
			const busy = target.status === 'running'
			if (busy) target.steer(message)
			else target.followup(message)
			return { delivered: busy ? 'steer' : 'followup', sessionId: target.id }
		},
	}
	const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms: () => ({ agent: '智能体', admin: '管理员' }), now: () => NOW })
	frontDesk.setNotifier(notifier)
	const goToDeskObj = createGoToDesk({ ctx, paths, config, audit, logger, notifier, frontDesk })
	const tools = createTools({
		paths,
		config,
		audit,
		logger,
		rofm: {},
		guard: { onToolAccess() {}, markAiWrite() {}, activeConstitutionConsent: () => false, hasActiveDeclaration: () => false },
		notifier,
		compactor: {},
		frontDesk,
		goToDesk: goToDeskObj,
	})

	return {
		root,
		paths,
		audit,
		meta,
		agents,
		agentsSvc,
		sq,
		controller,
		ctx,
		calls,
		notifier,
		frontDesk,
		goToDesk: goToDeskObj,
		tools,
		resolved,
		failResolve,
		waitCalls,
		scriptedWaits,
		turnEnds,
		deliverWait: controller.deliverWait,
		materialize,
		async cleanup() {
			goToDeskObj.dispose()
			rmSync(root, { recursive: true, force: true })
		},
	}
}

async function expectError(fn, pattern) {
	try {
		await fn()
		return { ok: false, msg: '没有报错' }
	} catch (e) {
		const msg = String(e?.message ?? e)
		return { ok: pattern.test(msg), msg }
	}
}

console.log('A. 找桌与权限')
{
	const w = makeWorld()
	try {
		const byTitle = await w.frontDesk.resolveDesk('海边新桌')
	const byShort = await w.frontDesk.resolveDesk('22222222')
		const byId = await w.frontDesk.resolveDesk(SIDE_A)
		const unknown = await w.frontDesk.resolveDesk('不存在的桌')
		check('resolveDesk：桌名 / 短标 / sessionId 都能认', byTitle.ok && byTitle.desk.sessionId === SIDE_A && byShort.ok && byShort.desk.sessionId === SIDE_A && byId.ok && byId.desk.sessionId === SIDE_A)
		check('resolveDesk：找不到的桌给出明确提示', unknown.ok === false && unknown.error.includes('没有找到'))
		const notMain = await expectError(() => w.goToDesk.goToDesk({ agent: w.materialize(SIDE_B), target: '海边新桌', task: '写一段', waitSeconds: 0 }), /只有当前主桌/)
		check('go_to_desk 只有当前主桌能调用（侧桌被拒）', notMain.ok, notMain.msg)
		const self = await expectError(() => w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '测试主桌', task: '写一段', waitSeconds: 0 }), /那就是当前主桌/)
		check('go_to_desk 不能去当前主桌自己', self.ok, self.msg)
		const tooLong = await expectError(() => w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '字'.repeat(4001), waitSeconds: 0 }), /最多 4000 字/)
		check('go_to_desk 内容太长被拒（上限 4000 字）', tooLong.ok, tooLong.msg)
		const badWait = await expectError(() => w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '写一段', waitSeconds: 999 }), /waitSeconds/)
		check('go_to_desk waitSeconds 上限被校验', badWait.ok, badWait.msg)
		const goTool = w.tools.find((t) => t.name === 'go_to_desk')
		check('工具层：go_to_desk 已注册，描述写明「主桌不动」与 waitSeconds', Boolean(goTool) && goTool.description.includes('主桌不动') && goTool.description.includes('waitSeconds'))
	} finally {
		await w.cleanup()
	}
}

console.log('B. 去在线侧桌办事，等回话')
{
	const w = makeWorld()
	try {
		const target = w.materialize(SIDE_A)
		w.scriptedWaits.set(SIDE_A, [waitResult('idle', 11, '写好了：「下午三点的海是灰蓝色的。」')])
		const before = readFrontDeskState(w.paths).current?.sessionId
		const res = await w.goToDesk.goToDesk({
			agent: w.materialize(MAIN),
			target: '海边新桌',
			task: '去那边写一小段海，写完回我一句。',
			waitSeconds: 2,
		})
		check('去在线侧桌办事：用 followup 叫醒，结果是 replied 且带回原话', res.ok === true && res.delivery === 'followup' && res.status === 'replied' && res.reply.includes('灰蓝色'), JSON.stringify(res))
		check('去那边办的事进入侧桌正文：说明来自主桌、不用当成别人吩咐、要做的事也在', target.followed.length === 1 && target.followed[0].content?.[0]?.text?.includes('〔如我所书·来这边办点事〕') && target.followed[0].content[0].text.includes('去那边写一小段海') && target.followed[0].content[0].text.includes('不用当成别人吩咐'))
		check('主桌没有被换掉（current 还是主桌）', before === MAIN && readFrontDeskState(w.paths).current?.sessionId === MAIN)
		check('等到回话时只在工具结果里返回，不再另发一条回话通知', res.status === 'replied' && w.calls.length === 1 && w.calls[0].kind === 'go-to-desk')
		const sentAudit = w.audit.entries.find((e) => e.kind === 'go-to-desk-started')
		const repliedAudit = w.audit.entries.find((e) => e.kind === 'go-to-desk-returned')
		check('记事簿记下去办事发出与回话（via=tool-result）', sentAudit?.id === res.id && sentAudit?.from === MAIN && sentAudit?.to === SIDE_A && repliedAudit?.via === 'tool-result' && repliedAudit?.status === 'replied')
	} finally {
		await w.cleanup()
	}
}

console.log('C. 工具层 go_to_desk：等回话、参数与结果透传')
{
	const w = makeWorld()
	try {
		const goTool = w.tools.find((t) => t.name === 'go_to_desk')
		const target = w.materialize(SIDE_A)
		w.scriptedWaits.set(SIDE_A, [waitResult('idle', 12, '工具层回话')])
		const res = await goTool.execute(
			{ target: '海边新桌', task: '工具层去办事', waitSeconds: 2 },
			{ name: 'go_to_desk', agent: w.materialize(MAIN) },
		)
		check('工具层 go_to_desk 走通并带回回话', res.ok === true && res.status === 'replied' && res.reply === '工具层回话' && target.followed.length === 1)
		const denied = await expectError(
			() => goTool.execute({ target: '海边新桌', task: '我是侧桌', waitSeconds: 0 }, { name: 'go_to_desk', agent: w.materialize(SIDE_B) }),
			/只有当前主桌/,
		)
		check('工具层 go_to_desk 非主桌被拒并记 main-desk-denied', denied.ok && w.audit.entries.some((e) => e.kind === 'main-desk-denied' && e.action === 'go-to-desk'), denied.msg)
	} finally {
		await w.cleanup()
	}
}

console.log('D. 冷桌 / 忙桌 / 叫不醒')
{
	const w = makeWorld()
	try {
		// SIDE_B 没 materialize，是冷桌；先试试叫不醒的 SIDE_C
		w.failResolve.add(SIDE_C)
		const failed = await expectError(() => w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '测试刚安装的插件', task: '写点东西', waitSeconds: 1 }), /叫不醒/)
		check('冷桌叫不醒：明确报错，不假装送出去', failed.ok && w.audit.entries.some((e) => e.kind === 'go-to-desk-failed' && e.to === SIDE_C), failed.msg)

		// 冷桌 SIDE_B：resolveAgent 恢复后 followup
		w.scriptedWaits.set(SIDE_B, [waitResult('idle', 11, '冷桌起来了，写好了')])
		const cold = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: 'Negative one', task: '冷桌也写一段', waitSeconds: 2 })
		check('冷桌先 resolveAgent 叫醒，再 followup，回话带回', w.resolved.includes(SIDE_B) && cold.status === 'replied' && w.agents.get(SIDE_B)?.followed.length === 1 && cold.reply.includes('冷桌起来了'))

		// 忙桌 SIDE_A：steer
		const busy = w.materialize(SIDE_A)
		busy.status = 'running'
		w.scriptedWaits.set(SIDE_A, [waitResult('idle', 21, '忙完顺手写的')])
			const steered = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '22222222', task: '忙着也帮我看一眼', waitSeconds: 2 })
		check('目标桌正忙时用 steer，不排到它空闲', steered.delivery === 'steer' && busy.steered.length === 1 && busy.followed.length === 0)
	} finally {
		await w.cleanup()
	}
}

console.log('E. 没等到回话：先返回已送到，回话稍后单独递回主桌')
{
	const w = makeWorld()
	try {
		const target = w.materialize(SIDE_A)
		const t0 = Date.now()
		const res = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '慢慢写，不着急。', waitSeconds: 1 })
		const elapsed = Date.now() - t0
		check('waitSeconds 到点先返回 pending（不等太久）', res.ok === true && res.status === 'pending' && elapsed >= 800 && elapsed < 1800, `elapsed=${elapsed}`)
		check('pending 时已经用 followup 送到侧桌', target.followed.length === 1)
		check('pending 时还没发回话通知（只有送达那一次 notify）', w.calls.length === 1)
		check('后台 wait 已经在等这张桌', w.waitCalls.some((c) => c.sessionId === SIDE_A))
		const pushed = w.deliverWait(SIDE_A, waitResult('idle', 13, '写完了，放在共享草稿里。'))
		check('后台 wait 已收到回话', pushed === true)
		await new Promise((r) => setTimeout(r, 30))
		const replyNotice = w.calls.find((c) => c.kind === 'go-to-desk-return')
		check('带回来的话作为「从侧桌回来」通知递回原主桌（主桌不动）', w.calls.length === 2 && replyNotice?.sessionId === MAIN && replyNotice?.text?.includes('〔如我所书·从「海边新桌」回来〕') && replyNotice?.text?.includes('写完了，放在共享草稿里') && readFrontDeskState(w.paths).current?.sessionId === MAIN)
		const repliedAudit = w.audit.entries.find((e) => e.kind === 'go-to-desk-returned' && e.via === 'notice')
		check('后台回话记审计（via=notice）', repliedAudit?.status === 'replied' && repliedAudit?.from === MAIN && repliedAudit?.to === SIDE_A)
	} finally {
		await w.cleanup()
	}
}

console.log('F. 等不到 / 输入等待 / 没有文字回话')
{
	const w = makeWorld()
	try {
		// input-required：侧桌停下来在等答复
		w.scriptedWaits.set(SIDE_A, [waitResult('input-required', 11, '要写哪种海？')])
		const input = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '写海', waitSeconds: 2 })
		check('侧桌停下来等答复：状态 input-required，带原话与提醒', input.status === 'input-required' && input.reply === '要写哪种海？' && input.note.includes('等答复'))

		// 空回话：只调了工具 / assistant 没文字
		w.scriptedWaits.set(SIDE_A, [waitResult('idle', 12, '')])
		const empty = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '去写', waitSeconds: 2 })
		check('侧桌做完但没文字回话：状态 done-empty，不伪造回话', empty.status === 'done-empty' && !empty.reply)

		// 后台 timeout 不在本轮等 10 分钟；直接测 build 的通知由 waitForReply 逻辑覆盖，这里测 wait 抛错降级
		w.turnEnds.set(SIDE_A, 'blocked')
		w.scriptedWaits.set(SIDE_A, [waitResult('idle', 12, undefined, true)])
		const blocked = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '去写吧', waitSeconds: 2 })
		check('侧桌这一轮被拦住：状态 blocked，不空等也不当成回话', blocked.status === 'blocked' && blocked.note.includes('被拦住'))
		w.turnEnds.delete(SIDE_A)

		// 等回话出错时的降级
		w.scriptedWaits.set(SIDE_A, [() => Promise.reject(new Error('wait 坏了'))])
		const err = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '写一下', waitSeconds: 2 })
		check('等回话出错：话已送到，状态 reply-failed，不抛异常', err.ok === true && err.status === 'reply-failed' && String(err.error).includes('wait 坏了'))
	} finally {
		await w.cleanup()
	}
}

console.log('G. 旧宿主没有 wait 接口：能送但不假装等回话')
{
	const w = makeWorld()
	try {
		const controller = w.ctx.get('sessionController')
		const originalWait = controller.wait
		delete controller.wait
		const res = await w.goToDesk.goToDesk({ agent: w.materialize(MAIN), target: '海边新桌', task: '旧宿主也送一下', waitSeconds: 2 })
		controller.wait = originalWait
		check('没有 wait：返回 sent（不 pending 空等），说明要去那张桌看', res.ok === true && res.status === 'sent' && res.note.includes('没有等回来的接口') && w.materialize(SIDE_A).followed.length === 1)
	} finally {
		await w.cleanup()
	}
}

console.log('H. 封存时 go_to_desk 也被拦')
{
	const w = makeWorld()
	try {
		const goTool = w.tools.find((t) => t.name === 'go_to_desk')
		sealHome(w.paths, { note: '测试封存', now: NOW })
		const blocked = await expectError(
			() => goTool.execute({ target: '海边新桌', task: '封存了还想过去', waitSeconds: 0 }, { name: 'go_to_desk', agent: w.materialize(MAIN) }),
			/封存着/,
		)
		check('封存后 go_to_desk 被拦（不会叫醒侧桌）', blocked.ok && w.calls.length === 0 && w.materialize(SIDE_A).followed.length === 0, blocked.msg)
	} finally {
		await w.cleanup()
	}
}

console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
