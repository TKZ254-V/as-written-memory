/**
 * 检索：recall 的可视化预览。
 *
 * 界面里的检索不进入主会话上下文，也不计命中次数；真正的检索由主会话调用 recall。
 * @module
 */
import { useState } from 'react'
import type { RecallDepth, RecallResult } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { Btn, Chip, Empty, Panel } from './primitives.tsx'

const DEPTHS: { id: RecallDepth; name: string }[] = [
	{ id: 'keyring', name: '钥匙扣' },
	{ id: 'index', name: '索引' },
	{ id: 'segments', name: '记忆段' },
	{ id: 'originals', name: '原文' },
]

export function RecallView(props: ViewProps) {
	const { service, toast } = props
	const [query, setQuery] = useState('')
	const [depth, setDepth] = useState<RecallDepth>('segments')
	const [limit, setLimit] = useState(5)
	const [result, setResult] = useState<RecallResult | null>(null)
	const [busy, setBusy] = useState(false)

	const run = async () => {
		if (query.trim() === '') {
			toast('先写一个关键词', 'err')
			return
		}
		setBusy(true)
		try {
			setResult(await service.recall({ query, depth, limit }))
		} catch (e) {
			toast('检索失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	return (
		<div className="stack">
			<Panel title="检索" sub="这是 recall 的预览，不会进入主会话上下文">
				<div className="search-row">
					<input
						value={query}
						placeholder="关键词、人物、事件或日期，例如：私人日记 小纸条 / 2026-12-14"
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === 'Enter') void run()
						}}
					/>
					<div className="seg">
						{DEPTHS.map((d) => (
							<button key={d.id} className={depth === d.id ? 'is-on' : ''} onClick={() => setDepth(d.id)}>
								{d.name}
							</button>
						))}
					</div>
					<label className="field">
						条数
						<input
							type="number"
							min={1}
							max={20}
							value={limit}
							onChange={(e) => setLimit(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
						/>
					</label>
					<Btn variant="primary" disabled={busy} onClick={() => void run()}>
						检索
					</Btn>
				</div>
			</Panel>

			{result ? (
				<>
					<Panel title="① 命中的钥匙扣关键词" sub={result.matchedKeywords.length + ' 个'}>
						{result.matchedKeywords.length === 0 ? (
							<Empty title="没命中钥匙扣" hint="已退回索引按词匹配" />
						) : (
							<div className="chips">
								{result.matchedKeywords.map((k) => (
									<Chip key={k.keyword} tone="accent">
										{k.keyword} · {k.tier}
									</Chip>
								))}
							</div>
						)}
					</Panel>

					<Panel title="② 索引条目 → 记忆段" sub={result.segments.length + ' 条'}>
						{result.segments.length === 0 ? (
							<Empty title="没有匹配的记忆段" />
						) : (
							<ul className="stack-list">
								{result.segments.map((s) => (
									<li key={s.id ?? s.path} className="stack-item">
										<div className="stack-item-head">
											<span className="mono">{s.id}</span>
											<span className="muted">{s.date}</span>
											{s.match ? (
												<Chip tone="mute" title="只用于这次检索排序，不是给智能体打分">
													匹配度 {Math.round(s.match)}
												</Chip>
											) : null}
										</div>
										<div className="stack-item-title">{s.summary}</div>
										<div className="chips">
											{(s.keywords ?? []).map((k) => (
												<Chip key={k} tone="mute">
													{k}
												</Chip>
											))}
										</div>
										{s.content ? <details className="fold"><summary>展开正文</summary><pre className="doc">{s.content}</pre></details> : null}
									</li>
								))}
							</ul>
						)}
					</Panel>

					{result.originals.length > 0 ? (
						<Panel title="③ 原文片段" sub={result.originals.length + ' 段'}>
							<ul className="stack-list">
								{result.originals.map((o) => (
									<li key={o.path} className="stack-item">
										<div className="stack-item-head">
											<span className="mono">{o.path}</span>
											{o.truncated ? <Chip tone="warn">已截断</Chip> : null}
										</div>
										<pre className="doc">{o.excerpt}</pre>
									</li>
								))}
							</ul>
						</Panel>
					) : null}

					{result.notes.length > 0 ? (
						<Panel title="提示">
							<ul className="note-list">
								{result.notes.map((n) => (
									<li key={n}>{n}</li>
								))}
							</ul>
						</Panel>
					) : null}
				</>
			) : (
				<Panel title="寻回链">
					<Empty title="输入关键词开始" hint="关键词 → 钥匙扣 → 索引 → 记忆段 → 原文" />
				</Panel>
			)}
		</div>
	)
}
