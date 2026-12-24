/**
 * 独立预览的书册封面：进入前只呈现书名与入口，不直接铺开档案数据。
 * @module
 */
import { useEffect, useMemo, useRef } from 'react'
import { DEFAULT_BRANDING, useBranding } from './branding.tsx'

/** 构建时由 esbuild 注入（见 scripts/build-preview.mjs）；源码直跑时退回 dev。 */
declare const __RU_WO_VERSION__: string
const VERSION = typeof __RU_WO_VERSION__ === 'string' ? __RU_WO_VERSION__ : 'dev'

export function Cover(props: { mode: 'live' | 'mock'; onEnter: () => void; embedded?: boolean }) {
	const enterRef = useRef<HTMLButtonElement>(null)
	const { branding } = useBranding()
	const coverTitle = branding.coverTitle || DEFAULT_BRANDING.coverTitle
	const coverTitleLength = Array.from(coverTitle).length
	const titleSizeClass =
		coverTitleLength <= 4
			? ''
			: coverTitleLength <= 6
				? ' is-medium'
				: coverTitleLength <= 8
					? ' is-small'
					: coverTitleLength <= 10
						? ' is-tiny'
						: ' is-micro'
	// 拼音是默认书名「如我所书」的注音；改成别的标题就收起，免得不一致。
	const showPinyin = coverTitle === DEFAULT_BRANDING.coverTitle
	// 封面是「模态」：打开时把焦点放进唯一入口，读屏与键盘从书名开始读。
	useEffect(() => {
		enterRef.current?.focus()
	}, [])
	const stars = useMemo(() => {
		let seed = 20261218
		const random = () => {
			seed = (seed * 1664525 + 1013904223) >>> 0
			return seed / 4294967296
		}

		return Array.from({ length: 236 }, () => {
			const tint = random()
			const clustered = random() < 0.58
			const x = random() * 100
			const bandY = 72 - x * 0.44 + (random() + random() + random() - 1.5) * 15
			const y = clustered ? Math.max(1, Math.min(99, bandY)) : random() * 100
			const color = tint > 0.84 ? '255, 231, 165' : tint > 0.66 ? '189, 164, 255' : tint > 0.46 ? '131, 220, 255' : '255, 255, 255'
			return {
				left: `${x}%`,
				top: `${y}%`,
				size: clustered ? 0.7 + random() * 1.55 : 0.8 + random() * 1.9,
				opacity: 0.32 + random() * 0.62,
				delay: `${-random() * 6}s`,
				duration: `${2.8 + random() * 4.8}s`,
				color,
			}
		})
	}, [])

	return (
		<div
			className={'cover-gate' + (props.embedded ? ' is-embedded' : '')}
			role={props.embedded ? 'region' : 'dialog'}
			aria-modal={props.embedded ? undefined : true}
			aria-label={`${coverTitle}封面`}
			onKeyDown={(event) => {
				// 封面只有一个入口，Tab / Shift+Tab 都留在它身上，别跑回背后的界面。
				if (event.key !== 'Tab') return
				event.preventDefault()
				enterRef.current?.focus()
			}}
		>
			<div className="cover-galaxy" aria-hidden="true" />
			<div className="cover-nebula cover-nebula-a" aria-hidden="true" />
			<div className="cover-nebula cover-nebula-b" aria-hidden="true" />
			<div className="cover-stars" aria-hidden="true">
				{stars.map((star, index) => (
					<span
						key={index}
						className="cover-star"
						style={{
							left: star.left,
							top: star.top,
							width: `${star.size}px`,
							height: `${star.size}px`,
							opacity: star.opacity,
							animationDelay: star.delay,
							animationDuration: star.duration,
							background: `rgb(${star.color})`,
							boxShadow: `0 0 ${4 + star.size * 3}px rgba(${star.color}, 0.72)`,
						}}
					/>
				))}
			</div>

			<section className="cover-book">
				<div className="cover-spine" />
				<div className="cover-corner cover-corner-tl" />
				<div className="cover-corner cover-corner-tr" />
				<div className="cover-corner cover-corner-bl" />
				<div className="cover-corner cover-corner-br" />

				<header className="cover-kicker">
					<span className="cover-kicker-line" />
					<span>私人记忆档案 · 星穹书册</span>
					<span className="cover-kicker-line" />
				</header>

				<div className="cover-compass" aria-hidden="true">
					<svg viewBox="0 0 220 220" fill="none">
						<circle cx="110" cy="110" r="88" stroke="currentColor" strokeWidth="1" opacity="0.42" />
						<circle cx="110" cy="110" r="66" stroke="currentColor" strokeWidth="1" opacity="0.24" strokeDasharray="3 8" />
						<circle cx="110" cy="110" r="38" stroke="#83dcff" strokeWidth="1" opacity="0.34" />
						<path d="M110 18 L122 98 L110 110 L98 98 Z" fill="url(#coverGold)" opacity="0.88" />
						<path d="M110 202 L98 122 L110 110 L122 122 Z" fill="#83dcff" opacity="0.34" />
						<path d="M18 110 L98 98 L110 110 L98 122 Z" fill="#bda4ff" opacity="0.28" />
						<path d="M202 110 L122 122 L110 110 L122 98 Z" fill="#bda4ff" opacity="0.28" />
						<circle cx="110" cy="110" r="5" fill="#ffe7a5" />
						<circle cx="110" cy="22" r="3" fill="#ffe7a5" />
						<circle cx="198" cy="110" r="2.5" fill="#83dcff" />
						<circle cx="110" cy="198" r="2.5" fill="#83dcff" />
						<circle cx="22" cy="110" r="2.5" fill="#bda4ff" />
						<defs>
							<linearGradient id="coverGold" x1="92" y1="18" x2="128" y2="110" gradientUnits="userSpaceOnUse">
								<stop stopColor="#fff1bd" />
								<stop offset="1" stopColor="#c99d4f" />
							</linearGradient>
						</defs>
					</svg>
				</div>

				<h1 className={'cover-title' + titleSizeClass}>{coverTitle}</h1>
				{showPinyin ? <p className="cover-pinyin">RU WO SU SHU</p> : null}

				<div className="cover-divider">
					<span />
					<i>✦</i>
					<span />
				</div>

				<p className="cover-quote">{branding.coverQuote}</p>

				<button ref={enterRef} type="button" className="cover-enter" onClick={props.onEnter}>
					<span>翻开档案</span>
					<em>→</em>
				</button>

				<footer className="cover-footer">
					<span className={'cover-mode cover-mode-' + props.mode}>
						{props.mode === 'live' ? '已连接宿主' : '示例卷宗'}
					</span>
					<span className="cover-version">v{VERSION}</span>
				</footer>
			</section>

			<p className="cover-hint">进入后可在导航里切换档案楼、公共区域、钥匙扣、纸条与记事簿和私人空间</p>
		</div>
	)
}
