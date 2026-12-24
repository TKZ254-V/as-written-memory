/**
 * 醒来页（醒来清单）：当前主桌每天第一次醒来时，插件放进上下文的一页纯清单。
 *
 * 1.2.5 起它不再摘录人格正文、记忆段与日记，也不写工具名；1.2.7 起口吻更松弛：
 * 只说「今天是几号，这是你今天第一次睡醒。桌上放着的这些，是你睡前留下的」。
 * 1.2.8 起不列「小习惯」（《我这个人》里的可选小节，不往外报）；昨晚说好晚点起时多一句晚起提示。
 * 醒来页只做清单的投递口：当天第一次实际醒来时投一次。接力里的醒来 / 睡觉会到点提醒，
 * 但到点提醒不会替代醒来页，也不会把同一天后面的醒来重复投成醒来页。
 * 管理员在这里看到的是「主桌今天 / 明天会收到什么」——按此刻的记录现算，
 * 只读，不写审计；真正的注入发生在 hooks 的 agent/pre-step。
 * @module
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RestState, ReturningPreview } from '../types.ts'
import { readRestPreview, setRestPreview } from '../rest-preview.ts'
import type { ViewProps } from '../App.tsx'
import { Btn, Chip, ErrorBox, fmtTime, Panel, Spinner, Stat } from './primitives.tsx'

export function ReturningView(props: ViewProps) {
	const { service, timeZone, toast } = props
	const [data, setData] = useState<ReturningPreview | null>(null)
	const [error, setError] = useState<unknown>(null)
	const [busy, setBusy] = useState(false)
	const [previewOn, setPreviewOn] = useState<boolean>(() => readRestPreview())
	const [restInfo, setRestInfo] = useState<RestState | null>(null)
	const seq = useRef(0)

	const load = useCallback(async (quiet = false) => {
		const my = ++seq.current
		if (!quiet) setBusy(true)
		try {
			const next = await service.returningPreview()
			if (my !== seq.current) return
			setData(next)
			setError(null)
		} catch (e) {
			if (my === seq.current) setError(e)
		} finally {
			if (my === seq.current && !quiet) setBusy(false)
		}
	}, [service])

	useEffect(() => {
		void load()
	}, [load])

	// 休息段状态：给「休息段输入框（原型预览）」卡片看宿主此刻是不是真的在休息。
	const loadRest = useCallback(async () => {
		try {
			setRestInfo(await service.restState())
		} catch {
			// 预览卡片只是辅助信息；读不到就不显示状态
		}
	}, [service])

	useEffect(() => {
		void loadRest()
	}, [loadRest])

	// 等主桌领取今天这一次：每 2 秒静默刷新一次，投出去了就停
	const waiting = Boolean(data && data.enabled && data.mainLocked && !data.deliveredToday)
	useEffect(() => {
		if (!waiting) return
		const timer = setInterval(() => void load(true), 2000)
		return () => clearInterval(timer)
	}, [waiting, load])

	const missingText = data?.missing?.length ? data.missing.join('、') : ''
	const issuesText = data?.issues?.length ? data.issues.join('；') : ''

	return (
		<div className="stack">
			<Panel
				title="醒来页（醒来清单）"
				sub="只给当前主桌 · 每天第一次醒来投一次 · 挂在「醒来」地基条上"
				actions={
					<Btn variant="quiet" disabled={busy} onClick={() => void load()}>
						{busy ? '读取中…' : '刷新预览'}
					</Btn>
				}
			>
				{error ? <ErrorBox error={error} /> : null}
				{!data ? (
					<Spinner label="正在按现在的记录生成醒来清单" />
				) : (
					<>
						<p className="note">
							主桌每天第一次醒来时，插件把这一页放进它的上下文。它是一张<strong>纯清单</strong>：只数一数家里放着什么
							（人格、印象卡、作息表、记忆段、日记），不摘正文、不翻《我这个人》里的小节（如 ## 小习惯）、不替它读、不写工具名；不调模型、不改任何记录。
						</p>
						<div className="stat-row">
							<Stat
								label="开关 features.returningPage"
								value={data.enabled ? '开' : '关'}
								tone={data.enabled ? 'ok' : 'warn'}
								hint={data.enabled ? '当前主桌每天会收到一次' : '已关闭：谁都不会收到'}
							/>
							<Stat
								label="当前主桌"
								value={data.mainLocked ? data.mainTitle || '已锁定' : '未锁定'}
								tone={data.mainLocked ? undefined : 'warn'}
								hint={data.mainLocked ? '只投给这张桌的顶层会话' : '未锁定主桌时，不会投给任何会话'}
							/>
							<Stat
								label={'今天（' + data.day + '）'}
								value={data.deliveredToday ? '已经投过了' : '还没投'}
								tone={data.deliveredToday ? 'ok' : undefined}
								hint={
									data.deliveredOn
										? `最近一次投递日：${data.deliveredOn}`
										: '主桌今天第一次醒来时投递（按天持久化，重启不重投）'
								}
							/>
							<Stat
								label="挂在「醒来」地基条"
								value={data.wakeTime ? data.wakeTime : '还没建醒来条'}
								tone={data.wakeTime ? undefined : 'warn'}
								hint={
									data.wakeOverride
										? `昨晚说好今天 ${data.wakeOverride} 起；醒来页仍只在当天第一次实际醒来时投`
										: data.wakeTime
											? '醒来页仍只在当天第一次实际醒来时投'
											: '请主会话用 add_schedule（slot=wake）补上'
								}
							/>
						</div>
						{!data.enabled ? (
							<p className="note note-warn">
								醒来页功能已关闭（配置 features.returningPage=false）。下面只是预览，不会真的投递。
							</p>
						) : null}
						{data.enabled && !data.mainLocked ? (
							<p className="note note-warn">
								现在没有明确锁定的主桌：醒来页只投给明确锁定的主桌（自动选择只兜底默认收件，不赋主桌权限）。可以先到「设置 → 前台桌」锁定主桌。
							</p>
						) : null}
						{data.missing.length > 0 ? (
							<p className="note note-warn">
								作息表还缺地基条目：{missingText}。醒来清单本身仍会生成，并提醒主会话补齐（醒来 / 睡觉各一条成对、吃饭至少一条；不可删、文字固定、只能改时间）。
							</p>
						) : null}
						{data.issues.length > 0 ? (
							<p className="note note-warn">作息表地基还要调一下：{issuesText}。</p>
						) : null}
						<p className="note">
							地基自带留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时；地基彼此不重叠，睡觉到醒来这段不排自由条目（吃饭 / 起床留白里可以放自由条目）。
						</p>
					</>
				)}
			</Panel>

			{data ? (
				<Panel
					title="主桌醒来时会看到的内容"
					sub={data.chars + ' 字 · 纯清单'}
					actions={
						<div className="chips">
							<Chip tone="mute">原文 · 含 system-reminder 包裹</Chip>
							{data.wakeOverride ? <Chip tone="accent">昨晚说好今天 {data.wakeOverride} 起</Chip> : null}
							{data.deliveredToday ? <Chip tone="ok">今天已投</Chip> : <Chip tone="warn">今天未投</Chip>}
						</div>
					}
				>
					<pre className="returning-sheet" aria-label="主桌醒来页正文">
						{data.text}
					</pre>
					<p className="note">
						没有字数上限、没有截断：它本来就只有几行。想看哪样，主会话自己翻开；这页不替它读，也不写工具名（缺地基或要调地基时才会提醒用 add_schedule / update_schedule）。
					</p>
				</Panel>
			) : null}

			<div className="grid-2">
				<Panel title="谁会收到、什么时候收到">
					<ul className="note-list">
						<li>当前主桌（运行/front-desk.json 里明确锁定、source = front-desk 的顶层根会话）。</li>
						<li>每天第一次醒来（当天第一次进入步骤）时收到一次；同一天换会话、重启、重载都不重投（记录在 运行/returning.json 的 lastDay）。</li>
						<li>醒来页只在当天第一次实际醒来时投一次；它不替代接力的到点提醒——提醒响了，醒来页仍跟着第一次实际醒来走。</li>
						<li>非主桌的顶层会话、子智能体、子会话：不会收到；主桌没锁定时谁都不投，也不消耗今天这一次。</li>
					</ul>
				</Panel>
				<Panel title="不会发生什么">
					<ul className="note-list">
						<li>不摘人格、印象卡、记忆段、日记的正文——只说「桌上放着的这些，是你睡前留下的」，数一数、列个名字；不翻《我这个人》里的小节（如 ## 小习惯），不把习惯或打卡写进醒来页。</li>
						<li>不写工具名（地基缺失或要调地基时的 add_schedule / update_schedule 提醒除外）。</li>
						<li>昨晚说好今天晚点起时，多一句「昨晚说好今天 HH:mm 起床就好」；没有约定就不出现。</li>
						<li>今天还没单独排作息时，多一句「今天还没安排；先照底表铺着」；当天排过就不再加（1.6.0）。</li>
						<li>不改任何记录、不写状态；投递成功记一条 returning-injected 记事簿记录。</li>
						<li>任何智能体都不能直接改 运行/returning.json 或 人格/作息表.json（会被主桌写守卫拦下）。</li>
					</ul>
				</Panel>
			</div>

			<Panel
				title="休息段输入框（原型预览）"
				sub="只在本标签页生效 · 不改作息、不改真实休息状态"
				actions={
					<div className="chips">
						<Chip tone={previewOn ? 'accent' : 'mute'}>{previewOn ? '预览已开启' : '预览未开启'}</Chip>
						<Chip tone={restInfo?.resting ? 'ok' : 'mute'}>
							{restInfo?.resting ? `宿主正在休息 ${restInfo.window}` : '宿主现在不在休息段'}
						</Chip>
					</div>
				}
			>
				<p className="note">
					真正在休息段（醒睡接力里最近一棒是「睡觉」，且还没到下一次醒来）时，主桌输入框上方会自动出现一条休息段任务条：
					输入框先静音，可以点「现在叫醒它」再发消息，或「留句话到醒来」。点「现在叫醒它」后任务条会变成「临时醒着」
					（不改接力；发消息才会送到）；回完消息后过约 20 秒会自动回到休息，回话中或有草稿时不倒数。这里可以<strong>提前看一眼</strong>：
					开启后回到这张对话，输入框会暂时像在休息段一样静音；点「现在叫醒它」就能恢复输入。
				</p>
				<p className="note">
					预览不改作息、不改真实休息状态。预览里留的话会真的存进 <code>运行/休息时留言.json</code>，下一次醒来页会提到有几条、几点留的；
					不想留可以在 dock 里撤回。真正睡着时留的话也一样，醒来页只说条数与时间，原话由主会话自己翻。
				</p>
				<div className="chips">
					<Btn
						variant={previewOn ? 'quiet' : 'primary'}
						onClick={() => {
							const next = !previewOn
							setRestPreview(next)
							setPreviewOn(next)
							toast(
								next
									? '已开启休息段预览：回到对话看输入框上面的休息段任务条。点「现在叫醒它」可以恢复输入。'
									: '已关闭休息段预览。',
								'info',
							)
						}}
					>
						{previewOn ? '关闭预览' : '开启预览'}
					</Btn>
					<Btn variant="quiet" onClick={() => void loadRest()}>
						刷新休息状态
					</Btn>
				</div>
				{restInfo && !restInfo.resting && restInfo.letters.length > 0 ? (
					<p className="note">
						现在有 {restInfo.letters.length} 条留给醒来的话还没被带到醒来页
						{restInfo.letters.map((letter) => `（${letter.time || '刚刚'}）`).join('')}；预览时也能看到它们。
					</p>
				) : null}
			</Panel>
		</div>
	)
}
