/**
 * 界面时间显示：把 ISO 时间按时区转成本地 `YYYY-MM-DD HH:mm`。
 *
 * 之前只是截 ISO 字符串的前 16 个字符，东八区用户会看到 UTC 时间（差 8 小时）。
 * 时区由界面从宿主的 `timeZone` 配置取；非 ISO 字符串（示例数据里的本地时间）原样返回。
 *
 * @param {string | null | undefined} value
 * @param {string | null | undefined} [timeZone]
 * @returns {string}
 */
export function fmtTime(value, timeZone) {
	if (!value) return '—'
	if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value
	const date = new Date(value)
	if (Number.isNaN(date.getTime())) return value
	try {
		const parts = new Intl.DateTimeFormat('en-GB', {
			timeZone: timeZone || undefined,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23',
		}).formatToParts(date)
		const pick = (type) => parts.find((p) => p.type === type)?.value ?? ''
		const y = pick('year')
		const m = pick('month')
		const d = pick('day')
		const h = pick('hour')
		const min = pick('minute')
		if (y && m && d && h && min) return `${y}-${m}-${d} ${h}:${min}`
	} catch {
		// 非法时区：退回原来的截断方式，至少不把界面打崩
	}
	const iso = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value)
	return iso ? `${iso[1]} ${iso[2]}` : value
}
