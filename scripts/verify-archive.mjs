#!/usr/bin/env node
/**
 * 0.2.2 自检：rofm 表层 / 里层——工具调用不是「附件」，没有对话正文的助手轮不进表层。
 *
 * 用临时目录 + 假 sessionQuery；不碰真实数据。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRofm } from '../lib/archive.js'
import { createAudit, createState } from '../lib/audit.js'
import { normalizeConfig } from '../lib/config.js'
import { createPaths } from '../lib/paths.js'
import { localTimeToMs } from '../lib/util.js'

const TZ = 'Asia/Shanghai'
const DAY = '2026-12-15'
const roots = []
let failed = 0
const silentLogger = { info() {}, warn() {}, error() {} }

function check(name, cond, detail = '') {
	if (cond) console.log(`  ok   ${name}`)
	else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

const at = (hour, minute) => localTimeToMs({ year: 2026, month: 12, day: 15, hour, minute }, TZ)

function userEvent(seq, time, content) {
	return {
		type: 'user/message',
		seq,
		time,
		surfaceOp: 'append',
		data: { id: `u${seq}`, role: 'user', source: { kind: 'user' }, content },
	}
}

function assistantEvent(seq, time, content) {
	return { type: 'assistant/message', seq, time, surfaceOp: 'append', data: { message: { id: `a${seq}`, role: 'assistant', content } } }
}

function toolCallEvent(seq, time, callId, name, args) {
	return { type: 'tool/call', seq, time, data: { turn: 1, step: 1, callId, name, arguments: args } }
}

function toolResultEvent(seq, time, callId, text) {
	return {
		type: 'tool/result',
		seq,
		time,
		surfaceOp: 'append',
		data: { turn: 1, step: 1, message: { role: 'tool', source: { kind: 'tool', callId }, toolCallId: callId, content: [{ type: 'text', text }] } },
	}
}

function fakeQuery(sessions, shadowedSeq = []) {
	const byId = new Map(sessions.map((s) => [s.id, s]))
	const shadowed = new Set(shadowedSeq)
	return {
		async listSessions() {
			return sessions.map((s) => ({
				header: { version: 4, id: s.id, createdAt: s.createdAt, isSeeded: false, delegationDepth: 0 },
				live: false,
				persisted: true,
			}))
		},
		async readSession(id) {
			const s = byId.get(id)
			return { session: { version: 4, id, createdAt: s.createdAt, isSeeded: false, delegationDepth: 0 }, events: s.events }
		},
		async listEvents(id) {
			const s = byId.get(id)
			return s.events.map((ev) => ({ seq: ev.seq, surface: shadowed.has(ev.seq) ? 'shadowed' : 'current' }))
		},
		async readTitleSnapshots(ids) {
			return ids.map((id) => {
				const s = byId.get(id)
				return {
					sessionId: id,
					status: 'fulfilled',
					value: { session: { id }, title: s.title ? { title: s.title, updatedAt: s.createdAt, eventSeq: 1, messageSeqs: [], source: { kind: 'user' } } : undefined },
				}
			})
		},
	}
}

const root = mkdtempSync(join(tmpdir(), 'rwss-archive-'))
roots.push(root)

try {
	const { config } = normalizeConfig({ root, timeZone: TZ }, {})
	const paths = createPaths(root)
	mkdirSync(paths.root, { recursive: true })
	mkdirSync(paths.auditDir, { recursive: true })
	const audit = createAudit(paths)
	const state = createState(paths)
	const sid = 'session-aaaa1111-0000-4000-8000-000000000001'
	const events = [
		userEvent(1, at(10, 0), [{ type: 'text', text: '早' }]),
		// 只有思考 + 两条工具调用、没有对话正文的助手轮；被压缩遮蔽过一次。
		assistantEvent(2, at(10, 1), [
			{ type: 'reasoning', text: '先想一想再动手。' },
			{ type: 'tool-call', id: 'call_a', name: 'pwsh', arguments: '{"command":"echo hi"}' },
			{ type: 'tool-call', id: 'call_b', name: 'read', arguments: '{"path":"x"}' },
		]),
		toolCallEvent(3, at(10, 1) + 1000, 'call_a', 'pwsh', '{"command":"echo hi"}'),
		toolResultEvent(4, at(10, 1) + 2000, 'call_a', 'ok'),
		toolCallEvent(5, at(10, 1) + 3000, 'call_b', 'read', '{"path":"x"}'),
		toolResultEvent(6, at(10, 1) + 4000, 'call_b', 'x'),
		// 真正带图片的对话：图片算附件；表层保留文字与附件计数。
		userEvent(7, at(10, 2), [
			{ type: 'text', text: '看图' },
			{ type: 'image', attachment: { attachmentId: 'sha256:test', mediaType: 'image/png', width: 1, height: 1, bytes: 1, name: 'image.png' } },
		]),
		assistantEvent(8, at(10, 3), [{ type: 'text', text: '收到图了' }]),
	]
	const sessions = [{ id: sid, title: '测试桌', createdAt: at(9, 0), events }]
	const ctx = { get: (name) => (name === 'sessionQuery' ? fakeQuery(sessions, [2]) : undefined) }
	const rofm = createRofm({ ctx, paths, config, audit, logger: silentLogger, state })
	const report = await rofm.run({ date: DAY })
	const table = readFileSync(paths.originalTable(DAY), 'utf8')
	const inner = readFileSync(paths.originalInner(DAY), 'utf8')

	check('归档成功且没有报错', report.errors.length === 0, JSON.stringify(report.errors))
	check('表层不出现只有思考 + 工具调用的助手轮（哪怕它被压缩遮蔽）', !table.includes('## 10:01:00 助手'))
	check('表层不再把工具调用算成「附件 2 个」', !table.includes('〔附件 2 个〕'))
	check('表层仍保留正常对话：用户「早」、用户「看图」、助手「收到图了」', table.includes('## 10:00:00 用户') && table.includes('\n早\n') && table.includes('## 10:02:00 用户') && table.includes('\n看图\n') && table.includes('## 10:03:00 助手') && table.includes('\n收到图了\n'))
	check('表层只留下 3 条有对话的轮次', (table.match(/^## /gm) ?? []).length === 3, String((table.match(/^## /gm) ?? []).length))
	check('真实图片仍算附件：表层只出现一次「附件 1 个」', (table.match(/〔附件 1 个〕/g) ?? []).length === 1 && !table.includes('〔附件 3 个〕'))
	check('里层仍保留思考与工具调用（含压缩前原文标记）', inner.includes('## 10:01:00 助手〔压缩前原文〕') && inner.includes('〔思考〕') && inner.includes('先想一想再动手。') && inner.includes('工具调用 pwsh') && inner.includes('工具调用 read'))
	check('里层仍有工具结果，但工具调用不再冒充「附件 2 个」', inner.includes('工具结果 pwsh') && inner.includes('工具结果 read') && !inner.includes('〔附件 2 个〕'))
	check('里层的真实图片仍标「附件 1 个」', (inner.match(/〔附件 1 个〕/g) ?? []).length === 1)
} finally {
	for (const r of roots) {
		try {
			rmSync(r, { recursive: true, force: true })
		} catch {
			// 忽略清理失败
		}
	}
}

console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
