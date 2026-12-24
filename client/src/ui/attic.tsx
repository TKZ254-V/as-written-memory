/**
 * 运行 → 阁楼：存放太久没用的记忆段和旧的一层原文（表层 / 里层）。
 *
 * - 整理入阁：按「记忆段多少天没用且关键词全为冷/沉」「原文早于多少天前」把够条件的旧物从档案楼搬进 阁楼/；
 * - 整理前先按当前输入框的值重新核对候选，确认框与实际入阁用同一份门槛；
 * - 册子：每次搬入都记一条——什么时候、把多久之前的多少东西搬了进来；搬错了可按这一条整笔搬回；
 * - 阁楼里的东西：可以直接翻开看（册子、记忆段、表 / 里原文）；
 * - 整个 阁楼/（连同册子）会随整屋打包 / 退房行李包一起带走。
 * @module
 */
import { useCallback, useEffect, useState } from 'react'
import type { AtticEntry, AtticReadResult, AtticView as AtticViewData } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, fmtBytes, fmtTime, Modal, Panel } from './primitives.tsx'

const msg = (e: unknown) => String((e as Error)?.message ?? e)
const MAX_DAYS = 3650

function clampDays(raw: string): number {
	const n = Number(raw)
	if (!Number.isFinite(n)) return 0
	return Math.min(MAX_DAYS, Math.max(0, Math.trunc(n)))
}

function ReadModal(props: { reading: AtticReadResult; onClose: () => void }) {
	const r = props.reading
	return (
		<Modal
			title={'阁楼 · ' + r.rel}
			width={720}
			onClose={props.onClose}
			body={
				<div className="stack">
					<p className="note">
						{fmtBytes(r.bytes)} · 文件时间 {r.mtime.slice(0, 16).replace('T', ' ')}
					</p>
					<pre className="doc">{r.content}</pre>
					{r.truncated ? <p className="note note-warn">文件较长，已截断显示。</p> : null}
				</div>
			}
			footer={<Btn onClick={props.onClose}>关闭</Btn>}
		/>
	)
}

export function AtticView(props: ViewProps) {
	const { service, toast, confirm, refresh, timeZone } = props
	const [view, setView] = useState<AtticViewData | null>(null)
	const [memoryDays, setMemoryDays] = useState('180')
	const [originalDays, setOriginalDays] = useState('90')
	const [busy, setBusy] = useState(false)
	const [checking, setChecking] = useState(false)
	const [restoring, setRestoring] = useState<string | null>(null)
	const [reading, setReading] = useState<AtticReadResult | null>(null)
	const [opening, setOpening] = useState<string | null>(null)

	const applyView = useCallback((next: AtticViewData, resetInputs = false) => {
		setView(next)
		if (resetInputs) {
			setMemoryDays(String(next.defaults.memoryDays))
			setOriginalDays(String(next.defaults.originalDays))
		}
	}, [])

	const load = useCallback(async () => {
		try {
			applyView(await service.attic(), true)
		} catch (e) {
			toast('读取阁楼失败：' + msg(e), 'err')
		}
	}, [service, toast, applyView])

	useEffect(() => {
		void load()
	}, [load])

	const preview = useCallback(async () => {
		try {
			applyView(await service.attic({ memoryDays: clampDays(memoryDays), originalDays: clampDays(originalDays) }))
		} catch (e) {
			toast('预览失败：' + msg(e), 'err')
		}
	}, [service, toast, applyView, memoryDays, originalDays])

	const sweep = async () => {
		if (!view || busy || checking || restoring !== null) return
		const mem = clampDays(memoryDays)
		const orig = clampDays(originalDays)
		// 改完门槛就点整理时，onBlur 的预览可能还没回来。这里先按当前输入框重新取一次预览，
		// 确认框的候选数、实际 atticSweep 的参数都用这一份，不拿旧 view 的候选数来确认。
		setChecking(true)
		let fresh: AtticViewData
		try {
			fresh = await service.attic({ memoryDays: mem, originalDays: orig })
			applyView(fresh)
		} catch (e) {
			toast('预览失败：' + msg(e), 'err')
			return
		} finally {
			setChecking(false)
		}
		const t = fresh.candidates.totals
		if (t.files === 0) {
			toast('按现在的门槛，没有够条件搬进阁楼的东西。', 'info')
			return
		}
		confirm({
			title: '整理入阁',
			body: (
				<div className="stack">
					<p>
						把 <strong>超过 {mem} 天没用、且关键词全为冷/沉档的 {t.segments} 段记忆段</strong> 和{' '}
						<strong>早于 {orig} 天前的 {t.originalDays} 天原文</strong>（表层 {t.tables} 份、里层 {t.inners} 份，共 {t.files} 个文件）搬进「阁楼/」。
					</p>
					<p className="note">
						搬走后这些内容不再出现在档案楼与 recall 的索引里；仍留在阁楼里可以翻开看。册子会记下这次的时间、门槛与数量。原文没有关键词，只按日期成对搬（表 + 里）；标了「不想提起」的记忆段，以及关键词含热/温或未收录、没有关键词的记忆段不会搬。
					</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusy(true)
					try {
						const res = await service.atticSweep({ memoryDays: mem, originalDays: orig })
						if (res.moved && res.entry) {
							const c = res.entry.counts
							toast(`已把 ${c.files} 个文件搬进阁楼，册子记下了这一笔。`, 'ok')
						} else {
							toast('没有搬任何东西，册子没有新增记录。', 'info')
						}
						await refresh()
						applyView(await service.attic({ memoryDays: mem, originalDays: orig }))
					} catch (e) {
						toast(msg(e), 'err')
					} finally {
						setBusy(false)
					}
				})()
			},
		})
	}

	const restore = (entry: AtticEntry) => {
		if (busy || checking || restoring !== null) return
		const c = entry.counts
		confirm({
			title: '从阁楼搬回',
			body: (
				<div className="stack">
					<p>
						把这一笔搬进阁楼的 <strong>{c.files} 个文件</strong>（记忆段 {c.segments} 段、原文 {c.originalDays} 天，表 {c.tables} 份 / 里 {c.inners} 份）按原路搬回档案楼，并删掉这条册子记录。
					</p>
					<p className="note">
						搬回后会重建索引，这些内容重新出现在档案楼和 recall 里。会先把整笔检查一遍：所有文件都还在阁楼、档案楼原处没有同名文件才动手；有一项不满足就整笔不动。中途失败会自动把已搬回的放回阁楼并恢复册子与索引。搬回去的是阁楼里现在的文件内容。
					</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setRestoring(entry.id)
					try {
						const res = await service.atticRestore({ entryId: entry.id })
						if (res.restored) {
							toast(`已把 ${res.files} 个文件搬回档案楼，册子删掉了这一条记录。`, 'ok')
						} else {
							toast('没有搬回任何东西。', 'info')
						}
						await refresh()
						applyView(await service.attic({ memoryDays: clampDays(memoryDays), originalDays: clampDays(originalDays) }))
					} catch (e) {
						toast(msg(e), 'err')
					} finally {
						setRestoring(null)
					}
				})()
			},
		})
	}

	const open = async (rel: string) => {
		setOpening(rel)
		try {
			setReading(await service.atticRead({ rel }))
		} catch (e) {
			toast('读取失败：' + msg(e), 'err')
		} finally {
			setOpening(null)
		}
	}

	if (!view) return <Panel title="阁楼">读取中…</Panel>

	const counts = view.counts
	const cand = view.candidates
	const t = cand.totals
	const storedRows: { key: string; kind: string; name: string; rel: string; bytes: number }[] = [
		...view.stored.segments.map((s) => ({
			key: 'seg-' + s.id,
			kind: '记忆段',
			name: s.id + '（' + s.date + '）',
			rel: s.rel,
			bytes: s.bytes,
		})),
		...view.stored.originals.flatMap((o) =>
			o.files.map((f) => ({
				key: 'orig-' + o.date + '-' + f.kind,
				kind: f.kind === 'table' ? '表层原文' : '里层原文',
				name: o.date,
				rel: f.rel,
				bytes: f.bytes,
			})),
		),
	]

	return (
		<div className="stack">
			<Panel
				title="阁楼"
				sub="存放太久没用的记忆段和旧的一层原文"
				actions={
					<>
						<Chip tone={counts.files > 0 ? 'accent' : 'mute'}>记忆段 {counts.segments} 段</Chip>
						<Chip tone={counts.files > 0 ? 'accent' : 'mute'}>
							原文 {counts.originalDays} 天（表 {counts.tables} / 里 {counts.inners}）
						</Chip>
						<Chip tone="mute">共 {counts.files} 个文件 · {fmtBytes(counts.bytes)}</Chip>
						<Btn variant="quiet" onClick={() => void load()}>
							刷新
						</Btn>
					</>
				}
			>
				<p className="note">
					{term(
						'保留期默认：记忆段 6 个月（按 30 天 / 月 = 180 天），原文 3 个月（90 天）。「太久没用」看记忆段最近一次被 recall 用到的时间（没被用过看写入时间）；原文没有关键词，只按日期判断、表 / 里成对搬。只有关键词至少有一个、且全部在钥匙扣里是「冷 / 沉」档的记忆段才参与迁移；含热 / 温档、未收录或没有关键词的不搬。搬进阁楼的内容不再出现在档案楼与 recall 索引里，仍在这里可以翻开；搬错了可以在册子里按一笔整笔搬回档案楼。整屋打包 / 退房行李包会把整个 阁楼/（连同册子）一起带走。',
					)}
				</p>
				<div className="chips">
					<Chip>册子 {view.book.length} 条记录</Chip>
					<Chip tone="mute">已记录使用时间的记忆段 {view.usageTracked} 条</Chip>
					{view.book.length > 0 ? (
						<Btn variant="quiet" onClick={() => void open('阁楼/册子.md')} disabled={opening === '阁楼/册子.md'}>
							翻开册子
						</Btn>
					) : null}
				</div>
			</Panel>

			<Panel title="整理入阁" sub="把够条件的旧物从档案楼搬进阁楼，并在册子上记一笔（默认保留期：记忆段 6 个月 · 原文 3 个月）">
				<div className="search-row">
					<label className="field">
						记忆段超过
						<input
							type="number"
							min={0}
							max={MAX_DAYS}
							value={memoryDays}
							onChange={(e) => setMemoryDays(e.target.value)}
							onBlur={() => void preview()}
						/>
						天没用
					</label>
					<label className="field">
						原文早于
						<input
							type="number"
							min={0}
							max={MAX_DAYS}
							value={originalDays}
							onChange={(e) => setOriginalDays(e.target.value)}
							onBlur={() => void preview()}
						/>
						天前
					</label>
					<Btn variant="quiet" onClick={() => void preview()} disabled={busy || checking || restoring !== null}>
						看看会搬什么
					</Btn>
					<Btn variant="primary" onClick={() => void sweep()} disabled={busy || checking || restoring !== null} title="会先按输入框里的门槛重新核对候选，再让你确认">
						{busy ? '正在整理…' : checking ? '正在核对…' : '整理入阁'}
					</Btn>
				</div>
				<p className="note">
					按现在的门槛（记忆段超过 {cand.memoryDays} 天没用；原文日期不晚于 {cand.originalCutoff}，即早于 {cand.originalDays} 天前）：
					{t.files === 0 ? (
						<span> 暂时没有够条件的东西。</span>
					) : (
						<span>
							{' '}
							可以搬 <strong>{t.segments} 段记忆段</strong>、
							<strong>
								{t.originalDays} 天原文（表层 {t.tables} 份 / 里层 {t.inners} 份）
							</strong>
							，共 {t.files} 个文件（{fmtBytes(t.bytes)}）。
						</span>
					)}
				</p>
				{t.segments > 0 ? (
					<ul className="note-list">
						{cand.segments.slice(0, 12).map((s) => (
							<li key={s.id}>
								{s.id}（{s.date}）· {s.ageDays} 天没用{s.lastUsedAt ? ` · 最近使用 ${fmtTime(s.lastUsedAt, timeZone)}` : ' · 没有使用记录'}
								{s.keywords?.length ? ` · 关键词：${s.keywords.join('、')}（冷/沉）` : ''}
							</li>
						))}
						{cand.segments.length > 12 ? <li>… 等共 {cand.segments.length} 段</li> : null}
					</ul>
				) : null}
				{t.originalDays > 0 ? (
					<ul className="note-list">
						{cand.originals.slice(0, 12).map((o) => (
							<li key={o.date}>
								{o.date}（{o.ageDays} 天前）· {o.files.map((f) => (f.kind === 'table' ? '表' : '里')).join(' / ')}
							</li>
						))}
						{cand.originals.length > 12 ? <li>… 等共 {cand.originalDays} 天</li> : null}
					</ul>
				) : null}
				<p className="note">记忆段需同时满足：超过门槛天数没用、关键词至少一个且全部为冷 / 沉档、未标「不想提起」。原文按日期判断，不看关键词，当天表 + 里成对搬；导入的「—导入.md」不算表 / 里，也不会搬。默认按 30 天 / 月折算：记忆段保留 6 个月（180 天），原文保留 3 个月（90 天）。整理中途失败会自动把已搬的文件放回原处并恢复册子与索引。</p>
			</Panel>

			<Panel title="册子" sub={view.book.length + ' 条搬入记录'}>
				{view.book.length === 0 ? (
					<Empty title="册子还是空的" hint="整理入阁之后，这里会记下什么时候、把多久之前的多少东西搬了进来" />
				) : (
					<table className="table">
						<thead>
							<tr>
								<th>什么时候</th>
								<th>把多久之前的</th>
								<th>搬了多少</th>
								<th>明细</th>
								<th>操作</th>
							</tr>
						</thead>
						<tbody>
							{view.book.map((entry) => {
								const segs = entry.items.filter((it) => it.kind === 'segment')
								const origs = entry.items.filter((it) => it.kind === 'original')
								return (
									<tr key={entry.id}>
										<td className="mono">{fmtTime(entry.at, timeZone)}</td>
										<td>
											记忆段：超过 {entry.memoryDays} 天没用且关键词全为冷/沉
											<br />
											原文：早于 {entry.originalDays} 天前（≤ {entry.originalCutoff}）
										</td>
										<td>
											记忆段 {entry.counts.segments} 段
											<br />
											原文 {entry.counts.originalDays} 天（表 {entry.counts.tables} / 里 {entry.counts.inners}）
											<br />
											共 {entry.counts.files} 个文件 · {fmtBytes(entry.counts.bytes)}
										</td>
										<td className="mono">
											{segs.length > 0 ? <div>记忆段：{segs.map((s) => (s.kind === 'segment' ? s.id : '')).join('、')}</div> : null}
											{origs.length > 0 ? <div>原文：{origs.map((o) => (o.kind === 'original' ? o.date : '')).join('、')}</div> : null}
										</td>
										<td>
											<Btn
												variant="quiet"
												onClick={() => restore(entry)}
												disabled={busy || checking || restoring !== null}
												title="把这一笔搬进阁楼的文件按原路整笔搬回档案楼"
											>
												{restoring === entry.id ? '搬回中…' : '搬回'}
											</Btn>
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				)}
				{view.book.length > 0 ? (
					<p className="note">
						册子文件在 <code>阁楼/册子.md</code>（机器版 <code>阁楼/册子.json</code>），随整屋 / 退房包一起带走。每一条的「搬回」会把那一笔搬进阁楼的文件按原路整笔放回档案楼、删掉这条记录并重建索引；中途失败会自动放回阁楼并恢复册子与索引。
					</p>
				) : null}
			</Panel>

			<Panel title="阁楼里的东西" sub={counts.files + ' 个文件'}>
				{storedRows.length === 0 ? (
					<Empty title="阁楼现在还空着" hint="整理入阁之后，搬进来的记忆段与原文会列在这里" />
				) : (
					<table className="table">
						<thead>
							<tr>
								<th>类型</th>
								<th>名称</th>
								<th>位置</th>
								<th>大小</th>
								<th />
							</tr>
						</thead>
						<tbody>
							{storedRows.map((row) => (
								<tr key={row.key}>
									<td>
										<Chip tone="mute">{row.kind}</Chip>
									</td>
									<td>{row.name}</td>
									<td className="mono">{row.rel}</td>
									<td className="mono">{fmtBytes(row.bytes)}</td>
									<td>
										<Btn variant="quiet" onClick={() => void open(row.rel)} disabled={opening === row.rel}>
											{opening === row.rel ? '翻开中…' : '翻开'}
										</Btn>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				)}
			</Panel>

			{reading ? <ReadModal reading={reading} onClose={() => setReading(null)} /> : null}
		</div>
	)
}
