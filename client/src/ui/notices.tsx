/**
 * 纸条与记事簿：小纸条流水、去重窗口状态、记事簿过滤。
 * @module
 */
import { useCallback, useEffect, useState } from 'react'
import type { AuditItem, NoticesView } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, fmtTime, kindLabel, Panel } from './primitives.tsx'

const GROUPS: { id: string; name: string }[] = [
	{ id: 'security', name: '安全审计' },
	{ id: 'behavior', name: '行为记录' },
	{ id: 'maintenance', name: '维护' },
]

export function NoticesView(props: ViewProps & { onRead?: () => void }) {
	const { service, toast, onRead, timeZone } = props
	const [notices, setNotices] = useState<NoticesView | null>(null)
	const [audit, setAudit] = useState<AuditItem[]>([])
	// 安全审计默认显示；行为记录默认折着，点一下就能看（只是显示层，不删除记录）
	const [filter, setFilter] = useState<string | null>('security')

	const load = useCallback(async () => {
		try {
			const n = await service.notices({ limit: 100 })
			setNotices(n)
			const a = await service.audit({ limit: 200 })
			setAudit(a.items)
		} catch (e) {
			toast('读取小纸条失败：' + String((e as Error).message), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
		onRead?.()
	}, [load, onRead])

	const groups = notices?.groups ?? {}
	const kinds = filter ? groups[filter] ?? [] : undefined
	const shownAudit = kinds ? audit.filter((a) => kinds.includes(a.kind)) : audit

	return (
		<div className="stack">
			<Panel title="递过的小纸条" sub={notices ? notices.items.length + ' 条' : undefined}>
				{!notices || notices.items.length === 0 ? (
					<Empty title="还没有小纸条" hint={term('管理员侧打开或修改私人日记时会出现一条')} />
				) : (
					<ul className="feed">
						{notices.items.map((n) => (
							<li key={n.id ?? n.time + n.kind} className="feed-item">
								<div className="feed-time">{fmtTime(n.time, timeZone)}</div>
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
				{notices && notices.pending.length > 0 ? (
					<p className="note note-warn">
						有 {notices.pending.length} 张小纸条排队中（没有可投递的会话，等下一个根会话创建时补投）。
					</p>
				) : null}
			</Panel>

			<Panel title="记事簿" sub={shownAudit.length + ' 条'}>
				<div className="chips">
					<button className={['chip', 'chip-button', filter === null ? 'chip-accent' : ''].filter(Boolean).join(' ')} onClick={() => setFilter(null)}>
						全部
					</button>
					{GROUPS.map((g) => (
						<button
							key={g.id}
							className={['chip', 'chip-button', filter === g.id ? 'chip-accent' : ''].filter(Boolean).join(' ')}
							onClick={() => setFilter(g.id)}
						>
							{g.name}
						</button>
					))}
					<Btn variant="quiet" onClick={() => void load()}>
						刷新
					</Btn>
				</div>
				<p className="note">
					{term('安全审计默认显示（访问、红线、权限与同意动作）；行为记录默认折着，点「行为记录」就能切换查看。隐藏只是显示层，记录都还在。')}
				</p>
				{shownAudit.length === 0 ? (
					<Empty title="记事簿里还没有这类记录" />
				) : (
					<table className="table">
						<thead>
							<tr>
								<th>时间</th>
								<th>类型</th>
								<th>详情</th>
							</tr>
						</thead>
						<tbody>
							{shownAudit.map((a, i) => (
								<tr key={a.time + a.kind + i}>
									<td className="mono">{fmtTime(a.time, timeZone)}</td>
									<td>
										<Chip tone="mute">{kindLabel(a.kind)}</Chip>
									</td>
									<td className="mono">{term(a.detail ?? '')}</td>
								</tr>
							))}
						</tbody>
					</table>
				)}
			</Panel>
		</div>
	)
}
