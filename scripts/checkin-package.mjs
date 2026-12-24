#!/usr/bin/env node
/**
 * 从磁盘入住行李包（含最新备份归档的大包也走这里）。
 *
 * 为什么需要它：界面「一键入住」走 base64 上传（上限约 9 MB），而 0.3.0 起退房/搬家包会
 * 把最新 15 份备份打成一个 tar.gz 归档，真实数据常常几百 MB 甚至更大。这个脚本直接读
 * 磁盘上的 zip，流式校验整包、校验归档逐文件 sha256 并还原到 `备份/<runId>/...`。
 *
 * 用法：
 *   node scripts/checkin-package.mjs <行李包.zip> --root <新家根目录> [--replace] [--keep-archive]
 *
 *   --root <dir>      必填：入住到哪个家（不会默认写当前数据根，防手滑）
 *   --replace         目标家已有档案时覆盖（会先自动备份到 备份/入住前-*.zip）
 *   --keep-archive    不自动还原备份，只把 tar.gz 归档原样放进 备份/（之后按归档内说明手动还原）
 *
 * 不碰真实数据除非你明确传入 --root；只写目标根目录。
 */
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkinHousePackageFromFile } from '../lib/house-package.js'
import { createPaths } from '../lib/paths.js'

const argv = process.argv.slice(2)
const usage = '用法：node scripts/checkin-package.mjs <行李包.zip> --root <新家根目录> [--replace] [--keep-archive]'
const rootAt = argv.indexOf('--root')
const rootArg = rootAt >= 0 ? String(argv[rootAt + 1] ?? '').trim() : ''
const packageArg = argv.find((a, i) => !a.startsWith('--') && i !== rootAt + 1)
if (!packageArg || !rootArg) {
	console.error(usage)
	process.exit(2)
}
const replace = argv.includes('--replace')
const restoreBackups = !argv.includes('--keep-archive')
const root = resolve(rootArg)
const file = resolve(packageArg)
mkdirSync(root, { recursive: true })
try {
	const paths = createPaths(root)
	const result = await checkinHousePackageFromFile({ paths, file, replace, restoreBackups })
	console.log(`入住完成：${result.kind === 'move' ? '整屋搬家包' : '退房行李包'} → ${root}`)
	console.log(`  导入 ${result.imported} 个文件（${result.bytes} 字节）` + (result.legacyCheckout ? ' · 旧版退房包（含公共区域/宪法，按旧行为覆盖）' : ''))
	if (result.backup) console.log(`  覆盖前旧档案已备份到：${result.backup.file}`)
	if (result.restoredBackups) {
		console.log(`  备份归档已校验并还原：${result.restoredBackups.runCount} 份、${result.restoredBackups.fileCount} 个文件（${result.restoredBackups.rawBytes} 字节）→ ${paths.backupDir}`)
	} else if (result.backupArchive) {
		console.log(`  备份归档保留在：${result.backupArchive}（未自动还原；按归档内 还原说明.md / restore-backups.mjs 处理）`)
	}
	console.log(`  入住后：记忆段 ${result.after.segments} / 原文 ${result.after.originals} / 钥匙扣 ${result.after.keyring} / 私人空间 ${result.after.spaces} / 公共区域 ${result.after.publicArea}`)
} catch (e) {
	console.error('入住失败：' + String(e?.message ?? e))
	process.exit(1)
}
