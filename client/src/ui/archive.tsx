/**
 * 档案楼：按日期浏览 0 级宪法、一层、二层、三层、四层；可以在这里编辑共同日记与导入文件。
 *
 * - 四层（智能体的私人日记）默认折叠：记录它不打算主动公开的碎碎念；打开它等于管理员侧打开，必须先声明，声明会通知主会话。
 * - 三层（共同日记）：今天想对对方说的话、想表达的情绪；「## 智能体」只有阅读权限（那是主会话写的），「## 管理员」可以编辑并保存。旧版文件里的「## AI」段按「## 智能体」段读。
 * - 导入：把 .txt / .md 落到一到四层；一层并入当天的表/里原文；四层属于管理员侧修改，会通知主会话。
 * @module
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DayEntry, FileContent, ImportLayer, MemoryRestView, MonthView } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, Modal, Panel, Spinner, fmtTime } from './primitives.tsx'
import { expiryText, useNow } from '../window-time.ts'

type Layer = 'constitution' | 'layer1' | 'layer2' | 'layer3' | 'layer4'
type Kind = '表' | '里' | '导入'

const LAYERS: { id: Layer; name: string }[] = [
	{ id: 'constitution', name: '0 级宪法' },
	{ id: 'layer1', name: '一层 原文' },
	{ id: 'layer2', name: '二层 记忆段' },
	{ id: 'layer3', name: '三层 共同日记' },
	{ id: 'layer4', name: '四层 私人日记（智能体）' },
]

// literal = 提示里写的是文件里的固定段落名（「## 管理员」），不跟着称呼变
const IMPORT_LAYERS: { id: ImportLayer; name: string; hint: string; literal?: boolean }[] = [
	{ id: 'layer1', name: '一层 原文', hint: '并入当天的表层或里层原文（追加，不覆盖；rofm 重跑会保留）' },
	{ id: 'layer2', name: '二层 记忆段', hint: '新建一条记忆段并进索引' },
	{ id: 'layer3', name: '三层 共同日记', hint: '追加到「## 管理员」部分', literal: true },
	{ id: 'layer4', name: '四层 私人日记（智能体）', hint: '追加；这是管理员侧修改，会递小纸条给主会话' },
]

/** YYYY-MM-DD → YYYY年MM月DD日：保留月 / 日的两位补零，和档案楼文件名（如 2026年11月01日—表.md）同一口径。 */
const cnDate = (date: string) => {
	const y = date.slice(0, 4)
	const m = date.slice(5, 7)
	const d = date.slice(8, 10)
	return y + '年' + m + '月' + d + '日'
}

/** 导入块（与宿主 lib/imports.js 的标记一致）：保存时会原样保留，编辑框里不显示。 */
const IMPORT_BLOCK_RE = /<!-- rwss:import:begin -->[\s\S]*?<!-- rwss:import:end -->\n?/g

/** 把共同日记拆成两个部分。管理员段里的导入块不放进编辑框（宿主保存时会自动保留）。 */
function parseSections(text: string): { ai: string; admin: string; adminImports: string[] } {
	const out = { ai: '', admin: '', adminImports: [] as string[] }
	const parts = text.split(/^## /m)
	for (const part of parts.slice(1)) {
		const nl = part.indexOf('\n')
		const title = (nl < 0 ? part : part.slice(0, nl)).trim()
		const body = (nl < 0 ? '' : part.slice(nl + 1)).replace(/^\n+|\n+$/g, '')
		if (title === '智能体' || title === 'AI') out.ai = body
		else if (title === '管理员') {
			out.adminImports = body.match(IMPORT_BLOCK_RE) ?? []
			// 宿主侧拒绝带导入标记的保存内容（防伪造）：编辑框里只放管理员自己写的正文
			out.admin = body
				.replace(IMPORT_BLOCK_RE, '')
				.replace(/\n{3,}/g, '\n\n')
				.replace(/^\n+|\n+$/g, '')
		}
	}
	return out
}

function SharedDiaryEditor(props: {
	date: string
	content: string
	onSave: (section: '管理员', value: string) => Promise<void>
}) {
	const sections = useMemo(() => parseSections(props.content), [props.content])
	const [admin, setAdmin] = useState(sections.admin)
	const [busy, setBusy] = useState<string | null>(null)

	useEffect(() => {
		setAdmin(sections.admin)
	}, [sections])

	const save = async (section: '管理员', value: string) => {
		setBusy(section)
		try {
			await props.onSave(section, value)
		} finally {
			setBusy(null)
		}
	}

	return (
		<div className="diary-editor">
			<section className="diary-col">
				<header className="diary-col-head">
					<span className="diary-col-title">## 智能体</span>
					<span className="muted">{term('主会话写的部分；管理员只有阅读权限')}</span>
				</header>
				<pre className="doc diary-readonly">{sections.ai || '（空）'}</pre>
			</section>
			<section className="diary-col">
				<header className="diary-col-head">
					<span className="diary-col-title">## 管理员</span>
					<span className="muted">你的部分</span>
				</header>
				<textarea value={admin} onChange={(e) => setAdmin(e.target.value)} rows={10} placeholder="（空）" />
				{sections.adminImports.length > 0 ? (
					<details className="diary-imports">
						<summary className="muted">已导入的内容（{sections.adminImports.length} 块，保存时自动保留）</summary>
						<pre className="doc diary-readonly">
							{sections.adminImports.map((b) => b.replace(IMPORT_BLOCK_RE, '').replace(/^\n+|\n+$/g, '')).join('\n\n')}
						</pre>
					</details>
				) : null}
				<div className="diary-col-foot">
					<Btn variant="primary" disabled={busy !== null || admin === sections.admin} onClick={() => void save('管理员', admin)}>
						{busy === '管理员' ? '保存中…' : '保存我的部分'}
					</Btn>
				</div>
			</section>
		</div>
	)
}

function ImportModal(props: {
	defaultDate: string
	service: ViewProps['service']
	toast: ViewProps['toast']
	onClose: () => void
	onDone: () => Promise<void>
}) {
	const [layer, setLayer] = useState<ImportLayer>('layer3')
	const [target, setTarget] = useState<'table' | 'inner'>('table')
	const [date, setDate] = useState(props.defaultDate)
	const [file, setFile] = useState<{ name: string; text: string } | null>(null)
	const [keywords, setKeywords] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const current = IMPORT_LAYERS.find((l) => l.id === layer)

	const pick = async (file: File | undefined) => {
		setError(null)
		if (!file) return
		if (!/\.(txt|md)$/i.test(file.name)) {
			setError('只支持 .txt 或 .md 文件')
			return
		}
		const text = await file.text()
		if (text.length > 2 * 1024 * 1024) {
			setError('文件太大（上限 2 MB）')
			return
		}
		setFile({ name: file.name, text })
	}

	const submit = async () => {
		if (!file) {
			setError('先选一个 .txt 或 .md 文件')
			return
		}
		setBusy(true)
		setError(null)
		try {
			const res = await props.service.importFile({
				layer,
				date,
				fileName: file.name,
				content: file.text,
				keywords: layer === 'layer2' ? keywords.split(/[、,，\s]+/).filter(Boolean).slice(0, 5) : undefined,
				target: layer === 'layer1' ? target : undefined,
			})
			props.toast('已导入：' + res.path, 'ok')
			if (res.notified) props.toast(term('四层属于管理员侧修改，已经递小纸条给主会话了'), 'info')
			await props.onDone()
			props.onClose()
		} catch (e) {
			setError(String((e as Error).message))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Modal
			title="导入文件"
			width={560}
			onClose={props.onClose}
			body={
				<div className="stack">
					<label className="field field-block">
						导入到
						<select value={layer} onChange={(e) => setLayer(e.target.value as ImportLayer)}>
							{IMPORT_LAYERS.map((l) => (
								<option key={l.id} value={l.id}>
									{l.name}
								</option>
							))}
						</select>
					</label>
					{current ? <p className="note">{current.literal ? current.hint : term(current.hint)}</p> : null}
					{layer === 'layer1' ? (
						<label className="field field-block">
							导入成
							<select value={target} onChange={(e) => setTarget(e.target.value as 'table' | 'inner')}>
								<option value="table">表层原文（只有对话）</option>
								<option value="inner">里层原文（对话 + 工具调用）</option>
							</select>
						</label>
					) : null}
					<label className="field field-block">
						日期
						<input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
					</label>
					<label className="field field-block">
						文件
						<input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(e) => void pick(e.target.files?.[0])} />
					</label>
					{file ? (
						<p className="note">
							已选 <code>{file.name}</code>（{file.text.length} 字符）
						</p>
					) : null}
					{layer === 'layer2' ? (
						<label className="field field-block">
							关键词
							<input
								value={keywords}
								placeholder="用顿号或空格分隔，最多 5 个"
								onChange={(e) => setKeywords(e.target.value)}
							/>
						</label>
					) : null}
					{error ? <p className="note note-warn">{error}</p> : null}
					<p className="note">导入是写操作，会记进记事簿；文件按 UTF-8 读取。</p>
				</div>
			}
			footer={
				<>
					<Btn onClick={props.onClose}>取消</Btn>
					<Btn variant="primary" disabled={busy} onClick={() => void submit()}>
						{busy ? '导入中…' : '导入'}
					</Btn>
				</>
			}
		/>
	)
}

export function ArchiveView(props: ViewProps) {
	const { service, toast, confirm, timeZone } = props
	const nowTick = useNow()
	const [month, setMonth] = useState('') // 空串 = 还没拿到月份；首次加载用宿主返回的当前月（不写死某年某月）
	const [monthView, setMonthView] = useState<MonthView | null>(null)
	const [selected, setSelected] = useState<string | null>(null)
	const [layer, setLayer] = useState<Layer>('layer1')
	const [kind, setKind] = useState<Kind>('表')
	const [content, setContent] = useState<FileContent | null>(null)
	const [loading, setLoading] = useState(false)
	const [declared, setDeclared] = useState<{ rel: string; expiresAt: string } | null>(null)
	const [segmentIndex, setSegmentIndex] = useState(0)
	const [importing, setImporting] = useState(false)
	const [memoryRest, setMemoryRest] = useState<MemoryRestView | null>(null)
	const [restBusy, setRestBusy] = useState(false)

	const load = useCallback(async () => {
		setLoading(true)
		try {
			// month 为空时让宿主按它自己的时区给当前月；之后输入框显示服务器回报的月份。
			// 传空对象而不是 undefined：Remote 通道的有参方法要求实参必须存在（HTTP 桥会自己补 {},
			// 但 Remote 不会），否则首次打开档案楼会报「方法 dates 需要参数」，日期列表为空。
			const view = await service.dates(month ? { month } : {})
			setMonthView(view)
			if (!month && view.month) setMonth(view.month)
			if (!selected && view.days.length > 0) setSelected(view.days[0].date)
			if (selected && !view.days.some((d) => d.date === selected)) setSelected(view.days[0]?.date ?? null)
		} catch (e) {
			toast('读取日期失败：' + String((e as Error).message), 'err')
		} finally {
			setLoading(false)
		}
	}, [service, month, selected, toast])

	const loadMemoryRest = useCallback(
		async (opts?: { silent?: boolean }) => {
			try {
				setMemoryRest(await service.memoryRest())
			} catch (e) {
				if (!opts?.silent) toast('读取「不想提起」失败：' + String((e as Error).message), 'err')
			}
		},
		[service, toast],
	)

	useEffect(() => {
		if (layer === 'layer2') void loadMemoryRest({ silent: true })
	}, [layer, selected, loadMemoryRest])

	useEffect(() => {
		void load()
	}, [load])

	const day: DayEntry | undefined = useMemo(
		() => monthView?.days.find((d) => d.date === selected),
		[monthView, selected],
	)

	/** 当前层级对应的文件相对路径。 */
	const relFor = useCallback((l: Layer, d: DayEntry | undefined, k: Kind): string | undefined => {
		if (l === 'constitution') return 'AGENTS.md'
		if (!d) return undefined
		const cn = cnDate(d.date)
		if (l === 'layer1') {
			const y = d.date.slice(0, 4)
			const m = d.date.slice(5, 7)
			// 旧版本留下的「—导入」文件；新导入的内容并入表/里，不再单独成栏
			if (k === '导入') return d.imported ? '档案楼/一层/' + y + '年—' + m + '月/' + cn + '—导入.md' : undefined
			const suffix = k === '表' ? '—表.md' : '—里.md'
			return '档案楼/一层/' + y + '年—' + m + '月/' + cn + suffix
		}
		if (l === 'layer2') return undefined
		if (l === 'layer3') return '档案楼/三层/' + cn + '.md'
		return '档案楼/四层/' + cn + '.md'
	}, [])

	const open = useCallback(
		async (rel: string, needsDeclare: boolean) => {
			if (needsDeclare) {
				confirm({
					title: '跟它说一声，再看这一天的私人日记',
					body: (
						<div className="stack">
							<p>{term('这是智能体不打算主动公开的碎碎念。看「')}{rel}{term('」之前先跟它说一声——它会知道，也会进入它的上下文。')}</p>
							<p className="note">窗口内的访问与改动只记进记事簿，不再重复打扰；窗口过后再动它会照常告诉主会话。</p>
						</div>
					),
					onOk: () => {
						void (async () => {
							try {
								const res = await service.declareOpen({ rel })
								setDeclared({ rel, expiresAt: res.expiresAt })
								toast('已经跟它说一声了（小纸条：' + res.delivered + '）', 'ok')
								const file = await service.read({ rel })
								setContent(file)
							} catch (e) {
								toast('小纸条没递到主会话：' + String((e as Error).message), 'err')
							}
						})()
					},
				})
				return
			}
			try {
				const file = await service.read({ rel })
				setContent(file)
			} catch (e) {
				setContent(null)
				const message = String((e as Error).message ?? e)
				if (!message.includes('不存在')) toast('读取失败：' + message, 'err')
			}
		},
		[confirm, service, toast],
	)

	const segmentsForDay = useMemo(() => {
		if (!day || layer !== 'layer2') return []
		if (Array.isArray(day.segmentFiles)) return day.segmentFiles
		const out: string[] = []
		for (let i = 1; i <= day.segments; i++) {
			out.push('档案楼/二层/' + cnDate(day.date) + '-' + String(i).padStart(2, '0') + '.md')
		}
		return out
	}, [day, layer])

	useEffect(() => {
		const rel = layer === 'layer2' ? segmentsForDay[segmentIndex] : relFor(layer, day, kind)
		if (!rel) {
			setContent(null)
			return
		}
		// 声明只对声明过的那一份日记有效：切到别的日期要重新声明
		if (layer === 'layer4' && !(declared && declared.rel === rel)) {
			setContent(null)
			return
		}
		void open(rel, false)
	}, [layer, day, kind, relFor, declared, open, segmentsForDay, segmentIndex])

	const requestRestOpen = useCallback(() => {
		confirm({
			title: '跟它说一声，请求翻开「不想提起」的记忆',
			body: (
				<div className="stack">
					<p>
						{term('这些记忆段被主会话收了起来：默认不列标题、不摘要，recall 也不主动翻。想翻开得先取得它的同意；它愿意后，你可以在 30 分钟窗口内看到，窗口过后会自动重新折起来。')}
					</p>
					<p className="note">记忆段还在档案里，不是删除；同意前不会展示任何内容。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setRestBusy(true)
					try {
						const res = await service.requestMemoryRestOpen({})
						toast('已经跟它说一声了（小纸条：' + res.delivered + '）。等它同意后点「刷新」就能翻开。', 'ok')
						await loadMemoryRest()
					} catch (e) {
						toast('请求没递出去：' + String((e as Error).message), 'err')
					} finally {
						setRestBusy(false)
					}
				})()
			},
		})
	}, [confirm, service, toast, loadMemoryRest])

	const saveShared = useCallback(
		async (section: '管理员', value: string) => {
			if (!day) return
			try {
				await service.writeSharedDiary({ date: day.date, section, content: value })
				toast('共同日记「## ' + section + '」已保存', 'ok')
				const file = await service.read({ rel: relFor('layer3', day, kind) as string })
				setContent(file)
			} catch (e) {
				toast('保存失败：' + String((e as Error).message), 'err')
			}
		},
		[day, service, toast, relFor, kind],
	)

	const layer4Rel = layer === 'layer4' ? relFor('layer4', day, kind) : undefined
	const declaredHere = Boolean(declared && layer4Rel && declared.rel === layer4Rel)
	const privateLocked = layer === 'layer4' && !declaredHere

	return (
		<div className="archive">
			<aside className="archive-left">
				<div className="archive-month">
					<input
						type="month"
						value={month}
						onChange={(e) => {
							setMonth(e.target.value)
							setSelected(null)
						}}
					/>
					{loading ? <Spinner label="" /> : null}
				</div>
				<ul className="day-list">
					{(monthView?.days ?? []).map((d) => (
						<li key={d.date}>
							<button
								className={['day', selected === d.date ? 'is-on' : ''].filter(Boolean).join(' ')}
								onClick={() => {
									setSelected(d.date)
									setSegmentIndex(0)
								}}
							>
								<span className="day-date">{d.date.slice(5)}</span>
								<span className="day-week">{d.weekday}</span>
								<span className="day-dots">
									<i className={'dot dot-table' + (d.table ? ' on' : '')} title="表层原文" />
									<i className={'dot dot-inner' + (d.inner ? ' on' : '')} title="里层原文" />
									<i className={'dot dot-imported' + (d.imported ? ' on' : '')} title="导入的原文" />
									<i className={'dot dot-seg' + (d.segments > 0 ? ' on' : '')} title={'记忆段 ' + d.segments} />
									<i className={'dot dot-diary' + (d.shared ? ' on' : '')} title="共同日记" />
									<i className={'dot dot-private' + (d.private ? ' on' : '')} title="智能体的私人日记" />
								</span>
							</button>
						</li>
					))}
					{monthView && monthView.days.length === 0 ? <Empty title="这个月还没有归档" /> : null}
				</ul>
				<Btn onClick={() => setImporting(true)} full>
					导入文件…
				</Btn>
			</aside>

			<section className="archive-right">
				<div className="tabs">
					{LAYERS.map((l) => (
						<button
							key={l.id}
							className={['tab', layer === l.id ? 'is-on' : ''].filter(Boolean).join(' ')}
							onClick={() => {
								setLayer(l.id)
								setSegmentIndex(0)
							}}
						>
							{l.name}
						</button>
					))}
					{layer === 'layer1' ? (
						<span className="seg">
							{/* 导入的原文已经并入表/里；只有旧档案里还留着「—导入」文件时才显示这一栏 */}
							{(day?.imported ? (['表', '里', '导入'] as Kind[]) : (['表', '里'] as Kind[])).map((k) => (
								<button
									key={k}
									className={kind === k ? 'is-on' : ''}
									onClick={() => setKind(k)}
									title={k === '导入' ? '旧版本留下的「—导入」原文；新导入的内容并入表/里' : undefined}
								>
									{k}
								</button>
							))}
						</span>
					) : null}
				</div>

				{layer === 'layer2' && memoryRest && memoryRest.count > 0 ? (
					<details className="rest-panel">
						<summary className="rest-summary">
							<span>不想提起</span>
							<span className="rest-count">（{memoryRest.count} 段）</span>
							{memoryRest.unlocked ? (
								<Chip tone="ok">
									它已经同意{memoryRest.items.length < memoryRest.count ? `其中 ${memoryRest.items.length} 段` : ''}
									{memoryRest.expiresAt ? ' · ' + expiryText(memoryRest.expiresAt, timeZone, nowTick) : ''}
								</Chip>
							) : memoryRest.requested ? (
								<Chip tone="warn">已请求 · 等它同意</Chip>
							) : memoryRest.declinedToday ? (
								<Chip tone="mute">它说今天先不想翻</Chip>
							) : (
								<Chip tone="mute">要它同意才翻开</Chip>
							)}
						</summary>
						<div className="rest-body">
							{memoryRest.unlocked ? (
								<>
									<p className="note">
										{term('它已经同意翻开这些记忆段：')}
										{memoryRest.expiresAt ? expiryText(memoryRest.expiresAt, timeZone, nowTick) : '—'}
										{term('；窗口过后会重新折起来。')}
									</p>
									{memoryRest.items.length === 0 ? (
										<Empty title="窗口内没有可翻开的记忆段" />
									) : (
										memoryRest.items.map((it) => (
											<article key={it.id} className="rest-item">
												<header className="rest-item-head">
													<span className="mono">{it.date ?? it.id}</span>
													<code>{it.path}</code>
												</header>
												<pre className="doc">{it.content}</pre>
											</article>
										))
									)}
									<div className="row-actions">
										<Btn onClick={() => void loadMemoryRest()}>刷新</Btn>
									</div>
								</>
							) : (
								<div className="locked">
									<p>
										{term('这里收着主会话标了「不想提起」的记忆段：不列标题、不摘要，recall 也默认跳过。想翻开要先问它一句、取得同意；它同意后，你能在 30 分钟窗口内看到，窗口过后会重新折起来。')}
									</p>
									{memoryRest.declinedToday ? (
										<p className="note">
											它今天先不想翻开{memoryRest.declinedReason ? '——「' + memoryRest.declinedReason + '」' : ''}。今天就不再问它了，明天还想看再说。记忆段还在档案里，没有被删。
										</p>
									) : memoryRest.requested ? (
										<p className="note">
											已经跟它说一声了
											{memoryRest.requestedAt ? '（' + fmtTime(memoryRest.requestedAt, timeZone) + '）' : ''}
											，等它同意后点「刷新」。
										</p>
									) : null}
									<div className="row-actions">
										{memoryRest.declinedToday ? null : (
											<Btn variant="primary" disabled={restBusy} onClick={requestRestOpen}>
												{restBusy ? '说着…' : memoryRest.requested ? '再说一声' : '跟它说一声，请求翻开'}
											</Btn>
										)}
										<Btn onClick={() => void loadMemoryRest()}>刷新</Btn>
									</div>
								</div>
							)}
						</div>
					</details>
				) : null}

				{layer === 'layer2' && segmentsForDay.length > 0 ? (
					<div className="seg-list">
						{segmentsForDay.map((rel, i) => (
							<button
								key={rel}
								className={['seg-item', segmentIndex === i ? 'is-on' : ''].join(' ')}
								onClick={() => setSegmentIndex(i)}
							>
								{rel.split('/').pop()}
							</button>
						))}
					</div>
				) : null}

				{privateLocked ? (
					<Panel title="四层 · 智能体的私人日记">
						<div className="locked">
							<p>{term('这是智能体不打算主动公开的碎碎念，默认折着。看之前先跟它说一声，它会知道。')}</p>
							<Btn variant="primary" onClick={() => void open(relFor('layer4', day, kind) as string, true)}>
								跟它说一声
							</Btn>
						</div>
					</Panel>
				) : (
					<Panel
						title={layer === 'constitution' ? '0 级宪法' : day ? cnDate(day.date) : '内容'}
						sub={content ? <code>{content.rel}</code> : undefined}
						actions={
							content ? (
								<>
									{content.truncated ? <Chip tone="warn">已截断</Chip> : null}
									{content.privateDiary ? <Chip tone="accent">智能体的私人日记</Chip> : null}
									{declaredHere && declared ? <Chip tone="ok">已跟它说一声 · {expiryText(declared.expiresAt, timeZone, nowTick)}</Chip> : null}
								</>
							) : null
						}
					>
						{layer === 'layer1' ? (
							<p className="note">{term('一层原文：原文对话和当时的做法（表 / 里）。')}</p>
						) : layer === 'layer2' ? (
							<p className="note">{term('记忆段：发生时间 + 事件 + 当时滋味；可写可空，参与 recall 召回。')}</p>
						) : layer === 'layer3' && day ? (
							<p className="note">{term('共同日记：今天想对对方说的话、想表达的情绪；智能体与管理员各一段。')}</p>
						) : layer === 'layer4' ? (
							<p className="note">{term('智能体的私人日记：它不打算主动公开的碎碎念；你看过或改过，它会知道。')}</p>
						) : null}
						{!content ? (
							<Empty title="这里还没有内容" hint="等 rofm 跑过一次，或主会话写一条记忆段" />
						) : layer === 'layer3' && day ? (
							<SharedDiaryEditor date={day.date} content={content.content} onSave={saveShared} />
						) : (
							<pre className="doc">{content.content}</pre>
						)}
					</Panel>
				)}
			</section>

			{importing ? (
				<ImportModal
					defaultDate={selected ?? (month ? month + '-01' : '')}
					service={service}
					toast={toast}
					onClose={() => setImporting(false)}
					onDone={async () => {
						await load()
						if (day) {
							const rel = relFor(layer, day, kind)
							if (rel) await open(rel, false)
						}
					}}
				/>
			) : null}
		</div>
	)
}
