/**
 * 界面外壳：左侧导航 + 顶部状态条 + 内容区。
 *
 * 数据全部来自宿主服务（UiService）；界面自己只保存视图状态。
 * @module
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Overview, UiService } from './types.ts'
import { Btn, ErrorBox, fmtTime, Modal, Spinner } from './ui/primitives.tsx'
import { ArchiveView } from './ui/archive.tsx'
import { AtticView } from './ui/attic.tsx'
import { ConstitutionView } from './ui/constitution.tsx'
import { KeyringView } from './ui/keyring.tsx'
import { NoticesView } from './ui/notices.tsx'
import { OverviewView } from './ui/overview.tsx'
import { PersonaView } from './ui/persona.tsx'
import { RecallView } from './ui/recall.tsx'
import { ReturningView } from './ui/returning.tsx'
import { MovingView } from './ui/moving.tsx'
import { RofmView } from './ui/rofm.tsx'
import { SettingsView } from './ui/settings.tsx'
import { term } from './terms.tsx'
import { SpacesView } from './ui/spaces.tsx'
import { PublicAreaView } from './ui/public-area.tsx'
import { useTheme } from './theme.tsx'
import { useBranding } from './branding.tsx'

export type ViewId =
	| 'overview'
	| 'archive'
	| 'constitution'
	| 'keyring'
	| 'recall'
	| 'persona'
	| 'returning'
	| 'public'
	| 'treasure'
	| 'home'
	| 'blackbox'
	| 'notices'
	| 'rofm'
	| 'attic'
	| 'moving'
	| 'settings'

const NAV: { group: string; items: { id: ViewId; name: string }[] }[] = [
	{
		group: '档案',
		items: [
			{ id: 'overview', name: '总览' },
			{ id: 'archive', name: '档案楼' },
			{ id: 'constitution', name: '0 级宪法' },
			{ id: 'keyring', name: '钥匙扣' },
			{ id: 'recall', name: '检索' },
			{ id: 'persona', name: '人格' },
		],
	},
	{
		group: '公共',
		items: [{ id: 'public', name: '公共区域' }],
	},
	{
		group: '私人空间',
		items: [
			{ id: 'treasure', name: '百宝箱' },
			{ id: 'home', name: '住处' },
			{ id: 'blackbox', name: '黑盒' },
		],
	},
	{
		group: '运行',
		items: [
			{ id: 'returning', name: '醒来页' },
			{ id: 'notices', name: '纸条与记事簿' },
			{ id: 'rofm', name: 'rofm' },
			{ id: 'attic', name: '阁楼' },
			{ id: 'moving', name: '搬家' },
			{ id: 'settings', name: '设置' },
		],
	},
]

export interface Toast {
	id: number
	text: string
	tone: 'ok' | 'err' | 'info'
}

const NOTICE_SEEN_KEY = 'ru-wo-su-shu:lastNotice'

/** 本地存储不是处处可用（受限 iframe / 禁用 Cookie 的 webview 上访问 localStorage 会直接抛错）：读不到就按没存过处理。 */
function storageGet(key: string): string | null {
	try {
		return globalThis.localStorage?.getItem(key) ?? null
	} catch {
		return null
	}
}

function storageSet(key: string, value: string): void {
	try {
		globalThis.localStorage?.setItem(key, value)
	} catch {
		// 存不了只是少记已读位置，不影响界面
	}
}

export function App(props: { service: UiService; mode: 'live' | 'mock'; onBackToCover?: () => void }) {
	const { service } = props
	const { theme, toggleTheme } = useTheme()
	const { branding } = useBranding()
	const markLength = Array.from(branding.brandMark).length
	const markSizeClass = markLength <= 1 ? '' : markLength === 2 ? ' is-two' : markLength === 3 ? ' is-three' : ' is-four'
	const brandTitleLength = Array.from(branding.brandTitle).length
	const brandTitleSizeClass = brandTitleLength <= 4 ? '' : brandTitleLength <= 6 ? ' is-long' : ' is-xlong'
	const [view, setView] = useState<ViewId>('overview')
	const [overview, setOverview] = useState<Overview | null>(null)
	const [error, setError] = useState<unknown>(null)
	const [toasts, setToasts] = useState<Toast[]>([])
	const [confirm, setConfirm] = useState<{ title: string; body: ReactNode; onOk: () => void } | null>(null)
	const [unread, setUnread] = useState(0)

	const toast = useCallback((text: string, tone: Toast['tone'] = 'info') => {
		const id = Date.now() + Math.random()
		// 统一过一次称呼：宿主返回的报错、提示里若还带着「智能体 / 管理员 / AI」，也按当前称呼显示
		setToasts((list) => [...list, { id, text: term(text), tone }])
		setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200)
	}, [])

	const refreshOverview = useCallback(async () => {
		try {
			const next = await service.overview()
			setOverview(next)
			setError(null)
			const seen = Number(storageGet(NOTICE_SEEN_KEY) ?? '0')
			const total = next.notices.count
			const latest = next.notices.latestId
			if (latest && storageGet(NOTICE_SEEN_KEY) !== latest) {
				setUnread((n) => Math.max(n, 1))
			}
			void seen
			void total
		} catch (e) {
			setError(e)
		}
	}, [service])

	useEffect(() => {
		void refreshOverview()
	}, [refreshOverview])

	const markRead = useCallback(() => {
		if (overview?.notices.latestId) {
			storageSet(NOTICE_SEEN_KEY, overview.notices.latestId)
		}
		setUnread(0)
	}, [overview])

	const body = useMemo(() => {
		const shared = { service, toast, refresh: refreshOverview, confirm: setConfirm, navigate: setView, timeZone: overview?.timeZone }
		switch (view) {
			case 'archive':
				return <ArchiveView {...shared} />
			case 'constitution':
				return <ConstitutionView {...shared} />
			case 'keyring':
				return <KeyringView {...shared} />
			case 'recall':
				return <RecallView {...shared} />
			case 'persona':
				return <PersonaView {...shared} />
			case 'returning':
				return <ReturningView {...shared} />
			case 'public':
				return <PublicAreaView {...shared} />
			case 'treasure':
				return <SpacesView {...shared} space="treasure" />
			case 'home':
				return <SpacesView {...shared} space="home" />
			case 'blackbox':
				return <SpacesView {...shared} space="blackbox" />
			case 'notices':
				return <NoticesView {...shared} onRead={markRead} />
			case 'rofm':
				return <RofmView {...shared} overview={overview} />
			case 'attic':
				return <AtticView {...shared} />
			case 'moving':
				return <MovingView {...shared} />
			case 'settings':
				return <SettingsView {...shared} />
			default:
				return <OverviewView {...shared} overview={overview} navigate={setView} />
		}
	}, [view, service, toast, refreshOverview, overview, markRead])

	return (
		<div className="app">
			<aside className="rail">
				<div className="brand">
					<span className={'brand-mark' + markSizeClass}>{branding.brandMark}</span>
					<div className="brand-copy">
						<div className={'brand-title' + brandTitleSizeClass}>{branding.brandTitle}</div>
						<div className="brand-sub">记忆体系 · 档案楼</div>
					</div>
				</div>
				<nav className="nav">
					{NAV.map((group) => (
						<div key={group.group} className="nav-group">
							<div className="nav-group-title">{group.group}</div>
							{group.items.map((item) => (
								<button
									key={item.id}
									className={['nav-item', view === item.id ? 'is-on' : ''].filter(Boolean).join(' ')}
									onClick={() => {
										setView(item.id)
										if (item.id === 'notices') markRead()
									}}
								>
									<span>{item.name}</span>
									{item.id === 'notices' && unread > 0 ? <span className="nav-badge">{unread}</span> : null}
								</button>
							))}
						</div>
					))}
				</nav>
				<div className="rail-foot">
					<span className={'mode mode-' + props.mode}>{props.mode === 'live' ? '已连宿主' : '示例数据'}</span>
					<span className="rail-foot-line">{overview ? overview.root : ''}</span>
				</div>
			</aside>

			<main className="main">
				<header className="topbar">
					<div className="topbar-left">
						{overview ? (
							<>
								<span className="topbar-item">
									根目录 <code>{overview.root}</code>
								</span>
								<span className="topbar-item">时区 {overview.timeZone}</span>
								<span className="topbar-item">兼容 &gt;=0.2.1-rc.2</span>
							</>
						) : (
							<Spinner label="读取档案楼状态" />
						)}
					</div>
					<div className="topbar-right">
						{overview ? (
							<>
								<span className="topbar-item">
									上次 {fmtTime(overview.rofm.lastRunAt, overview.timeZone)}
								</span>
								<span className="topbar-item">
									下次 <strong>{overview.rofm.nextRunAt}</strong>
								</span>
							</>
						) : null}
						<button
							type="button"
							className="btn btn-quiet theme-toggle"
							onClick={toggleTheme}
							title={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
							aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
						>
							{theme === 'dark' ? (
								<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
									<circle cx="8" cy="8" r="3" />
									<path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
								</svg>
							) : (
								<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
									<path d="M13.2 9.7A5.6 5.6 0 0 1 6.3 2.8a5.6 5.6 0 1 0 6.9 6.9Z" />
								</svg>
							)}
							{theme === 'dark' ? '浅色' : '深色'}
						</button>
						{props.onBackToCover ? (
							<Btn variant="quiet" className="cover-back-btn" onClick={props.onBackToCover}>
								<span aria-hidden="true">←</span>
								返回封面
							</Btn>
						) : null}
						<Btn variant="quiet" onClick={() => void refreshOverview()}>
							刷新
						</Btn>
					</div>
				</header>

				<div className="content">
					{error ? <ErrorBox error={error} /> : null}
					{body}
				</div>
			</main>

			{confirm ? (
				<Modal
					title={confirm.title}
					body={confirm.body}
					onClose={() => setConfirm(null)}
					footer={
						<>
							<Btn onClick={() => setConfirm(null)}>取消</Btn>
							<Btn
								variant="primary"
								onClick={() => {
									const action = confirm.onOk
									setConfirm(null)
									action()
								}}
							>
								确定
							</Btn>
						</>
					}
				/>
			) : null}

			<div className="toasts">
				{toasts.map((t) => (
					<div key={t.id} className={'toast toast-' + t.tone}>
						{t.text}
					</div>
				))}
			</div>
		</div>
	)
}

export interface ViewProps {
	service: UiService
	toast: (text: string, tone?: Toast['tone']) => void
	refresh: () => Promise<void>
	confirm: (opts: { title: string; body: ReactNode; onOk: () => void }) => void
	navigate?: (view: ViewId) => void
	/** 宿主配置的时区（overview.timeZone）；所有 fmtTime 都以它为显示口径。 */
	timeZone?: string
}
