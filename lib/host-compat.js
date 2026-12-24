/**
 * 宿主兼容层：启动能力探测、契约自检与降级挂载。
 *
 * 目标：DSH 升级后，某个可选服务改名/缺失时，插件其余部分继续工作，
 * 并在启动日志里明确说是哪一项不可用；而不是等到界面点下去才报错。
 * 本模块不 import 任何 @deepseek-ai/* 包。
 * @module
 */
import {
	REMOTE_METHODS,
	REMOTE_METHOD_BY_NAME,
	REMOTE_WRITE_METHODS,
} from './remote-contract.js'
import { UiRemoteService, installUiRemote, remoteContractIssues } from './ui-remote.js'

export const REQUIRED_DSH_RANGE = '>=0.2.1-rc.2'

function serviceOf(ctx, name) {
	// 测试修复：Cordis 4.2 里直接读未 inject 的服务属性会抛错，ctx.get(name) 才是可选服务的取法。
	try {
		if (typeof ctx?.get === 'function') {
			const got = ctx.get(name)
			if (got !== undefined && got !== null) return got
		}
	} catch {
		// 忽略，继续尝试直接属性
	}
	try {
		const direct = ctx?.[name]
		if (direct !== undefined && direct !== null) return direct
	} catch {
		// 未声明 inject 的服务属性在 Cordis 4.2 会抛，按不可用处理
	}
	return undefined
}

// 测试修复：Cordis 4.2 起，读取未声明 inject 的服务属性会直接抛
// 「cannot get property "xxx" without inject」，原实现逐个裸读会把插件启动打断。
function safeRead(read) {
	try {
		return read()
	} catch {
		return undefined
	}
}

function hostVersionOf(ctx, env) {
	const candidates = [
		env?.DSH_VERSION,
		safeRead(() => ctx?.hostVersion),
		safeRead(() => ctx?.version),
		safeRead(() => ctx?.app?.version),
		safeRead(() => ctx?.dsh?.version),
		safeRead(() => ctx?.meta?.version),
	]
	for (const value of candidates) {
		if (typeof value === 'string' && value.trim() !== '') return value.trim()
	}
	return '未暴露（看 DSH 启动日志）'
}

/**
 * 探测宿主能力（只读，不抛错）。
 * @param {any} ctx 宿主上下文
 * @param {Record<string, string | undefined>} [env]
 */
export function probeHost(ctx, env = process.env) {
	const tools = serviceOf(ctx, 'tools')
	const agents = serviceOf(ctx, 'agents')
	const sessionQuery = serviceOf(ctx, 'sessionQuery')
	const agentPresets = serviceOf(ctx, 'agentPresets')
	const capabilities = {
		tools: typeof tools?.register === 'function',
		agents: Boolean(agents) && ['get', 'list', 'roots'].some((key) => typeof agents[key] === 'function'),
		sessionQuery: Boolean(sessionQuery),
		reflect: typeof ctx?.reflect?.provide === 'function',
		events: typeof ctx?.on === 'function',
		effect: typeof ctx?.effect === 'function',
		// DSH 0.3 的 agent 预设（cordis:group）把 compaction 隔在会话作用域里，根 ctx.get 看不到；
		// 有 agentPresets.serviceFor 就能按 agent 取到该组合里的 compaction。
		compaction: Boolean(serviceOf(ctx, 'compaction')) || typeof agentPresets?.serviceFor === 'function',
		tokenMeter: Boolean(serviceOf(ctx, 'tokenMeter')),
	}
	const version = hostVersionOf(ctx, env)
	const warnings = []
	if (!capabilities.tools) warnings.push('宿主没有可用的 tools 服务：跳过智能体工具注册，数据层、界面与调度仍可用')
	if (!capabilities.agents) warnings.push('宿主没有可用的 agents 服务：无法自动定位主会话，小纸条会先排队等待主会话创建')
	if (!capabilities.sessionQuery) warnings.push('宿主没有 sessionQuery：rofm 不能读取当前会话日志，只能从已有备份恢复')
	if (!capabilities.events) warnings.push('宿主没有事件总线（ctx.on）：跳过钩子安装，红线钩子与自动压缩暂不可用')
	if (!capabilities.reflect) warnings.push('宿主没有 reflect.provide：跳过 Typert Remote 挂载，回环桥与独立预览仍可用')
	return { version, capabilities, warnings }
}

/**
 * 冷启动时可选服务可能比插件 apply 晚一点才注册（实测 sessionQuery / tokenMeter 会这样）。
 * 在服务就绪后重新探测一次，就地更新最初那份 hostCompat 快照，避免界面与审计误报缺能力。
 * @param {any} ctx 宿主上下文
 * @param {{version?: string, capabilities?: Record<string, boolean>, warnings?: string[]}} hostCompat
 * @param {{ env?: Record<string, string | undefined>, audit?: any, logger?: any }} [options]
 * @returns {boolean} 快照有没有变化
 */
export function refreshHostCompat(ctx, hostCompat, { env = process.env, audit, logger } = {}) {
	if (!hostCompat || typeof hostCompat.capabilities !== 'object' || hostCompat.capabilities === null) return false
	const fresh = probeHost(ctx, env)
	let changed = false
	for (const key of Object.keys(fresh.capabilities)) {
		if (hostCompat.capabilities[key] !== fresh.capabilities[key]) changed = true
		hostCompat.capabilities[key] = fresh.capabilities[key]
	}
	if (hostCompat.version !== fresh.version) {
		hostCompat.version = fresh.version
		changed = true
	}
	if (!Array.isArray(hostCompat.warnings)) hostCompat.warnings = []
	if (hostCompat.warnings.length !== fresh.warnings.length || hostCompat.warnings.some((w, i) => w !== fresh.warnings[i])) {
		hostCompat.warnings.length = 0
		hostCompat.warnings.push(...fresh.warnings)
		changed = true
	}
	if (changed) {
		logger?.info?.(`宿主能力补测：sessionQuery=${fresh.capabilities.sessionQuery ? '✓' : '✗'} ` +
			`compaction=${fresh.capabilities.compaction ? '✓' : '✗'} tokenMeter=${fresh.capabilities.tokenMeter ? '✓' : '✗'}`)
		audit?.append?.({
			kind: 'host-compat-refreshed',
			capabilities: { ...fresh.capabilities },
			warnings: [...fresh.warnings],
		})
	}
	return changed
}

/**
 * 启动契约自检：远端契约里的方法宿主服务都要有；宿主服务暴露的方法都要在契约里登记；
 * 写方法必须在写方法清单里。
 * @param {Record<string, any>} service 界面宿主服务
 * @returns {string[]} 问题列表；全对时为空数组。
 */
export function checkServiceContract(service) {
	const issues = []
	if (!service || typeof service !== 'object') return ['界面宿主服务不是对象']
	const contractNames = new Set(REMOTE_METHODS.map((m) => m.name))
	for (const method of REMOTE_METHODS) {
		if (typeof service[method.name] !== 'function') issues.push('服务缺少契约方法：' + method.name)
	}
	for (const key of Object.keys(service)) {
		if (typeof service[key] === 'function' && !contractNames.has(key)) {
			issues.push('服务方法未在远端契约注册：' + key)
		}
	}
	for (const name of REMOTE_WRITE_METHODS) {
		if (!REMOTE_METHOD_BY_NAME.has(name)) issues.push('写方法未在远端契约登记：' + name)
	}
	return issues
}

/**
 * 契约自检通过后再挂载 Typert Remote；失败只禁用 Remote 通道，不影响回环桥与预览。
 * @param {any} ctx
 * @param {Record<string, any>} service
 * @param {{error?:Function, warn?:Function, info?:Function}} [logger]
 */
export function mountUiRemote(ctx, service, logger) {
	const serviceIssues = checkServiceContract(service)
	if (serviceIssues.length > 0) {
		logger?.error?.(`远端契约自检失败：${serviceIssues.join('；')}`)
		return { mounted: false, issues: serviceIssues, dispose: undefined, instance: undefined }
	}
	let instance
	try {
		instance = new UiRemoteService(ctx, service)
	} catch (e) {
		const msg = `远端契约自检失败：无法构造远端服务（${String(e?.message ?? e)}）`
		logger?.error?.(msg)
		return { mounted: false, issues: [msg], dispose: undefined, instance: undefined }
	}
	const remoteIssues = remoteContractIssues(instance)
	if (remoteIssues.length > 0) {
		logger?.error?.(`远端契约自检失败：${remoteIssues.join('；')}`)
		return { mounted: false, issues: remoteIssues, dispose: undefined, instance: undefined }
	}
	if (typeof ctx?.reflect?.provide !== 'function') {
		return { mounted: false, issues: ['宿主没有 reflect.provide'], dispose: undefined, instance: undefined, skipped: true }
	}
	try {
		const { instance: mountedInstance, dispose } = installUiRemote(ctx, service)
		return { mounted: true, issues: [], dispose, instance: mountedInstance }
	} catch (e) {
		const msg = `Typert Remote 挂载失败，已跳过（回环桥与独立预览仍可用）：${String(e?.message ?? e)}`
		logger?.warn?.(msg)
		return { mounted: false, issues: [String(e?.message ?? e)], dispose: undefined, instance: undefined }
	}
}
