/**
 * rofm：日终归档的确定性本地劳动。
 *
 * 流程（动手前先备案）：
 *   1. 备案   —— 写 备案/<runId>.md：窗口、输入会话、将写入的文件、恢复路径
 *   2. 导出   —— 把涉及会话的完整原始日志导出到 备份/<runId>/<sessionId>.jsonl
 *   3. 切分   —— **从导出的文件读回**，按天合并，生成 表层原文（只有对话）与 里层原文（对话 + 工具调用）
 *   4. 除杂   —— 确定性清洗（见 denoise.js）
 *
 * 表/里只由「导出的当天对话」生成：语料只来自 sessionQuery 的完整原始日志（导出件），
 * **不回退到当前会话的上下文**（内存里的活会话表层）；读不到持久化日志就记错误、不归档。
 * 替换副本（压缩摘要、剪枝后的工具结果）只给模型看，不进表/里；被压缩遮蔽的原文照常保留。
 *   5. 共同日记 —— 当天没有就生成空文件（空着也生成）
 *   6. 索引重构 —— 记忆段 + 原文 → 索引/索引.json 与 索引.md
 *   7. 钥匙扣候选 —— 只提候选，不改正式条目
 *   8. 运行报告 —— 运行/rofm-<runId>.json + 审计
 *
 * rofm 不调用模型，不做语义判断；记忆段由主会话自己写。
 * @module
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { originalWriteTarget } from './attic.js'
import { cap, denoise } from './denoise.js'
import { buildDeskDigestForDay, deskDigestFile, saveDeskDigestDays } from './desk-digest.js'
import { SECTION_HEADING_ADMIN, SECTION_HEADING_AGENT, withImportBlocks } from './imports.js'
import { acquireAuxLock, releaseAuxLock, withRootLock } from './lock.js'
import { maintainAudit } from './audit.js'
import { executeRunCleanup } from './housekeeping.js'
import { isUnder, relOf } from './paths.js'
import { isSealed } from './seal.js'
import { selfCheckRofm } from './rofm-check.js'
import { loadKeyring, rebuildIndex, renderKeyringView } from './store.js'
import { readFrontDeskState, sessionShortId } from './front-desk.js'
import {
	addDays,
	blocksToText,
	clockTime,
	cnDate,
	dateKey,
	ensureDir,
	isRecord,
	isoTime,
	localDayRange,
	localParts,
	localTimeToMs,
	pad2,
	parseDateKey,
	readTextIfExists,
	realPathOf,
	writeFileAtomic,
	writeJson,
} from './util.js'

function runIdOf(now, timeZone) {
	const p = localParts(now, timeZone)
	// 带毫秒：同一秒内跑两次（手动触发 + 定时补跑）也不会撞到同一个 备份/<runId>/ 目录
	const ms = String(new Date(now).getMilliseconds()).padStart(3, '0')
	return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}-${pad2(p.minute)}-${pad2(p.second)}-${ms}`
}

function safeFileName(id) {
	return String(id).replace(/[^A-Za-z0-9._-]/g, '_')
}

/**
 * 多桌归档的来源标签：短而稳定（桌-80633828），同日多桌时每段标题后标出来源。
 * 只有一张桌的重跑仍沿用旧格式，不额外加标签。
 */
function makeDeskLabels(sessionIds) {
	const labels = new Map()
	const used = new Set()
	for (const id of sessionIds) {
		let label = `桌-${sessionShortId(id)}`
		let n = 2
		while (used.has(label)) label = `桌-${sessionShortId(id)}-${n++}`
		used.add(label)
		labels.set(id, label)
	}
	return labels
}

function sessionLegend(sessionIds, labels, titles) {
	if (sessionIds.length <= 1) return [`> 涉及会话：${sessionIds.join('、') || '（无）'}`]
	const lines = [
		// 旧文件头只有一串 sessionId；多桌时读者必须知道每段标题后缀的「桌-…」对应谁。
		`> 涉及会话（${sessionIds.length} 张桌；不同桌的对话按时间合在一起，每段标题后标了来自哪张桌）：`,
	]
	for (const id of sessionIds) {
		const label = labels.get(id) ?? `桌-${sessionShortId(id)}`
		const title = titles.get(id)
		lines.push(`> - ${label} = ${id}${title ? `（${title}）` : ''}`)
	}
	return lines
}

function deskSuffix(row, labels) {
	const label = labels?.get?.(row.sessionId)
	return label ? ` · 来自${label}` : ''
}

function userSpeaker(source) {
	const kind = isRecord(source) ? source.kind : undefined
	if (kind === 'user') return '用户'
	return `注入上下文（${kind ?? '未知来源'}）`
}

function countAttachments(content) {
	if (!Array.isArray(content)) return 0
	// 只数真正的附件块（如 image）；tool-call / tool-result 是「里层」的工具调用，不是附件。
	// 之前把 tool-call 也数进来，导致只有思考 + 工具调用的助手轮在表层显示成「附件 N 个」的空行。
	return content.filter(
		(b) =>
			isRecord(b) &&
			b.type !== 'text' &&
			b.type !== 'reasoning' &&
			b.type !== 'tool-call' &&
			b.type !== 'tool-result',
	).length
}

function reasoningText(content) {
	if (!Array.isArray(content)) return ''
	return content
		.filter((b) => isRecord(b) && b.type === 'reasoning')
		.map((b) => (typeof b.text === 'string' ? b.text : ''))
		.join('\n')
}

function sharedDiaryTemplate(key) {
	return [`# 共同日记 ${cnDate(key)}`, '', SECTION_HEADING_AGENT, '', SECTION_HEADING_ADMIN, ''].join('\n')
}

/** 把导出的 JSONL 读回事件数组；坏行跳过。 */
function readExport(file) {
	const raw = readTextIfExists(file)
	if (raw === undefined) return []
	const out = []
	for (const line of raw.split('\n')) {
		if (line.trim() === '') continue
		try {
			out.push(JSON.parse(line))
		} catch {
			// 坏行跳过：导出件是原文，不让一行坏数据挡住整次归档
		}
	}
	return out
}

/**
 * 是不是「追加型原始事件」。
 *
 * DSH 的 surface 替换（压缩摘要、工具结果剪枝）会写一条带 surfaceOp 替换标记的副本，
 * 它只给模型看；给人看的对话记录要用追加型原文（含后来被遮蔽的那些）。
 * 老版本事件没有 surfaceOp 标记：按追加处理。
 */
function isAppendOrigin(ev) {
	const op = ev?.surfaceOp
	if (op === undefined || op === null) return true
	return op === 'append'
}

/** 导出清单里只记非 current 的 surface 标记，减小体积。 */
function surfaceSummary(surface) {
	const out = {}
	if (!(surface instanceof Map)) return out
	for (const [seq, kind] of surface) {
		if (kind && kind !== 'current') out[seq] = kind
	}
	return out
}

export function createRofm({ ctx, paths, config, audit, logger, state }) {
	let running = false

	function resolveWindow(options, stateData, now) {
		const tz = config.timeZone
		if (options.date) {
			const range = localDayRange(options.date, tz, config.dayStartHour)
			return { start: range.start, end: Math.min(range.end, now), explicit: options.date }
		}
		// 自检的待归档探针：只看上次归档时刻之后的事件，不把窗口重叠里已归档的旧事件算进来。
		if (options.pendingProbe) {
			const last = stateData.lastRunAt ? Date.parse(stateData.lastRunAt) : Number.NaN
			if (Number.isFinite(last)) return { start: Math.min(last, now), end: now }
		}
		const today = dateKey(now, tz)
		const y = parseDateKey(addDays(today, -1))
		let start = localTimeToMs({ ...y, hour: config.backupSinceHour }, tz)
		const lastRunAt = stateData.lastRunAt ? Date.parse(stateData.lastRunAt) : Number.NaN
		if (Number.isFinite(lastRunAt) && lastRunAt < start) start = lastRunAt // 停机补跑：从上次运行时刻起
		const floor = now - config.maxCatchUpDays * 86400000
		if (start < floor) start = floor
		return { start, end: now }
	}

	async function readCorpus() {
		const sessions = []
		const errors = []
		const sq = ctx.get('sessionQuery')
		if (!sq || typeof sq.listSessions !== 'function' || typeof sq.readSession !== 'function') {
			errors.push({
				stage: 'sessionQuery',
				error: '宿主没有 sessionQuery：rofm 只从导出的会话日志切分表/里，不归档当前会话的上下文',
			})
			return { sessions, source: 'none', skipped: 0, errors }
		}

		const trim = (events) => {
			if (!Array.isArray(events)) return []
			if (events.length <= config.maxEventsPerSession) return events
			return events.slice(events.length - config.maxEventsPerSession)
		}

		if (sq && typeof sq.listSessions === 'function' && typeof sq.readSession === 'function') {
			let records = []
			try {
				records = (await sq.listSessions()) ?? []
			} catch (e) {
				errors.push({ stage: 'listSessions', error: String(e?.message ?? e) })
			}
			let skipped = 0
			for (const rec of records) {
				const id = rec?.header?.id ?? rec?.id
				if (!id) continue
				if (sessions.length >= config.maxSessionsPerRun) {
					skipped += 1
					continue
				}
				try {
					const log = await sq.readSession(id)
					let meta
					try {
						meta = await sq.listEvents(id)
					} catch {
						meta = undefined
					}
					const surface = new Map()
					if (Array.isArray(meta)) for (const r of meta) surface.set(r.seq, r.surface)
					sessions.push({
						id,
						header: log?.session ?? rec.header ?? {},
						events: trim(log?.events),
						surface,
					})
				} catch (e) {
					// 读不到持久化日志就记错误：宁可少归档，也不用当前会话的上下文凑数
					errors.push({ stage: 'readSession', sessionId: id, error: String(e?.message ?? e) })
				}
			}
			return { sessions, source: 'sessionQuery', skipped, errors }
		}
	}

	/** 多桌归档的「桌名」提示：拿得到标题就写进文首映射，拿不到只靠短标，绝不因为标题失败而挡住归档。 */
	async function readSessionTitles(ids) {
		const titles = new Map()
		if (!Array.isArray(ids) || ids.length === 0) return titles
		let sq
		try {
			sq = ctx.get('sessionQuery')
		} catch {
			return titles
		}
		if (!sq) return titles
		if (typeof sq.readTitleSnapshots === 'function') {
			try {
				const rows = await sq.readTitleSnapshots(ids)
				for (const row of Array.isArray(rows) ? rows : []) {
					const value = row?.status === 'fulfilled' ? row.value : undefined
					const title = value?.title?.title
					if (typeof row?.sessionId === 'string' && typeof title === 'string' && title.trim() !== '') titles.set(row.sessionId, title.trim())
				}
				if (titles.size > 0) return titles
			} catch {
				// 退回逐会话读标题
			}
		}
		if (typeof sq.readTitle === 'function') {
			for (const id of ids.slice(0, 80)) {
				try {
					const snap = await sq.readTitle(id)
					if (typeof snap?.title === 'string' && snap.title.trim() !== '') titles.set(id, snap.title.trim())
				} catch {
					// 某张桌的标题读不到，不影响它的原文被归档
				}
			}
		}
		return titles
	}

	/** 从已经导出的 备份/<runId>/ 读回语料（恢复路径：原文可由导出件重新生成）。 */
		function readBackupCorpus(backupRunId) {
			const sessions = []
			const errors = []
			const want = safeFileName(backupRunId)
			// 只允许读 备份/ 下面的一个子目录：`..`、`.`、空串都会跳出备份目录
			// （此前 safeFileName 保留了 `.`，backupRunId='..' 会去读档案楼根目录里的 *.jsonl）。
			if (want === '' || want === '.' || want === '..' || want.includes('..')) {
				errors.push({ stage: 'backup', error: '备份 runId 不合法：' + String(backupRunId) })
				return { sessions, source: 'backup:' + backupRunId, skipped: 0, errors }
			}
			const dir = join(paths.backupDir, want)
			// 备份目录本身可能是别人放的符号链接：真实路径也必须还在 备份/ 里面
			if (existsSync(dir) && !isUnder(realPathOf(paths.backupDir), realPathOf(dir))) {
				errors.push({ stage: 'backup', error: '备份目录越界：' + dir })
				return { sessions, source: 'backup:' + backupRunId, skipped: 0, errors }
			}
			if (!existsSync(dir)) {
				errors.push({ stage: 'backup', error: '备份目录不存在：' + dir })
				return { sessions, source: 'backup:' + backupRunId, skipped: 0, errors }
			}
			let manifest
			try {
				manifest = JSON.parse(readTextIfExists(join(dir, 'manifest.json')) ?? 'null')
			} catch {
				manifest = undefined
			}
			const meta = new Map()
			for (const s of manifest?.sessions ?? []) meta.set(s?.id, s)
			for (const name of readdirSync(dir)) {
				if (!name.endsWith('.jsonl')) continue
				const id = name.slice(0, -6)
				const surface = new Map()
				const declared = meta.get(id)?.surface
				if (isRecord(declared)) for (const [seq, kind] of Object.entries(declared)) surface.set(Number(seq), kind)
				sessions.push({ id, header: {}, events: readExport(join(dir, name)), surface })
			}
			return { sessions, source: 'backup:' + backupRunId, skipped: 0, errors }
		}

	function rowsForDate(sessions, key) {
		const { start, end } = localDayRange(key, config.timeZone, config.dayStartHour)
		const rows = []
		for (const s of sessions) {
			for (const ev of s.events) {
				const t = ev?.time
				if (typeof t !== 'number' || t < start || t >= end) continue
				// 替换副本（压缩摘要、剪枝后的工具结果）只给模型看，不进表/里
				if (!isAppendOrigin(ev)) continue
				rows.push({ sessionId: s.id, ev, surface: s.surface.get(ev.seq) })
			}
		}
		rows.sort(
			(a, b) =>
				a.ev.time - b.ev.time ||
				(a.sessionId < b.sessionId ? -1 : a.sessionId > b.sessionId ? 1 : 0) ||
				(a.ev.seq ?? 0) - (b.ev.seq ?? 0),
		)
		return rows
	}

	function renderTable(key, rows, sessionIds, labels, titles) {
		const tz = config.timeZone
		const lines = [
			`# ${cnDate(key)} — 表层原文`,
			'',
			'> 由 rofm 生成；只保留对话内容，已除杂。同一批事件重跑得到完全相同的文件。',
			...sessionLegend(sessionIds, labels, titles),
			'',
		]
		for (const row of rows) {
			const { ev } = row
			if (ev.type !== 'user/message' && ev.type !== 'assistant/message') continue
			const msg = ev.type === 'user/message' ? ev.data : ev.data?.message
			if (!isRecord(msg)) continue
			const text = denoise(blocksToText(msg.content))
			const attachments = countAttachments(msg.content)
			if (!text && attachments === 0) continue
			const speaker = ev.type === 'user/message' ? userSpeaker(msg.source) : '助手'
			const shadow = row.surface === 'shadowed' ? '〔压缩前原文〕' : ''
			lines.push(`## ${clockTime(ev.time, tz)} ${speaker}${shadow}${deskSuffix(row, labels)}`, '')
			if (text) lines.push(text, '')
			if (attachments > 0) lines.push(`〔附件 ${attachments} 个〕`, '')
		}
		return `${lines.join('\n').trimEnd()}\n`
	}

	function renderInner(key, rows, sessionIds, labels, titles) {
		const tz = config.timeZone
		const toolNames = new Map()
		for (const row of rows) {
			const ev = row.ev
			if (ev.type !== 'tool/call') continue
			const callId = ev.data?.callId
			if (callId) toolNames.set(callId, ev.data?.name ?? '未知工具')
		}
		const lines = [
			`# ${cnDate(key)} — 里层原文`,
			'',
			'> 由 rofm 生成；保留对话与工具调用，已除杂。同一批事件重跑得到完全相同的文件。',
			`> 单个工具结果最多保留 ${config.toolResultMaxChars} 字符，单段思考最多 ${config.reasoningMaxChars} 字符；完整内容见 备份/。`,
			...sessionLegend(sessionIds, labels, titles),
			'',
		]
		for (const row of rows) {
			const { ev } = row
			const shadow = row.surface === 'shadowed' ? '〔压缩前原文〕' : ''
			if (ev.type === 'user/message' || ev.type === 'assistant/message') {
				const msg = ev.type === 'user/message' ? ev.data : ev.data?.message
				if (!isRecord(msg)) continue
				const text = denoise(blocksToText(msg.content))
				const attachments = countAttachments(msg.content)
				const reasoning = cap(denoise(reasoningText(msg.content)), config.reasoningMaxChars, '思考')
				if (!text && attachments === 0 && !reasoning) continue
				const speaker = ev.type === 'user/message' ? userSpeaker(msg.source) : '助手'
				lines.push(`## ${clockTime(ev.time, tz)} ${speaker}${shadow}${deskSuffix(row, labels)}`, '')
				if (reasoning) lines.push('〔思考〕', reasoning, '')
				if (text) lines.push(text, '')
				if (attachments > 0) lines.push(`〔附件 ${attachments} 个〕`, '')
			} else if (ev.type === 'tool/call') {
				const name = ev.data?.name ?? '未知工具'
				const callId = ev.data?.callId ?? ''
				const args = cap(denoise(typeof ev.data?.arguments === 'string' ? ev.data.arguments : JSON.stringify(ev.data?.arguments ?? {})), config.toolResultMaxChars, '参数')
				lines.push(`### ${clockTime(ev.time, tz)} 工具调用 ${name}${callId ? `（${callId}）` : ''}${shadow}${deskSuffix(row, labels)}`, '', '```json', args, '```', '')
			} else if (ev.type === 'tool/result') {
				const msg = ev.data?.message
				if (!isRecord(msg)) continue
				const callId = msg.toolCallId ?? ev.data?.callId ?? ''
				const name = toolNames.get(callId)
				const text = cap(denoise(blocksToText(msg.content)), config.toolResultMaxChars, '结果')
				const error = msg.isError ? '〔错误〕' : ''
				lines.push(`### ${clockTime(ev.time, tz)} 工具结果${name ? ` ${name}` : ''}${callId ? `（${callId}）` : ''}${error}${shadow}${deskSuffix(row, labels)}`, '')
				if (text) lines.push(text, '')
			}
		}
		return `${lines.join('\n').trimEnd()}\n`
	}

	function writeIfChanged(file, content) {
		if (readTextIfExists(file) === content) return false
		writeFileAtomic(file, content)
		return true
	}

	function renderFiling({ runId, window, dates, sessions, outputs }) {
		return [
			`# 备案：rofm 归档 ${runId}`,
			'',
			`- 运行窗口：${isoTime(window.start)} ~ ${isoTime(window.end)}（${config.timeZone}）`,
			`- 涉及日期：${dates.join('、') || '（无）'}`,
			`- 输入会话（${sessions.length} 个）：${sessions.map((s) => s.id).join('、') || '（无）'}`,
			'',
			'## 将写入的文件',
			'',
			...outputs.map((o) => `- ${o}`),
			'',
			'## 恢复路径',
			'',
			'1. 删除本次新增或覆盖的输出文件（见上表）。',
			`2. 原文可由 备份/${runId}/<sessionId>.jsonl 重新生成：调用工具 rofm_run 并传入对应 date 与 backupRunId="${runId}"。`,
			'3. 索引与钥匙扣视图由 rofm 幂等重建，不需要手工恢复。',
			'4. 记忆段（二层）与日记（三、四层）不在 rofm 写入范围内，不会被本次运行改动。',
			'',
		].join('\n')
	}

	/**
	 * 运行一次归档。
	 * @param {{ date?: string, dryRun?: boolean, trigger?: string, now?: number, backupRunId?: string, noReport?: boolean, pendingProbe?: boolean }} [options] backupRunId：从已有的 备份/<runId>/ 读回语料（恢复路径）；noReport：不为本次运行写 运行/rofm-*.json（自检的 dryRun 探针用）；pendingProbe：只取 state.lastRunAt 之后的事件（自检用）
	 */
	async function run(options = {}) {
		if (running) return { skipped: 'already-running' }
		// 封存期间不运行 rofm：非 dryRun 会写表/里、索引与报告，一律跳过；dryRun 只读仍允许。
		if (!options.dryRun && isSealed(paths)) {
			const at = options.now ?? Date.now()
			return {
				runId: runIdOf(at, config.timeZone),
				trigger: options.trigger ?? 'manual',
				skipped: 'sealed',
				dryRun: false,
				startedAt: isoTime(at),
				finishedAt: isoTime(at),
				timeZone: config.timeZone,
				window: null,
				source: null,
				dates: [],
				backups: [],
				errors: [],
				notes: ['这个家已封存（只读），rofm 不运行'],
			}
		}
		running = true
		let runLock = null
		const now = options.now ?? Date.now()
		const trigger = options.trigger ?? 'manual'
		const runId = runIdOf(now, config.timeZone)
		const report = {
			runId,
			trigger,
			startedAt: isoTime(now),
			finishedAt: null,
			dryRun: Boolean(options.dryRun),
			timeZone: config.timeZone,
			window: null,
			source: null,
			dates: [],
			backups: [],
			errors: [],
			notes: [],
		}
		try {
			// 跨进程互斥：另一个进程（另一个 DSH 实例 / CLI）正在归档时，本次直接跳过，避免同一天的表/里、索引互相覆盖
			runLock = acquireAuxLock(paths.root, '.rofm.lock')
			if (!runLock) {
				report.skipped = 'already-running'
				report.notes.push('已有另一个进程的 rofm 在运行，本次跳过')
				return report
			}
			if (!options.dryRun && isSealed(paths)) {
				report.skipped = 'sealed'
				report.notes.push('这个家已封存（只读），rofm 不运行')
				return report
			}
			const stateData = state.load()
			const window = resolveWindow(options, stateData, now)
			report.window = { start: isoTime(window.start), end: isoTime(window.end) }

			const corpus = options.backupRunId ? readBackupCorpus(options.backupRunId) : await readCorpus()
			report.source = corpus.source
			report.errors.push(...corpus.errors)
			if (corpus.skipped) report.notes.push(`会话数超过上限 ${config.maxSessionsPerRun}，跳过 ${corpus.skipped} 个`)

			let dates
			if (window.explicit) {
				dates = [window.explicit]
			} else {
				const touched = new Set()
				for (const s of corpus.sessions) {
					for (const ev of s.events) {
						const t = ev?.time
						if (typeof t !== 'number' || t < window.start || t > window.end) continue
						touched.add(dateKey(t, config.timeZone))
					}
				}
				dates = [...touched].sort()
			}

			// 先圈定涉及哪些天、哪些会话（只用来决定导出谁；表/里稍后从导出件生成）
			const planned = dates
				.map((key) => {
					const rows = rowsForDate(corpus.sessions, key)
					return { key, rows, sessionIds: [...new Set(rows.map((r) => r.sessionId))] }
				})
				.filter((d) => d.rows.length > 0)
			if (planned.length === 0) report.notes.push('窗口内没有可归档的会话事件')

			const involved = new Map()
			for (const d of planned) {
				for (const id of d.sessionIds) {
					const s = corpus.sessions.find((x) => x.id === id)
					if (s) involved.set(id, s)
				}
			}

			const backupDir = join(paths.backupDir, runId)
			const outputs = []
			for (const s of involved.values()) outputs.push(relOf(paths, join(backupDir, `${safeFileName(s.id)}.jsonl`)))
			for (const d of planned) {
				// 那天的原文已经搬进阁楼：重跑时写回阁楼里那一份，不再在档案楼复制一份。
				const target = originalWriteTarget(paths, d.key)
				outputs.push(relOf(paths, target.table), relOf(paths, target.inner))
				if (!existsSync(paths.sharedDiary(d.key))) outputs.push(relOf(paths, paths.sharedDiary(d.key)))
			}
			outputs.push(relOf(paths, paths.indexJson), relOf(paths, paths.indexMd), relOf(paths, paths.keyringCandidates))

			if (options.dryRun) {
				report.dates = planned.map((d) => ({ date: d.key, events: d.rows.length, sessions: d.sessionIds, wouldWrite: outputs }))
				report.notes.push('dryRun：未写入任何文件')
				return report
			}

			// 多桌来源标记：同一张表/里里可能按时间交错着几张桌的对话；给每段标题一个稳定的桌标。
			const sessionIdsAll = [...involved.keys()].sort()
			const deskLabels = makeDeskLabels(sessionIdsAll)
			const deskTitles = await readSessionTitles(sessionIdsAll)

			// 1. 备案
			ensureDir(paths.filingDir)
			writeFileAtomic(join(paths.filingDir, `${runId}.md`), renderFiling({ runId, window, dates: planned.map((d) => d.key), sessions: [...involved.values()], outputs }))

			// 2. 导出（完整原始日志）
			ensureDir(backupDir)
			const manifest = { runId, createdAt: isoTime(now), window: report.window, sessions: [] }
			/** 导出后立刻读回：表/里只由导出件生成。 */
			const exported = []
			for (const s of involved.values()) {
				const file = join(backupDir, `${safeFileName(s.id)}.jsonl`)
				const body = `${s.events.map((ev) => JSON.stringify(ev)).join('\n')}\n`
				writeFileAtomic(file, body)
				manifest.sessions.push({ id: s.id, events: s.events.length, file: relOf(paths, file), surface: surfaceSummary(s.surface) })
				report.backups.push({ sessionId: s.id, events: s.events.length, file: relOf(paths, file) })
				exported.push({ id: s.id, header: s.header, events: readExport(file), surface: s.surface })
			}
			writeJson(join(backupDir, 'manifest.json'), manifest)

			// 3–5. 从导出件按天切分、除杂、写入原文与共同日记占位
			const active = dates
				.map((key) => {
					const rows = rowsForDate(exported, key)
					return { key, rows, sessionIds: [...new Set(rows.map((r) => r.sessionId))] }
				})
				.filter((d) => d.rows.length > 0)
			// 桌报：把当天除当前主桌外、各张桌最后留下的话压成一小段，供第二天第一次醒来页看一眼。
			// 只做确定性提取；没有别的桌活动就不写该天。原文仍在档案楼一层。
			if (corpus.source === 'sessionQuery' && active.length > 0) {
				try {
					let mainSessionId = null
					try {
						mainSessionId = readFrontDeskState(paths).current?.sessionId ?? null
					} catch {
						mainSessionId = null
					}
					const digests = active.map((d) =>
						buildDeskDigestForDay({
							day: d.key,
							rows: d.rows,
							sessions: exported,
							titles: deskTitles,
							mainSessionId,
						}),
					)
					const saved = saveDeskDigestDays(paths, digests, { now, runId })
					report.deskDigest = {
						file: relOf(paths, deskDigestFile(paths)),
						days: digests.filter((d) => d.desks.length > 0).map((d) => d.day),
						desks: digests.reduce((sum, d) => sum + d.desks.length, 0),
						saved: saved.days,
					}
				} catch (e) {
					report.notes.push(`桌报生成失败：${String(e?.message ?? e)}`)
					logger.warn?.(`桌报生成失败：${String(e?.message ?? e)}`)
				}
			}
			const generatedAt = isoTime(now)
			for (const d of active) {
				// 已搬进阁楼的日期继续写阁楼里那一份（表层 / 里层成对），不再落回档案楼。
				const target = originalWriteTarget(paths, d.key)
				const table = target.table
				const inner = target.inner
				// 只有一张桌的日期保持旧格式（文首仍是原来那一行，正文标题不加桌标）。
				const dayLabels = d.sessionIds.length > 1 ? deskLabels : undefined
				// 界面导入的旧原文并入表/里：重跑时把已有的导入块原样接在生成内容之后。
				// N4 修复：读旧块→整体写回必须持写锁，否则与界面一层导入并发时会吞掉刚追加的导入块。
				const tableChanged = withRootLock(paths.root, () => writeIfChanged(table, withImportBlocks(table, renderTable(d.key, d.rows, d.sessionIds, dayLabels, deskTitles))))
				const innerChanged = withRootLock(paths.root, () => writeIfChanged(inner, withImportBlocks(inner, renderInner(d.key, d.rows, d.sessionIds, dayLabels, deskTitles))))
				let sharedCreated = false
				const shared = paths.sharedDiary(d.key)
				withRootLock(paths.root, () => {
					if (!existsSync(shared)) {
						writeFileAtomic(shared, sharedDiaryTemplate(d.key))
						sharedCreated = true
					}
				})
				report.dates.push({
					date: d.key,
					events: d.rows.length,
					sessions: d.sessionIds,
					table: relOf(paths, table),
					inner: relOf(paths, inner),
					tableChanged,
					innerChanged,
					sharedDiaryCreated: sharedCreated,
				})
				stateData.dates[d.key] = { archivedAt: generatedAt, events: d.rows.length, sessions: d.sessionIds }
			}

			// 6. 索引重构
			const index = rebuildIndex(paths, { now })

			// 7. 钥匙扣候选（只提候选）
			const keyring = loadKeyring(paths)
			renderKeyringView(paths, keyring)
			const registered = new Set(keyring.entries.map((e) => e.keyword))
			const candidates = new Map()
			for (const s of index.segments) {
				for (const k of s.keywords ?? []) {
					if (registered.has(k)) continue
					const c = candidates.get(k) ?? { keyword: k, count: 0, dates: [] }
					c.count += 1
					if (s.date && !c.dates.includes(s.date)) c.dates.push(s.date)
					candidates.set(k, c)
				}
			}
			const candidateList = [...candidates.values()].sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword))
			withRootLock(paths.root, () => writeJson(paths.keyringCandidates, { version: 1, generatedAt, candidates: candidateList }))
			report.candidates = candidateList.length
			report.index = { segments: index.segments.length, originals: index.originals.length }

			// 8. 状态与报告
			stateData.lastRunAt = isoTime(now)
			stateData.lastRunId = runId
			state.save(stateData)
			// 8.5 真正的自检：把刚写的表 / 里 / 索引 / 状态 / 报告 / 阁楼册子读回来对账。
			// 自检只读；发现 error 级别的问题会记进本次报告的 errors，让界面与打包门看到。
			try {
				const check = selfCheckRofm(paths, { now, skipReportRunId: runId })
				report.selfCheck = {
					ok: check.ok,
					checkedAt: check.checkedAt,
					errorCount: check.errorCount,
					warningCount: check.warningCount,
					checks: check.checks,
					issues: check.issues,
					stats: check.stats,
				}
				for (const issue of check.issues) {
					if (issue.level === 'error') report.errors.push({ stage: 'self-check', error: issue.message })
				}
			} catch (e) {
				const message = String(e?.message ?? e)
				report.selfCheck = {
					ok: false,
					checkedAt: isoTime(now),
					errorCount: 1,
					warningCount: 0,
					checks: [],
					issues: [{ level: 'error', check: 'self-check', message: `自检本身出错：${message}` }],
					stats: null,
				}
				report.errors.push({ stage: 'self-check', error: `自检本身出错：${message}` })
			}
			// 0.3.0：rofm 平时**不再**自动删旧备份（备份份数按 rofm run 目录算，默认保留最近 15 份）。
			// 只有打包（checkout / move）成功并校验通过后才把旧备份裁到最近 backupKeepRuns 份
			// （见 lib/backups.js 的 pruneBackupRuns 与 house-package.js）；界面在 >15 份时只标红提示。
			// 这样不会因为某次 rofm 就跑掉用户还想留着的旧日志；打包失败也一份不删。
			audit.append({
				kind: 'rofm-run',
				runId,
				trigger,
				window: report.window,
				dates: report.dates.map((d) => d.date),
				sessions: involved.size,
				errors: report.errors.length,
			})
			return report
		} catch (e) {
			report.errors.push({ stage: 'run', error: String(e?.stack ?? e?.message ?? e) })
			logger.error?.(`rofm 运行失败：${String(e?.message ?? e)}`)
			audit.append({ kind: 'rofm-run-failed', runId, trigger, error: String(e?.message ?? e) })
			return report
		} finally {
			running = false
			releaseAuxLock(paths.root, '.rofm.lock', runLock)
			report.finishedAt = isoTime(Date.now())
			if (!options.noReport) {
				try {
					writeJson(join(paths.runDir, `rofm-${runId}.json`), report)
				} catch {
					// 报告写不进去不影响归档结果
				}
			}
			// 每天 rofm 结束时顺手做运行状态卫生：保留策略 + 清理前天及以前的临时文件/遗留锁。
			// 只在真实归档（非 dryRun、非 skipped、未封存）后执行；清理范围严格限于 运行/。
			if (!options.dryRun && !report.skipped && !isSealed(paths)) {
				try {
					// 用本次运行的时间（而不是墙上时钟）判断「前天及以前」，跨零点/测试里也稳定
					const nowMs = now
					maintainAudit(paths, { now: nowMs, timeZone: config.timeZone, audit })
					const pruned = executeRunCleanup(paths, {
						now: nowMs,
						mode: 'auto',
						timeZone: config.timeZone,
						audit,
						trigger: trigger === 'manual' ? 'rofm-manual' : 'rofm',
					})
					report.pruned = {
						removedCount: pruned.removedCount,
						freedBytes: pruned.freedBytes,
						mode: 'auto',
					}
					if (!options.noReport) {
						try {
							writeJson(join(paths.runDir, `rofm-${runId}.json`), report)
						} catch {
							// 报告更新失败不影响已完成的归档与清理
						}
					}
				} catch (e) {
					logger.warn?.(`运行状态清理失败：${String(e?.message ?? e)}`)
				}
			}
		}
	}

	return {
		run,
		isRunning: () => running,
	}
}
