/**
 * 界面主题：深色（星穹书册，默认）/ 浅色（晨光纸页）。
 *
 * 选择记在当前浏览器的 localStorage 里（键 ru-wo-su-shu:theme），
 * 通过 <html data-theme="dark|light"> 驱动 styles.css 里的两套变量；
 * 只影响《如我所书》自己的界面，不改宿主 DSH 的主题设置。
 * @module
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'ru-wo-su-shu:theme'
export const DEFAULT_THEME: Theme = 'dark'

export function normalizeTheme(value: unknown): Theme {
	return value === 'light' ? 'light' : 'dark'
}

export function readStoredTheme(): Theme {
	try {
		return normalizeTheme(globalThis.localStorage?.getItem(THEME_STORAGE_KEY))
	} catch {
		return DEFAULT_THEME
	}
}

/** 把主题写到 <html>：CSS 变量和 color-scheme 都跟着它走。 */
export function applyTheme(theme: Theme): void {
	if (typeof document === 'undefined') return
	const root = document.documentElement
	root.dataset.theme = theme
	root.style.colorScheme = theme
}

interface ThemeContextValue {
	theme: Theme
	setTheme: (theme: Theme) => void
	toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
	theme: DEFAULT_THEME,
	setTheme: () => {},
	toggleTheme: () => {},
})

export function ThemeProvider(props: { children: ReactNode }) {
	const [theme, setThemeState] = useState<Theme>(() => {
		const initial = readStoredTheme()
		applyTheme(initial)
		return initial
	})

	const setTheme = useCallback((next: Theme) => {
		const normalized = normalizeTheme(next)
		setThemeState(normalized)
		applyTheme(normalized)
		try {
			globalThis.localStorage?.setItem(THEME_STORAGE_KEY, normalized)
		} catch {
			// 隐私模式 / 存储被禁用时照常切换，只是记不住
		}
	}, [])

	const toggleTheme = useCallback(() => {
		setTheme(theme === 'dark' ? 'light' : 'dark')
	}, [theme, setTheme])

	useEffect(() => {
		applyTheme(theme)
	}, [theme])

	// 同一浏览器的其他标签页 / 在线预览页切了主题时跟着同步。
	useEffect(() => {
		const onStorage = (event: StorageEvent) => {
			if (event.key !== THEME_STORAGE_KEY || !event.newValue) return
			const next = normalizeTheme(event.newValue)
			setThemeState(next)
			applyTheme(next)
		}
		window.addEventListener('storage', onStorage)
		return () => window.removeEventListener('storage', onStorage)
	}, [])

	const value = useMemo<ThemeContextValue>(
		() => ({ theme, setTheme, toggleTheme }),
		[theme, setTheme, toggleTheme],
	)

	return <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
	return useContext(ThemeContext)
}