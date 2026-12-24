/**
 * 独立预览入口：浏览器里直接打开设计/如我所书-UI原型.html 时用。
 *
 * 页面里有一段 JSON 引导（#ru-wo-su-shu-boot）：
 *   - mode=mock：没有宿主，用示例数据，界面照样完整可用；
 *   - mode=live：由本机回环桥托管，令牌由桥注入页面。
 * @module
 */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { Cover } from './Cover.tsx'
import { createMockService } from './mock/service.ts'
import { createHttpService, readBootInfo } from './service.ts'
import { TermsProvider } from './terms.tsx'
import { ThemeProvider } from './theme.tsx'
import { BrandingProvider } from './branding.tsx'

const boot = readBootInfo()
const service = boot.mode === 'live' ? createHttpService(boot) : createMockService()

function PreviewRoot() {
	const [mounted, setMounted] = useState(false)
	const [coverOpen, setCoverOpen] = useState(true)

	useEffect(() => {
		if (!coverOpen) return
		const previousHtmlOverflow = document.documentElement.style.overflow
		const previousBodyOverflow = document.body.style.overflow
		document.documentElement.style.overflow = 'hidden'
		document.body.style.overflow = 'hidden'
		return () => {
			document.documentElement.style.overflow = previousHtmlOverflow
			document.body.style.overflow = previousBodyOverflow
		}
	}, [coverOpen])

	return (
		<ThemeProvider>
			<BrandingProvider>
				{mounted ? (
					// 封面盖住时，底下的界面要真正「不可达」：inert 挡住 Tab / 读屏 / 点击，
					// 不能只靠 z-index 遮一层（0.13.7 修复焦点穿透）。
					<div className="app-under-cover" inert={coverOpen || undefined} aria-hidden={coverOpen || undefined}>
						<TermsProvider service={service}>
							<App service={service} mode={boot.mode} onBackToCover={() => setCoverOpen(true)} />
						</TermsProvider>
					</div>
				) : null}
				{coverOpen ? (
					<Cover
						mode={boot.mode}
						onEnter={() => {
							setMounted(true)
							setCoverOpen(false)
						}}
					/>
				) : null}
			</BrandingProvider>
		</ThemeProvider>
	)
}

const container = document.getElementById('root')
if (container) {
	createRoot(container).render(
		<StrictMode>
			<PreviewRoot />
		</StrictMode>,
	)
}
