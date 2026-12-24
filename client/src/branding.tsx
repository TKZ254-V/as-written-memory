/**
 * 名字与封面：四处界面文字（左上角印记 / 书侧名字 / 封面标题 / 封面题记）。
 * 记在当前浏览器 localStorage（ru-wo-su-shu:branding），和主题同一套做法。
 * 只影响界面显示，不改插件名、数据目录、工具名或宿主配置。
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export interface Branding {
	brandMark: string
	brandTitle: string
	coverTitle: string
	coverQuote: string
}

export type BrandingKey = keyof Branding

export const BRANDING_STORAGE_KEY = 'ru-wo-su-shu:branding'

export const BRANDING_LIMITS: Record<BrandingKey, number> = {
	brandMark: 4,
	brandTitle: 12,
	coverTitle: 12,
	coverQuote: 80,
}

export const DEFAULT_BRANDING: Branding = {
	brandMark: '书',
	brandTitle: '如我所书',
	coverTitle: '如我所书',
	coverQuote: '把散落的日子、钥匙与回声，\n收进一本可以亲手翻开的书。',
}

export const BRANDING_KEYS: BrandingKey[] = ['brandMark', 'brandTitle', 'coverTitle', 'coverQuote']

const cleanLine = (value: string, limit: number): string =>
	Array.from(value.replace(/\s+/g, ' ').trim()).slice(0, limit).join('')

const cleanQuote = (value: string, limit: number): string =>
	Array.from(
		value
			.replace(/\r\n?/g, '\n')
			.replace(/[ \t]+\n/g, '\n')
			.replace(/\n{3,}/g, '\n\n')
			.trim(),
	)
		.slice(0, limit)
		.join('')

/** 归一化：非字符串 / 空白 / 超长 / 乱换行都收成可用值；留空 = 用这一项的默认。 */
export function normalizeBranding(input: unknown): Branding {
	const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
	const pick = (key: BrandingKey): string => {
		const value = raw[key]
		if (typeof value !== 'string') return DEFAULT_BRANDING[key]
		const cleaned = key === 'coverQuote' ? cleanQuote(value, BRANDING_LIMITS[key]) : cleanLine(value, BRANDING_LIMITS[key])
		return cleaned || DEFAULT_BRANDING[key]
	}
	return {
		brandMark: pick('brandMark'),
		brandTitle: pick('brandTitle'),
		coverTitle: pick('coverTitle'),
		coverQuote: pick('coverQuote'),
	}
}

/** 读当前浏览器里保存的名字与封面；读不到 / 坏了就回默认。侧栏标签也读这一份。 */
export function readStoredBranding(): Branding {
	try {
		const stored = window.localStorage.getItem(BRANDING_STORAGE_KEY)
		if (!stored) return DEFAULT_BRANDING
		return normalizeBranding(JSON.parse(stored))
	} catch {
		return DEFAULT_BRANDING
	}
}

/** 名字与封面变了：同页的 DSH 侧栏标签也要跟着换，不能等下一次刷新才变。 */
function announceBrandingChange(): void {
	try {
		window.dispatchEvent(new Event('ru-wo-su-shu:branding-changed'))
	} catch {
		// 没有 window 也无妨：值已经存进 localStorage，下次渲染会读到
	}
}

export function brandingOverridden(branding: Branding): BrandingKey[] {
	return BRANDING_KEYS.filter((key) => branding[key] !== DEFAULT_BRANDING[key])
}

interface BrandingContextValue {
	branding: Branding
	/** 保存一套文案（会归一化：留空回默认、裁剪超长） */
	saveBranding: (next: Branding) => void
	/** 四项全部恢复默认，并清掉本地记录 */
	resetBranding: () => void
}

const BrandingContext = createContext<BrandingContextValue>({
	branding: DEFAULT_BRANDING,
	saveBranding: () => {},
	resetBranding: () => {},
})

export function BrandingProvider({ children }: { children: ReactNode }) {
	const [branding, setBranding] = useState<Branding>(readStoredBranding)

	const saveBranding = useCallback((next: Branding) => {
		const normalized = normalizeBranding(next)
		setBranding(normalized)
		try {
			window.localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(normalized))
		} catch {
			// 存不了就只在本页生效
		}
		announceBrandingChange()
	}, [])

	const resetBranding = useCallback(() => {
		setBranding(DEFAULT_BRANDING)
		try {
			window.localStorage.removeItem(BRANDING_STORAGE_KEY)
		} catch {
			// 忽略
		}
		announceBrandingChange()
	}, [])

	useEffect(() => {
		const onStorage = (event: StorageEvent) => {
			if (event.key !== BRANDING_STORAGE_KEY) return
			if (!event.newValue) {
				setBranding(DEFAULT_BRANDING)
				announceBrandingChange()
				return
			}
			try {
				setBranding(normalizeBranding(JSON.parse(event.newValue)))
				announceBrandingChange()
			} catch {
				// 别的标签页写坏了就沿用当前
			}
		}
		window.addEventListener('storage', onStorage)
		return () => window.removeEventListener('storage', onStorage)
	}, [])

	const value = useMemo(() => ({ branding, saveBranding, resetBranding }), [branding, saveBranding, resetBranding])

	return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>
}

export function useBranding(): BrandingContextValue {
	return useContext(BrandingContext)
}
