#!/usr/bin/env node
/**
 * 运维入口：一条命令跑完《如是我闻》类型检查 + 核心自检 + 界面走查 + 版号一致性守卫。
 *   npm test
 * 界面走查需要 Chromium（CHROMIUM_PATH 或常见路径）；找不到时标为「跳过」不算失败。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
const codeVersion = /export const PACKAGE_VERSION = '([^']+)'/.exec(readFileSync(join(root, 'lib/index.js'), 'utf8'))?.[1]
const lockRoot = lock?.packages?.['']?.version
const rows = []
let failed = 0
const versionOk = Boolean(codeVersion) && pkg.version === codeVersion && lock?.version === pkg.version && lockRoot === pkg.version
rows.push({ name: 'version-lock（package.json / package-lock / PACKAGE_VERSION）', ok: versionOk, ms: 0, last: versionOk ? `统一 ${pkg.version}` : `pkg=${pkg.version} lock=${lock?.version}/${lockRoot} code=${codeVersion}` })
if (!versionOk) failed += 1

const run = (label, file, extraEnv = {}) => {
	const t0 = performance.now()
	const res = spawnSync(process.execPath, [join(root, 'scripts', file)], { cwd: root, encoding: 'utf8', timeout: 240000, env: { ...process.env, ...extraEnv } })
	const ms = Math.round(performance.now() - t0)
	const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim()
	const ok = res.status === 0
	if (!ok) failed += 1
	const last = out.split('\n').filter(Boolean).pop() ?? (ok ? '通过' : `退出码 ${res.status}`)
	rows.push({ name: label, ok, ms, last })
	if (!ok) console.error(`\n──── ${file} 失败（${ms}ms）────\n${out}\n`)
}

// 类型检查（若装了 typescript）
let t0 = performance.now()
const tscBin = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
if (existsSync(tscBin)) {
	const res = spawnSync(process.execPath, [tscBin, '--noEmit', '-p', join(root, 'tsconfig.json')], { cwd: root, encoding: 'utf8', timeout: 180000 })
	const ok = res.status === 0
	if (!ok) failed += 1
	rows.push({ name: 'typecheck（tsc --noEmit）', ok, ms: Math.round(performance.now() - t0), last: ok ? '0 错误' : `${res.stdout ?? ''}${res.stderr ?? ''}`.trim().split('\n').slice(-1)[0] })
} else rows.push({ name: 'typecheck（tsc --noEmit）', ok: true, ms: 0, last: '跳过：未安装 typescript' })

run('verify-core', 'verify-core.mjs')
run('verify-hub-slot（ear-mouth 登记与事件）', 'verify-hub-slot.mjs')
const chromium =
	process.env.CHROMIUM_PATH ||
	['/usr/local/bin/chromium', '/usr/local/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => existsSync(p))
if (chromium && existsSync(join(root, 'node_modules', 'puppeteer-core'))) run('verify-ui（预览页走查）', 'verify-ui.mjs', { CHROMIUM_PATH: chromium })
else rows.push({ name: 'verify-ui（预览页走查）', ok: true, ms: 0, last: '跳过：缺少 Chromium 或 puppeteer-core' })

for (const r of rows) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name.padEnd(44)} ${String(r.ms).padStart(6)}ms  ${r.last}`)
console.log(failed === 0 ? `\n全部通过（${rows.length} 项，版号 ${pkg.version}）` : `\n${failed} 项失败`)
process.exit(failed === 0 ? 0 : 1)
