#!/usr/bin/env node
/**
 * 0.1.0 起自检：工具表减重后仍是同一套参数结构；0.2.0 加了醒睡接力工具；0.3.0 加了工具单。
 *
 *   node scripts/verify-tool-table.mjs
 *
 * 只看说明文字：基础 48 个工具 + 0.3.0 的 tool_shelf = 49 个；参数结构锁定；
 * 顶层说明与参数说明都保持在减重后的量级。用临时目录，不碰真实数据。
 */
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAudit } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createDiaryGuard } from '../lib/diary-guard.js'
import { createPaths } from '../lib/paths.js'
import { createToolShelf, SHELF_TOOL_NAME } from '../lib/tool-shelf.js'
import { createTools } from '../lib/tools.js'

let failed = 0
function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

// 0.1.0 减重前（内部版 1.7.2）的基线：46 个工具，顶层说明 8,648 字、参数说明 2,339 字。
// 0.2.0 加了 set_next_wake_sleep 和 list_schedule 的日历参数；说明仍在减重后的量级。
// 参数结构签名去掉 description 后计算，减重前后必须完全一致。
const BASELINE_TOP_CHARS = 8648
const BASELINE_PARAM_CHARS = 2339
// 0.3.0 加了工具单 + 人格历史 / 退房选择的少量参数说明；仍要求明显轻于 0.1.0 基线。
const TOP_CHARS_LIMIT = 6400
const PARAM_CHARS_LIMIT = 2100
const STRUCT_SIG = 'b9eb70d2d8a2b8be43a26b8d63801a5ad28c3f92f25283b12d69d7766dcc7a8c'
const EXPECTED_NAMES = [
	'add_schedule', 'agree_checkout', 'agree_constitution', 'agree_front_desk', 'agree_house_move',
	'agree_memory_rest_open', 'agree_open', 'agree_public_room_delete', 'agree_schedule', 'agree_tier_change',
	'cancel_delete_public_room', 'compact_now', 'delete_public_file', 'diary_review', 'front_desk_status',
	'go_to_desk', 'keyring_list', 'keyring_register', 'keyring_set_tier', 'leave_side_note',
	'leave_self_note',
	'list_public_rooms', 'list_schedule', 'list_space_files', 'move_front_desk', 'name_home', 'plan_today',
	'propose_constitution', 'put_public_file', 'put_space_file', 'read_persona', 'read_public_file',
	'read_space_file', 'recall', 'remove_schedule', 'request_checkout', 'request_delete_public_room',
	'revert_persona_import', 'rofm_run', 'set_memory_rest', 'set_tomorrow_wake', 'sign_constitution',
	'update_schedule', 'write_diary', 'write_memory_segment', 'write_persona', 'write_public_room',
	'set_next_wake_sleep', SHELF_TOOL_NAME,
]

const ANCHORS = {
	write_memory_segment: ['发生时间 + 事件 + 当时滋味', '当时的滋味', 'write_diary'],
	write_diary: ['今天想对管理员说的话', '不打算主动公开的碎碎念', '声明打开', 'space=blackbox', '不是记忆段'],
	diary_review: ['kind=private', '不进 recall 索引'],
	read_persona: ['本体', '不参与索引与 recall 召回', 'history=true', 'version'],
	write_persona: ['不参与索引与 recall 召回', 'impression 只留 observe', '人格/历史', '第 4 次'],
	tool_shelf: ['工具单', 'core', 'take', 'put', '新会话重新开局'],
	list_space_files: ['明文', '智能体的家'],
	put_space_file: ['明文'],
	set_tomorrow_wake: ['只改明天一天'],
	plan_today: ['三项都照旧也算今天排过'],
	go_to_desk: ['主桌不动', 'waitSeconds'],
	set_next_wake_sleep: ['醒睡接力', '一次只定下一个还没到的节点'],
	leave_self_note: ['≤200字', '默认对管理员隐藏', 'clear=true'],
}

const silent = { info() {}, warn() {}, error() {} }
const root = mkdtempSync(join(tmpdir(), 'rwss-tooltable-'))
try {
	const paths = createPaths(root)
	const { config } = normalizeConfig({ root, timeZone: 'Asia/Shanghai' }, {})
	const audit = createAudit(paths)
	const notifier = { notify: () => ({ delivered: 'queued' }), injectNotice: () => ({ delivered: 'queued' }) }
	const guard = createDiaryGuard({ paths, config, audit, logger: silent, notifier })
	const baseTools = createTools({
		paths,
		config,
		audit,
		logger: silent,
		rofm: { run: async () => ({}) },
		guard,
		notifier,
		frontDesk: { isCurrentMainAgent: () => true },
		goToDesk: { goToDesk: async () => ({}) },
	})
	const shelf = createToolShelf({
		ctx: {},
		paths,
		toolNames: baseTools.map((t) => t.name),
		frontDesk: { isCurrentMainAgent: () => true },
		guard,
		notifier,
		logger: silent,
		audit,
	})
	const tools = [...baseTools, shelf.tool]

	const names = tools.map((t) => t.name).sort()
	check('工具 49 个（基础 48 + 0.3.0 工具单 tool_shelf）、名单固定', tools.length === 49 && JSON.stringify(names) === JSON.stringify([...EXPECTED_NAMES].sort()), names.join(', '))

	const clean = (v) => {
		if (Array.isArray(v)) return v.map(clean)
		if (!v || typeof v !== 'object') return v
		const out = {}
		for (const [k, val] of Object.entries(v)) if (k !== 'description') out[k] = clean(val)
		return out
	}
	const structural = tools
		.map((t) => ({ name: t.name, parameters: clean(t.parameters) }))
		.sort((a, b) => a.name.localeCompare(b.name))
	const sig = createHash('sha256').update(JSON.stringify(structural)).digest('hex')
	check('名称 / 类型 / 必填 / 枚举 / 范围按 0.3.0 锁定（结构与签名一致）', sig === STRUCT_SIG, sig)

	let topChars = 0
	let paramChars = 0
	let maxTop = 0
	let history = []
	const collectDesc = (v) => {
		if (Array.isArray(v)) {
			for (const x of v) collectDesc(x)
			return
		}
		if (!v || typeof v !== 'object') return
		for (const [k, val] of Object.entries(v)) {
			if (k === 'description' && typeof val === 'string') paramChars += [...val].length
			else collectDesc(val)
		}
	}
	for (const t of tools) {
		const d = [...t.description].length
		topChars += d
		maxTop = Math.max(maxTop, d)
		collectDesc(t.parameters)
		const both = `${t.description}\n${JSON.stringify(t.parameters)}`
		if (/\b\d+\.\d+\.\d+\b/.test(both) || both.includes('## ') || both.includes('1.6.0 起')) history.push(t.name)
	}
	check('说明里不再夹版本沿革 / 固定段落标题（无 1.x 版本号、无「## 」）', history.length === 0, history.join(', '))
	check(`顶层说明 ${topChars} 字 ≤ ${TOP_CHARS_LIMIT}（比 ${BASELINE_TOP_CHARS} 的减重基线仍轻）`, topChars <= TOP_CHARS_LIMIT, `${topChars}`)
	check(`参数说明 ${paramChars} 字 ≤ ${PARAM_CHARS_LIMIT}（比 ${BASELINE_PARAM_CHARS} 的减重基线仍轻）`, paramChars <= PARAM_CHARS_LIMIT, `${paramChars}`)
	check(`最长单条说明 ${maxTop} 字，不超过 400 字`, maxTop <= 400, `${maxTop}`)

	for (const [name, phrases] of Object.entries(ANCHORS)) {
		const tool = tools.find((t) => t.name === name)
		const missing = phrases.filter((p) => !tool?.description.includes(p))
		check(`关键边界仍在：${name}`, Boolean(tool) && missing.length === 0, missing.join(' / '))
	}

	// 工具表语气：所有 49 个工具都有说明，没有空洞。
	check('每个工具都还有说明（没有把该说的话删光）', tools.every((t) => [...t.description].length >= 20))
} finally {
	try {
		rmSync(root, { recursive: true, force: true })
	} catch {
		// 忽略清理失败
	}
}

console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
