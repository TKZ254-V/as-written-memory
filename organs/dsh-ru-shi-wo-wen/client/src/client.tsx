/**
 * 《如是我闻》—— DSH 客户端语音插件入口（浏览器端）。
 *
 * 只依赖两版共有的公开面：
 *   - ctx.slots.inject / register、conversation.input.dock 与会话标准 props；
 *   - ctx.inject(['remote', 'remote.speech']) 延迟探测本地语音识别 remote（可选，缺失不阻塞）；
 *   - 0.3+ 的 conversation.chat.assistant-actions 槽位（可选，0.2.2 上自然跳过）。
 * 不 import 任何 @deepseek-ai/* 运行时包；兼容 DSH 0.2.2-rc.5 及以上。
 */
import css from './styles.css'
import { createRuntime } from './runtime.js'
import { COMPANION_NAMESPACE, HUB_NAMESPACE } from './companion.js'
import { ORGAN_NAMESPACE } from './organ.js'
import { Dock } from './ui/Dock.tsx'
import { ReadAloudAction } from './ui/ReadAloudAction.tsx'

const PLUGIN_ID = 'ru-shi-wo-wen'
const DOCK_SLOT = 'conversation.input.dock'
const ACTIONS_SLOT = 'conversation.chat.assistant-actions'

let styleEl = null
function injectStyles() {
	if (styleEl || typeof document === 'undefined' || !document.head) return
	const el = document.createElement('style')
	el.setAttribute('data-ru-shi-wo-wen', '')
	el.textContent = css
	document.head.appendChild(el)
	styleEl = el
}

export const inject = ['slots']

/**
 * @param {any} ctx DSH 客户端 Cordis 上下文
 */
export function apply(ctx) {
	injectStyles()
	const runtime = createRuntime()
	const disposeVoiceWatch = runtime.startVoiceWatch()
	ctx.effect?.(() => () => {
		try { disposeVoiceWatch?.() } catch { /* ignore */ }
		void runtime.dispose()
	})

	// 可选：本地语音识别 remote。0.2.2-rc.5 与 0.3.x 都提供 remote.speech（启用「语音输入」Bundle 时存在）。
	try {
		ctx.inject(['remote', 'remote.speech'], (scope) => {
			runtime.attachSpeech(scope.remote, scope.remote.speech)
			scope.effect?.(() => () => { void runtime.detachSpeech() })
		})
	} catch (error) {
		console.warn('[ru-shi-wo-wen] speech remote unavailable; continue without local STT', error)
	}

	// 可选：《如我所书》中枢的 remote 命名空间（remote.shengWuZhong，1.3.0 起优先）——只读它的 restState；
	// 没装《如我所书》0.8.0+ 时 inject 不触发，下面仍会回退去读旧接口 remote.ruWoSuShu.restState()。
	try {
		ctx.inject?.(['remote', `remote.${HUB_NAMESPACE}`], (scope) => {
			const namespace = scope?.remote?.[HUB_NAMESPACE]
			if (!namespace || typeof namespace.restState !== 'function') return
			runtime.attachCompanion(namespace, HUB_NAMESPACE)
			scope.effect?.(() => () => { runtime.detachCompanion(namespace) })
		})
	} catch (error) {
		console.debug('[ru-shi-wo-wen] hub restState unavailable; will fall back to companion namespace', error)
	}

	// 回退：《如我所书》的 remote 命名空间（remote.ruWoSuShu）。中枢已接上时 runtime 会忽略它（中枢优先）。
	try {
		ctx.inject?.(['remote', `remote.${COMPANION_NAMESPACE}`], (scope) => {
			const namespace = scope?.remote?.[COMPANION_NAMESPACE]
			if (!namespace || typeof namespace.restState !== 'function') return
			runtime.attachCompanion(namespace, COMPANION_NAMESPACE)
			scope.effect?.(() => () => { runtime.detachCompanion(namespace) })
		})
	} catch (error) {
		console.debug('[ru-shi-wo-wen] companion restState unavailable; continue without companion status', error)
	}

	// 可选：器官自己的宿主状态 remote（日终落盘计数）。旧宿主没有该命名空间时安静降级。
	try {
		ctx.inject?.(['remote', `remote.${ORGAN_NAMESPACE}`], (scope) => {
			const namespace = scope?.remote?.[ORGAN_NAMESPACE]
			if (!namespace || typeof namespace.organStatus !== 'function') return
			runtime.attachOrgan(namespace)
			scope.effect?.(() => () => { runtime.detachOrgan(namespace) })
		})
	} catch (error) {
		console.debug('[ru-shi-wo-wen] organ status unavailable; continue without host ledger UI', error)
	}

	// 可选：宿主 conversation 服务（0.3+）。只读它的 blocks 软锁，用来和《如我所书》等插件的
	// 休息段任务条协作：会话被软锁时，听到的话只放进输入框、不自动发送。0.2.2 没有该服务时安静跳过。
	try {
		ctx.inject?.(['conversation'], (scope) => {
			const conversation = scope?.conversation
			if (!conversation || typeof conversation.blocks?.storeFor !== 'function') return
			runtime.attachConversation(conversation)
			scope.effect?.(() => () => { runtime.detachConversation(conversation) })
		})
	} catch (error) {
		console.debug('[ru-shi-wo-wen] conversation blocks unavailable; continue without block awareness', error)
	}

	// 输入框上方任务条（0.2.2-rc.5 与 0.3.x 都有）。
	try {
		ctx.slots.inject(DOCK_SLOT, () => ctx.slots.register({
			name: DOCK_SLOT,
			id: 'ru-shi-wo-wen-dock',
			order: 60,
			inject: () => ({ runtime }),
		}, Dock))
	} catch (error) {
		console.error('[ru-shi-wo-wen] failed to register dock slot', error)
	}

	// 可选：0.3+ 助手消息操作栏的逐条朗读按钮；0.2.2 没有该槽位，inject 不会触发。
	try {
		ctx.slots.inject(ACTIONS_SLOT, () => ctx.slots.register({
			name: ACTIONS_SLOT,
			id: 'ru-shi-wo-wen-read',
			order: 30,
			inject: () => ({ runtime }),
		}, ReadAloudAction))
	} catch (error) {
		// 槽位不存在属于预期情况（0.2.2），只用 debug 级别记录
		if (typeof console.debug === 'function') console.debug('[ru-shi-wo-wen] assistant-actions slot unavailable', error)
	}
}

export default { name: PLUGIN_ID, apply, inject }