/**
 * 称呼（术语）：按「谁在读」分两个方向，各归各的主人。
 *
 *   - 管理员 → 智能体（terms.agent）：管理员在设置里改；用在本界面、通知、审计与工具说明里。
 *     原文里遗留的「AI」与「智能体」是同一个人，也一起换成 agent。
 *   - 智能体 → 管理员（terms.admin）：归主会话自己写在「我这个人」的 ## 称呼 里，管理员只读。
 *     它只用在主会话读到的文案里（工具说明等），管理员侧界面不替换「管理员」这个词。
 *
 * 这一层只做两件事：
 *   - 记住当前称呼（宿主是唯一来源，这里缓存一份）；
 *   - 提供 term()：把一段话里对「智能体」的称呼换成管理员设定的那个。
 *
 * term() 读的是模块级快照，所以任何地方都能用——包括模块级的常量表
 * 和纯函数（kindLabel 之类），不必把词一路传下去。
 * @module
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Terms, UiService } from './types.ts'

/** 默认称呼。 */
export const DEFAULT_TERMS: Terms = { agent: '智能体', admin: '管理员' }

/** 管理员侧要替换的词：智能体，以及与智能体同义的 AI（只在字母边界上替换）。「管理员」不动。 */
const TERM_RE = /智能体|(?<![A-Za-z])AI(?![A-Za-z])/g

/** 称呼里不能出现的原词本身：否则替换出来的文本还会被再替换一次（AI 与智能体同义，同样禁用）。 */
export function hasSourceWord(text: string): boolean {
	if (text.includes('智能体')) return true
	return /(?<![A-Za-z])AI(?![A-Za-z])/.test(text)
}

/** 当前称呼的模块级快照。 */
let current: Terms = { ...DEFAULT_TERMS }

/**
 * 把一段文本里对「智能体」的称呼换成管理员设定的称呼（一次性替换，不链式）。
 * 管理员侧界面只换这一个方向：「管理员」这个词保持原样（那是管理员自己）。
 */
export function applyTerms(text: string, terms: Terms = current): string {
	if (typeof text !== 'string' || text === '') return text
	const agent = terms.agent || DEFAULT_TERMS.agent
	return text.replace(TERM_RE, (word) => (word === '管理员' ? word : agent))
}

/** 当前称呼下的说法。 */
export function term(text: string): string {
	return applyTerms(text, current)
}

/** 换掉快照（宿主改了称呼之后调用）。 */
export function setCurrentTerms(terms: Partial<Terms> | undefined): Terms {
	current = {
		agent: terms?.agent || DEFAULT_TERMS.agent,
		admin: terms?.admin || DEFAULT_TERMS.admin,
	}
	return current
}

export interface TermsContextValue {
	terms: Terms
	/** 改完称呼后调用：立刻生效，全界面跟着变。 */
	setTerms: (terms: Terms) => void
	/** 从宿主重新读一次。 */
	reload: () => Promise<void>
}

const TermsContext = createContext<TermsContextValue>({
	terms: DEFAULT_TERMS,
	setTerms: () => {},
	reload: async () => {},
})

/** 称呼相关的操作。 */
export function useTermsContext(): TermsContextValue {
	return useContext(TermsContext)
}

/** 当前称呼。 */
export function useTerms(): Terms {
	return useContext(TermsContext).terms
}

export function TermsProvider(props: { service: UiService; children: ReactNode }) {
	const [terms, setTermsState] = useState<Terms>(DEFAULT_TERMS)

	// 快照在渲染期间同步：子组件渲染时拿到的就是新称呼
	setCurrentTerms(terms)

	const reload = useCallback(async () => {
		try {
			const view = await props.service.terms()
			setTermsState({ ...DEFAULT_TERMS, ...view.terms })
		} catch {
			// 读不到就沿用当前称呼，不影响界面
		}
	}, [props.service])

	useEffect(() => {
		void reload()
	}, [reload])

	const value = useMemo<TermsContextValue>(
		() => ({
			terms,
			setTerms: (next: Terms) => setTermsState({ ...DEFAULT_TERMS, ...next }),
			reload,
		}),
		[terms, reload],
	)

	return <TermsContext.Provider value={value}>{props.children}</TermsContext.Provider>
}
