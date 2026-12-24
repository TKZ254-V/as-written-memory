/**
 * rofm：运行状态、预览与手动运行、历史报告。
 * @module
 */
import { useCallback, useEffect, useState } from 'react'
import type { CompactionSettings, Overview, RofmReport, RofmRunReport, RofmSelfCheckResult } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { Btn, Chip, Empty, fmtTime, Panel, Stat } from './primitives.tsx'

/** 压缩设置：阈值、保留轮数、发给主会话的那句话——改完立刻生效。 */
function CompactionPanel(props: {
	service: ViewProps['service']
	toast: ViewProps['toast']
	confirm: ViewProps['confirm']
}) {
	const { service, toast, confirm } = props
	const [cfg, setCfg] = useState<CompactionSettings | null>(null)
	const [overridden, setOverridden] = useState<string[]>([])
	const [busy, setBusy] = useState(false)

	const load = useCallback(async () => {
		try {
			const c = await service.config()
			setCfg(c.compaction)
			setOverridden(c.compactionOverridden ?? [])
		} catch (e) {
			toast('读取压缩设置失败：' + String((e as Error).message), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	if (!cfg) return <Panel title="压缩设置">读取中…</Panel>

	const set = <K extends keyof CompactionSettings>(key: K, value: CompactionSettings[K]) => setCfg({ ...cfg, [key]: value })
	const int = (raw: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(raw) || 0)))

	const save = async () => {
		setBusy(true)
		try {
			const res = await service.updateCompaction({
				enabled: cfg.enabled,
				thresholdRatio: cfg.thresholdRatio,
				keepRounds: cfg.keepRounds,
				contextWindow: cfg.contextWindow,
				notice: cfg.notice,
				archiveBeforeCompact: cfg.archiveBeforeCompact,
				wake: cfg.wake,
			})
			setCfg(res.settings)
			setOverridden(res.overridden)
			toast('压缩设置已保存，立刻生效', 'ok')
		} catch (e) {
			toast('保存失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const reset = () => {
		confirm({
			title: '恢复默认压缩设置',
			body: (
				<div className="stack">
					<p>界面改过的压缩设置会全部撤销，回到挂载配置（cordis.patch.yml）里的值。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusy(true)
					try {
						const res = await service.updateCompaction({ reset: true })
						setCfg(res.settings)
						setOverridden(res.overridden)
						toast('已恢复默认压缩设置', 'ok')
					} catch (e) {
						toast('恢复失败：' + String((e as Error).message), 'err')
					} finally {
						setBusy(false)
					}
				})()
			},
		})
	}

	return (
		<Panel
			title="压缩设置"
			sub="改完立刻生效，不用重启"
			actions={
				<>
					<Btn disabled={busy} onClick={reset}>
						恢复默认
					</Btn>
					<Btn variant="primary" disabled={busy} onClick={() => void save()}>
						{busy ? '保存中…' : '保存设置'}
					</Btn>
				</>
			}
		>
			<div className="stack">
				{overridden.length > 0 ? (
					<p className="note">
						界面改过：{overridden.join('、')}
					</p>
				) : (
					<p className="note">当前全部取挂载配置的值。</p>
				)}
				<label className="field field-inline">
					<input type="checkbox" checked={cfg.enabled} onChange={(e) => set('enabled', e.target.checked)} />
					启用自动压缩（主会话空闲时量压力，到阈值就压）
				</label>
				<label className="field field-block">
					阈值（上下文用到窗口的百分之多少就压缩）
					<input
						type="number"
						min={1}
						max={99}
						value={Math.round(cfg.thresholdRatio * 100)}
						onChange={(e) => set('thresholdRatio', int(e.target.value, 1, 99) / 100)}
					/>
				</label>
				<label className="field field-block">
					保留最近几轮对话不压缩
					<input type="number" min={1} max={500} value={cfg.keepRounds} onChange={(e) => set('keepRounds', int(e.target.value, 1, 500))} />
				</label>
				<label className="field field-block">
					上下文窗口（token；0 = 用宿主报告的窗口，宿主没报按 {cfg.fallbackContextWindow}）
					<input
						type="number"
						min={0}
						value={cfg.contextWindow}
						onChange={(e) => set('contextWindow', int(e.target.value, 0, 100000000))}
					/>
				</label>
				<label className="field field-block">
					每次压缩后发给主会话的一句话
					<textarea rows={2} value={cfg.notice} onChange={(e) => set('notice', e.target.value)} />
				</label>
				<label className="field field-inline">
					<input type="checkbox" checked={cfg.archiveBeforeCompact} onChange={(e) => set('archiveBeforeCompact', e.target.checked)} />
					压缩前先跑一次 rofm 归档（不勾选就不说「记忆已经收录」）
				</label>
				<label className="field field-inline">
					<input type="checkbox" checked={cfg.wake} onChange={(e) => set('wake', e.target.checked)} />
					告知时唤醒主会话（不勾选只进上下文，不触发新一轮对话）
				</label>
			</div>
		</Panel>
	)
}

/**
 * 日终归档时间：在这里改，写的是运行期覆盖文件，立刻生效（调度器重排）。
 *
 * 不动挂载配置——想撤销就「恢复默认」，回到 cordis.patch.yml 里的值。
 */
function DailyAtPanel(props: {
	service: ViewProps['service']
	toast: ViewProps['toast']
	confirm: ViewProps['confirm']
	refresh: () => Promise<void>
}) {
	const { service, toast, confirm, refresh } = props
	const [value, setValue] = useState('')
	const [defaultAt, setDefaultAt] = useState('')
	const [overridden, setOverridden] = useState(false)
	const [busy, setBusy] = useState(false)

	const load = useCallback(async () => {
		try {
			const c = await service.config()
			setValue(c.dailyAt)
			setDefaultAt(c.dailyAtDefault)
			setOverridden(c.dailyAtOverridden)
		} catch (e) {
			toast('读取归档时间失败：' + String((e as Error).message), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	const save = async () => {
		setBusy(true)
		try {
			const res = await service.updateDailyAt({ dailyAt: value })
			setValue(res.dailyAt)
			setOverridden(res.overridden)
			toast('日终归档时间已改：下一次运行 ' + res.nextRunAt, 'ok')
			await refresh()
		} catch (e) {
			toast('保存失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const reset = () => {
		confirm({
			title: '恢复挂载配置里的归档时间',
			body: (
				<div className="stack">
					<p>界面改过的日终时间会撤销，回到 cordis.patch.yml 里的 {defaultAt}。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusy(true)
					try {
						const res = await service.updateDailyAt({ reset: true })
						setValue(res.dailyAt)
						setOverridden(res.overridden)
						toast('已恢复挂载配置里的归档时间：' + res.dailyAt, 'ok')
						await refresh()
					} catch (e) {
						toast('恢复失败：' + String((e as Error).message), 'err')
					} finally {
						setBusy(false)
					}
				})()
			},
		})
	}

	return (
		<Panel
			title="日终归档时间"
			sub={overridden ? '界面改过，已生效' : '取挂载配置'}
			actions={
				<>
					<Btn disabled={busy} onClick={reset}>
						恢复默认
					</Btn>
					<Btn variant="primary" disabled={busy} onClick={() => void save()}>
						{busy ? '保存中…' : '保存时间'}
					</Btn>
				</>
			}
		>
			<div className="stack">
				<label className="field field-block">
					每天几点跑归档（24 小时制）
					<input type="time" value={value} onChange={(e) => setValue(e.target.value)} />
				</label>
				<p className="note">
					改完立刻生效，调度器会重新排程（不用重启）。挂载配置里的原值是 {defaultAt}；这里改的是运行期覆盖，撤销后回到原值。
				</p>
			</div>
		</Panel>
	)
}

const WEEKDAYS: { value: number; label: string }[] = [
	{ value: 1, label: '周一' },
	{ value: 2, label: '周二' },
	{ value: 3, label: '周三' },
	{ value: 4, label: '周四' },
	{ value: 5, label: '周五' },
	{ value: 6, label: '周六' },
	{ value: 0, label: '周日' },
]

/** 周回看：周一至周日 + 24 小时制，改完立刻重排。 */
function WeeklyReviewPanel(props: {
	service: ViewProps['service']
	toast: ViewProps['toast']
	confirm: ViewProps['confirm']
}) {
	const { service, toast, confirm } = props
	const [enabled, setEnabled] = useState(true)
	const [weekday, setWeekday] = useState(0)
	const [time, setTime] = useState('20:00')
	const [defaults, setDefaults] = useState<{ enabled: boolean; weekday: number; time: string }>({ enabled: true, weekday: 0, time: '20:00' })
	const [overridden, setOverridden] = useState(false)
	const [nextRunAt, setNextRunAt] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	const load = useCallback(async () => {
		try {
			const c = await service.config()
			setEnabled(c.weeklyReview.enabled)
			setWeekday(c.weeklyReview.weekday)
			setTime(c.weeklyReview.time)
			setDefaults(c.weeklyReview.default)
			setOverridden(c.weeklyReview.overridden)
			setNextRunAt(c.weeklyReview.nextRunAt)
		} catch (e) {
			toast('读取周回顾时间失败：' + String((e as Error).message), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	const save = async () => {
		setBusy(true)
		try {
			const res = await service.updateWeeklyReview({ enabled, weekday, time })
			setEnabled(res.enabled)
			setWeekday(res.weekday)
			setTime(res.time)
			setOverridden(res.overridden)
			setNextRunAt(res.nextRunAt)
			toast(res.enabled ? '周回顾已设为 ' + WEEKDAYS.find((d) => d.value === res.weekday)?.label + ' ' + res.time : '周回顾已关闭', 'ok')
		} catch (e) {
			toast('保存失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const reset = () => {
		confirm({
			title: '恢复挂载配置里的周回顾设置',
			body: <p>界面改过的周回顾会撤销，回到挂载配置（{defaults.enabled ? `${WEEKDAYS.find((d) => d.value === defaults.weekday)?.label ?? '周日'} ${defaults.time}` : '关闭'}）。</p>,
			onOk: () => {
				void (async () => {
					setBusy(true)
					try {
						const res = await service.updateWeeklyReview({ reset: true })
						setEnabled(res.enabled)
						setWeekday(res.weekday)
						setTime(res.time)
						setOverridden(res.overridden)
						setNextRunAt(res.nextRunAt)
						toast('已恢复挂载配置里的周回顾设置', 'ok')
					} catch (e) {
						toast('恢复失败：' + String((e as Error).message), 'err')
					} finally {
						setBusy(false)
					}
				})()
			},
		})
	}

	return (
		<Panel
			title="周回顾时间"
			sub={overridden ? '界面改过，已生效' : '取挂载配置'}
			actions={
				<>
					<Btn disabled={busy} onClick={reset}>
						恢复默认
					</Btn>
					<Btn variant="primary" disabled={busy} onClick={() => void save()}>
						{busy ? '保存中…' : '保存周回顾'}
					</Btn>
				</>
			}
		>
			<div className="stack">
				<label className="field field-inline">
					<input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
					开启周回顾提醒
				</label>
				<div className="grid-2">
					<label className="field field-block">
						星期几
						<select value={weekday} disabled={!enabled} onChange={(e) => setWeekday(Number(e.target.value))}>
							{WEEKDAYS.map((d) => (
								<option key={d.value} value={d.value}>
									{d.label}
								</option>
							))}
						</select>
					</label>
					<label className="field field-block">
						几点（24 小时制）
						<input type="time" value={time} disabled={!enabled} onChange={(e) => setTime(e.target.value)} />
					</label>
				</div>
				<p className="note">
					到点会提醒主会话一起回看本周共同日记（档案楼三层）。下次：{nextRunAt ?? '关闭中'}。改完立刻生效，不用重启。
				</p>
			</div>
		</Panel>
	)
}

export function RofmView(props: ViewProps & { overview?: Overview | null }) {
	const { service, toast, confirm, refresh } = props
	const [reports, setReports] = useState<RofmReport[]>([])
	const [preview, setPreview] = useState<RofmRunReport | null>(null)
	const [date, setDate] = useState('')
	const [busy, setBusy] = useState(false)
	const [selfCheck, setSelfCheck] = useState<RofmSelfCheckResult | null>(null)
	const [checking, setChecking] = useState(false)

	const load = useCallback(async () => {
		try {
			const res = await service.rofmReports({ limit: 20 })
			setReports(res.reports)
		} catch (e) {
			toast('读取运行历史失败：' + String((e as Error).message), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	const runPreview = async () => {
		setBusy(true)
		try {
			setPreview(await service.rofmRun({ date: date || undefined, dryRun: true }))
		} catch (e) {
			toast('预览失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const runSelfCheck = async () => {
		setChecking(true)
		try {
			setSelfCheck(await service.rofmSelfCheck())
		} catch (e) {
			toast('自检失败：' + String((e as Error).message), 'err')
		} finally {
			setChecking(false)
		}
	}

	const runNow = () => {
		confirm({
			title: '立即归档',
			body: (
				<div className="stack">
					<p>这一步会真的写文件：备案、备份、表/里原文、共同日记占位、索引重建、钥匙扣候选。</p>
					<p className="note">动手前会先写备案文件，出问题可以按备案里的恢复路径回退。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusy(true)
					try {
						const res = await service.rofmRun({ date: date || undefined, dryRun: false })
						const errors = res.errors ?? []
						if (errors.length > 0 || (res.selfCheck && !res.selfCheck.ok)) {
							const n = errors.length || res.selfCheck?.errorCount || 1
							toast(`归档完成，但自检发现 ${n} 个错误：` + (errors[0]?.error ?? '请看下方自检 / 历史报告'), 'err')
						} else if (res.selfCheck?.ok) {
							toast('归档完成，自检通过：' + res.runId, 'ok')
						} else {
							toast('归档完成：' + res.runId, 'ok')
						}
						await load()
						await refresh()
					} catch (e) {
						toast('归档失败：' + String((e as Error).message), 'err')
					} finally {
						setBusy(false)
					}
				})()
			},
		})
	}

	return (
		<div className="stack">
			<Panel title="运行状态">
				<div className="stat-row">
					<Stat label="上次运行" value={props.overview?.rofm.lastRunAt ?? '从未运行'} />
					<Stat label="下次运行" value={props.overview?.rofm.nextRunAt ?? '—'} tone="accent" />
				</div>
				<div className="stat-row">
					<Stat label="当前窗口起点" value={fmtTime(props.overview?.rofm.windowStart, props.timeZone)} />
					<Stat label="待补跑" value={props.overview?.rofm.catchUp ? '是' : '否'} />
				</div>
			</Panel>

			<DailyAtPanel service={service} toast={toast} confirm={confirm} refresh={refresh} />
			<WeeklyReviewPanel service={service} toast={toast} confirm={confirm} />

			<CompactionPanel service={service} toast={toast} confirm={confirm} />

			<Panel title="手动运行" sub="默认按日终窗口；填日期可归档某一天">
				<div className="search-row">
					<label className="field">
						日期
						<input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
					</label>
					<Btn disabled={busy} onClick={() => void runPreview()}>
						预览（dryRun）
					</Btn>
					<Btn variant="primary" disabled={busy} onClick={runNow}>
						立即归档
					</Btn>
				</div>
				{preview ? (
					<div className="preview">
						<div className="preview-head">
							<Chip tone={preview.dryRun ? 'mute' : 'ok'}>{preview.dryRun ? '预览' : '已执行'}</Chip>
							<span className="mono">{preview.runId}</span>
							<span className="muted">
								窗口 {fmtTime(preview.window?.start, props.timeZone)} → {fmtTime(preview.window?.end, props.timeZone)}
							</span>
						</div>
						{preview.notes.map((n) => (
							<p key={n} className="note">
								{n}
							</p>
						))}
						{preview.dates.map((d) => (
							<div key={d.date} className="preview-day">
								<div className="preview-day-head">
									<strong>{d.date}</strong>
									<span className="muted">
										{d.events} 条事件 · {d.sessions.length} 个会话
									</span>
								</div>
								{d.wouldWrite ? (
									<ul className="file-list">
										{d.wouldWrite.map((f) => (
											<li key={f} className="mono">
												{f}
											</li>
										))}
									</ul>
								) : null}
							</div>
						))}
					</div>
				) : null}
			</Panel>

			<Panel
				title="归档自检"
				sub="读回表 / 里 / 索引 / 状态 / 报告 / 阁楼册子对账；默认再查一次有没有待归档的新对话"
				actions={
					<Btn variant="primary" disabled={checking || busy} onClick={() => void runSelfCheck()}>
						{checking ? '自检中…' : '运行自检'}
					</Btn>
				}
			>
				{selfCheck ? (
					<div className="stack">
						<div className="chips">
							<Chip tone={!selfCheck.ok ? 'err' : selfCheck.warningCount > 0 ? 'warn' : 'ok'}>
								{!selfCheck.ok
									? `发现 ${selfCheck.errorCount} 个错误`
									: selfCheck.warningCount > 0
										? `通过，有 ${selfCheck.warningCount} 条提醒`
										: '全部通过'}
							</Chip>
							<Chip tone="mute">检查 {selfCheck.checks.length} 项</Chip>
							<Chip tone="mute">提醒 {selfCheck.warningCount}</Chip>
							<Chip tone="mute">{fmtTime(selfCheck.checkedAt, props.timeZone)}</Chip>
						</div>
						{selfCheck.checks.length > 0 ? (
							<table className="table">
								<thead>
									<tr>
										<th>检查</th>
										<th>结果</th>
										<th>说明</th>
									</tr>
								</thead>
								<tbody>
									{selfCheck.checks.map((c) => (
										<tr key={c.id}>
											<td>{c.title}</td>
											<td>
												<Chip tone={!c.ok ? 'err' : c.warningCount ? 'warn' : 'ok'}>
													{!c.ok ? '未通过' : c.warningCount ? `通过 · ${c.warningCount} 提醒` : '通过'}
												</Chip>
											</td>
											<td>{c.detail || '—'}</td>
										</tr>
									))}
								</tbody>
							</table>
						) : null}
						{selfCheck.issues.length > 0 ? (
							<ul className="note-list">
								{selfCheck.issues.map((it, i) => (
									<li key={i}>
										{it.level === 'error' ? '错误' : '提醒'}：{it.message}
									</li>
								))}
							</ul>
						) : null}
						<p className="note">
							自检只读，不改文件。它核对结构与一致性，不判断文字内容好坏；「还有新的对话没归档」只算提醒，不算错误。
						</p>
					</div>
				) : (
					<p className="note">
						点「运行自检」把已经归档的表 / 里 / 索引 / 状态 / 报告 / 阁楼册子读回来对账，并确认上次归档之后还有没有新的对话没收进来。只读，不改文件。
					</p>
				)}
			</Panel>

			<Panel title="历史报告" sub={reports.length + ' 次'}>
				{reports.length === 0 ? (
					<Empty title="还没有运行过" hint={`每天 ${props.overview?.dailyAt ?? '23:55'} 自动跑一次`} />
				) : (
					<table className="table">
						<thead>
							<tr>
								<th>运行 ID</th>
								<th>触发</th>
								<th>窗口</th>
								<th>日期</th>
								<th>会话</th>
								<th>错误</th>
								<th>自检</th>
							</tr>
						</thead>
						<tbody>
							{reports.map((r) => (
								<tr key={r.runId}>
									<td className="mono">{r.runId}</td>
									<td>
										<Chip tone="mute">{r.trigger}</Chip>
									</td>
									<td className="mono">{r.window?.start}</td>
									<td className="mono">{r.dates.join('、')}</td>
									<td>{r.backups}</td>
									<td>{r.errors > 0 ? <Chip tone="err">{r.errors}</Chip> : '0'}</td>
									<td>
										{r.selfCheckOk === null || r.selfCheckOk === undefined ? (
											'—'
										) : r.selfCheckOk ? (
											<Chip tone={r.selfCheckWarnings ? 'warn' : 'ok'}>
												{r.selfCheckWarnings ? `通过 · ${r.selfCheckWarnings} 提醒` : '通过'}
											</Chip>
										) : (
											<Chip tone="err">{r.selfCheckErrors || '未通过'}</Chip>
										)}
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
