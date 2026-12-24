/**
 * DSH 浏览器端插件：把《如我所书》的界面挂进 DSH Web。
 *
 * 1.2.0 起只注册 DSH 0.3 的全局面板入口（两处共用同一个 id / key）：
 *   - sidebar.panellist：左侧栏全局入口「档案楼」（id=ru-wo-su-shu, order=5）；
 *   - main：同一个 key 的整页主面板，选中入口后在主区显示《如我所书》。
 * 当前主目标是 DSH 0.3.0-rc.4。
 *
 * 旧宿主（没有 sidebar.panellist / main 的 0.2.1）降级：
 *   新槽位迟迟没有声明时，才临时挂回 0.2.1 的旧入口（会话头部按钮 +
 *   右侧栏标签页）与 ru-wo-su-shu:open 事件；只要两个新槽位都声明了，
 *   立刻 dispose 旧入口与监听。这样 0.3.0-rc.4 上最终只剩新入口，
 *   旧入口也不是用 CSS 藏起来的。
 *
 * 取数有三条路，按可靠程度依次降级：
 *   1. Typert Remote（首选）：DSH 官方的浏览器↔宿主通道，走 WebSocket，
 *      不经过本机回环桥，也不需要令牌；
 *   2. 本机回环桥：宿主起的 127.0.0.1 JSON 端点，地址来自页面查询串
 *      ?bridge=<url>&token=<token> 或界面里的「连接」输入框；
 *   3. 示例数据：前两条都连不上时用，界面上明确标出「示例数据」，
 *      不冒充真实档案楼。
 *
 * 通道 1 需要宿主提供 remote 服务（由 @deepseek-ai/dsh-api-gateway 客户端包安装）。
 * 没有它就自动走通道 2，插件本身不会加载失败。
 * @module
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { App } from './App.tsx'
import { Cover } from './Cover.tsx'
import { createMockService } from './mock/service.ts'
import { createHttpService } from './service.ts'
import { buildRemoteContribution, createRemoteService } from './remote-service.ts'
import { TermsProvider } from './terms.tsx'
import { ThemeProvider } from './theme.tsx'
import { BrandingProvider, readStoredBranding } from './branding.tsx'
import { createRestDock } from './ui/rest-dock.tsx'
import type { RemoteHost, RemoteNamespace } from './remote-service.ts'
import { REMOTE_NAMESPACE } from '../../lib/remote-contract.js'
import type { UiService } from './types.ts'
import css from './styles.css'

/** 插件行 id 与槽位 key。 */
export const PLUGIN_ID = 'ru-wo-su-shu'
const SLOT_KEY = 'ru-wo-su-shu'
const NS = 'ruWoSuShu'
const STORAGE_KEY = 'ru-wo-su-shu:bridge'

/**
 * 0.2.1 降级入口的等待时长：新宿主（0.3.0-rc.4）的 sidebar.panellist / main 在
 * 首屏渲染前就会声明，这段时间内只要两者就绪就完全不挂旧入口；旧宿主等不到
 * 声明，才在之后挂上旧入口。可在测试里读到这个常量。
 */
export const LEGACY_FALLBACK_DELAY_MS = 600

interface BridgeConfig {
	url: string
	token: string
}

/** 本地存储可能在受限 iframe / 禁用存储的 webview 里抛错：读写都吞掉异常，回退到「没有存过」。 */
function storeGet(key: string): string | null {
	try {
		return globalThis.localStorage?.getItem(key) ?? null
	} catch {
		return null
	}
}

function storeSet(key: string, value: string): void {
	try {
		globalThis.localStorage?.setItem(key, value)
	} catch {
		// 存不了就只在本次会话里生效
	}
}

function readBridge(): BridgeConfig {
	const params = new URLSearchParams(globalThis.location?.search ?? '')
	const fromQuery = params.get('bridge')
	const fromStore = storeGet(STORAGE_KEY)
	const url = fromQuery ?? fromStore ?? ''
	let token = params.get('token') ?? ''
	if (!token && url) {
		try {
			token = new URL(url).searchParams.get('token') ?? ''
		} catch {
			token = ''
		}
	}
	return { url, token }
}

function writeBridge(config: BridgeConfig): void {
	if (!config.url) return
	storeSet(STORAGE_KEY, config.url)
}

/** 远端通道的挂载结果。 */
interface RemoteLink {
	/** 挂上之后的界面服务；没挂上就是 null。 */
	service: UiService | null
	/** 没挂上的原因。 */
	error: string | null
	/** 挂载结束（成功或失败）后兑现。 */
	ready: Promise<void>
}

/**
 * 挂一份 Typert 贡献，挂上之后界面就能直接调宿主。
 *
 * 挂载跟着 remote 服务的生命周期走：remote 没了，贡献自动注销；
 * remote 重新出现时再挂一次。
 */
function createRemoteLink(ctx: ClientContext): RemoteLink {
	const link: RemoteLink = { service: null, error: null, ready: Promise.resolve() }
	let settle = (): void => {}
	link.ready = new Promise<void>((resolve) => {
		settle = resolve
	})
	type InjectFn = (deps: string[], cb: (scope: Record<string, any>) => void) => unknown
	const injectFn = (ctx as unknown as { inject?: InjectFn }).inject
	const attach = async (host: RemoteHost | undefined): Promise<void> => {
		if (!host) {
			link.error = '宿主未提供 Typert Remote 通道'
			settle()
			return
		}
		try {
			const unmount = await host.$mount(buildRemoteContribution())
			// 兼容修复：Cordis 4.2 里 remote.<命名空间> 是独立服务，必须 inject 后才能读；
			// 直接在 host 上读 host[REMOTE_NAMESPACE] 会抛 cannot get property "remote.ruWoSuShu" without inject。
			if (typeof injectFn === 'function') {
				injectFn.call(ctx, ['remote', 'remote.' + REMOTE_NAMESPACE], (nsScope) => {
					try {
						const namespace = (nsScope.remote as Record<string, RemoteNamespace>)[REMOTE_NAMESPACE]
						if (!namespace) throw new Error('远端命名空间没有挂上')
						link.service = createRemoteService(namespace)
						nsScope.effect(() => unmount, 'ru-wo-su-shu: 远端贡献')
					} catch (error) {
						link.error = error instanceof Error ? error.message : String(error)
					} finally {
						settle()
					}
				})
			} else {
				link.error = '宿主未提供 ctx.inject，无法挂载 Typert Remote'
				settle()
			}
		} catch (error) {
			link.error = error instanceof Error ? error.message : String(error)
			settle()
		}
	}
	if (typeof injectFn === 'function') {
		injectFn.call(ctx, ['remote'], (scope) => {
			void attach((scope as { remote?: RemoteHost }).remote)
		})
	} else {
		void attach((ctx as unknown as { remote?: RemoteHost }).remote)
	}
	return link
}

/** 面板主体：优先 Typert Remote，其次回环桥，最后示例数据。 */
export function createPanel(ctx: ClientContext, link: RemoteLink): () => unknown {
	return function RuWoSuShuPanel() {
		const [bridge, setBridge] = useState<BridgeConfig>(() => readBridge())
		const [input, setInput] = useState(bridge.url)
		const [remoteService, setRemoteService] = useState<UiService | null>(link.service)
		const [connected, setConnected] = useState(false)
		// 点进侧栏入口先看到书册封面；「翻开档案」才进入内页，「返回封面」随时能回去。
		const [coverOpen, setCoverOpen] = useState(true)

		// 远端挂载是异步的：等它一下；它一直不来也不能干等，回环桥顶上。
		useEffect(() => {
			let alive = true
			const timer = setTimeout(() => {
				if (alive) setRemoteService(link.service)
			}, 1500)
			void link.ready.then(() => {
				clearTimeout(timer)
				if (alive) setRemoteService(link.service)
			})
			return () => {
				alive = false
				clearTimeout(timer)
			}
		}, [link])

		const service = useMemo<UiService>(() => {
			if (remoteService) return remoteService
			if (bridge.url) {
				return createHttpService({ mode: 'live', api: bridge.url.replace(/\/$/, '') + '/api', token: bridge.token })
			}
			return createMockService()
		}, [remoteService, bridge])

		// 连通性探测：远端挂上后打一次总览，桥还在时也探一次。
		useEffect(() => {
			let alive = true
			if (!remoteService && !bridge.url) {
				setConnected(false)
				return
			}
			void service
				.overview()
				.then(() => {
					if (alive) setConnected(true)
				})
				.catch(() => {
					if (alive) setConnected(false)
				})
			return () => {
				alive = false
			}
		}, [service, bridge.url, remoteService])

		const connect = useCallback(() => {
			writeBridge({ url: input.trim(), token: bridge.token })
			setBridge({ url: input.trim(), token: bridge.token })
		}, [input, bridge.token])

		const via = remoteService ? 'Typert Remote' : bridge.url ? '回环桥' : '示例数据'
		const mode = remoteService || bridge.url ? 'live' : 'mock'

		return (
			<div className={'dsh-panel' + (coverOpen ? ' is-covering' : '')}>
				{coverOpen ? null : (
					<div className="dsh-panel-bar">
						{remoteService ? null : (
							<>
								<input
									value={input}
									placeholder="回环桥地址，例如 http://127.0.0.1:5177/"
									onChange={(e) => setInput(e.target.value)}
								/>
								<button className="btn" onClick={connect}>
									连接
								</button>
							</>
						)}
						<span className={'chip ' + (connected ? 'chip-ok' : 'chip-mute')}>
							{connected ? '已连宿主' : remoteService ? '连不上' : '示例数据'}
						</span>
						<span className="chip chip-mute">{via}</span>
						{link.error ? <span className="chip chip-mute" title={link.error}>Remote 不可用</span> : null}
					</div>
				)}
				<ThemeProvider>
					<BrandingProvider>
						<div className="app-under-cover" inert={coverOpen || undefined} aria-hidden={coverOpen || undefined}>
							<TermsProvider service={service}>
								<App service={service} mode={mode} onBackToCover={() => setCoverOpen(true)} />
							</TermsProvider>
						</div>
						{coverOpen ? <Cover embedded mode={mode} onEnter={() => setCoverOpen(false)} /> : null}
					</BrandingProvider>
				</ThemeProvider>
			</div>
		)
	}
}

/**
 * 左侧栏全局入口图标：翻开的书页（书 / 档案楼意象）。
 * 16px 内联 SVG，线条与 DSH 侧栏常规图标一致（1px、圆角、currentColor）；
 * `active` 时颜色切到宿主主题的品牌色，其余时候继承所在行的 currentColor。
 */
export function ArchivePanelIcon({ size = 16, active = false }: { size?: number; active?: boolean }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth={1}
			strokeLinecap="round"
			strokeLinejoin="round"
			color={active ? 'var(--dsw-alias-brand-primary, currentColor)' : 'currentColor'}
			data-active={active ? 'true' : undefined}
			aria-hidden="true"
			focusable="false"
		>
			<path
				vectorEffect="non-scaling-stroke"
				d="M8 4.15C6.6 3.15 4.4 2.8 2.3 3.05V12.7c2.1-.25 4.3.05 5.7 1.05 1.4-1 3.6-1.3 5.7-1.05V3.05C11.6 2.8 9.4 3.15 8 4.15Z"
			/>
			<path vectorEffect="non-scaling-stroke" d="M8 4.15v9.6" />
			<path
				vectorEffect="non-scaling-stroke"
				d="M4.1 5.8h1.8M10.1 5.8h1.8M4.1 8h1.8M10.1 8h1.8"
			/>
		</svg>
	)
}

/** 0.2.1 旧宿主降级用：会话头部的「档案楼」按钮，点一下请右侧栏打开面板。 */
function LegacyHeaderAction() {
	return (
		<button
			className="btn btn-quiet"
			title="打开如我所书"
			onClick={() => {
				globalThis.dispatchEvent(new CustomEvent('ru-wo-su-shu:open'))
			}}
		>
			{readStoredBranding().brandTitle || '如我所书'}
		</button>
	)
}

/**
 * 0.2.1 旧宿主的降级入口：右侧栏标签页 + 会话头部按钮 + ru-wo-su-shu:open 监听。
 * 只在确认新槽位迟迟未声明时由 apply 的定时器调用；两个新槽位都声明后，
 * 调用返回的 disposer 把它们全部撤掉。旧入口不是用 CSS 隐藏的。
 */
function registerLegacyPanel(ctx: ClientContext, Panel: () => unknown): () => void {
	const disposers: (() => void)[] = []
	disposers.push(
		ctx.slots.inject('sidebar.right.pane.tab', () =>
			ctx.slots.register(
				{
					name: 'sidebar.right.pane.tab',
					key: SLOT_KEY,
					locale: NS,
					inject: () => ({}),
				},
				Panel,
			),
		),
	)
	disposers.push(
		ctx.slots.inject('conversation.session.header.actions', () =>
			ctx.slots.register({ name: 'conversation.session.header.actions', id: SLOT_KEY, locale: NS }, LegacyHeaderAction),
		),
	)
	// 会话头部按钮派发 ru-wo-su-shu:open；收到后用 DSH 的右侧栏控制器打开本插件的面板。
	// 点击时才取 sidebarRight（ctx.get 是 Cordis 的可选服务取法）；服务缺失时只记一条日志。
	type SidebarRightService = { openTab?: (kind: string) => unknown }
	const onOpen = (): void => {
		try {
			const sidebar = (ctx as unknown as { get?: (name: string) => SidebarRightService | undefined }).get?.('sidebarRight')
			if (sidebar && typeof sidebar.openTab === 'function') sidebar.openTab(SLOT_KEY)
			else console.warn('ru-wo-su-shu: 宿主没有 sidebarRight.openTab，无法从会话头部打开面板')
		} catch (error) {
			console.error('ru-wo-su-shu: 打开右侧栏失败', error)
		}
	}
	if (typeof globalThis.addEventListener === 'function') {
		globalThis.addEventListener('ru-wo-su-shu:open', onOpen)
		disposers.push(() => {
			globalThis.removeEventListener?.('ru-wo-su-shu:open', onOpen)
		})
	}
	return () => {
		for (const dispose of disposers.splice(0).reverse()) {
			try {
				dispose()
			} catch {
				// 撤下旧入口的一个挂载失败，不能连累其它挂载与新入口
			}
		}
	}
}

/** 把样式注入页面（宿主模块表不负责第三方样式表）。 */
function injectStyles(): void {
	if (typeof document === 'undefined') return
	if (document.getElementById('ru-wo-su-shu-style')) return
	const style = document.createElement('style')
	style.id = 'ru-wo-su-shu-style'
	style.textContent = css
	document.head.append(style)
}

/** 浏览器端插件主体。 */
export function apply(ctx: ClientContext): void {
	injectStyles()
	const link = createRemoteLink(ctx)
	const Panel = createPanel(ctx, link)

	let modernIcon = false
	let modernMain = false
	let legacyTimer: ReturnType<typeof setTimeout> | null = null
	let legacyDispose: (() => void) | null = null
	let legacyStopped = false

	const stopLegacy = (): void => {
		if (legacyTimer !== null) {
			clearTimeout(legacyTimer)
			legacyTimer = null
		}
		const dispose = legacyDispose
		legacyDispose = null
		if (dispose !== null) {
			try {
				dispose()
			} catch {
				// 旧入口没撤干净也不该拖垮新入口；旧入口的 disposer 自己也逐个兜底
			}
		}
	}

	// 两个新槽位都声明了才算 modern 就绪：此时可以放心把旧入口（若有）撤掉。
	const modernSettled = (): void => {
		if (modernIcon && modernMain) stopLegacy()
	}

	// 新入口（0.3.0-rc.4）：侧栏 list 的 id 与 main 的 key 用同一个值，点侧栏即选中主面板。
	// 侧栏显示的是「书侧名字」（设置 → 名字与封面里的 brandTitle，默认「如我所书」），
	// 不是「档案楼」——档案楼只是内页里的一层。保存改名后立刻重新注册，侧栏标签跟着换。
	const sidebarLabel = (): string => {
		try {
			return readStoredBranding().brandTitle || '如我所书'
		} catch {
			return '如我所书'
		}
	}
	const registerSidebarEntry = () => {
		modernIcon = true
		modernSettled()
		return ctx.slots.register(
			{
				name: 'sidebar.panellist',
				id: SLOT_KEY,
				order: 5,
				label: sidebarLabel,
				locale: NS,
			},
			ArchivePanelIcon,
		)
	}
	let disposeSidebarInject: (() => void) | undefined
	const installSidebarEntry = (): void => {
		try {
			disposeSidebarInject?.()
		} catch {
			// 旧注册没撤干净也不该挡住新的；下一次 register 会覆盖同一个 id
		}
		disposeSidebarInject = ctx.slots.inject('sidebar.panellist', registerSidebarEntry)
	}

	ctx.effect(() => {
		installSidebarEntry()
		const onBrandingChanged = (): void => installSidebarEntry()
		globalThis.addEventListener?.('ru-wo-su-shu:branding-changed', onBrandingChanged)
		return () => {
			globalThis.removeEventListener?.('ru-wo-su-shu:branding-changed', onBrandingChanged)
			try {
				disposeSidebarInject?.()
			} catch {
				// 卸载时尽力清理
			}
			disposeSidebarInject = undefined
		}
	}, 'ru-wo-su-shu: 左侧栏全局面板入口')

	ctx.effect(
		() =>
			ctx.slots.inject('main', () => {
				modernMain = true
				modernSettled()
				return ctx.slots.register(
					{
						name: 'main',
						key: SLOT_KEY,
						locale: NS,
						inject: () => ({}),
					},
					Panel,
				)
			}),
		'ru-wo-su-shu: 全局面板主区',
	)

	// 0.2.1 旧宿主降级：给新槽位一个宽限期（0.3 上它们会在首屏前声明）。
	// 只有迟迟等不到声明时才挂旧入口；新槽位一旦就绪，立即 dispose 旧入口。
	ctx.effect(() => {
		if (modernIcon && modernMain) return
		legacyTimer = setTimeout(() => {
			legacyTimer = null
			if (legacyStopped || (modernIcon && modernMain)) return
			legacyDispose = registerLegacyPanel(ctx, Panel)
		}, LEGACY_FALLBACK_DELAY_MS)
		return () => {
			legacyStopped = true
			stopLegacy()
		}
	}, 'ru-wo-su-shu: 旧宿主降级入口')

	// 休息段 dock（原型）：只在宿主提供 0.3 的 conversation 服务时挂上。
	// 挂到 conversation.input.dock（输入框上方的全宽任务条区，和 Todo / Goal / 队列条同一列），
	// 不再放 composer.dock（输入框下方）。
	// 用 ctx.inject 等 conversation 就绪；旧宿主没有这个服务就安静地不挂，不影响面板与旧入口。
	ctx.effect(() => {
		const injectFn = (ctx as unknown as {
			inject?: (deps: string[], callback: (scope: Record<string, any>) => void) => unknown
		}).inject
		if (typeof injectFn !== 'function') return
		let current: (() => void) | null = null
		const install = (conversation: Record<string, any>): void => {
			if (current !== null) {
				try {
					current()
				} catch {
					// 旧挂载没撤干净不挡新的
				}
				current = null
			}
			const RestDock = createRestDock({
				conversation,
				ready: link.ready,
				getService: () => link.service,
			})
			const dispose = ctx.slots.inject('conversation.input.dock', () =>
				ctx.slots.register(
					{
						name: 'conversation.input.dock',
						id: 'ru-wo-su-shu-rest',
						order: 50,
						label: '休息段',
					},
					RestDock,
				),
			)
			current = () => {
				try {
					dispose()
				} catch {
					// 卸载时尽力清理
				}
			}
		}
		try {
			injectFn.call(ctx, ['conversation'], (scope) => {
				const conversation = scope?.conversation as Record<string, any> | undefined
				if (!conversation || typeof conversation.blocks?.set !== 'function') return
				install(conversation)
				const scopeEffect = (scope as { effect?: (fn: () => () => void, label?: string) => unknown }).effect
				const cleanup = (): void => {
					const dispose = current
					current = null
					dispose?.()
				}
				if (typeof scopeEffect === 'function') scopeEffect.call(scope, () => cleanup, 'ru-wo-su-shu: 休息段 dock')
			})
		} catch {
			// 宿主没有可用的 conversation 服务：只是没有 dock，不影响其它入口。
		}
		return () => {
			const dispose = current
			current = null
			dispose?.()
		}
	}, 'ru-wo-su-shu: 休息段 dock')
}

export const inject = ['slots', 'locale']

export default { name: PLUGIN_ID, apply, inject }
