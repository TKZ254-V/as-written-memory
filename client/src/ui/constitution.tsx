/**
 * 0 级宪法：共同起草 + 双方各自签署才生效。
 *
 * 1.2.5 起安装时不再自动播种任何模板：原来的 6 条只是可勾选的建议。
 * 管理员在这里起草（或替换）草案并签署；主会话用 propose_constitution / sign_constitution
 * 在它那一侧查看、起草、签署或否决。两边都签了才生效：写入全局 AGENTS 与档案楼镜像，
 * 文件头记下版本与双方同意的日期，旧版存进 0级宪法/历史/。
 * @module
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ConstitutionView } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, ErrorBox, fmtTime, Panel, Spinner } from './primitives.tsx'

const msg = (e: unknown) => String((e as Error)?.message ?? e)

const BY_LABEL: Record<string, string> = { admin: '管理员', agent: '主会话' }

function nextItemNumber(text: string): number {
	let max = 0
	for (const line of text.split('\n')) {
		const m = /^\s*(\d+)\s*[.、)]\s+/.exec(line)
		if (m) max = Math.max(max, Number(m[1]))
	}
	return max + 1
}

export function ConstitutionView(props: ViewProps) {
	const { service, toast, confirm, timeZone } = props
	const [view, setView] = useState<ConstitutionView | null>(null)
	const [error, setError] = useState<unknown>(null)
	const [busy, setBusy] = useState('')
	const [draftText, setDraftText] = useState('')
	const [draftReason, setDraftReason] = useState('')
	const [signReason, setSignReason] = useState('')
	const seq = useRef(0)
	const lastKey = useRef<string | null>(null)

	const load = useCallback(
		async (quiet = false) => {
			const my = ++seq.current
			if (!quiet) setBusy((b) => (b === '' ? 'load' : b))
			try {
				const next = await service.constitution()
				if (my !== seq.current) return
				setView(next)
				setError(null)
				const key = next.draft ? `draft:${next.draft.hash}` : `active:${next.activeVersion}:${next.version?.version ?? 0}`
				if (lastKey.current !== key) {
					lastKey.current = key
					setDraftText(next.draft ? next.draft.text : next.content ?? '')
					setDraftReason(next.draft?.reason ?? '')
				}
			} catch (e) {
				if (my === seq.current) setError(e)
			} finally {
				if (my === seq.current && !quiet) setBusy('')
			}
		},
		[service],
	)

	useEffect(() => {
		void load()
	}, [load])

	// 管理员已经签了、等主会话签：轮询一下，它签了 / 否决了这里自动更新
	const waitAgent = Boolean(view?.draft && view.draft.adminSigned && !view.draft.agentSigned)
	useEffect(() => {
		if (!waitAgent) return
		const timer = setInterval(() => void load(true), 2000)
		return () => clearInterval(timer)
	}, [waitAgent, load])

	const addSuggestion = (text: string) => {
		setDraftText((cur) => {
			const base = cur.replace(/\s+$/, '')
			const line = `${nextItemNumber(base)}. ${text}`
			return base === '' ? line : `${base}\n${line}`
		})
	}

	const saveDraft = () => {
		if (!view) return
		if (draftText.trim() === '') {
			toast('草案正文不能是空的', 'info')
			return
		}
		const replacing = Boolean(view.draft)
		confirm({
			title: replacing ? '替换当前 0 级宪法草案？' : '保存 0 级宪法草案？',
			body: (
				<div className="stack">
					<p>草案保存后会出现在「0级宪法/草案.md」，并递张小纸条给主会话，请它来看、来签（同意或不同意）。</p>
					<p className="note note-warn">
						{replacing
							? '替换当前草案会让两边之前的签署都作废：新草案要管理员和主会话重新各自签署才生效。'
							: '从零起草一份新草案。两边都签了才生效——只签一边不会改动生效中的宪法。'}
					</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusy('draft')
					try {
						const next = await service.saveConstitutionDraft({ content: draftText, reason: draftReason })
						setView(next)
						lastKey.current = next.draft ? `draft:${next.draft.hash}` : null
						setSignReason('')
						toast('草案已保存，已递小纸条给主会话来签', 'ok')
					} catch (e) {
						toast('保存草案失败：' + msg(e), 'err')
					} finally {
						setBusy('')
					}
				})()
			},
		})
	}

	const sign = (approve: boolean) => {
		if (!view?.draft) return
		const otherSigned = approve && view.draft.agentSigned
		confirm({
			title: approve ? '签署这份 0 级宪法草案？' : '不同意这份 0 级宪法草案？',
			body: (
				<div className="stack">
					{approve ? (
						<p>
							{otherSigned
								? '主会话已经签了：你这一签落下，草案立即生效（写入全局 AGENTS 与档案楼镜像，文件头记下版本与双方同意的日期，旧版进历史）。'
								: '签完后还要等主会话也签了才生效；只签一边不会改动生效中的宪法。'}
						</p>
					) : (
						<p>不同意会让这份草案直接作废（回到「待共同起草」），生效中的宪法不变。要改可以重新起草。</p>
					)}
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusy(approve ? 'sign' : 'reject')
					try {
						const next = await service.signConstitution({ approve, reason: signReason })
						setView(next)
						lastKey.current = next.draft ? `draft:${next.draft.hash}` : `active:${next.activeVersion}:${next.version?.version ?? 0}`
						if (!approve) toast('已否决这份草案，草案作废', 'info')
						else if (next.version && next.version.version === next.activeVersion && next.active) {
							toast(`0 级宪法第 ${next.version.version} 版已生效（双方同意于 ${next.version.agreedOn}）`, 'ok')
						} else toast('已签署，等主会话也签了才生效', 'ok')
						setSignReason('')
					} catch (e) {
						toast('签署失败：' + msg(e), 'err')
					} finally {
						setBusy('')
					}
				})()
			},
		})
	}

	if (error && !view) return <ErrorBox error={error} />

	return (
		<div className="stack">
			<Panel
				title="0 级宪法"
				sub="共同起草 · 双方各自签署才生效 · 安装不再自动播种"
				actions={
					<Btn variant="quiet" disabled={busy === 'load'} onClick={() => void load()}>
						{busy === 'load' ? '读取中…' : '刷新'}
					</Btn>
				}
			>
				{error ? <ErrorBox error={error} /> : null}
				{!view ? (
					<Spinner label="正在读 0 级宪法" />
				) : (
					<>
						<p className="note">
							{term('0 级宪法只守底线——保证智能体能安全地活着；活成什么样，是人格的事。0 级宪法 = 全局 AGENTS（为主）+ 档案楼镜像。1.2.5 起安装时不再自动播种任何模板：由管理员和主会话共同起草、双方各自点头才生效；原来的 6 条模板只是可勾选的建议。要直接改已生效的 AGENTS.md，仍要走「两把钥匙」（管理员说一声 + agree_constitution）。')}
						</p>
						<div className="chips" style={{ marginBottom: 10 }}>
							{view.active ? (
								<>
									<Chip tone="ok">生效中</Chip>
									<Chip tone="accent">
										{view.version ? `第 ${view.version.version} 版 · 双方同意于 ${view.version.agreedOn}` : `第 ${view.activeVersion || 1} 版`}
									</Chip>
									<Chip tone={view.mirrorInSync ? 'mute' : 'warn'}>{view.mirrorInSync ? '镜像一致' : '镜像不一致（下次同步会补齐）'}</Chip>
								</>
							) : (
								<Chip tone="warn">还没有生效的 0 级宪法 · 待共同起草</Chip>
							)}
							<Chip tone="mute">{view.rel}</Chip>
						</div>
						{view.active ? (
							<pre className="doc">{view.content}</pre>
						) : (
							<Empty
								title="还没有生效的 0 级宪法"
								hint="安装时不再自动写模板：在下面起草一份，由管理员和主会话各自签署后生效"
							/>
						)}
					</>
				)}
			</Panel>

						{view?.draft ? (
				<Panel
					title="当前草案（待双方签署）"
					sub={`${BY_LABEL[view.draft.by] ?? view.draft.by} 起草于 ${fmtTime(view.draft.at, timeZone)}`}
					actions={
						<div className="chips">
							<Chip tone={view.draft.adminSigned ? 'ok' : 'warn'}>管理员：{view.draft.adminSigned ? '已签署' : '待签署'}</Chip>
							<Chip tone={view.draft.agentSigned ? 'ok' : 'warn'}>主会话：{view.draft.agentSigned ? '已签署' : '待签署'}</Chip>
						</div>
					}
				>
					<div className="constitution-draft">
						{view.draft.reason ? <div className="note">起草理由：{view.draft.reason}</div> : null}
						<pre className="doc">{view.draft.text}</pre>
						<div className="constitution-signs">
							{view.draft.adminSign ? (
								<Chip tone="ok">管理员签署于 {fmtTime(view.draft.adminSign.at, timeZone)}</Chip>
							) : null}
							{view.draft.agentSign ? (
								<Chip tone="ok">主会话签署于 {fmtTime(view.draft.agentSign.at, timeZone)}</Chip>
							) : null}
							{view.draft.adminSigned && !view.draft.agentSigned ? (
								<Chip tone="warn">等主会话签署（它签了 / 否决了这里会自动更新）</Chip>
							) : null}
							{!view.draft.adminSigned && view.draft.agentSigned ? (
								<Chip tone="warn">主会话已签，等你签署</Chip>
							) : null}
						</div>
						{!view.draft.adminSigned ? (
							<>
								<label className="field field-block">
									你的签署理由（可选，会记进记事簿）
									<input
										value={signReason}
										maxLength={200}
										placeholder="为什么同意 / 为什么不同意"
										onChange={(e) => setSignReason(e.target.value)}
									/>
								</label>
								<div className="row-actions">
									<Btn variant="primary" disabled={busy !== ''} onClick={() => sign(true)}>
										{busy === 'sign' ? '签署中…' : '同意并签署'}
									</Btn>
									<Btn variant="danger" disabled={busy !== ''} onClick={() => sign(false)}>
										{busy === 'reject' ? '提交中…' : '不同意（草案作废）'}
									</Btn>
								</div>
							</>
						) : (
							<p className="note">你已经签过这份草案了。想改条文可以重新起草（会让两边的签署都作废）；不想等可以让主会话否决，或由你重新起草替换。</p>
						)}
					</div>
				</Panel>
			) : null}

			<Panel
				title={view?.draft ? '重新起草（替换当前草案）' : '起草 0 级宪法'}
				sub="你写草案 → 递小纸条给主会话 → 两边都签才生效"
			>
				<div className="stack">
					<p className="note">
						{term('写成一条一条的红线（比如「1. 智能体不能自毁，也不能被自毁。」）。保存后草案写到 0级宪法/草案.md，并递小纸条给主会话，用它 propose_constitution / sign_constitution 查看与签署；替换草案会让之前的签署作废。')}
					</p>
					<label className="field field-block">
						草案正文
						<textarea
							rows={12}
							value={draftText}
							placeholder={'1. 智能体不能自毁，也不能被自毁。\n2. 触及红线内容，要商量，不能单独做决定。'}
							onChange={(e) => setDraftText(e.target.value)}
						/>
					</label>
					<label className="field field-block">
						起草 / 替换理由（可选）
						<input
							value={draftReason}
							maxLength={200}
							placeholder="为什么现在起草 / 改这一版"
							onChange={(e) => setDraftReason(e.target.value)}
						/>
					</label>
					<div className="row-actions">
						<Btn variant="primary" disabled={busy !== ''} onClick={() => saveDraft()}>
							{busy === 'draft' ? '保存中…' : view?.draft ? '保存并替换当前草案' : '保存草案并递小纸条给主会话'}
						</Btn>
						<Btn
							disabled={busy !== ''}
							onClick={() => {
								setDraftText(view?.draft ? view.draft.text : view?.content ?? '')
								setDraftReason(view?.draft?.reason ?? '')
							}}
						>
							还原
						</Btn>
					</div>
				</div>
			</Panel>

			{view && view.suggestions.length > 0 ? (
				<Panel title="可勾选的建议条文" sub="原来的 6 条模板只是建议，不再自动写进宪法">
					<div className="constitution-suggestions">
						{view.suggestions.map((s, i) => (
							<div key={i} className="constitution-suggestion">
								<span>{s}</span>
								<Btn variant="ghost" onClick={() => addSuggestion(s)}>
									加入草案
								</Btn>
							</div>
						))}
					</div>
				</Panel>
			) : null}

			{view ? (
				<Panel title="历史版本" sub={view.history.length > 0 ? view.history.length + ' 份旧版' : '还没有旧版'}>
					{view.history.length === 0 ? (
						<Empty title="还没有历史版本" hint="新版生效时，上一版会存进 0级宪法/历史/第N版.md" />
					) : (
						<table className="table">
							<thead>
								<tr>
									<th>版本</th>
									<th>文件</th>
								</tr>
							</thead>
							<tbody>
								{view.history.map((h) => (
									<tr key={h.name}>
										<td>{h.version ? '第 ' + h.version + ' 版' : '激活前'}</td>
										<td className="mono">{h.rel}</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
				</Panel>
			) : null}
		</div>
	)
}