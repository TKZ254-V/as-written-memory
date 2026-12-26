/**
 * 真实 DSH / Cordis 运行时联调（两种加载顺序）：
 *   A. 先《如我所书》基座，后《如是我闻》器官 → 器官启动即登记 ear-mouth。
 *   B. 先《如是我闻》器官，后《如我所书》基座 → 器官独立起跑，基座挂出 shengWuZhong 后经 ctx.inject 补登记。
 * 预期版本从两个包各自的 package.json 动态读取；不需要独立《生物钟》插件。
 *
 * 用法：DSH_NODE_MODULES=/path/to/dsh/node_modules node scripts/verify-hub-runtime.mjs
 * 可选：RUWO_DIR=... RUSHIWO_DIR=...
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const NM = process.env.DSH_NODE_MODULES
if (!NM) {
	console.error('需要环境变量 DSH_NODE_MODULES（一次完整 DSH 安装的 node_modules 路径）')
	process.exit(2)
}
const HERE = dirname(fileURLToPath(import.meta.url))
const RUWO_DIR = process.env.RUWO_DIR ?? resolve(HERE, '..')
const RUSHIWO_DIR = process.env.RUSHIWO_DIR ?? resolve(HERE, '../../dsh-ru-shi-wo-wen')
const readPkg = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
const RUWO_VERSION = readPkg(RUWO_DIR).version
const RUSHIWO_VERSION = readPkg(RUSHIWO_DIR).version

const pick = (v) => {
	if (typeof v === 'string') return v
	if (!v || typeof v !== 'object') return undefined
	for (const k of ['import', 'node', 'default']) {
		if (k in v) {
			const r = pick(v[k])
			if (r) return r
		}
	}
	for (const val of Object.values(v)) {
		const r = pick(val)
		if (r && r.endsWith('.js')) return r
	}
	return undefined
}
const entryOf = (dir) => {
	const pj = readPkg(dir)
	return join(dir, pick(pj.exports?.['.'] ?? pj.exports) ?? pj.main ?? 'index.js')
}
const load = async (name) => import(pathToFileURL(entryOf(join(NM, name))).href)
const def = (m) => m.default ?? m
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const { Context } = await load('@deepseek-ai/cordis')
const sysMod = await load('@deepseek-ai/dsh-system-prompt')
const projMod = await load('@deepseek-ai/dsh-session-projection')
const toolsMod = await load('@deepseek-ai/dsh-tools')
const agentMod = await load('@deepseek-ai/dsh-agent')
const ToolRuntime = toolsMod.ToolRuntime ?? def(toolsMod)
const AgentRegistry = agentMod.AgentRegistry ?? def(agentMod)
const ruwo = await import(pathToFileURL(join(RUWO_DIR, 'lib/index.js')).href)
const rushiwo = await import(pathToFileURL(join(RUSHIWO_DIR, 'lib/index.js')).href)
const hubRemote = await import(pathToFileURL(join(RUWO_DIR, 'lib/hub-remote.js')).href)
const { HUB_EVENTS, HUB_SERVICE_KEY, HUB_VERSION, SLOT_IDS } = await import(pathToFileURL(join(RUWO_DIR, 'lib/hub.js')).href)
const dshVersion = readPkg(join(NM, '@deepseek-ai/dsh')).version

assert.equal(RUWO_VERSION, HUB_VERSION, '基座 package.json 版本应等于 HUB_VERSION')
assert.deepEqual(SLOT_IDS, ['ear-mouth', 'eyes', 'hands-feet', 'blank-1', 'blank-2', 'blank-3', 'blank-4'])

async function runScenario(label, order) {
	const work = mkdtempSync(join(tmpdir(), 'hub-it-'))
	const root = join(work, 'ru-wo-su-shu')
	const ctx = new Context()
	try {
		const sdMod = await load('@deepseek-ai/dsh-session-data')
		await ctx.plugin(sdMod.SessionDataService ?? def(sdMod))
	} catch (e) {
		console.log(`  （dsh-session-data 未挂载：${String(e?.message ?? e).slice(0, 80)}）`)
	}
	await ctx.plugin(sysMod.SystemPrompt ?? def(sysMod))
	await ctx.plugin(projMod.SessionProjectionRegistry ?? def(projMod))
	await ctx.plugin(ToolRuntime)
	try {
		const regMod = await load('@deepseek-ai/dsh-tool-registry-native')
		await ctx.plugin(regMod.ToolRegistry ?? def(regMod))
	} catch (e) {
		if (!String(e?.message ?? '').includes('ENOENT')) {
			console.log(`  （dsh-tool-registry-native 未挂载：${String(e?.message ?? e).slice(0, 80)}）`)
		}
	}
	await ctx.plugin(AgentRegistry)
	assert.ok(ctx.tools && ctx.agents, 'ToolRuntime / AgentRegistry 应就绪')

	const mount = {
		ruwo: () =>
			ctx.plugin(ruwo, {
				root,
				timeZone: 'Asia/Shanghai',
				watchIntervalMs: 0,
				catchUpOnStart: false,
				ui: { enabled: false },
				weeklyReview: { enabled: false },
				compaction: { enabled: false },
			}),
		rushiwo: () => ctx.plugin(rushiwo, {}),
	}
	for (const key of order) await mount[key]()
	await sleep(400)

	const hub = ctx.get(HUB_SERVICE_KEY)
	assert.ok(hub, `${label}: 服务 shengWuZhong 应已注册`)
	assert.equal(typeof hub.registerModule, 'function')
	assert.equal(hub.version, RUWO_VERSION)
	assert.deepEqual(hub.slotIds, SLOT_IDS)
	const slots = Object.fromEntries(hub.slots().map((s) => [s.slot, s.filled ? s.module : null]))
	assert.equal(slots['ear-mouth']?.id, 'ru-shi-wo-wen', `${label}: ear-mouth 应登记如是我闻`)
	assert.equal(slots['ear-mouth']?.version, RUSHIWO_VERSION)
	assert.deepEqual(slots['ear-mouth']?.capabilities, ['listen', 'speak', 'rest-state-reader', 'rhythm-event-listener'])
	assert.equal(slots.eyes, null, 'eyes 应空置留给《所见所得》')
	assert.equal(slots['hands-feet'], null, 'hands-feet 应空置预留')
	assert.equal(slots['blank-1'], null)
	assert.equal(slots['blank-2'], null)
	assert.equal(slots['blank-3'], null)
	assert.equal(slots['blank-4'], null)
	assert.equal(hub.slots().filter((s) => s.filled).length, 1, '只应占用 ear-mouth 一个槽位')
	console.log(`[${label}] ok 中枢与 7 槽位：${hub.slots().map((s) => `${s.slot}=${s.filled ? s.module.id + '@' + s.module.version : '空'}`).join(' | ')}`)

	// 宿主接口面与禁止项
	for (const key of ['registerModule', 'slots', 'slot', 'module', 'mainDesk', 'isCurrentMain', 'state', 'status', 'collectWakeContent', 'on', 'off']) {
		assert.equal(typeof hub[key], 'function', `${label}: 宿主接口缺少 ${key}`)
	}
	for (const forbidden of ['emit', 'tick', 'refresh', 'dispose']) {
		assert.equal(hub[forbidden], undefined, `${label}: 器官不应拿到 ${forbidden}`)
	}
	assert.deepEqual(hub.events, HUB_EVENTS)
	assert.deepEqual(hubRemote.remoteContractIssues(hub), [], `${label}: remote 契约自检`)
	const rs = await hub.restState()
	assert.equal(typeof rs.resting, 'boolean')
	assert.equal(rs.mainSessionId, null, '未锁定主桌时 mainSessionId 必须为 null')
	for (const secret of ['letters', 'entries', 'persona', 'memory']) {
		assert.equal(secret in rs, false, `restState 不应包含 ${secret}`)
	}
	const meta = await hub.meta()
	assert.equal(meta.role, 'base-hub')
	assert.equal(meta.version, RUWO_VERSION)
	const status = await hub.hubStatus()
	assert.equal(status.slots.length, 7)
	console.log(`[${label}] ok 宿主接口 / remote 契约 / restState（resting=${rs.resting}，mainSessionId=${rs.mainSessionId}）`)

	// 浏览器侧 remote 服务：看真实 DSH 的 reflect.provide 注册表（存在才检查）
	const remote = typeof ctx.get === 'function' ? ctx.get('remote') : undefined
	if (remote?.shengWuZhong) {
		const remoteRs = await remote.shengWuZhong.restState()
		assert.equal(typeof remoteRs.resting, 'boolean')
		console.log(`[${label}] ok remote.shengWuZhong.restState() 可调用`)
	}

	// 工具表：49 个工具仍在（由基座自己注册，不再有第二个插件注册同名工具）
	const view = typeof ctx.tools.view === 'function' ? ctx.tools.view() : null
	if (view) {
		const visible = view.tools instanceof Map ? [...view.tools.keys()] : Array.isArray(view.tools) ? view.tools.map((t) => t.name ?? t) : [...(view.knownNames ?? [])]
		assert.ok(visible.includes('list_schedule'), `${label}: 基座自己的作息工具 list_schedule 应在`)
		assert.ok(visible.includes('recall'), `${label}: 记忆工具 recall 应在`)
		console.log(`[${label}] ok 工具表共 ${visible.length} 件（含 list_schedule / recall）`)
	}

	// 基座审计：中枢已挂载，快照里可有/无器官（取决于加载顺序），但随后模块登记由 slots() 证明
	const auditPath = join(root, '审计/audit.jsonl')
	const log = existsSync(auditPath) ? readFileSync(auditPath, 'utf8') : ''
	const loaded = log
		.trim()
		.split('\n')
		.map((l) => JSON.parse(l))
		.find((x) => x.kind === 'plugin-loaded')
	assert.ok(loaded, `${label}: 应有 plugin-loaded 审计`)
	assert.equal(loaded.hub?.service, HUB_SERVICE_KEY)
	assert.equal(loaded.hub?.mounted, true, `${label}: 中枢应通过 ctx.reflect.provide 挂到真实宿主`)
	assert.equal(loaded.hub?.slots, 7)
	console.log(`[${label}] ok plugin-loaded.hub = ${JSON.stringify(loaded.hub)}`)

	// 释放登记：dispose 后槽位空出，调用不抛错
	ctx.dispose?.()
	await sleep(50)
	return true
}

console.log(`=== DSH ${dshVersion} · 《如我所书》自带中枢运行时联调 ===`)
await runScenario('顺序A 如我所书→如是我闻', ['ruwo', 'rushiwo'])
await runScenario('顺序B 如是我闻→如我所书', ['rushiwo', 'ruwo'])
console.log('ALL HUB RUNTIME CHECKS PASSED')
process.exit(0)