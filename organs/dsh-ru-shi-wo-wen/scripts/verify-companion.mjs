#!/usr/bin/env node
/**
 * 《如是我闻》×《如我所书》双插件联合验证（需先启动一个同时加载两个插件的 DSH Web 宿主）：
 *   DSH_WEB_URL='http://127.0.0.1:<port>/?token=...' \
 *   COMPANION_AUDIO=/tmp/speech-44k.wav \
 *   node scripts/verify-companion.mjs
 *
 * COMPANION_AUDIO 为 44.1 kHz 立体声 16-bit WAV 时可测真实本地识别（无模型缓存/音频时自动跳过该步）。
 * 覆盖：两插件同时加载、本地音色试听、假麦克风真实识别、进入休息段整条隐藏/停麦、
 *      点「现在叫醒它」恢复并保持设置、唤醒后两条任务条不重叠、可再次聆听、无脚本错误。
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const url = process.env.DSH_WEB_URL
if (!url) {
	console.error('请通过 DSH_WEB_URL 传入宿主启动日志里的 http://127.0.0.1:端口/?token=... 地址')
	process.exit(2)
}
const audioFile = process.env.COMPANION_AUDIO || ''
const shotsDir = process.env.COMPANION_SHOTS_DIR || '/tmp'
if (!existsSync(shotsDir)) mkdirSync(shotsDir, { recursive: true })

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

const launchArgs = [
	'--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--hide-scrollbars', '--window-size=1440,960',
	'--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
	'--autoplay-policy=no-user-gesture-required',
]
if (audioFile && existsSync(audioFile)) launchArgs.push(`--use-file-for-fake-audio-capture=${audioFile}`)

const browser = await puppeteer.launch({ executablePath, headless: true, args: launchArgs })
try {
	const page = await browser.newPage()
	await page.setViewport({ width: 1440, height: 960 })
	const consoleErrors = []
	const pageErrors = []
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
	page.on('pageerror', (error) => pageErrors.push(String(error)))

	// 无头 Linux 没有系统语音合成音色，注入两个假的本地音色让「试听 / 朗读」分支可走
	await page.evaluateOnNewDocument(() => {
		const voices = [
			{ voiceURI: 'host-local-1', name: 'Host Xiaoxiao', lang: 'zh-CN', localService: true, default: true },
			{ voiceURI: 'host-local-2', name: 'Host Yunxi', lang: 'zh-CN', localService: true, default: false },
		]
		const spoken = []
		const fakeSynth = {
			getVoices: () => voices,
			speak(utterance) {
				spoken.push({ text: utterance.text, voice: utterance.voice?.voiceURI ?? null, rate: utterance.rate, pitch: utterance.pitch, volume: utterance.volume })
				setTimeout(() => { try { utterance.onend?.({}) } catch { /* ignore */ } }, 20)
			},
			cancel() {}, resume() {}, pause() {}, addEventListener() {}, removeEventListener() {},
			get speaking() { return false },
		}
		class FakeUtterance {
			constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; this.onend = null; this.onerror = null }
		}
		Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => fakeSynth })
		Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: FakeUtterance })
		window.__companionSpoken = spoken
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
	const dockText = () => page.$eval('[data-testid="ru-shi-wo-wen-dock"]', (node) => (node.innerText || '').replace(/\s+/g, ' '))
	const bodyText = () => page.evaluate(() => document.body.innerText || '')
	const spoken = () => page.evaluate(() => (window.__companionSpoken || []).map((item) => ({ ...item })))

	// 关掉当前所有对话框（Preview Notice / Get started / 目录选择）
	const closeDialogs = async () => {
		await page.evaluate(() => {
			for (const dialog of [...document.querySelectorAll('[role="dialog"]')]) {
				const close = dialog.querySelector('[aria-label="Close"]')
				if (close) close.click()
			}
		})
		await sleep(500)
		await page.evaluate(() => {
			for (const dialog of [...document.querySelectorAll('[role="dialog"]')]) {
				const btn = [...dialog.querySelectorAll('button')].find((b) => /^(Close|Cancel)$/i.test((b.textContent || '').trim()))
				if (btn) btn.click()
			}
		})
		await sleep(400)
	}

	const dbg = (...args) => { if (process.env.DEBUG_ONBOARDING === '1') console.log('    [onboard]', ...args) }
	const hasDock = async () => Boolean(await page.$('[data-testid="ru-shi-wo-wen-dock"]'))
	const openWorkspace = async () => {
		const addWs = await clickText('Add workspace')
		const chooseWs = addWs ? false : await clickText('Choose workspace')
		dbg('add workspace clicked:', addWs, 'choose:', chooseWs)
		if (!(addWs || chooseWs)) return false
		// 等目录选择对话框真正出现再操作，避免慢机器上白白点空
		for (let i = 0; i < 15; i += 1) {
			if (await page.$('[role="dialog"]')) break
			await sleep(200)
		}
		await sleep(400)
		const edit = await page.$('[aria-label="Edit path"]')
		dbg('edit path exists:', !!edit, 'dialog:', await page.evaluate(() => document.querySelector('[role="dialog"]')?.innerText.slice(0, 120) || '(none)'))
		if (edit) {
			await edit.click(); await sleep(400)
			const input = await page.$('[role="dialog"] input')
			if (input) {
				await input.evaluate((el) => el.select())
				await input.type('/home/user/Doubao/chats/38461847593734402')
				dbg('input value:', await input.evaluate((el) => el.value))
				await page.keyboard.press('Enter')
				// 目录列表加载（界面出现 Loading…）完成后 Open 才可点，轮询等待按钮可用
				let openReady = false
				for (let i = 0; i < 40; i += 1) {
					await sleep(250)
					openReady = await page.evaluate(() => {
						const dialog = document.querySelector('[role="dialog"]')
						if (!dialog) return false
						const btn = [...dialog.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Open')
						return !!btn && !btn.disabled
					})
					if (openReady) break
				}
				dbg('dialog after enter:', await page.evaluate(() => document.querySelector('[role="dialog"]')?.innerText.slice(0, 160).replace(/\n+/g, ' | ') || '(none)'), 'openReady:', openReady)
			}
		}
		if (await page.$('[role="dialog"]')) {
			const openClicked = await page.evaluate(() => {
				const dialog = document.querySelector('[role="dialog"]')
				const btn = dialog ? [...dialog.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Open') : null
				if (btn && !btn.disabled) { btn.click(); return true }
				return false
			})
			dbg('Open clicked:', openClicked)
			await sleep(2200)
			return openClicked
		}
		return false
	}
	// 首次打开：关掉预览公告 / 登录引导，选中工作区（DSH 首页流程，全新 DSH_HOME 也能走通）
	// 慢机器或弹窗切换时单次点击可能落空，所以最多重试 3 轮。
	for (let attempt = 0; attempt < 3 && !(await hasDock()); attempt += 1) {
		dbg(`onboarding attempt ${attempt + 1}`)
		const clickedContinue = await clickText('Continue')
		dbg('Continue clicked:', clickedContinue)
		if (clickedContinue) await sleep(1200)
		await closeDialogs()
		dbg('dialogs after close:', await page.$$eval('[role="dialog"]', (ds) => ds.map((d) => (d.innerText || '').slice(0, 40))))
		await page.mouse.click(100, 500); await sleep(400)
		if (await hasDock()) break
		await openWorkspace()
		await closeDialogs()
		dbg('dock after workspace:', await hasDock(), 'body:', (await bodyText()).replace(/\n+/g, ' | ').slice(0, 280))
		if (!(await hasDock())) {
			await clickText('New Session'); await sleep(1500)
			await closeDialogs()
			dbg('dock after New Session:', await hasDock())
		}
		if (!(await hasDock())) await sleep(1200)
	}
	await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 20000 })
	await sleep(1500)
	await closeDialogs()

	console.log('\n[companion] 《如是我闻》×《如我所书》双插件联合验证')

	let modelReady = false

	await step('两个插件同时加载：如是我闻任务条渲染在会话输入区，侧栏可见「如我所书」', async () => {
		const text = await dockText()
		assert.match(text, /开始聆听/)
		assert.match(text, /设置/)
		assert.ok((await bodyText()).includes('如我所书'), '页面未出现《如我所书》入口')
		await page.screenshot({ path: join(shotsDir, 'companion-01-normal.png') })
	})

	await step('说：设置面板显示本地识别模型与本地音色；试听调用系统本地音色', async () => {
		await clickText('设置', '[data-testid="ru-shi-wo-wen-dock"] button')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-panel"]', { timeout: 4000 })
		await page.waitForFunction(() => {
			const el = document.querySelector('[data-testid="ru-shi-wo-wen-companion-status"]')
			return Boolean(el && /已连接《如我所书》/.test(el.textContent || ''))
		}, { timeout: 10000 })
		await sleep(300)
		const panel = await page.$eval('[data-testid="ru-shi-wo-wen-panel"]', (node) => (node.innerText || '').replace(/\s+/g, ' '))
		assert.match(panel, /听 · 本地语音识别/)
		assert.match(panel, /SenseVoice|本地识别|本地模型/)
		assert.match(panel, /听出音调音高的变化/)
		assert.match(panel, /把语调告诉智能体/)
		assert.match(panel, /逐句自适应音调/)
		assert.match(panel, /音调起伏/)
		assert.match(panel, /感知路由/)
		assert.match(panel, /休息中听到的话/)
		assert.match(panel, /感知收件箱/)
		assert.equal(await page.$eval('[data-testid="ru-shi-wo-wen-dock"]', (node) => node.getAttribute('data-companion')), 'connected', '未通过 remote.ruWoSuShu.restState 连上《如我所书》')
		assert.equal(await page.$eval('#ts-rest-policy', (node) => node.value), 'hold')
		console.log('    对接状态:', await page.$eval('[data-testid="ru-shi-wo-wen-companion-status"]', (node) => (node.innerText || '').replace(/\s+/g, ' ').slice(0, 120)))
		modelReady = /本地识别就绪/.test(panel)
		const options = await page.$$eval('#ts-voice option', (nodes) => nodes.map((n) => ({ value: n.value, label: (n.textContent || '').trim() })))
		console.log('    音色选项:', options.map((o) => `${o.label}(${o.value})`).join(' / ').slice(0, 160))
		assert.ok(options.some((o) => o.value === 'host-local-2'), '本地音色未出现在下拉中')
		// 明确切到第二个本地音色，后面休息段恢复时验证设置仍保留
		await page.select('#ts-voice', 'host-local-2')
		await sleep(300)
		const beforeSample = (await spoken()).length
		await clickText('试听', '[data-testid="ru-shi-wo-wen-panel"] button')
		const start = Date.now()
		while (Date.now() - start < 4000) {
			if ((await spoken()).length >= beforeSample + 2) break
			await sleep(80)
		}
		const list = await spoken()
		assert.ok(list.length > beforeSample, '试听没有调用 speechSynthesis.speak')
		assert.equal(list.at(-1).voice, 'host-local-2')
		const sampleChunks = list.slice(beforeSample)
		assert.ok(sampleChunks.length >= 2, '试听应逐句拆成多条 utterance')
		const samplePitches = [...new Set(sampleChunks.map((item) => item.pitch))]
		console.log('    试听音高:', samplePitches.join(' / '))
		assert.ok(samplePitches.length >= 2, '试听应逐句使用不同的 pitch')
		// 关掉设置面板，回到任务条
		await clickText('设置', '[data-testid="ru-shi-wo-wen-dock"] button')
		await sleep(300)
	})

	// 真实麦克风识别需要本地模型缓存 + 44.1 kHz 立体声 WAV；缺失时显式跳过并记录未验证
	if (audioFile && existsSync(audioFile)) {
		await step('听：假麦克风注入语音 → 本地 SenseVoice 真实转写（“local speech recognition test”）', async () => {
			const hasListenBtn = await clickText('开始聆听', '[data-testid="ru-shi-wo-wen-dock"] button')
			assert.ok(hasListenBtn, '没有找到「开始聆听」按钮')
			let hitText = ''
			let sawListening = false
			const start = Date.now()
			while (Date.now() - start < 25000) {
				const d = await page.$('[data-testid="ru-shi-wo-wen-dock"]')
				if (d) {
					const text = await dockText()
					if (/停止聆听|正在聆听|听见你说话|识别中/.test(text)) sawListening = true
					// 任务条上的转写会按长度截断（“Can you hear me this …”），“已把听到的话送出”里同样可能带省略号；
					// 只要能匹配到注入语音的开头就说明是真实 SenseVoice 转写（预览模拟台词是中文，不会命中）。
					if (/Can you hear me/i.test(text) && /听到|送出|识别中/.test(text)) { hitText = text; break }
				}
				await sleep(500)
			}
			assert.match(hitText, /Can you hear me/i, `未等到本地识别结果（sawListening=${sawListening}）`)
			console.log('    识别结果:', (hitText.replace(/\s+/g, ' ').match(/.{0,24}Can you hear me.{0,30}/i)?.[0]) ?? 'Can you hear me')
			// 停止聆听，为休息段联动测试留出干净状态
			if (await page.$('[data-testid="ru-shi-wo-wen-dock"]')) {
				await clickText('停止聆听', '[data-testid="ru-shi-wo-wen-dock"] button')
				await sleep(600)
			}
			if (await page.$('[role="dialog"]')) { await page.evaluate(() => { document.querySelector('[role="dialog"]')?.querySelector('[aria-label="Close"]')?.click() }); await sleep(400) }
		})
	} else {
		console.log('  - 跳过真实识别：未提供 COMPANION_AUDIO 或文件不存在')
	}

	await step('进入《如我所书》休息段前：打开设置并开始聆听（后台麦克风处于开启状态）', async () => {
		await clickText('设置', '[data-testid="ru-shi-wo-wen-dock"] button')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-panel"]', { timeout: 4000 })
		if (!modelReady) {
			console.log('    - 跳过开启聆听：本地识别模型尚未准备（设置面板保持展开，供休息段隐藏断言）')
			return
		}
		await clickText('开始聆听', '[data-testid="ru-shi-wo-wen-dock"] button')
		await sleep(1200)
		const text = await dockText()
		console.log('    休息前任务条:', text.slice(0, 100))
		assert.match(text, /停止聆听|正在聆听|听见你说话|请求麦克风/)
	})

	await step('进入《如我所书》休息段：休息条出现，如是我闻任务条与设置面板整条消失', async () => {
		await page.evaluate(() => {
			sessionStorage.setItem('ru-wo-su-shu:rest-preview', '1')
			window.dispatchEvent(new Event('ru-wo-su-shu:rest-preview'))
		})
		await page.waitForSelector('[data-rws-rest-dock]', { timeout: 6000 })
		await sleep(1000)
		assert.equal(await page.$('[data-testid="ru-shi-wo-wen-dock"]'), null, '休息段里仍渲染了如是我闻任务条')
		assert.equal(await page.$('.ts-dock'), null)
		assert.equal(await page.$('[data-testid="ru-shi-wo-wen-panel"]'), null, '休息段里仍渲染了如是我闻设置面板')
		const restText = await page.$eval('[data-rws-rest-dock]', (node) => (node.innerText || '').replace(/\s+/g, ' '))
		console.log('    休息条:', restText.slice(0, 110))
		assert.match(restText, /它在休息|临时醒着/)
		await page.screenshot({ path: join(shotsDir, 'companion-02-rest-hidden.png') })
	})

	await step('点「现在叫醒它」：如是我闻任务条恢复并保留设置，聆听已停（回到「开始聆听」），两条框不重叠', async () => {
		await clickText('现在叫醒它', '[data-rws-rest-dock] button')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 5000 })
		await sleep(900)
		const text = await dockText()
		console.log('    醒来后任务条:', text.slice(0, 110))
		assert.match(text, /开始聆听/)
		assert.ok(!/停止聆听/.test(text), '进入休息后聆听未停止')
		const restText = await page.$eval('[data-rws-rest-dock]', (node) => (node.innerText || '').replace(/\s+/g, ' '))
		assert.match(restText, /临时醒着|它在休息/)
		assert.ok(await page.$('[data-testid="ru-shi-wo-wen-panel"]'), '醒来后设置面板未恢复')
		const selected = await page.$eval('#ts-voice', (el) => el.value)
		assert.equal(selected, 'host-local-2', '醒来后音色设置丢失')
		assert.equal(await page.$eval('[data-testid="ru-shi-wo-wen-dock"]', (node) => node.getAttribute('data-companion')), 'connected', '醒来后《如我所书》状态对接丢失')
		assert.match(await page.$eval('[data-testid="ru-shi-wo-wen-companion-status"]', (node) => (node.innerText || '').replace(/\s+/g, ' ')), /已连接《如我所书》/)
		assert.equal(await page.$eval('#ts-rest-policy', (node) => node.value), 'hold')
		const rects = await page.evaluate(() => {
			const rest = document.querySelector('[data-rws-rest-dock]')?.getBoundingClientRect()
			const dock = document.querySelector('[data-testid="ru-shi-wo-wen-dock"]')?.getBoundingClientRect()
			return rest && dock ? { rest: { top: rest.top, bottom: rest.bottom, left: rest.left, right: rest.right }, dock: { top: dock.top, bottom: dock.bottom, left: dock.left, right: dock.right } } : null
		})
		assert.ok(rects, '拿不到两条任务条的位置')
		console.log('    位置（rest / dock）:', JSON.stringify(rects))
		assert.ok(rects.rest.bottom <= rects.dock.top + 1, '休息条与如是我闻任务条发生重叠')
		await page.screenshot({ path: join(shotsDir, 'companion-03-awake.png') })
	})

	await step('叫醒后再次开始聆听：麦克风可恢复，随后可停止', async () => {
		if (!modelReady) {
			console.log('    - 跳过再次聆听：本地识别模型尚未准备')
			return
		}
		// 收起设置面板，避免遮挡
		await clickText('设置', '[data-testid="ru-shi-wo-wen-dock"] button')
		await sleep(300)
		const started = await clickText('开始聆听', '[data-testid="ru-shi-wo-wen-dock"] button')
		assert.ok(started, '叫醒后没有「开始聆听」按钮')
		let text = ''
		for (let i = 0; i < 16; i += 1) {
			await sleep(400)
			if (await page.$('[data-testid="ru-shi-wo-wen-dock"]')) {
				text = await dockText()
				if (/停止聆听|正在聆听|听见你说话|请求麦克风/.test(text)) break
			}
		}
		console.log('    叫醒后再次聆听:', text.slice(0, 100))
		assert.match(text, /停止聆听|正在聆听|听见你说话|请求麦克风/)
		await clickText('停止聆听', '[data-testid="ru-shi-wo-wen-dock"] button')
		await sleep(600)
		assert.match(await dockText(), /开始聆听/)
	})

	await step('全程无页面脚本错误', async () => {
		const errors = [...pageErrors, ...consoleErrors.filter((line) => !line.includes('favicon'))]
		if (errors.length) console.log('    错误日志:', errors.slice(0, 8).join('\n    '))
		assert.deepEqual(errors, [])
	})

	console.log(`\n${passed} passed, ${failures.length} failed`)
	if (failures.length > 0) process.exitCode = 1
} finally {
	await browser.close()
}