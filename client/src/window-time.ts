/**
 * 同意窗口的界面时间：按宿主时区显示到点的本地钟点，并说清还剩多少分钟。
 * 不用 ISO 字符串切片（那是 UTC，东八区会整整差 8 小时）。
 */
import { useEffect, useState } from 'react'
import { fmtTime } from './fmt-time.js'

/** 到点时刻的本地 HH:mm。 */
export function clockOf(value: string | null | undefined, timeZone?: string): string {
	if (!value) return '—'
	const full = fmtTime(value, timeZone)
	const m = /(\d{2}):(\d{2})$/.exec(full)
	return m ? `${m[1]}:${m[2]}` : full
}

/** 「窗口到 09:17，还剩 12 分钟」；到点后明说已到点，不继续假装还在窗口里。 */
export function expiryText(value: string | null | undefined, timeZone?: string, now = Date.now()): string {
	if (!value) return '—'
	const end = Date.parse(value)
	if (!Number.isFinite(end)) return value
	const clock = clockOf(value, timeZone)
	const minutes = Math.ceil((end - now) / 60000)
	if (minutes <= 0) return `窗口到 ${clock}，已到点`
	return `窗口到 ${clock}，还剩 ${minutes} 分钟`
}

/** 每 30 秒重算一次“还剩多久”，让停在页面上的倒计时不会一直停在旧数字。 */
export function useNow(intervalMs = 30000): number {
	const [now, setNow] = useState(() => Date.now())
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), intervalMs)
		return () => clearInterval(timer)
	}, [intervalMs])
	return now
}
