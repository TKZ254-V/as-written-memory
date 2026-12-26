#!/usr/bin/env node
/**
 * 真实 DSH 宿主冒烟验证（需要先启动一个带本插件与语音输入 Bundle 的 DSH Web 宿主）：
 *   DSH_WEB_URL='http://127.0.0.1:<port>/?token=...' node scripts/verify-host.mjs
 * 检查：插件已被宿主加载并渲染任务条、语音识别服务已连接（不再提示未启用 Bundle）、
 * 页面无脚本错误、设置面板可打开、试听走系统本地音色。
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'

const url = process.env.DSH_WEB_URL
if (!url) {
	console.error('请通过 DSH_WEB_URL 传入宿主启动日志里的 http://127.0.0.1:端口/?token=... 地址')
	process.exit(2)
}
const executablePath = process.env.CHROMIUM_PATH || ['/usr/local/bin/chromium', '/usr/local/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => existsSync(p))
if (!executablePath) {
	console.error('找不到 Chromium/Chrome 可执行文件（可用 CHROMIUM_PATH 指定）')
	process.exit(1)
}
const { default: puppeteer } = await import('puppeteer-core')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let passed = 0
const failures = []
async function step(name, fn) {
	try {
		await fn(); passed += 1; console.log(`  ✓ ${name}`)
	} catch (error) {
		failures.push({ name, error }); console.error(`  ✗ ${name}\n    ${error?.stack ?? error}`)
	}
}

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--hide-scrollbars', '--window-size=1440,960'] })
try {
	const page = await browser.newPage()
	await page.setViewport({ width: 1440, height: 960 })
	const consoleErrors = []
	const pageErrors = []
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
	page.on('pageerror', (error) => pageErrors.push(String(error)))

	// 无头 Linux 没有系统语音合成音色，注入两个假的本地音色让「试听 → 朗读」分支可走
	await page.evaluateOnNewDocument(() => {
		const voices = [
			{ voiceURI: 'host-local-1', name: 'Host Xiaoxiao', lang: 'zh-CN', localService: true, default: true },
			{ voiceURI: 'host-local-2', name: 'Host Yunxi', lang: 'zh-CN', localService: true, default: false },
		]
		const spoken = []
		const fakeSynth = {
			getVoices: () => voices,
			speak(utterance) { spoken.push({ text: utterance.text, voice: utterance.voice?.voiceURI ?? null, rate: utterance.rate, pitch: utterance.pitch, volume: utterance.volume }); setTimeout(() => { try { utterance.onend?.({}) } catch { /* ignore */ } }, 20) },
			cancel() {}, resume() {}, pause() {}, addEventListener() {}, removeEventListener() {},
			get speaking() { return false },
		}
		class FakeUtterance { constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; this.onend = null; this.onerror = null } }
		Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => fakeSynth })
		Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: FakeUtterance })
		window.__fakeSpoken = spoken
	})

	await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
	await page.waitForSelector('#root, #app, body > div', { timeout: 20000 })
	await sleep(4500)

	const clickText = async (text, selector = 'button, [role="button"], a, [role="option"], li') => page.evaluate((selectorText, wantedRaw) => {
		const wanted = wantedRaw.replace(/\s+/g, '')
		const nodes = [...document.querySelectorAll(selectorText)]
		const hit = nodes.find((node) => (((node.textContent || '') + (node.getAttribute('aria-label') || '')).replace(/\s+/g, '').includes(wanted)) && !node.disabled)
		if (!hit) return false
		hit.click(); return true
	}, selector, text)

	// 首次打开：关掉预览公告 / 登录引导，选中工作区（DSH 首页流程）
	await clickText('Continue'); await sleep(1600)
	await page.mouse.click(100, 500); await sleep(700)
	if (!(await page.$('[data-testid="ru-shi-wo-wen-dock"]'))) {
		const hasWorkspaceBtn = await clickText('Add workspace'); await sleep(900)
		if (hasWorkspaceBtn) {
			const edit = await page.$('[aria-label="Edit path"]')
			if (edit) {
				await edit.click(); await sleep(350)
				const input = await page.$('[role="dialog"] input')
				if (input) {
					await input.evaluate((el) => el.select())
					await input.type('/home/user/Doubao/chats/38461847593734402')
					await page.keyboard.press('Enter'); await sleep(900)
				}
			}
			await clickText('Open'); await sleep(1800)
		}
	}
	await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 20000 })
	await sleep(1500)
	const dockText = () => page.$eval('[data-testid="ru-shi-wo-wen-dock"]', (node) => node.innerText || '')
	const spoken = () => page.evaluate(() => window.__fakeSpoken.map((item) => ({ ...item })))

	console.log('\n[host] 真实 DSH 宿主')
	await step('插件被宿主加载：任务条渲染在会话输入区（含「开始聆听 / 朗读 / 重读 / 设置」）', async () => {
		const text = await dockText()
		assert.match(text, /开始聆听/)
		assert.match(text, /朗读：开/)
		assert.match(text, /重读/)
		assert.match(text, /设置/)
	})

	await step('远程语音识别服务已连接（不再提示未启用 Bundle），并识别到本地 SenseVoice Provider', async () => {
		const text = await dockText()
		assert.ok(!text.includes('未启用语音输入 Bundle'), `仍提示未启用 Bundle：${text.slice(0, 120)}`)
		await clickText('设置', '[data-testid="ru-shi-wo-wen-dock"] button')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-panel"]', { timeout: 4000 })
		await sleep(1200)
		const panel = await dockText()
		assert.match(panel, /听 · 本地语音识别/)
		assert.match(panel, /SenseVoice|本地识别|本地模型/)
	})

	await step('试听：用宿主页面的系统音色发起朗读，参数与设置一致', async () => {
		await clickText('试听', '[data-testid="ru-shi-wo-wen-panel"] button')
		const start = Date.now()
		while (Date.now() - start < 4000) {
			if ((await spoken()).length > 0) break
			await sleep(80)
		}
		const list = await spoken()
		assert.ok(list.length > 0, '试听没有调用 speechSynthesis.speak')
		const last = list.at(-1)
		assert.equal(last.voice, 'host-local-1')
		assert.ok(last.text.length > 0)
	})

	await step('刷新页面后重新加载：任务条仍正常，控制台无脚本错误', async () => {
		await page.reload({ waitUntil: 'domcontentloaded' })
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 20000 })
		await sleep(1200)
		const errors = [...pageErrors, ...consoleErrors.filter((line) => !line.includes('favicon'))]
		assert.deepEqual(errors, [])
	})

	await page.screenshot({ path: '/tmp/dsh-host-verified.png' })
	console.log(`\n${passed} passed, ${failures.length} failed`)
	if (failures.length > 0) process.exitCode = 1
} finally {
	await browser.close()
}
