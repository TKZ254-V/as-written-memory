/**
 * 总览：状态条 + 四层摘要 + 最近的小纸条 + 最近红线拦截。
 * @module
 */
import { useEffect, useState } from 'react'
import type { AuditItem, Overview } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, fmtBytes, fmtTime, kindLabel, KV, Panel, Stat } from './primitives.tsx'

export function OverviewView(props: ViewProps & { overview: Overview | null; navigate?: (v: any) => void }) {
	const { overview, service, navigate } = props
	const [notices, setNotices] = useState<AuditItem[]>([])
	const [guards, setGuards] = useState<AuditItem[]>([])
	// 0 级宪法的状态按实际文件算（1.2.5 起安装不再自动播种：可能是「待共同起草」），补跑上限取运行时配置，不写死
	const [constitution, setConstitution] = useState<{ active: boolean; rules: number; version: number | null; draft: boolean } | null>(null)
	const [maxCatchUpDays, setMaxCatchUpDays] = useState<number | null>(null)

	useEffect(() => {
		let alive = true
		void service
			.notices({ limit: 20 })
			.then((view) => {
				if (!alive) return
				setNotices(view.items.slice(0, 3))
			})
			.catch(() => undefined)
		void service
			.audit({ kinds: ['constitution-write-denied', 'self-destruct-denied'], limit: 10 })
			.then((view) => {
				if (!alive) return
				setGuards(view.items.slice(0, 3))
			})
			.catch(() => undefined)
		void service
			.constitution()
			.then((view) => {
				if (!alive) return
				setConstitution({
					active: view.active !== false,
					rules: Array.isArray(view.rules) ? view.rules.length : 0,
					version: view.version?.version ?? (view.activeVersion || null),
					draft: Boolean(view.draft),
				})
			})
			.catch(() => undefined)
		void service
			.config()
			.then((cfg) => {
				if (!alive) return
				if (typeof cfg.maxCatchUpDays === 'number') setMaxCatchUpDays(cfg.maxCatchUpDays)
			})
			.catch(() => undefined)
		return () => {
			alive = false
		}
	}, [service])

	if (!overview) return <Panel title="总览">读取中…</Panel>

	const layers = [
		{
			id: 'constitution',
			name: '0 级宪法',
			count:
				constitution === null
					? '—'
					: constitution.active
						? (constitution.version ? '第 ' + constitution.version + ' 版 · ' : '') + constitution.rules + ' 条红线'
						: '待共同起草',
			hint: constitution?.active
				? '共同起草 · 双方签署生效'
				: constitution?.draft
					? '草案已起草 · 待双方签署'
					: '管理员与主会话共同起草 · 双方签署才生效',
			onClick: () => navigate?.('constitution'),
		},
		{
			id: 'layer1',
			name: '一层原文',
			count: overview.counts.originalDays + ' 天 · ' + overview.counts.originals + ' 个文件',
			hint: '原文对话 + 当时的做法',
			onClick: () => navigate?.('archive'),
		},
		{
			id: 'layer2',
			name: '二层记忆段',
			count: overview.counts.segments + ' 段',
			hint: '时间 + 事件 + 当时滋味',
			onClick: () => navigate?.('archive'),
		},
		{
			id: 'layer3',
			name: '三层共同日记',
			count: overview.counts.shared + ' 篇',
			hint: term('想对对方说的话、情绪 · 各一段'),
			onClick: () => navigate?.('archive'),
		},
		{
			id: 'layer4',
			name: '四层私人日记（智能体）',
			count: overview.counts.private + ' 篇 · 默认折叠',
			hint: term('不公开的碎碎念 · 打开会递张小纸条'),
			onClick: () => navigate?.('archive'),
		},
	]

	return (
		<div className="stack">
			<Panel title="档案楼">
				<div className="layer-grid">
					{layers.map((layer) => (
						<button key={layer.id} className="layer-card" onClick={layer.onClick}>
							<div className="layer-card-name">{layer.name}</div>
							<div className="layer-card-count">{layer.count}</div>
							<div className="layer-card-hint">{term(layer.hint)}</div>
						</button>
					))}
				</div>
			</Panel>

			<div className="grid-2">
				<Panel title="rofm 状态">
					<div className="stat-row">
						<Stat label="上次运行" value={overview.rofm.lastRunAt ? fmtTime(overview.rofm.lastRunAt, overview.timeZone) : '从未运行'} />
						<Stat label="下次运行" value={overview.rofm.nextRunAt ?? '已封存（暂停）'} tone="accent" />
					</div>
					<div className="stat-row">
						<Stat label="当前窗口起点" value={fmtTime(overview.rofm.windowStart, overview.timeZone)} />
						<Stat label="已归档天数" value={overview.rofm.archivedDays} />
					</div>
					{overview.rofm.catchUp ? (
						<p className="note note-warn">停机过：下次运行会从上次运行时刻起补跑（最多 {maxCatchUpDays ?? 7} 天）。</p>
					) : null}
					<div className="row-actions">
						<Btn variant="primary" onClick={() => navigate?.('rofm')}>
							预览归档
						</Btn>
						<Btn onClick={() => navigate?.('keyring')}>打开钥匙扣</Btn>
						<Btn onClick={() => navigate?.('notices')}>翻记事簿</Btn>
					</div>
				</Panel>

				<Panel title="钥匙扣">
					<div className="stat-row">
						<Stat label="热" value={overview.keyring.counts.hot} tone="hot" hint="建议 5–10" />
						<Stat label="温" value={overview.keyring.counts.warm} tone="warm" hint="建议 15–25" />
					</div>
					<div className="stat-row">
						<Stat label="冷" value={overview.keyring.counts.cold} tone="cold" />
						<Stat label="沉" value={overview.keyring.counts.sunk} tone="sunk" />
					</div>
					{overview.keyring.suggestions.length > 0 ? (
						<ul className="note-list">
							{overview.keyring.suggestions.map((s) => (
								<li key={s}>{s}</li>
							))}
						</ul>
					) : (
						<p className="note">各档数量都在建议区间里。</p>
					)}
				</Panel>
			</div>

			<Panel
				title="目录占用"
				sub="只统计文件，不跟随符号链接"
				actions={<Btn onClick={() => navigate?.('settings')}>运行状态清理</Btn>}
			>
				<div className="storage-summary">
					<div className="storage-total">
						<span>总占用</span>
						<strong>{fmtBytes(overview.storage.totalBytes)}</strong>
						<em>{overview.storage.totalFiles} 个文件</em>
					</div>
					<div className="storage-last">
						<span>上次清理</span>
						<strong>
							{overview.storage.lastCleanupAt
								? fmtTime(overview.storage.lastCleanupAt, overview.timeZone)
								: '还没清理过'}
						</strong>
						<em>
							{overview.storage.lastCleanupAt
								? `释放 ${fmtBytes(overview.storage.lastCleanupFreedBytes ?? 0)}`
								: '预览不会删除文件'}
						</em>
					</div>
				</div>
				<div className="storage-bars">
					{overview.storage.dirs.map((dir) => {
						const percent = overview.storage.totalBytes > 0 ? (dir.bytes / overview.storage.totalBytes) * 100 : 0
						return (
							<div className="storage-row" key={dir.id}>
								<div className="storage-meta">
									<span>{dir.label}</span>
									<strong>{fmtBytes(dir.bytes)}</strong>
									<em>{dir.files} 个文件 · {percent.toFixed(1)}%</em>
								</div>
								<div className="storage-track" aria-hidden="true">
									<i
										className={`storage-fill storage-fill-${dir.id}`}
										style={{ width: dir.bytes > 0 ? `${Math.max(percent, 1.5)}%` : '0%' }}
									/>
								</div>
							</div>
						)
					})}
				</div>
			</Panel>

			<div className="grid-2">
				<Panel
					title="最近的小纸条"
					actions={<Btn variant="quiet" onClick={() => navigate?.('notices')}>全部</Btn>}
				>
					{notices.length === 0 ? (
						<Empty title="还没有小纸条" hint={term('管理员侧打开或修改私人日记时，这里会有一条')} />
					) : (
						<ul className="feed">
							{notices.map((n) => (
								<li key={n.id ?? n.time + n.kind} className="feed-item">
									<div className="feed-time">{n.time?.slice(5, 16)}</div>
									<div className="feed-main">
										<div className="feed-title">{term(n.summary ?? '')}</div>
										<div className="feed-meta">
											<Chip tone="mute">{kindLabel(n.kind)}</Chip>
											<span>投递：{n.mode ?? '—'}</span>
											{n.sessionId ? <span>· {n.sessionId}</span> : null}
										</div>
									</div>
								</li>
							))}
						</ul>
					)}
				</Panel>

				<Panel
					title="最近红线拦截"
					actions={<Btn variant="quiet" onClick={() => navigate?.('notices')}>全部</Btn>}
				>
					{guards.length === 0 ? (
						<Empty title="没有拦截记录" hint="写入宪法或自毁命令会被拒绝" />
					) : (
						<ul className="feed">
							{guards.map((g) => (
								<li key={g.time + g.kind} className="feed-item">
									<div className="feed-time">{g.time?.slice(5, 16)}</div>
									<div className="feed-main">
										<div className="feed-title">{kindLabel(g.kind)}</div>
										<div className="feed-meta">{term(g.detail ?? '')}</div>
									</div>
								</li>
							))}
						</ul>
					)}
				</Panel>
			</div>
		</div>
	)
}
