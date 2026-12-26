/**
 * 《如我所书》中枢对浏览器侧的 Typert Remote 暴露面（命名空间 `shengWuZhong`）。
 *
 * 中枢本身就是基座向外露出的神经，不是另装的插件：
 *   - 宿主侧：ctx.reflect.provide('shengWuZhong', instance) 后，器官插件可用
 *     ctx.get('shengWuZhong') 登记槽位、读 restState / mainDesk、on / off 听事件；
 *   - 浏览器侧：remote.shengWuZhong 只暴露三个无参只读方法：
 *     meta() / hubStatus() / restState()。
 *
 * 与《如我所书》原 remote 命名空间 `ruWoSuShu` 并存；原 UI 的 75 个方法不变。
 * 不生成代码、不 import @deepseek-ai/*；沿用 SRC 模式的发现方式：
 *   1. ctx.reflect.provide(serviceKey, instance)；
 *   2. 实例上 typertRemote 绑定 { service, serviceKey, namespace }；
 *   3. 原型上的远端方法表（协议属性名，version 1）。
 * 约定：无参方法 params: null，签名必须是 `async xxx()`。
 * @module
 */
import {
	HUB_EVENTS,
	HUB_NAMESPACE,
	HUB_PACKAGE,
	HUB_PROTOCOL,
	HUB_SERVICE_KEY,
	HUB_TITLE,
	HUB_VERSION,
	SLOT_IDS,
} from './hub.js'

export const REMOTE_PACKAGE = HUB_PACKAGE
export const REMOTE_SERVICE_KEY = HUB_SERVICE_KEY
export const REMOTE_NAMESPACE = HUB_NAMESPACE
export const REMOTE_TITLE = HUB_TITLE
export const REMOTE_VERSION = HUB_VERSION
export const REMOTE_PROTOCOL = HUB_PROTOCOL
export const REMOTE_METHOD_DESCRIPTOR = '@deepseek-ai/dsh-typert-protocol/remote-methods'

export const REMOTE_METHODS = Object.freeze([
	Object.freeze({ name: 'meta', params: null }),
	Object.freeze({ name: 'hubStatus', params: null }),
	Object.freeze({ name: 'restState', params: null }),
])

/** 宿主侧可用的只读 / 登记 / 订阅接口；不暴露 emit / tick / dispose 给器官插件。 */
export const HOST_HUB_METHODS = Object.freeze([
	'registerModule',
	'slots',
	'slot',
	'module',
	'mainDesk',
	'isCurrentMain',
	'state',
	'status',
	'collectWakeContent',
	'on',
	'off',
])

export const HOST_HUB_PROPERTIES = Object.freeze({
	package: HUB_PACKAGE,
	version: HUB_VERSION,
	title: HUB_TITLE,
	serviceKey: HUB_SERVICE_KEY,
	namespace: HUB_NAMESPACE,
	protocol: HUB_PROTOCOL,
	slotIds: SLOT_IDS,
	events: HUB_EVENTS,
})

/** 远端服务实例：每个方法只是把调用转给基座中枢，无参只读。 */
export class HubRemoteService {
	constructor(ctx, bridge) {
		this.ctx = ctx
		this.service = bridge
		this.typertRemote = Object.freeze({ service: this, serviceKey: REMOTE_SERVICE_KEY, namespace: REMOTE_NAMESPACE })
	}

	async meta() {
		return this.service.meta()
	}

	async hubStatus() {
		return this.service.hubStatus()
	}

	async restState() {
		return this.service.restState()
	}
}

Object.defineProperty(HubRemoteService.prototype, REMOTE_METHOD_DESCRIPTOR, {
	value: Object.freeze({
		version: 1,
		methods: Object.freeze(
			REMOTE_METHODS.map((method) =>
				Object.freeze({ method: method.name, invocation: Object.freeze({ kind: 'direct' }) }),
			),
		),
	}),
	enumerable: false,
	writable: false,
	configurable: false,
})

/**
 * 把中枢挂到宿主上：同一实例既是浏览器可发现的 remote 服务，也是器官插件
 * ctx.get('shengWuZhong') 拿到的宿主中枢接口。
 *
 * @param {{ reflect?: { provide?: (name: string, value: unknown) => (() => void) | undefined } }} ctx
 * @param {ReturnType<typeof import('./hub.js').createHub>} hub
 */
export function installHubRemote(ctx, hub) {
	const bridge = {
		meta: () => hub.meta(),
		hubStatus: () => hub.status(),
		restState: () => hub.restState(),
	}
	const instance = new HubRemoteService(ctx, bridge)
	for (const [key, value] of Object.entries(HOST_HUB_PROPERTIES)) {
		Object.defineProperty(instance, key, { value, enumerable: true, writable: false, configurable: false })
	}
	for (const key of HOST_HUB_METHODS) {
		if (typeof hub[key] !== 'function') continue
		Object.defineProperty(instance, key, {
			value: hub[key].bind(hub),
			enumerable: true,
			writable: false,
			configurable: false,
		})
	}
	let dispose
	let mounted = false
	if (typeof ctx?.reflect?.provide === 'function') {
		dispose = ctx.reflect.provide(REMOTE_SERVICE_KEY, instance)
		mounted = true
	}
	return { instance, dispose, mounted }
}

/** 检查远端方法表、实例与宿主中枢接口是否完整（给测试用）。 */
export function remoteContractIssues(instance) {
	const issues = []
	const proto = Object.getPrototypeOf(instance)
	const table = Object.getOwnPropertyDescriptor(proto, REMOTE_METHOD_DESCRIPTOR)
	const methods = table?.value?.methods ?? []
	for (const method of REMOTE_METHODS) {
		if (!methods.some((candidate) => candidate.method === method.name)) {
			issues.push('远端方法表缺少 ' + method.name)
		}
		if (typeof instance[method.name] !== 'function') issues.push('实例缺少方法 ' + method.name)
	}
	for (const candidate of methods) {
		if (!REMOTE_METHODS.some((method) => method.name === candidate.method)) {
			issues.push('远端方法表多出 ' + candidate.method)
		}
	}
	for (const method of HOST_HUB_METHODS) {
		if (typeof instance[method] !== 'function') issues.push('宿主中枢接口缺少 ' + method)
	}
	for (const [key, expected] of Object.entries(HOST_HUB_PROPERTIES)) {
		if (instance[key] !== expected) issues.push('宿主中枢属性不一致 ' + key)
	}
	if (instance.emit !== undefined) issues.push('器官插件不应拿到基座的 emit')
	if (instance.tick !== undefined || instance.refresh !== undefined) issues.push('器官插件不应拿到基座的节律推进器')
	const binding = instance.typertRemote
	if (!binding || binding.service !== instance || binding.serviceKey !== REMOTE_SERVICE_KEY || binding.namespace !== REMOTE_NAMESPACE) {
		issues.push('typertRemote 绑定不一致')
	}
	return issues
}