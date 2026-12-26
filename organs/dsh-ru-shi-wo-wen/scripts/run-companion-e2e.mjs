#!/usr/bin/env node
/**
 * 一键双插件联调：《如是我闻》（dsh-ru-shi-wo-wen）+《如我所书》（dsh-ru-wo-su-shu）
 *
 * 用临时的 DSH_HOME 新建一个同时加载两个插件的 profile，启动真实的 DSH Web 宿主，
 * 再运行 scripts/verify-companion.mjs 做无头浏览器联合验证；结束后清理临时 profile。
 *
 * 用法：
 *   RUWO_PLUGIN_DIR=/path/to/dsh-ru-wo-su-shu \
 *   SENSEVOICE_CACHE=/path/to/dsh-home/speech-to-text/sensevoice \
 *   COMPANION_AUDIO=/path/to/speech-44k.wav \
 *   node scripts/run-companion-e2e.mjs
 *
 * 可选环境变量：
 *   DSH_RUNTIME        含 node_modules/@deepseek-ai/dsh 的运行时目录（默认 /home/user/dsh-runtime）
 *   DSH_RUNTIME_BIN    直接指定 dsh 的 lib/bin.js
 *   COMPANION_SHOTS_DIR 截图输出目录（默认 /tmp）
 *   KEEP_HOME=1        保留临时 DSH_HOME 便于排查
 */
import { existsSync, mkdirSync, mkdtempSync, openSync, closeSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const tingDir = resolve(here, '..')
const ruwoDir = resolve(process.env.RUWO_PLUGIN_DIR || join(tingDir, '..', 'dsh-ru-wo-su-shu'))
const runtimeDir = process.env.DSH_RUNTIME || '/home/user/dsh-runtime'
const dshBin = process.env.DSH_RUNTIME_BIN || join(runtimeDir, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')
const verifyScript = join(here, 'verify-companion.mjs')
const shotsDir = process.env.COMPANION_SHOTS_DIR || '/tmp'

function fail(message) {
	console.error('✗ ' + message)
	process.exit(1)
}
for (const [label, path] of [['如是我闻插件目录', join(tingDir, 'package.json')], ['《如我所书》插件目录', join(ruwoDir, 'package.json')], ['DSH 运行时', dshBin], ['联合验证脚本', verifyScript]]) {
	if (!existsSync(path)) fail(`找不到${label}：${path}`)
}
if (!existsSync(shotsDir)) mkdirSync(shotsDir, { recursive: true })

const home = mkdtempSync(join(tmpdir(), 'dsh-companion-'))
const profileDir = join(home, 'profiles', 'companion')
mkdirSync(join(profileDir, 'node_modules'), { recursive: true })
symlinkSync(tingDir, join(profileDir, 'node_modules', 'dsh-ru-shi-wo-wen'), 'dir')
symlinkSync(ruwoDir, join(profileDir, 'node_modules', 'dsh-ru-wo-su-shu'), 'dir')
writeFileSync(join(profileDir, 'package.json'), JSON.stringify({
	name: 'dsh-profile-companion',
	private: true,
	dependencies: {
		'dsh-ru-shi-wo-wen': `link:${tingDir}`,
		'dsh-ru-wo-su-shu': `link:${ruwoDir}`,
	},
	dsh: {
		profile: {
			bundles: [
				'@deepseek-ai/dsh-base',
				'@deepseek-ai/dsh-web-app',
				'@deepseek-ai/dsh-experimental-voice-input-bundle',
				'dsh-ru-wo-su-shu',
				'dsh-ru-shi-wo-wen',
			],
		},
	},
}, null, 2) + '\n')
writeFileSync(join(profileDir, 'cordis.yml'), '[]\n')

// 真实识别需要本地 SenseVoice 模型缓存：用软链复用已有缓存，避免每次重新下载 ~239 MB
let modelCache = process.env.SENSEVOICE_CACHE || ''
if (!modelCache) {
	const candidate = join(home, '..', 'dsh-both-home', 'speech-to-text', 'sensevoice')
	if (existsSync(candidate)) modelCache = candidate
}
if (modelCache && existsSync(modelCache)) {
	mkdirSync(join(home, 'speech-to-text'), { recursive: true })
	symlinkSync(resolve(modelCache), join(home, 'speech-to-text', 'sensevoice'), 'dir')
	console.log(`· 复用离线模型缓存：${resolve(modelCache)}`)
} else {
	console.log('· 未提供 SENSEVOICE_CACHE（真实识别步骤将跳过）')
}

const audioFile = process.env.COMPANION_AUDIO || '/tmp/speech-44k.wav'
if (existsSync(audioFile)) console.log(`· 假麦克风音频：${audioFile}`)

const logPath = join(home, 'host.log')
const logFd = openSync(logPath, 'w')
const host = spawn(process.execPath, [dshBin, '--profile', 'companion', '--no-open', '--port', '0', '--host', '127.0.0.1'], {
	env: { ...process.env, DSH_HOME: home },
	stdio: ['ignore', logFd, logFd],
})

let cleaned = false
function cleanup(exitCode) {
	if (cleaned) return
	cleaned = true
	try { host.kill('SIGTERM') } catch { /* ignore */ }
	setTimeout(() => {
		try { host.kill('SIGKILL') } catch { /* ignore */ }
		try { closeSync(logFd) } catch { /* ignore */ }
		if (process.env.KEEP_HOME === '1') {
			console.log(`· 临时 DSH_HOME 保留在：${home}`)
		} else {
			try { rmSync(home, { recursive: true, force: true }) } catch { /* ignore */ }
		}
		process.exit(exitCode)
	}, 300).unref()
}
process.on('SIGINT', () => cleanup(130))
process.on('SIGTERM', () => cleanup(143))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let url = ''
const deadline = Date.now() + 90000
while (Date.now() < deadline) {
	if (host.exitCode != null) {
		console.error('✗ DSH 宿主提前退出，日志末尾：\n' + readFileSync(logPath, 'utf8').split('\n').slice(-20).join('\n'))
		cleanup(1)
		await sleep(1500)
	} else {
		const logText = existsSync(logPath) ? readFileSync(logPath, 'utf8') : ''
		const match = logText.match(/https?:\/\/[^\s]*token=[^\s]+/)
		if (match) { url = match[0]; break }
	}
	await sleep(300)
}
if (!url) {
	console.error('✗ 等待 DSH 宿主启动超时，日志末尾：\n' + (existsSync(logPath) ? readFileSync(logPath, 'utf8').split('\n').slice(-20).join('\n') : '(无日志)'))
	cleanup(1)
	await sleep(1500)
}

console.log(`· 双插件宿主已启动：${url.replace(/token=.*/, 'token=***')}`)
const env = { ...process.env, DSH_WEB_URL: url, COMPANION_SHOTS_DIR: shotsDir }
if (existsSync(audioFile)) env.COMPANION_AUDIO = audioFile
else delete env.COMPANION_AUDIO
if (process.env.KEEP_HOME === '1') console.log(`· DSH_HOME：${home}`)

const result = spawnSync(process.execPath, [verifyScript], { cwd: tingDir, stdio: 'inherit', env })
const code = result.status ?? 1
if (code !== 0) {
	console.error('\n宿主日志末尾：\n' + readFileSync(logPath, 'utf8').split('\n').slice(-25).join('\n'))
}
cleanup(code)
await sleep(1500)