/**
 * 休息段 dock（原型）：挂在 DSH 的 `conversation.input.dock` 槽位——输入框上方、
 * 和 Todo / Goal / 队列条同一列的「任务条」区域，比输入框下方更醒目。
 *
 * 主桌在醒睡接力的休息段时：
 *   - 用 `conversation.blocks.set(sessionId, { reason })` 让输入框暂时不接消息；
 *   - 在输入框上方给两个选择：`现在叫醒它`（只解除这一休息段的输入锁，管理员照常发消息）
 *     或 `留句话到醒来`（写宿主 运行/休息时留言.json，不叫醒）；
 *   - 已经留下的短话列在这里，可以撤回还没被带到醒来页的。
 *
 * 这只是客户端软限制：别的客户端 / API 仍可能直接发消息叫醒它。
 * 槽位里只渲染这一小条；不替换输入框、不改 DSH 本体。
 * @module
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { RestLetter, RestState } from '../types.ts'
import { readRestPreview, REST_PREVIEW_EVENT } from '../rest-preview.ts'

interface RestDockService {
	restState(): Promise<RestState>
	leaveRestLetter(params: { text: string; preview?: boolean }): Promise<RestState>
	deleteRestLetter(params: { id: string }): Promise<RestState>
}

export interface RestDockConversation {
	blocks: {
		set(sessionId: string, block: { reason: string } | undefined): void
		storeFor(sessionId: string): { getSnapshot(): { reason: string } | undefined }
	}
}

export interface RestDockRuntime {
	/** 远端挂载完成 / 失败后兑现；用来在就绪时立刻拉一次。 */
	ready: Promise<void>
	getService: () => RestDockService | null
	conversation: RestDockConversation
}

export interface RestDockProps {
	/** 当前 composer 的会话（dock 是 session scope，正常一定有）。 */
	sessionId?: string
	/** DSH 的 session 选择 hook（标准 props）；用来判断回话是否还在跑。 */
	useSession?: (selector: (session: any) => unknown) => unknown
	/** DSH 的输入框选择 hook（标准 props）；有草稿时先不自动收回去。 */
	useInput?: (selector: (input: any) => unknown) => unknown
}

/** 临时醒着后，回完消息 / 没有新消息时，过多久自动回到休息。 */
export const AUTO_SLEEP_MS = 20000

export interface RestDockOptions {
	/** 测试用：覆盖自动回去的等待时间（默认真实值 AUTO_SLEEP_MS）。 */
	autoSleepMs?: number
}

const POLL_MS = 15000
const MAX_LISTED = 5

function readSession(key: string): string {
	try {
		return globalThis.sessionStorage?.getItem(key) ?? ''
	} catch {
		return ''
	}
}

function writeSession(key: string, value: string): void {
	try {
		globalThis.sessionStorage?.setItem(key, value)
	} catch {
		// 存不了就只在本次页面里记住
	}
}

function removeSession(key: string): void {
	try {
		globalThis.sessionStorage?.removeItem(key)
	} catch {
		// 忽略
	}
}

function errorText(error: unknown): string {
	return error instanceof Error ? error.message : String(error)
}

function restKeyOf(state: RestState | null): string {
	if (!state?.resting || !state.since) return ''
	return `${state.since.date}|${state.since.time}`
}

function wakeStorageKey(sessionId: string | undefined): string {
	return sessionId ? `ru-wo-su-shu:rest-wake-now:${sessionId}` : ''
}

function blockReason(state: RestState | null): string {
	if (!state?.resting) return ''
	const window = state.window ? `（${state.window}）` : ''
	return `它在休息${window}。点「现在叫醒它」再发消息，或留句话到醒来。`
}

/**
 * 生成一个绑定在 apply 闭包上的 dock 组件。
 * 只有会话是当前明确主桌、且接力处于休息段时才渲染内容；其余时候返回 null。
 */
export function createRestDock(runtime: RestDockRuntime, options: RestDockOptions = {}): (props: RestDockProps) => ReactElement | null {
	const conversation = runtime.conversation
	const autoSleepMs = Math.max(1000, Number(options.autoSleepMs) || AUTO_SLEEP_MS)
	const autoSleepSec = Math.max(1, Math.round(autoSleepMs / 1000))
	return function RestDock({ sessionId, useSession, useInput }: RestDockProps): ReactElement | null {
		const [hostState, setHostState] = useState<RestState | null>(null)
		const [previewFlag, setPreviewFlag] = useState<boolean>(() => readRestPreview())
		const [formOpen, setFormOpen] = useState(false)
		const [draft, setDraft] = useState('')
		const [busy, setBusy] = useState<string | null>(null)
		const [error, setError] = useState<string | null>(null)
		const [notice, setNotice] = useState<string | null>(null)
		const [unlockedKey, setUnlockedKey] = useState<string>(() => readSession(wakeStorageKey(sessionId)))
		const [nonce, setNonce] = useState(0)
		const aliveRef = useRef(true)
		// 标准 props 是 DSH 的 scroll/订阅 hook；测试页可以传假 hook。读取必须放在任何 early return 之前。
		const running = typeof useSession === 'function' ? Boolean(useSession((s: any) => Boolean(s?.running))) : false
		const composerDraft = typeof useInput === 'function' ? String(useInput((s: any) => s?.draft ?? '') ?? '') : ''
		/** 解锁之后有没有真的跑过一轮回复（用来区分「回完了」和「没等到消息」）。 */
		const ranWhileUnlocked = useRef(false)

		const service = runtime.getService()
		const storageKey = wakeStorageKey(sessionId)

		// 会话切换：重新读这个会话的「这次先叫醒它」记录，收起半截表单。
		useEffect(() => {
			setUnlockedKey(readSession(wakeStorageKey(sessionId)))
			setFormOpen(false)
			setDraft('')
			setError(null)
			setNotice(null)
		}, [sessionId])

		// 轮询休息状态：15 秒一次 + 页面重新可见 / 窗口回焦时马上刷一次。
		useEffect(() => {
			aliveRef.current = true
			let timer: ReturnType<typeof setTimeout> | null = null
			let stopped = false
			const refresh = async (): Promise<void> => {
				const svc = runtime.getService()
				if (!svc) {
					if (aliveRef.current) setHostState(null)
					return
				}
				try {
					const next = await svc.restState()
					if (!aliveRef.current || stopped) return
					setHostState(next)
					setPreviewFlag(readRestPreview())
				} catch {
					// 连不上或宿主刚重载时保留上次状态，下一轮再看；不把错误糊到输入框上。
				}
			}
			const arm = (): void => {
				if (stopped) return
				timer = setTimeout(() => {
					void refresh().finally(() => {
						if (!stopped) arm()
					})
				}, POLL_MS)
			}
			void refresh().finally(() => arm())
			void runtime.ready.then(() => {
				if (!stopped) void refresh()
			})
			const onVisible = (): void => {
				if (document.visibilityState === 'visible') void refresh()
			}
			const onFocus = (): void => {
				void refresh()
			}
			const onPreview = (): void => {
				setPreviewFlag(readRestPreview())
				void refresh()
			}
			document.addEventListener('visibilitychange', onVisible)
			globalThis.addEventListener?.('focus', onFocus)
			globalThis.addEventListener?.(REST_PREVIEW_EVENT, onPreview)
			return () => {
				stopped = true
				aliveRef.current = false
				if (timer !== null) clearTimeout(timer)
				document.removeEventListener('visibilitychange', onVisible)
				globalThis.removeEventListener?.('focus', onFocus)
				globalThis.removeEventListener?.(REST_PREVIEW_EVENT, onPreview)
			}
			// nonce 只用于操作失败 / 成功后立刻重拉一次
		}, [sessionId, nonce])

		// 预览：真实不在休息段时，把当前会话临时当作在 23:30–08:00 的休息段里。
		// 只影响本页的 block / dock，不改宿主状态，也不影响 hooks 的休息段判断。
		const previewOnly = previewFlag && Boolean(sessionId) && hostState !== null && !hostState.resting
		const state = useMemo<RestState | null>(() => {
			if (!hostState) return null
			if (!previewOnly || !sessionId) return hostState
			return {
				...hostState,
				resting: true,
				mainSessionId: sessionId,
				since: { date: 'preview', time: '23:30' },
				until: { date: 'preview', time: '08:00' },
				window: '23:30–08:00',
			}
		}, [hostState, previewOnly, sessionId])

		const rest = state?.resting === true && state.mainSessionId === sessionId
		const restKey = rest ? restKeyOf(state) : ''
		const unlocked = restKey !== '' && unlockedKey === restKey
		const reason = useMemo(() => {
			const base = blockReason(state)
			return previewOnly && base ? `预览：${base}` : base
		}, [state, previewOnly])
		const letters = state?.letters ?? []
		// 记录临时醒着期间是不是已经在回话（running）；退出临时醒着时清零。
		useEffect(() => {
			if (!unlocked) {
				ranWhileUnlocked.current = false
				return
			}
			if (running) ranWhileUnlocked.current = true
		}, [unlocked, running])

		// 给当前会话的输入框加 / 撤软锁。只在「当前主桌 + 在休息段 + 还没选择现在叫醒」时加。
		useEffect(() => {
			if (!sessionId) return
			if (!rest || !reason || unlocked) return
			const blocks = conversation.blocks
			blocks.set(sessionId, { reason })
			return () => {
				const current = blocks.storeFor(sessionId)?.getSnapshot()
				if (current === undefined || current.reason === reason) blocks.set(sessionId, undefined)
			}
		}, [sessionId, rest, reason, unlocked, conversation])

		// 休息结束 / 换桌后收起表单；新休息段重置上一次的「现在叫醒」记忆。
		useEffect(() => {
			if (!rest) {
				// 休息段结束（或预览关掉）就清掉「这次先叫醒」的记录；下一段休息重新默认静音。
				if (unlockedKey) {
					removeSession(storageKey)
					setUnlockedKey('')
				}
				setFormOpen(false)
				setDraft('')
				return
			}
			if (unlockedKey && restKey && unlockedKey !== restKey) {
				removeSession(storageKey)
				setUnlockedKey('')
			}
		}, [rest, restKey, unlockedKey, storageKey])

		// 临时醒着不是一直醒着：回完消息（且输入框里没有新草稿）后等一小会儿自动回到休息；
		// 点下去还没发消息时也一样，等不到就自动收回去。正在跑 / 有草稿 / 在写留话时不倒计时。
		useEffect(() => {
			if (!rest || !unlocked) return
			if (running || composerDraft.trim() !== '' || formOpen) return
			const timer = setTimeout(() => {
				removeSession(storageKey)
				setUnlockedKey('')
				setError(null)
				setNotice(
					ranWhileUnlocked.current
						? '回完了，已自动回到休息。想再说，可以再点「现在叫醒它」。'
						: '没有收到消息，已自动回到休息。',
				)
			}, autoSleepMs)
			return () => clearTimeout(timer)
		}, [rest, unlocked, running, composerDraft, formOpen, autoSleepMs, storageKey])

		useEffect(() => {
			if (notice === null) return
			const timer = setTimeout(() => setNotice(null), 5000)
			return () => clearTimeout(timer)
		}, [notice])

		const wakeNow = useCallback((): void => {
			if (!restKey) return
			writeSession(storageKey, restKey)
			setUnlockedKey(restKey)
			setError(null)
			setNotice(`已临时叫醒；发消息后，回完约 ${autoSleepSec} 秒自动回休息。`)
			setNonce((n) => n + 1)
		}, [restKey, storageKey, autoSleepSec])

		const submitLetter = useCallback(async (): Promise<void> => {
			const text = draft.trim()
			if (text === '' || busy !== null) return
			const svc = runtime.getService()
			if (!svc) {
				setError('还没连上宿主，这句话没留下。')
				return
			}
			setBusy('leave')
			setError(null)
			try {
				// 预览里宿主其实不在休息段：带上 preview，让这句话真的存进「留给醒来」，
				// 下一次醒来页会提到；真正在休息段时不需要这个标记。
				const next = await svc.leaveRestLetter({ text, ...(previewOnly ? { preview: true } : {}) })
				if (!aliveRef.current) return
				setHostState(next)
				setDraft('')
				setFormOpen(false)
				setNotice('留好了；它醒来时会看到有几条、几点留的，原话在这里。')
			} catch (e) {
				if (!aliveRef.current) return
				setError(errorText(e))
				// 可能刚好到点醒了；拉一次最新状态，免得停在一个已经不存在的休息段上。
				setNonce((n) => n + 1)
			} finally {
				if (aliveRef.current) setBusy(null)
			}
		}, [draft, busy, runtime, previewOnly])

		const retractLetter = useCallback(
			async (letter: RestLetter): Promise<void> => {
				if (busy !== null) return
				const svc = runtime.getService()
				if (!svc) return
				setBusy(`delete:${letter.id}`)
				setError(null)
				try {
					const next = await svc.deleteRestLetter({ id: letter.id })
					if (!aliveRef.current) return
					setHostState(next)
					setNotice('撤回了，还没到它醒来。')
				} catch (e) {
					if (!aliveRef.current) return
					setError(errorText(e))
					setNonce((n) => n + 1)
				} finally {
					if (aliveRef.current) setBusy(null)
				}
			},
			[busy, runtime],
		)

		if (!sessionId || !rest) return null

		const maxChars = state?.limits?.maxChars ?? 500
		const draftChars = Array.from(draft).length
		const shown = letters.slice(-MAX_LISTED)
		const hidden = letters.length - shown.length

		return (
			<div
				className={'rws-rest-dock' + (unlocked ? ' is-awake' : '')}
				role="region"
				aria-label={unlocked ? '临时醒着' : '休息段'}
				data-rws-rest-dock
				data-rws-rest-state={unlocked ? 'temporary-awake' : 'resting'}
			>
				<div className="rws-rest-row">
					<span className="rws-rest-status">
						<span className="rws-rest-dot" aria-hidden="true" />
						<span className="rws-rest-title">{unlocked ? '临时醒着' : '它在休息'}</span>
						{previewOnly ? <span className="rws-rest-preview-chip">预览</span> : null}
						{state?.window ? (
							<span className="rws-rest-window">{unlocked ? `休息段 ${state.window}` : state.window}</span>
						) : null}
					</span>
					{unlocked ? (
						<>
							<span className="rws-rest-unlocked">
								临时醒着 · 发消息后，回完约 {autoSleepSec} 秒自动回去睡
							</span>
						</>
					) : (
						<>
							<span className="rws-rest-hint">消息先不进来。现在叫醒它，或留句话到醒来。</span>
							<button type="button" className="rws-rest-btn rws-rest-btn-wake" onClick={wakeNow}>
								现在叫醒它
							</button>
						</>
					)}
					<button
						type="button"
						className="rws-rest-btn rws-rest-btn-leave"
						aria-expanded={formOpen}
						onClick={() => {
							setFormOpen((open) => !open)
							setError(null)
						}}
					>
						{formOpen ? '收起留言' : '留句话到醒来'}
					</button>
				</div>

				{formOpen ? (
					<div className="rws-rest-form">
						<textarea
							className="rws-rest-textarea"
							value={draft}
							rows={2}
							maxLength={maxChars}
							placeholder="想对它说的话（不会叫醒它；它醒来时才知道有几条）"
							aria-label="留给醒来的话"
							autoFocus
							onChange={(e) => setDraft(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
									e.preventDefault()
									void submitLetter()
								}
							}}
						/>
						<div className="rws-rest-form-foot">
							<span className="rws-rest-count">
								{draftChars}/{maxChars} · Ctrl/⌘+Enter 送出
							</span>
							<button
								type="button"
								className="rws-rest-btn rws-rest-btn-primary"
								disabled={draft.trim() === '' || busy !== null}
								onClick={() => void submitLetter()}
							>
								{busy === 'leave' ? '正在留…' : '留到醒来'}
							</button>
							<button
								type="button"
								className="rws-rest-btn"
								disabled={busy !== null}
								onClick={() => {
									setFormOpen(false)
									setDraft('')
									setError(null)
								}}
							>
								算了
							</button>
						</div>
					</div>
				) : null}

				{letters.length > 0 ? (
					<div className="rws-rest-letters" aria-label="留给醒来的话">
						<div className="rws-rest-letters-head">
							留给醒来的话 {letters.length} 条
							<span className="rws-rest-letters-sub">它还睡着；醒来时会看到有几条、几点留的。</span>
						</div>
						<ul className="rws-rest-letter-list">
							{shown.map((letter) => (
								<li key={letter.id} className="rws-rest-letter">
									<span className="rws-rest-letter-time">{letter.time || '刚刚'}</span>
									<span className="rws-rest-letter-text">{letter.text}</span>
									<button
										type="button"
										className="rws-rest-linkbtn"
										disabled={busy !== null}
										onClick={() => void retractLetter(letter)}
										title="撤回这条留言"
									>
										{busy === `delete:${letter.id}` ? '撤回中…' : '撤回'}
									</button>
								</li>
							))}
						</ul>
						{hidden > 0 ? <div className="rws-rest-more">还有 {hidden} 条，醒来页里只提总数。</div> : null}
					</div>
				) : null}

				{error ? (
					<div className="rws-rest-error" role="alert">
						{error}
					</div>
				) : null}
				{notice ? (
					<div className="rws-rest-notice" role="status">
						{notice}
					</div>
				) : null}
			</div>
		)
	}
}
