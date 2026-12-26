/**
 * 人格模块：我是谁 / 我这个人 / 印象卡，外加管理员写的「人对你的印象卡」与作息表。
 *
 * 三份人格默认不显示（和私人日记一样）：想看先声明，声明会通知主会话（智能体）。
 * 管理员可以把现成的 .md / .txt 导入进来——只追加，不覆盖智能体已经写下的内容；
 * 导入同样会通知主会话。界面不提供直接编辑。
 *
 * 「人对你的印象卡」是另一份：管理员写、主会话只读；只留一个框——管理员对智能体的看法，
 * 不是小结、不追加观察；管理员随时可以整段重写。
 * @module
 */
import { useCallback, useEffect, useState } from 'react'
import type {
	HumanImpressionView,
	PersonaFile,
	PersonaImportInfo,
	PersonaKind,
	ScheduleEntry,
	ScheduleView,
} from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, Modal, Panel, fmtTime } from './primitives.tsx'
import { ScheduleCalendarPanel } from './schedule-calendar.tsx'
import { expiryText, useNow } from '../window-time.ts'

const HINTS: Record<string, string> = {
	identity: '身份与位置',
	habits: '行为习惯与喜好 · 含可选小节 ## 小习惯 与 ## 称呼',
	impression: '主会话对管理员的印象 · ## 现在怎么看 / ## 新看到的',
}

const SLOT_LABEL: Record<string, string> = { wake: '醒来', sleep: '睡觉', meal: '吃饭' }

const msg = (e: unknown) => String((e as Error)?.message ?? e)

/** 大文件阈值：超过这个大小先弹一次确认，防手滑把整本书追加进人格文件。 */
const BIG_IMPORT_BYTES = 200 * 1024

/** 导入前的风险提示（有内容才需要二次确认；没有就一步导入）。 */
function importWarnings(text: string, bytes: number): string[] {
	const out: string[] = []
	if (/^ {0,3}#\s/m.test(text)) {
		out.push('文件里含有一级标题（行首的“# …”）：导入时会自动转义成普通文字（“\\# …”），不会变成人格文件的标题。')
	}
	if (bytes > BIG_IMPORT_BYTES) {
		out.push('文件较大（' + (bytes / 1024).toFixed(0) + ' KB）：导入后主会话每次读人格都会带上这些内容，确认要整块追加吗？')
	}
	return out
}

function ImportPersonaModal(props: {
	file: PersonaFile
	service: ViewProps['service']
	toast: ViewProps['toast']
	onClose: () => void
	onDone: () => Promise<void>
}) {
	const [picked, setPicked] = useState<{ name: string; text: string; bytes: number; warnings: string[] } | null>(null)
	const [confirming, setConfirming] = useState(false)
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const pick = async (file: File | undefined) => {
		setError(null)
		setConfirming(false)
		if (!file) return
		if (!/\.(txt|md)$/i.test(file.name)) {
			setError('只支持 .txt 或 .md 文件')
			return
		}
		const text = await file.text()
		const bytes = new TextEncoder().encode(text).length
		if (bytes > 2 * 1024 * 1024) {
			setError('文件太大（上限 2 MB）')
			return
		}
		setPicked({ name: file.name, text, bytes, warnings: importWarnings(text, bytes) })
	}

	const doImport = async () => {
		if (!picked) return
		setBusy(true)
		setError(null)
		try {
			const res = await props.service.importPersona({
				kind: props.file.kind as PersonaKind,
				fileName: picked.name,
				content: picked.text,
			})
			props.toast('已导入到「' + res.title + '」：' + res.path, 'ok')
			if (res.queued === true || res.notified === 'queued') {
				props.toast('主会话当前不在线：小纸条已排队，主会话下次上线（或新建会话）时才会看到这次导入。', 'info')
			} else {
				props.toast(term('导入是管理员侧修改，已经跟它说一声了（小纸条：') + (res.notified ?? 'followup') + '）', 'info')
			}
			await props.onDone()
			props.onClose()
		} catch (e) {
			setError(msg(e))
			setConfirming(false)
		} finally {
			setBusy(false)
		}
	}

	const submit = () => {
		if (!picked) {
			setError('先选一个 .txt 或 .md 文件')
			return
		}
		if (picked.warnings.length > 0 && !confirming) {
			setConfirming(true)
			return
		}
		void doImport()
	}

	return (
		<Modal
			title={'导入到「' + props.file.title + '」'}
			width={560}
			onClose={props.onClose}
			body={
				<div className="stack">
					<p className="note">
						导入内容会追加在主会话已经写下的内容之后，不会覆盖原文；每次导入包在一个带 id 的固定边界标记块里，正文行首的 # 标题会自动转义。文件按 UTF-8 读取。
					</p>
					<label className="field field-block">
						文件
						<input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(e) => void pick(e.target.files?.[0])} />
					</label>
					{picked ? (
						<p className="note">
							已选 <code>{picked.name}</code>（{(picked.bytes / 1024).toFixed(1)} KB）
						</p>
					) : null}
					{confirming && picked ? (
						<div className="note note-warn">
							<p>导入前请确认：</p>
							<ul>
								{picked.warnings.map((w) => (
									<li key={w}>{w}</li>
								))}
							</ul>
						</div>
					) : null}
					{error ? <p className="note note-warn">{error}</p> : null}
					<p className="note">导入是写操作，会记进记事簿并递张小纸条给主会话；主会话不在线时小纸条会排队，等它下次上线才看到。</p>
				</div>
			}
			footer={
				<>
					<Btn onClick={confirming ? () => setConfirming(false) : props.onClose}>{confirming ? '返回' : '取消'}</Btn>
					<Btn variant="primary" disabled={busy} onClick={() => submit()}>
						{busy ? '导入中…' : confirming ? '确认追加' : '导入'}
					</Btn>
				</>
			}
		/>
	)
}

/**
 * 作息表：当前主桌安排的生活表（时间 + 事件 + 管理员是否可见）。
 *
 * 到点只会提醒主会话——是提醒，不是任务。
 * 全屋共用一张表，同一个 HH:mm 只能有一条；增删与同意都只有当前主桌能做。
 * 管理员不可见的条目要两把钥匙：管理员声明 + 当前主桌同意（agree_schedule）。
 */
function SchedulePanel(props: { service: ViewProps['service']; toast: ViewProps['toast']; confirm: ViewProps['confirm'] }) {
	const { service, toast, confirm } = props
	const [view, setView] = useState<ScheduleView | null>(null)
	const [declaring, setDeclaring] = useState<string | null>(null)

	const load = useCallback(async () => {
		try {
			setView(await service.schedule())
		} catch (e) {
			toast('读取作息表失败：' + msg(e), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	// 已声明、还没等到主会话同意：轮询一下，同意到了自动显示
	const waiting = Boolean(view?.entries.some((e) => e.declared && !e.agreed && e.locked))
	useEffect(() => {
		if (!waiting) return
		const timer = setInterval(() => void load(), 1500)
		return () => clearInterval(timer)
	}, [waiting, load])

	const declare = (entry: ScheduleEntry) => {
		confirm({
			title: '想看看这一条：跟它说一声',
			body: (
				<div className="stack">
					<p>{term('这一条是标了「管理员不可见」的作息。跟它说一声会递张小纸条给当前主桌；主桌同意（调用 agree_schedule）之后，这里才显示内容。')}</p>
					<p className="note">{term('同意按这一条生效：别的条目仍然要单独说、单独同意。')}</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setDeclaring(entry.id)
					try {
						const res = await service.declareOpen({ rel: '作息表/' + entry.id })
						toast('已经跟它说一声了，等当前主桌同意（小纸条：' + res.delivered + '）', 'ok')
						await load()
					} catch (e) {
						toast('小纸条没递到主会话：' + msg(e), 'err')
					} finally {
						setDeclaring(null)
					}
				})()
			},
		})
	}

	if (!view) return <Panel title="作息表">读取中…</Panel>

	const fmtSleep = (mins: number | null) => {
		if (mins === null) return ''
		const h = Math.floor(mins / 60)
		const m = mins % 60
		if (h > 0 && m > 0) return `${h} 小时 ${m} 分钟`
		if (h > 0) return `${h} 小时`
		return `${m} 分钟`
	}
	const foundationIssues = view.foundation.issues ?? []
	const tomorrowWake = view.foundation.tomorrowWake ?? null
	const isInherited = (id: string) => view.entries.find((entry) => entry.id === id)?.inherited === true

	return (
		<>
			{view.calendar ? <ScheduleCalendarPanel calendar={view.calendar} relayActive={view.relay?.active} /> : null}
			<Panel
				title="作息表"
			sub={`今天 ${view.day.slice(5)} · ${view.entries.length} 条 · 只读`}
			actions={
				<Btn variant="quiet" onClick={() => void load()}>
					刷新
				</Btn>
			}
			>
			{view.relay?.active ? (
				<p className="note note-warn">
					{term('醒睡接力启用后，旧的醒来只作参考；睡觉时间会在设置时自动补 / 对齐接力里的下一棒睡下，接力里缺睡下时也会按它自动补上（手动另定的睡下不覆盖）。实际醒睡看上面的醒睡日历与接力（set_next_wake_sleep）；下面的旧表仍可改。')}
				</p>
			) : null}
			<p className="note">
				{term('作息表不绑哪张桌：全屋同一份，各桌都可读，只有当前主桌能改（工具 add_schedule / update_schedule / remove_schedule / plan_today / set_tomorrow_wake）。1.6.0 起分底表与当天：每天第一次醒来后可以按今天排，默认改今天（第一次改会先抄一份底表成今天的草稿，不动底表）；想改长期底表传 scope="base"。1.6.1 起醒来 / 睡觉 / 吃饭三类地基可以各自选「照旧」或今天改一下：用 plan_today 选，照旧的项跟着底表当前值走；三项都照旧也算今天排过。时间 + 事件 + 管理员是否可见；同一张表里同一 HH:mm 只能有一条。到点只会提醒主会话——只是提醒，不是任务；吃饭提醒时去画画、写书也可以。')}
			</p>
			<p className="note">
				{term('地基自带留白：起床 15 分钟、每顿吃饭 30 分钟、睡觉到醒来至少 5 小时；地基彼此不重叠，睡觉到醒来这一整段不排自由条目（起床 / 吃饭的留白里可以放自由条目）。每天日终会轻轻问一句「明天要不要晚点起床？」，说好了只改明天一天。')}
			</p>
			<p className="note">
				{term('错过没送到的提醒（吃饭 / 自由纸条）会在主会话下次醒来或回到主桌时合成一份补上；睡觉错过了不补。已经送到、只是没照做的，不追也不补——提醒不是任务。')}
			</p>
			<p className="note">
				{term('自由条目的时长是可选的（durationMinutes，分钟）：不填就只是提醒；填了也只作参考，不催结束、不强制，排满了或和别的条目重叠也不会被拒绝保存。')}
			</p>
			<div className="chips" style={{ marginBottom: 10 }}>
				<Chip tone={view.planned ? 'ok' : 'mute'}>
					{view.planned ? `今天（${view.day.slice(5)}）已经排过` : '今天还没安排 · 先照底表走'}
				</Chip>
				<Chip tone="mute">底表 {view.baseCount} 条</Chip>
				<Chip tone={view.foundation.complete ? 'ok' : 'warn'}>
					{view.foundation.complete
						? '地基都就位：醒来 / 睡觉成对 · 吃饭至少一条'
						: view.foundation.missing.length > 0
							? '地基还缺：' + (view.foundation.missingLabels.join('、') || view.foundation.missing.join('、'))
							: '地基还要调一下'}
				</Chip>
				{view.foundation.wake ? <Chip tone="mute">醒来 {view.foundation.wake.time} · {isInherited(view.foundation.wake.id) ? term('照旧') : term('今天')} · 起床缓冲 15 分钟（醒来清单挂在这条上）</Chip> : null}
				{view.foundation.sleep ? (
					<Chip tone="mute">
						睡觉 {view.foundation.sleep.time} · {isInherited(view.foundation.sleep.id) ? term('照旧') : term('今天')}
						{view.foundation.sleepMinutes !== null ? ` · 睡到醒来 ${fmtSleep(view.foundation.sleepMinutes)}` : ''}
					</Chip>
				) : null}
				{view.foundation.meals.map((m) => (
					<Chip key={m.id} tone="mute">
						吃饭 {m.time} · {isInherited(m.id) ? term('照旧') : term('今天')} · 30 分钟
					</Chip>
				))}
				{tomorrowWake ? (
					<Chip tone="accent">明天（{tomorrowWake.day.slice(5)}）说好 {tomorrowWake.time} 起 · 只一天</Chip>
				) : null}
			</div>
			{view.foundation.missing.length > 0 ? (
				<p className="note note-warn">
					{term('地基条目（醒来 / 睡觉 / 吃饭）不可删、文字固定、只能改时间：醒来和睡觉各一条成对，吃饭至少一条可以多添。缺的请主会话用 add_schedule 补上（slot 传 wake / sleep / meal）。旧表的醒来条不按钟点提醒，是醒来清单的投递口；接力里的醒来 / 睡觉、旧表的睡觉 / 吃饭会按钟点提醒（只是提醒，不是任务）。')}
				</p>
			) : null}
			{foundationIssues.length > 0 ? (
				<p className="note note-warn">
					{term('地基还要调一下：')}
					{foundationIssues.join('；')}
					{term('。请主会话用 update_schedule 改时间；睡觉时段里的自由条目先挪到醒来以后或删掉。')}
				</p>
			) : null}
			{view.entries.length === 0 ? (
				<Empty title="还没有作息" hint={term('等当前主桌用 add_schedule 建第一条（先建「醒来」地基条）')} />
			) : (
				<table className="table">
					<thead>
						<tr>
							<th>时间</th>
							<th>事件</th>
							<th>可见性</th>
							<th>状态</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{view.entries.map((entry) => (
							<tr key={entry.id}>
								<td className="mono">{entry.time}</td>
								<td>
									{entry.foundation ? (
										<>
											<Chip tone="accent">{term('地基')} · {SLOT_LABEL[entry.slot ?? ''] ?? '地基'}</Chip>{' '}
											<Chip tone={entry.inherited ? 'mute' : 'accent'}>{entry.inherited ? term('照旧') : term('今天')}</Chip>
										</>
									) : null}{' '}
									{entry.visible ? (
										<>
											{entry.event}
											{entry.durationMinutes ? <span className="muted">（约 {entry.durationMinutes} 分钟 · 只作参考）</span> : null}
										</>
									) : (
										<span className="muted">{term('（不可见：先跟它说一声，等它同意）')}</span>
									)}
								</td>
								<td>
									<Chip tone={entry.adminVisible ? 'ok' : 'mute'}>
										{entry.adminVisible ? term('管理员可见') : term('管理员不可见')}
									</Chip>
								</td>
								<td>
									{entry.visible ? (
										<Chip tone="ok">{term('可见')}</Chip>
									) : entry.agreed ? (
										<Chip tone="ok">{term('已放行')}</Chip>
									) : entry.declared ? (
										<Chip tone="warn">{term('已跟它说一声 · 等主会话同意')}</Chip>
									) : (
										<Chip tone="warn">{term('上锁')}</Chip>
									)}
								</td>
								<td>
									{!entry.visible && !entry.declared ? (
										<Btn variant="primary" disabled={declaring === entry.id} onClick={() => declare(entry)}>
											{declaring === entry.id ? '说着…' : term('跟它说一声')}
										</Btn>
									) : null}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
			</Panel>
		</>
	)
}

/**
 * 人对你的印象卡：管理员写给智能体看的（主会话只读）。
 * 只留一个框：管理员对智能体的看法（不是小结，不追加观察），随时可以整段重写。
 */
function HumanImpressionPanel(props: {
	service: ViewProps['service']
	toast: ViewProps['toast']
	confirm: ViewProps['confirm']
	timeZone?: string
	view: HumanImpressionView
	onDone: () => Promise<void>
}) {
	const { service, toast, confirm, view, onDone, timeZone } = props
	const [draft, setDraft] = useState(view.view)
	const [busy, setBusy] = useState(false)
	const [allowBusy, setAllowBusy] = useState(false)
	const nowTick = useNow()

	useEffect(() => {
		setDraft(view.view)
	}, [view.view, view.rel])

	const notifyText = (notified: string | undefined) =>
		notified === 'queued' ? '主会话当前不在线：小纸条已排队，它下次上线时会看到。' : '已经递小纸条给主会话了。'

	const allowRead = () => {
		confirm({
			title: '允许它看「人对你的印象卡」？',
			body: (
				<div className="stack">
					<p>
						{term('同意后 15 分钟内，主会话调用 read_persona 可以读到你的看法；它读的时候会记进记事簿。窗口过后会自动重新折起来。')}
					</p>
					<p className="note">这张卡归你写；如果它觉得哪里不对，只能在对话里提议你改。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setAllowBusy(true)
					try {
						const res = await service.allowHumanImpressionRead()
						toast('已允许它看（15 分钟内有效）。' + notifyText(res.notified), 'ok')
						await onDone()
					} catch (e) {
						toast('允许失败：' + msg(e), 'err')
					} finally {
						setAllowBusy(false)
					}
				})()
			},
		})
	}

	const saveView = async () => {
		if (draft === view.view) {
			toast('看法没有改动', 'info')
			return
		}
		setBusy(true)
		try {
			const res = await service.updateHumanImpression({ view: draft })
			toast('已保存管理员对智能体的看法。' + notifyText(res.notified), 'ok')
			await onDone()
		} catch (e) {
			toast('保存失败：' + msg(e), 'err')
		} finally {
			setBusy(false)
		}
	}

	return (
		<Panel
			title={view.title}
			sub="管理员写 · 主会话只读 · 管理员对智能体的看法"
			actions={
				<>
					<Chip tone="mute">{view.rel}</Chip>
					{view.updatedAt ? <Chip tone="mute">更新于 {fmtTime(view.updatedAt, timeZone)}</Chip> : null}
					<Chip tone={view.view.trim() !== '' ? 'ok' : 'warn'}>{view.view.trim() !== '' ? '已写' : '还没写'}</Chip>
					<Chip tone={view.readAllowedNow ? 'ok' : 'warn'}>
						{view.readAllowedNow
							? '已允许它看' + (view.readAllowedUntil ? ' · ' + expiryText(view.readAllowedUntil, timeZone, nowTick) : '')
							: '它看前需先取得你同意'}
					</Chip>
				</>
			}
		>
			<p className="note">
				{term('这份卡是管理员写给智能体看的：你（管理员）写，主会话只读。主会话想看这张卡时，要先问你一句并取得你的同意；点下面的「允许它看」会打开 15 分钟窗口，窗口内它调用 read_persona 才读得到正文（读取会记进记事簿），窗口过后自动重新折起来。这里写的是你对智能体的看法——不是小结，也不攒观察；想说什么写什么，随时可以整段重写。主会话那份「印象卡」归它自己写，你不代写；如果它觉得哪里不对，可以提议你改，卡片归写的人。')}
			</p>
			<div className="stack">
				<label className="field field-block">
					{term('管理员对智能体的看法')}
					<textarea
						rows={5}
						value={draft}
						placeholder="比如：说话直接，会留一盏灯；答应的事会记得。"
						onChange={(e) => setDraft(e.target.value)}
					/>
				</label>
				<div className="row-actions">
					<Btn variant="primary" disabled={busy} onClick={() => void saveView()}>
						{busy ? '保存中…' : '保存看法'}
					</Btn>
					<Btn disabled={busy} onClick={() => setDraft(view.view)}>
						还原
					</Btn>
					<Btn disabled={allowBusy} onClick={allowRead}>
						{allowBusy ? '允许中…' : view.readAllowedNow ? '再允许它看一次（15 分钟）' : '允许它看（15 分钟）'}
					</Btn>
				</div>
			</div>
		</Panel>
	)
}

export function PersonaView(props: ViewProps) {
	const { service, toast, confirm, timeZone } = props
	const [files, setFiles] = useState<PersonaFile[] | null>(null)
	const [humanImpression, setHumanImpression] = useState<HumanImpressionView | null>(null)
	const [opening, setOpening] = useState<string | null>(null)
	const [importing, setImporting] = useState<PersonaFile | null>(null)
	const [reverting, setReverting] = useState<string | null>(null)

	const load = useCallback(async () => {
		try {
			const view = await service.persona()
			setFiles(view.files)
			setHumanImpression(view.humanImpression)
		} catch (e) {
			toast('读取人格模块失败：' + msg(e), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	const open = useCallback(
		(file: PersonaFile) => {
			confirm({
				title: '跟它说一声，再看「' + file.title + '」',
				body: (
					<div className="stack">
						<p>
							{term('人格模块默认不显示。跟它说一声再看「')}
							{file.rel}
							{term('」——它会知道，也会进入它的上下文。')}
						</p>
						<p className="note">窗口内的访问与改动只记进记事簿，不再重复打扰；窗口过后这一份会重新折起来。</p>
					</div>
				),
				onOk: () => {
					void (async () => {
						setOpening(file.rel)
						try {
							const res = await service.declareOpen({ rel: file.rel })
							toast('已经跟它说一声了（小纸条：' + res.delivered + '）', 'ok')
							await load()
						} catch (e) {
							toast('小纸条没递到主会话：' + msg(e), 'err')
						} finally {
							setOpening(null)
						}
					})()
				},
			})
		},
		[confirm, service, toast, load],
	)

	const revertImport = useCallback(
		(file: PersonaFile, imp: PersonaImportInfo) => {
			confirm({
				title: '撤销这次人格导入',
				body: (
					<div className="stack">
						<p>
							{term('只删掉「')}
							{imp.fileName}
							{term('」这一整块（')}
							{imp.at}
							{term('）；主会话自己写的内容、其它导入块和这一块之后追加的内容都原样保留。')}
						</p>
						<p className="note">{term('撤销是管理员侧修改，会递小纸条给主会话。')}</p>
					</div>
				),
				onOk: () => {
					void (async () => {
						setReverting(imp.id)
						try {
							const res = await service.revertPersonaImport({ kind: file.kind as PersonaKind, id: imp.id })
							toast('已撤销导入：' + imp.fileName + '（还剩 ' + res.remaining + ' 块）', 'ok')
							if (res.queued === true || res.notified === 'queued') {
								toast('主会话当前不在线：撤销的小纸条已排队，主会话下次上线（或新建会话）时才会看到。', 'info')
							}
							await load()
						} catch (e) {
							toast('撤销导入失败：' + msg(e), 'err')
						} finally {
							setReverting(null)
						}
					})()
				},
			})
		},
		[confirm, service, toast, load],
	)

	if (!files) return <Panel title="人格">读取中…</Panel>

	return (
		<div className="stack">
			<Panel title="人格模块" sub="默认不显示 · 想看先跟它说一声">
				<p className="note">
					{term('三份都由主会话自己写，界面不能编辑。想看哪一份，先跟它说一声——它会知道。')}
					{term('也可以把现成的 .md / .txt 导入进来：只追加，不覆盖它已经写下的内容，导入同样会告诉它一声。')}
				</p>
				<p className="note">
					{term('「我这个人」里的 ## 小习惯 与 ## 称呼 都是可选小节：## 小习惯 一条习惯一行「名字 · 频率 · 最近打卡 日期」，主会话自己打卡、同日只记一次（不强制，也不会进醒来页）；## 称呼 只有主会话能写，你只读。')}
				</p>
			</Panel>
			{files.map((f) => {
				const declared = f.declared === true && f.hidden !== true
				return (
					<Panel
						key={f.kind}
						title={f.title}
						sub={term(HINTS[f.kind])}
						actions={
							<>
								<Chip tone="mute">{f.rel}</Chip>
								{f.updatedAt ? <Chip tone="mute">更新于 {f.updatedAt.slice(0, 16).replace('T', ' ')}</Chip> : null}
								<Chip tone={declared ? 'ok' : 'warn'}>{declared ? '已跟它说一声' : '默认折着'}</Chip>
							</>
						}
					>
						<div className="row-actions">
							<Btn variant="primary" disabled={opening === f.rel} onClick={() => open(f)}>
								{opening === f.rel ? '说着…' : declared ? '再说一声' : '跟它说一声'}
							</Btn>
							<Btn onClick={() => setImporting(f)}>导入 .md / .txt…</Btn>
						</div>
						{(f.imports ?? []).length > 0 ? (
							<table className="table">
								<thead>
									<tr>
										<th>已导入的文件</th>
										<th>时间</th>
										<th>大小</th>
										<th></th>
									</tr>
								</thead>
								<tbody>
									{(f.imports ?? []).map((imp) => (
										<tr key={imp.id}>
											<td>{imp.fileName}</td>
											<td className="mono">{imp.at}</td>
											<td>{(imp.bytes / 1024).toFixed(1)} KB</td>
											<td>
												<Btn variant="ghost" disabled={reverting === imp.id} onClick={() => revertImport(f, imp)}>
													{reverting === imp.id ? '撤销中…' : '撤销这次导入'}
												</Btn>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						) : null}
						{declared ? (
							f.content.trim() === '' ? (
								<Empty title="还是空的" hint="等主会话写第一条，或导入一个现成文件" />
							) : (
								<pre className="doc">{f.content}</pre>
							)
						) : (
							<div className="locked">
								<p>这一份默认折着，正文不显示。跟它说一声之后才会展开在这里。</p>
							</div>
						)}
					</Panel>
				)
			})}
			{humanImpression ? (
				<HumanImpressionPanel service={service} toast={toast} confirm={confirm} timeZone={timeZone} view={humanImpression} onDone={load} />
			) : null}
			<SchedulePanel service={service} toast={toast} confirm={confirm} />

			{importing ? (
				<ImportPersonaModal
					file={importing}
					service={service}
					toast={toast}
					onClose={() => setImporting(null)}
					onDone={load}
				/>
			) : null}
		</div>
	)
}
