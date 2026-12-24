/**
 * 钥匙扣：热 / 温 / 冷 / 沉四档看板 + rofm 候选。
 *
 * 档位由主会话决定。管理员界面的调档走「声明 + 放行」：
 * 选档位只是提交申请（记审计、标 via=ui、通知主会话），
 * 主会话 `agree_tier_change` 放行后才真的换档；申请可在窗口内撤回。
 * @module
 */
import { useCallback, useEffect, useState } from 'react'
import type { KeyringView, Tier } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, Panel, Spinner } from './primitives.tsx'

const TIERS: { id: Tier; name: string; hint: string }[] = [
	{ id: 'hot', name: '热', hint: '建议 5–10 条' },
	{ id: 'warm', name: '温', hint: '建议 15–25 条' },
	{ id: 'cold', name: '冷', hint: '不设上限' },
	{ id: 'sunk', name: '沉', hint: '不设上限' },
]

export function KeyringView(props: ViewProps) {
	const { service, toast, refresh } = props
	const [view, setView] = useState<KeyringView | null>(null)
	const [busy, setBusy] = useState(false)

	const load = useCallback(async () => {
		try {
			setView(await service.keyring())
		} catch (e) {
			toast('读取钥匙扣失败：' + String((e as Error).message), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	const tierName = (tier: Tier) => TIERS.find((t) => t.id === tier)?.name ?? tier

	const requestTier = async (keyword: string, tier: Tier) => {
		setBusy(true)
		try {
			const res = await service.requestTierChange({ keyword, tier })
			toast(
				res.queued
					? '已申请把「' + keyword + '」调到' + tierName(tier) + '档：主会话不在线，小纸条已排队，放行后才生效'
					: '已申请把「' + keyword + '」调到' + tierName(tier) + '档：等主会话放行（窗口内有效）',
				'ok',
			)
			await load()
			await refresh()
		} catch (e) {
			toast('申请调档失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const cancelRequest = async (keyword: string) => {
		setBusy(true)
		try {
			await service.cancelTierRequest({ keyword })
			toast('已撤回「' + keyword + '」的调档申请', 'ok')
			await load()
			await refresh()
		} catch (e) {
			toast('撤回失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const promote = async (keyword: string) => {
		setBusy(true)
		try {
			const res = await service.promoteCandidate({ keyword })
			toast(res.created ? '「' + keyword + '」已登记为正式关键词' : '「' + keyword + '」已更新', 'ok')
			await load()
			await refresh()
		} catch (e) {
			toast('登记失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	if (!view) return <Panel title="钥匙扣">读取中…</Panel>

	return (
		<div className="stack">
			<p className="note">
					{term('档位（热 / 温 / 冷 / 沉）由主会话决定。管理员要改：先申请，主会话放行后才生效；申请只在窗口内有效（默认 3 分钟），没放行就自动作废。')}
			</p>

			{view.suggestions.length > 0 ? (
				<Panel title="分档建议">
					<ul className="note-list">
						{view.suggestions.map((s) => (
							<li key={s}>{s}</li>
						))}
					</ul>
				</Panel>
			) : null}

			<div className="tier-grid">
				{TIERS.map((tier) => {
					const entries = view.entries.filter((e) => e.tier === tier.id)
					const count = view.counts[tier.id] ?? 0
					const over = (tier.id === 'hot' && count > 10) || (tier.id === 'warm' && count > 25)
					const under = tier.id === 'hot' && count < 5
					return (
						<section key={tier.id} className={['tier-col', over ? 'is-over' : under ? 'is-under' : ''].filter(Boolean).join(' ')}>
							<header className="tier-head">
								<span className="tier-name">{tier.name}</span>
								<span className="tier-count">{count}</span>
								<span className="tier-hint">{tier.hint}</span>
							</header>
							<div className="tier-list">
								{entries.map((e) => {
									const pending = (view.requests ?? []).find((r) => r.keyword === e.keyword)
									return (
										<div key={e.keyword} className="tier-card">
											<div className="tier-card-top">
												<span className="tier-kw">{e.keyword}</span>
												<Chip tone="mute">命中 {e.hits}</Chip>
											</div>
											{e.note ? <div className="tier-note">{e.note}</div> : null}
											<div className="tier-card-foot">
												<span className="tier-last">{e.lastHitAt ?? '从未命中'}</span>
												{pending ? (
													<span className="row-actions" style={{ gap: 6, alignItems: 'center' }}>
														<Chip
															tone="warn"
															title={'申请于 ' + pending.requestedAt + (pending.reason ? ' · 留言：' + pending.reason : '')}
														>
															待放行：{pending.toLabel}
														</Chip>
														<Btn variant="quiet" disabled={busy} onClick={() => void cancelRequest(e.keyword)}>
															撤回
														</Btn>
													</span>
												) : (
													<select
														value={e.tier}
														disabled={busy}
														onChange={(ev) => void requestTier(e.keyword, ev.target.value as Tier)}
													>
														{TIERS.map((t) => (
															<option key={t.id} value={t.id}>
																{t.name}
															</option>
														))}
													</select>
												)}
											</div>
										</div>
									)
								})}
								{entries.length === 0 ? <Empty title="这一档是空的" /> : null}
							</div>
						</section>
					)
				})}
			</div>

			<Panel
				title="候选关键词"
				sub={view.candidatesGeneratedAt ? term('rofm 汇总，等管理员或主会话决定是否登记') : undefined}
			>
				{view.candidates.length === 0 ? (
					<Empty title="没有候选" hint="rofm 只提候选，不改正式条目" />
				) : (
					<table className="table">
						<thead>
							<tr>
								<th>关键词</th>
								<th>出现</th>
								<th>涉及日期</th>
								<th></th>
							</tr>
						</thead>
						<tbody>
							{view.candidates.map((c) => (
								<tr key={c.keyword}>
									<td className="mono">{c.keyword}</td>
									<td>{c.count}</td>
									<td className="mono">{c.dates.join('、')}</td>
									<td>
										<Btn disabled={busy} onClick={() => void promote(c.keyword)}>
											登记为正式
										</Btn>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				)}
			</Panel>
		</div>
	)
}
