/**
 * 醒睡日历（只读回看）：最近 31 天的旧参考表 + 实际醒睡接力。
 *
 * 不在这里排未来。管理员侧看月历；智能体侧用 list_schedule 的 month 参数看同一份数据。
 */
import { useMemo, useState } from 'react'
import type { ScheduleCalendar, ScheduleCalendarDay, ScheduleCalendarItem } from '../types.ts'
import { Btn, Chip, Panel } from './primitives.tsx'
import { term } from '../terms.tsx'

const WEEK_HEAD = ['一', '二', '三', '四', '五', '六', '日']
const WEEK_LONG = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function pad2(n: number) {
	return String(n).padStart(2, '0')
}
function parseDay(date: string) {
	const [y, m, d] = date.split('-').map(Number)
	return { y, m, d }
}
function weekdayOf(date: string) {
	const { y, m, d } = parseDay(date)
	return WEEK_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? ''
}
function monthLabel(month: string) {
	const [y, m] = month.split('-').map(Number)
	return `${y} 年 ${m} 月`
}
function dayStartMs(date: string) {
	const { y, m, d } = parseDay(date)
	return Date.UTC(y, m - 1, d)
}
function eventMs(date: string, time: string) {
	const [h, mi] = time.split(':').map(Number)
	return dayStartMs(date) + (h * 60 + mi) * 60000
}
function fmtMinutes(minutes: number | null) {
	if (minutes === null) return ''
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	if (h > 0 && m > 0) return `${h} 小时 ${m} 分`
	if (h > 0) return `${h} 小时`
	return `${m} 分钟`
}
function kindLabel(item: ScheduleCalendarItem) {
	if (item.kind === 'wake') return term('醒来')
	if (item.kind === 'sleep') return term('睡觉')
	if (item.kind === 'meal') return term('吃饭')
	return term('自由')
}
function restSummary(day: ScheduleCalendarDay) {
	if (!day.rest) return ''
	if (day.rest.minutes === null) return '第一次醒前还没记到上一觉（5 小时算不了）'
	const s = day.rest.sleep ? `${day.rest.sleep.date.slice(5)} ${day.rest.sleep.time}` : ''
	const w = `${day.rest.wake.date.slice(5)} ${day.rest.wake.time}`
	const verdict = day.rest.enough ? '够 5 小时' : '不到 5 小时'
	return `前一觉 ${s} → 这次醒 ${w} · ${fmtMinutes(day.rest.minutes)}（${verdict}）`
}

export function ScheduleCalendarPanel({ calendar, relayActive = true }: { calendar: ScheduleCalendar; relayActive?: boolean }) {
	const [month, setMonth] = useState(() => calendar.today.slice(0, 7))
	const [picked, setPicked] = useState(() => {
		return calendar.days.some((d) => d.date === calendar.today) ? calendar.today : (calendar.days.at(-1)?.date ?? calendar.today)
	})
	const byDate = useMemo(() => new Map(calendar.days.map((day) => [day.date, day])), [calendar])
	const months = useMemo(
		() => [...new Set([calendar.today.slice(0, 7), ...calendar.days.map((day) => day.date.slice(0, 7))])].sort(),
		[calendar],
	)
	const monthIndex = months.indexOf(month)

	// 每一格里的睡眠条：用「睡去 → 下一次醒来」算；跨午夜的会分别画在相邻两天的格子里。
	const sleepBars = useMemo(() => {
		const events = []
		for (const day of calendar.days) {
			for (const item of day.items) if (item.source === 'relay') events.push({ ...item, date: day.date })
		}
		events.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
		const map = new Map<string, { left: number; width: number }[]>()
		for (let i = 0; i < events.length; i += 1) {
			const start = events[i]
			if (start.kind !== 'sleep') continue
			const wake = events.slice(i + 1).find((event) => event.kind === 'wake')
			if (!wake) continue
			const a = eventMs(start.date, start.time)
			const b = eventMs(wake.date, wake.time)
			if (b <= a) continue
			for (const day of calendar.days) {
				const dayStart = dayStartMs(day.date)
				const s = Math.max(a, dayStart)
				const e = Math.min(b, dayStart + 86400000)
				if (e <= s) continue
				const list = map.get(day.date) ?? []
				list.push({ left: ((s - dayStart) / 86400000) * 100, width: ((e - s) / 86400000) * 100 })
				map.set(day.date, list)
			}
		}
		return map
	}, [calendar])

	const pickMonth = (next: string) => {
		setMonth(next)
		const inMonth = calendar.days.filter((day) => day.date.startsWith(next))
		const target = inMonth.some((day) => day.date === calendar.today) ? calendar.today : (inMonth[0]?.date ?? `${next}-01`)
		setPicked(target)
	}

	const { y, m } = parseDay(`${month}-01`)
	const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
	const total = new Date(Date.UTC(y, m, 0)).getUTCDate()
	const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: total }, (_, i) => `${month}-${pad2(i + 1)}`)]
	while (cells.length % 7 !== 0) cells.push(null)
	const pickedDay = byDate.get(picked)

	return (
		<Panel
			title={term('醒睡日历')}
			sub={term('只读回看 · 最近 31 天 · 旧表参考 + 实际醒睡链')}
			actions={
				<>
					<Btn variant="quiet" disabled={monthIndex <= 0} onClick={() => pickMonth(months[monthIndex - 1])}>
						‹ 上一月
					</Btn>
					<Btn variant="quiet" disabled={monthIndex < 0 || monthIndex >= months.length - 1} onClick={() => pickMonth(months[monthIndex + 1])}>
						下一月 ›
					</Btn>
				</>
			}
		>
			<p className="note">
				{term('日历只读：过去能翻，今天能看；下一次醒来 / 睡去仍由它在当下定，不在日历上排未来。格子里实线小条是醒睡链的睡眠段；旧表的醒来 / 睡觉只淡淡作参考。')}
			</p>
			{relayActive ? null : (
				<p className="note note-warn">
					{term('还没有开始醒睡接力：格子里暂时只有吃饭 / 自由条目和旧表参考；下一次睡或醒用 set_next_wake_sleep 定，实际链才会出现。')}
				</p>
			)}
			<div className="sched-cal-head">
				<strong>{monthLabel(month)}</strong>
				<span className="muted">
					{term('今天')} {calendar.today.slice(5)} · {term('保留')} {calendar.retentionDays} {term('天')}
				</span>
			</div>
			<div className="sched-cal-grid">
				{WEEK_HEAD.map((w) => (
					<div key={w} className="sched-cal-week">
						{w}
					</div>
				))}
				{cells.map((date, index) => {
					if (!date) return <div key={`blank-${index}`} className="sched-cal-blank" aria-hidden="true" />
					const day = byDate.get(date)
					const { d } = parseDay(date)
					const rest = day?.rest
					const restMeta = !day
						? term('没有记录')
						: rest?.enough === true
							? `长休 ${fmtMinutes(rest.minutes)} ✔`
							: rest?.enough === false
								? `长休 ${fmtMinutes(rest.minutes)} 不足`
								: day.firstWakeId
									? term('前夜未记')
									: term('还没第一次醒')
					if (!day) {
						return (
							<div key={date} className="sched-cal-day is-out" title={term('这一格不在保留期内，或还在未来')}>
								<div className="sched-cal-top">
									<span>{d}</span>
								</div>
							</div>
						)
					}
					const firstWake = day.items.find((item) => item.firstWake)
					return (
						<button
							key={date}
							type="button"
							className={
								'sched-cal-day' +
								(date === calendar.today ? ' is-today' : '') +
								(date === picked ? ' is-picked' : '') +
								(rest?.enough === true ? ' is-enough' : '')
							}
							onClick={() => setPicked(date)}
							title={`${date} ${weekdayOf(date)}`}
						>
							<div className="sched-cal-top">
								<span>{d}</span>
								{date === calendar.today ? <span className="sched-cal-today-tag">{term('今天')}</span> : null}
							</div>
							<div className="sched-cal-track" aria-hidden="true">
								{(sleepBars.get(date) ?? []).map((bar, i) => (
									<span key={i} className="sched-cal-sleepbar" style={{ left: `${bar.left}%`, width: `${bar.width}%` }} />
								))}
								{day.items
									.filter((item) => item.kind === 'meal' || item.kind === 'free')
									.map((item) => {
										const [hh, mm] = item.time.split(':').map(Number)
										return (
											<span
												key={item.id}
												className={`sched-cal-dot is-${item.kind}`}
												style={{ left: `${((hh * 60 + mm) / 1440) * 100}%` }}
											/>
										)
									})}
							</div>
							<div className="sched-cal-meta">
								<div>{firstWake ? `醒 ${firstWake.time}` : term('还没醒来')}</div>
								<div className={rest?.enough === false ? 'is-warn' : ''}>{restMeta}</div>
							</div>
						</button>
					)
				})}
			</div>

			{pickedDay ? (
				<div className="sched-cal-detail">
					<div className="sched-cal-detail-head">
						<strong>
							{pickedDay.date.slice(5)} · {weekdayOf(pickedDay.date)}
						</strong>
						{pickedDay.date === calendar.today ? <Chip tone="accent">{term('今天')}</Chip> : null}
						{pickedDay.rest?.enough === true ? <Chip tone="ok">{term('有长休息')}</Chip> : null}
					</div>
					<p className="note">
						{restSummary(pickedDay) || term('这一天还没有醒来 / 睡去的记录。')}
					</p>
					{pickedDay.reference.wake || pickedDay.reference.sleep ? (
						<p className="note sched-cal-ref">
							{term('旧表参考：')}
							{pickedDay.reference.wake ? `${term('醒来')} ${pickedDay.reference.wake.time}` : ''}
							{pickedDay.reference.wake && pickedDay.reference.sleep ? ' · ' : ''}
							{pickedDay.reference.sleep ? `${term('睡觉')} ${pickedDay.reference.sleep.time}` : ''}
							{term('（只作参考，不是实际节点）')}
						</p>
					) : null}
					{pickedDay.items.length === 0 ? (
						<p className="note">{term('这一格还没有条目。')}</p>
					) : (
						<ul className="sched-cal-items">
							{pickedDay.items.map((item) => {
								const hidden = item.source === 'table' && item.visible === false
								return (
									<li key={item.id} className={`sched-cal-item is-${item.kind}`}>
										<span className="mono sched-cal-time">{item.time}</span>
										<span className={`sched-cal-kind is-${item.kind}`}>{kindLabel(item)}</span>
										<span className="sched-cal-item-text">
											{hidden ? term('这一条没有公开（只有它自己看得到）') : item.event && item.event !== kindLabel(item) ? item.event : null}
										</span>
										{item.firstWake ? <Chip tone="accent">{term('当天第一次醒 · 醒来页')}</Chip> : null}
									</li>
								)
							})}
						</ul>
					)}
				</div>
			) : null}
		</Panel>
	)
}
