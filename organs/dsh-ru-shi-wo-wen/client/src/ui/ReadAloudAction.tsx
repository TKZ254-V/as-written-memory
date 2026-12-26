/**
 * 0.3+ 助手消息操作栏的「朗读这条回复」按钮。
 *
 * 槽位 conversation.chat.assistant-actions 在 0.2.2-rc.5 不存在，
 * 注册会自动跳过（ctx.slots.inject 等不到槽位就什么也不做），不影响 dock。
 */
import { useCallback, useSyncExternalStore } from 'react'
import { findAssistantText } from '../session.js'

function SpeakerGlyph({ stop }) {
	return stop ? (
		<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.8" y="3.8" width="8.4" height="8.4" rx="1.4" /></svg>
	) : (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M2.2 6.2h2.3L7.4 3.6v8.8L4.5 9.8H2.2z" />
			<path d="M9.6 6.1a2.9 2.9 0 0 1 0 3.8M11.4 4.5a5.3 5.3 0 0 1 0 7" />
		</svg>
	)
}

export function ReadAloudAction(props: any) {
	const { sessionId, messageId, useConversation, runtime } = props
	const state: any = useSyncExternalStore(runtime.subscribe, runtime.getState)
	const useConv: any = typeof useConversation === 'function' ? useConversation : (selector: any) => selector(null)
	const selectText = useCallback((snapshot: any) => findAssistantText(snapshot, messageId), [messageId])
	const text = useConv(selectText)
	const speakingThis = state.tts.phase === 'speaking' && !state.tts.sampling && state.tts.messageId === messageId
	const onClick = useCallback(() => {
		if (!text) return
		if (!runtime.getState().settings.speakEnabled && !speakingThis) {
			// 自动朗读关闭时，逐条朗读仍然是一次显式操作，直接读。
		}
		runtime.toggleSpeakMessage({ messageId, text })
	}, [runtime, messageId, text, speakingThis])
	if (!text) return null
	return (
		<button
			type="button"
			className="ts-action-btn"
			data-speaking={speakingThis ? 'true' : undefined}
			data-action-ongoing={speakingThis ? '' : undefined}
			aria-label={speakingThis ? '停止朗读这条回复' : '朗读这条回复'}
			title={speakingThis ? '停止朗读' : '用本地音色朗读这条回复'}
			onClick={onClick}
		>
			<SpeakerGlyph stop={speakingThis} />
		</button>
	)
}