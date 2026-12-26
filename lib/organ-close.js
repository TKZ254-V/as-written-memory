/**
 * 把 rofm.run 的真实成功结果接到中枢器官日终信号。
 *
 * 单独成文件是为了让调度器、工具层和 UI 共用同一个被包装后的 rofm 实例，
 * 同时可用轻量假对象验证“成功 / 跳过 / 致命失败 / dry-run / 编排异常”边界。
 */
function hasFatalRofmError(report) {
	// archive.run() 把致命异常收进 errors[{ stage: 'run' }] 而不是抛出；
	// 轻微问题（如宿主缺 sessionQuery）也记在 errors 里，但 rofm 本身仍算完成，不影响发信号。
	return Array.isArray(report?.errors) && report.errors.some((item) => item && item.stage === 'run')
}

export function attachOrganCloseToRofm(rofm, hub, logger) {
	if (!rofm || typeof rofm.run !== 'function') return rofm

	const originalRun = rofm.run.bind(rofm)
	rofm.run = async function rofmRunWithOrganClose(options = {}) {
		const report = await originalRun(options)
		const shouldCloseOrgans =
			options?.dryRun !== true &&
			report &&
			!report.skipped &&
			!hasFatalRofmError(report) &&
			typeof hub?.runDailyClose === 'function'

		if (!shouldCloseOrgans) return report

		try {
			const dates = Array.isArray(report.dates)
				? report.dates
					.map((item) => (typeof item === 'string' ? item : item?.date ?? item?.key))
					.filter(Boolean)
				: []
			report.organClose = await hub.runDailyClose({
				day: typeof options.date === 'string' ? options.date : undefined,
				runId: report.runId,
				trigger: report.trigger ?? options.trigger ?? 'rofm',
				window: report.window ?? null,
				dates,
				finishedAt: report.finishedAt ?? null,
			})
		} catch (error) {
			logger?.warn?.(`器官日终信号编排失败（不影响 rofm 结果）：${String(error?.message ?? error)}`)
		}
		return report
	}

	return rofm
}
