#!/usr/bin/env node
/**
 * 界面走查：用无头 Chromium 打开 design/如是我闻-界面预览.html，
 * 以假 speechSynthesis（本地音色）与预览控制台驱动真实 <Dock />：
 *   1) 首屏：任务条出现、不误读历史、控制台无报错；
 *   2) 设置面板：本地识别就绪、音色列表默认只列本地音色、无外部请求；
 *   3) 音色可调：切换音色 / 试听 → fake 合成收到所选音色与参数，设置落 localStorage；
 *   3b) 逐句音高：每句 utterance.pitch 按句型不同；关闭自适应 / 调起伏幅度生效；
 *   4) 听到 → 表现音高变化（徽章 + 轮廓）→ 附语调 → 自动发送 → 回复 → 逐句变调朗读；
 *   5) 有草稿时：听到的话只接在草稿后面，不发送；
 *   6) 本地模型状态：未准备 → 准备离线模型 → 就绪；下载 40% 进度条；
 *   7) 「列出云端音色」开关后音色列表包含云端音色。
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const previewHtml = join(root, 'design', '如是我闻-界面预览.html')
if (!existsSync(previewHtml)) {
	console.error('预览页不存在，请先运行 npm run build:preview')
	process.exit(1)
}
const executablePath = process.env.CHROMIUM_PATH || ['/usr/local/bin/chromium', '/usr/local/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => existsSync(p))
if (!executablePath) {
	console.error('找不到 Chromium/Chrome 可执行文件（可用 CHROMIUM_PATH 指定）')
	process.exit(1)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let passed = 0
const failures = []
async function step(name, fn) {
	try {
		await fn()
		passed += 1
		console.log(`  ✓ ${name}`)
	} catch (error) {
		failures.push({ name, error })
		console.error(`  ✗ ${name}\n    ${error?.stack ?? error}`)
	}
}

const browser = await puppeteer.launch({
	executablePath,
	headless: true,
	args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900'],
})
try {
	const page = await browser.newPage()
	await page.setViewport({ width: 1280, height: 900 })
	const consoleErrors = []
	const pageErrors = []
	const requests = []
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
	page.on('pageerror', (error) => pageErrors.push(String(error)))
	page.on('request', (request) => requests.push(request.url()))

	// 在页面脚本之前注入假的系统音色与语音合成器（模拟 Windows/macOS 的本地中文音色 + 一个云端音色）。
	await page.evaluateOnNewDocument(() => {
		const voices = [
			{ voiceURI: 'zh-local-1', name: 'Xiaoxiao Local', lang: 'zh-CN', localService: true, default: true },
			{ voiceURI: 'zh-local-2', name: 'Yunxi Local', lang: 'zh-CN', localService: true, default: false },
			{ voiceURI: 'cloud-1', name: 'Google 普通话', lang: 'zh-CN', localService: false, default: false },
		]
		const spoken = []
		let cancelled = 0
		const listeners = new Map()
		const fakeSynth = {
			getVoices: () => voices,
			speak(utterance) {
				spoken.push({
					text: utterance.text, voice: utterance.voice?.voiceURI ?? null, lang: utterance.lang,
					rate: utterance.rate, pitch: utterance.pitch, volume: utterance.volume,
				})
				// 测试可临时置 window.__holdSpeech = true，让朗读保持进行中，用来验证打断/休息停读。
				if (!window.__holdSpeech) setTimeout(() => { try { utterance.onend?.({}) } catch { /* ignore */ } }, 25)
			},
			cancel() { cancelled += 1 },
			resume() {},
			pause() {},
			addEventListener(type, fn) { const list = listeners.get(type) ?? []; list.push(fn); listeners.set(type, list) },
			removeEventListener() {},
			get speaking() { return false },
		}
		class FakeUtterance {
			constructor(text) {
				this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null
				this.onend = null; this.onerror = null
			}
		}
		Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => fakeSynth })
		Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: FakeUtterance })
		window.__fakeSpoken = spoken
		window.__fakeVoices = voices
		window.__fakeSynthCancelled = () => cancelled
	})

	const url = pathToFileURL(previewHtml).href
	await page.goto(url, { waitUntil: 'load' })
	await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 8000 })

	const clickByText = async (selector, text) => {
		const clicked = await page.evaluate((selectorText, wanted) => {
			const nodes = [...document.querySelectorAll(selectorText)]
			const hit = nodes.find((node) => (node.textContent || '').replace(/\s+/g, '').includes(wanted.replace(/\s+/g, '')))
			if (!hit) return false
			hit.click()
			return true
		}, selector, text)
		assert.ok(clicked, `找不到文本为「${text}」的 ${selector}`)
	}
	const dockText = () => page.$eval('[data-testid="ru-shi-wo-wen-dock"]', (node) => node.textContent || '')
	const noticeText = () => page.evaluate(() => document.querySelector('.ts-dock .ts-notice')?.textContent || '')
	const spoken = () => page.evaluate(() => window.__fakeSpoken.map((item) => ({ ...item })))
	const messageCount = () => page.$$eval('[data-testid="messages"] .pv-msg', (nodes) => nodes.length)
	const lastUserMessage = () => page.$$eval('[data-testid="messages"] .pv-msg[data-role="user"] .pv-bubble', (nodes) => nodes.at(-1)?.textContent || '')
	const draftText = () => page.$eval('.pv-input .pv-draft', (node) => node.textContent || '')
	const setInputValue = async (id, value) => {
		await page.evaluate((id, value) => {
			const el = document.getElementById(id)
			const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
			setter.call(el, value)
			el.dispatchEvent(new Event('input', { bubbles: true }))
			el.dispatchEvent(new Event('change', { bubbles: true }))
		}, id, value)
		await sleep(50)
	}
	const waitPreviewReady = async () => {
		await sleep(120)
		await waitFor(async () => (await page.$eval('[data-testid="preview-voice"]', (el) => el.textContent || '')).includes('试听'), 2000, '试听按钮恢复可点')
	}
	const waitFor = async (fn, timeout = 5000, label = 'condition') => {
		const start = Date.now()
		for (;;) {
			const ok = await fn()
			if (ok) return ok
			if (Date.now() - start > timeout) throw new Error(`等待超时：${label}`)
			await sleep(60)
		}
	}

	console.log('\n[ui] 首屏与基础结构')
	await step('任务条出现且处于「待命」，首屏不误读历史消息', async () => {
		const text = await dockText()
		assert.match(text, /待命/)
		assert.match(text, /开始聆听/)
		assert.match(text, /朗读：开/)
		assert.equal(await messageCount(), 2)
		assert.equal((await spoken()).length, 0, '首屏不应自动朗读历史回复')
	})

	await step('页面无脚本错误；除本地 file 预览外没有任何外部请求', async () => {
		assert.deepEqual(pageErrors, [])
		const external = requests.filter((url) => !url.startsWith('file:') && !url.startsWith('data:') && !url.startsWith('blob:'))
		assert.deepEqual(external, [])
		assert.deepEqual(consoleErrors.filter((line) => !line.includes('favicon')), [])
	})

	console.log('\n[ui] 设置面板：本地模型 / 音色')
	await step('打开设置：显示本地识别就绪、模型说明与当前音色', async () => {
		await clickByText('[data-testid="ru-shi-wo-wen-dock"] button', '设置')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-panel"]', { timeout: 3000 })
		const text = await dockText()
		assert.match(text, /听 · 本地语音识别/)
		assert.match(text, /本地识别就绪/)
		assert.match(text, /说 · 朗读音色/)
		assert.match(text, /当前：Xiaoxiao Local/)
		assert.match(text, /听出音调音高的变化/)
		assert.match(text, /把语调告诉智能体/)
		assert.match(text, /逐句自适应音调/)
		assert.match(text, /音调起伏/)
		assert.equal(await page.$eval('#ts-auto-pitch', (el) => el.checked), true)
		assert.equal(await page.$eval('#ts-pitch-range', (el) => el.value), '1')
		assert.equal(await page.$eval('#ts-prosody-enabled', (el) => el.checked), true)
		assert.equal(await page.$eval('#ts-prosody-to-message', (el) => el.checked), true)
	})

	await step('音色下拉默认只列本地音色（2 个本地 + 自动 = 3 项），不列云端音色', async () => {
		const options = await page.$$eval('#ts-voice option', (nodes) => nodes.map((n) => ({ value: n.value, text: n.textContent })))
		assert.equal(options.length, 3)
		assert.deepEqual(options.map((o) => o.value), ['', 'zh-local-1', 'zh-local-2'])
		assert.ok(!options.some((o) => o.text.includes('Google')))
	})

	await step('切换音色并调语速/音调/音量 → 落 localStorage；试听用所选音色且逐句变调', async () => {
		await page.select('#ts-voice', 'zh-local-2')
		// React 受控滑块：用原生 value setter 再派发 input，模拟真实拖动
		for (const [id, value] of [['ts-rate', '1.25'], ['ts-pitch', '0.85'], ['ts-volume', '0.6']]) {
			await setInputValue(id, value)
		}
		await sleep(80)
		const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ru-shi-wo-wen-preview:settings:v1') || '{}'))
		assert.equal(stored.voiceURI, 'zh-local-2')
		assert.equal(stored.rate, 1.25)
		assert.equal(stored.pitch, 0.85)
		assert.equal(stored.volume, 0.6)
		assert.equal(stored.autoPitch, true)
		assert.equal(stored.pitchRange, 1)
		assert.equal(stored.prosodyEnabled, true)
		assert.equal(stored.prosodyToMessage, true)
		const before = (await spoken()).length
		await clickByText('[data-testid="ru-shi-wo-wen-panel"] button', '试听')
		await waitFor(async () => (await spoken()).length >= before + 2, 2000, '试听朗读两句')
		const sampleChunks = (await spoken()).slice(before)
		const first = sampleChunks.find((item) => item.text.includes('你好，我是你的智能体'))
		const second = sampleChunks.find((item) => item.text.includes('现在用这个音色和你说话'))
		assert.ok(first && second)
		for (const sample of [first, second]) {
			assert.equal(sample.voice, 'zh-local-2')
			assert.equal(sample.rate, 1.25)
			assert.equal(sample.volume, 0.6)
		}
		// 陈述句：0.85 + 0.04 = 0.89；疑问句：0.85 + 0.12 = 0.97
		assert.equal(first.pitch, 0.89)
		assert.equal(second.pitch, 0.97)
		assert.notEqual(first.pitch, second.pitch, '陈述句与疑问句的音高应不同')
		await waitPreviewReady()
	})

	await step('关闭逐句自适应 → 每句都用基准音调；调大起伏幅度 → 疑问句音高更高', async () => {
		await page.click('#ts-auto-pitch')
		await sleep(60)
		let before = (await spoken()).length
		await clickByText('[data-testid="ru-shi-wo-wen-panel"] button', '试听')
		await waitFor(async () => (await spoken()).length >= before + 2, 2000, '关闭自适应后的试听')
		let chunks = (await spoken()).slice(before)
		assert.deepEqual([...new Set(chunks.map((item) => item.pitch))], [0.85], '关闭逐句自适应后每句音调都等于基准 0.85')
		await waitPreviewReady()
		// 重新开启，把起伏调到 1.5
		await page.click('#ts-auto-pitch')
		await setInputValue('ts-pitch-range', '1.5')
		await sleep(60)
		before = (await spoken()).length
		await clickByText('[data-testid="ru-shi-wo-wen-panel"] button', '试听')
		await waitFor(async () => (await spoken()).length >= before + 2, 2000, '起伏 1.5 的试听')
		chunks = (await spoken()).slice(before)
		assert.equal(chunks.find((item) => item.text.includes('你好，我是你的智能体')).pitch, 0.91)
		assert.equal(chunks.find((item) => item.text.includes('现在用这个音色和你说话')).pitch, 1.03)
		await waitPreviewReady()
		// 还原起伏 1，避免影响后续断言
		await setInputValue('ts-pitch-range', '1')
		await sleep(60)
	})

	await step('勾选「列出云端音色」后列表包含云端音色；取消后恢复本地', async () => {
		await page.click('#ts-cloud-voices')
		await sleep(80)
		let options = await page.$$eval('#ts-voice option', (nodes) => nodes.map((n) => n.textContent))
		assert.ok(options.some((text) => text.includes('Google')))
		assert.equal(options.length, 4)
		await page.click('#ts-cloud-voices')
		await sleep(80)
		options = await page.$$eval('#ts-voice option', (nodes) => nodes.map((n) => n.textContent))
		assert.equal(options.length, 3)
	})

	console.log('\n[ui] 听到 → 送进会话 → 回复 → 朗读')
	await step('模拟听到一句话：展示音高变化并附语调 → 自动送进会话 → 智能体回复 → 逐句变调朗读', async () => {
		const before = await messageCount()
		const beforeSpoken = (await spoken()).length
		await clickByText('.pv-side button', '模拟听到一句话')
		await waitFor(async () => (await messageCount()) >= before + 2, 6000, '用户消息与智能体回复出现')
		assert.equal(await draftText(), '输入框（模拟）：空')
		const heardNotice = await noticeText()
		assert.match(heardNotice, /已把听到的话送出/)
		const sent = await lastUserMessage()
		assert.match(sent, /今天天气怎么样？/)
		assert.match(sent, /语调：音高上扬/)
		assert.match(sent, /165→238 Hz/)
		const prosody = await page.$eval('[data-testid="ru-shi-wo-wen-prosody"]', (node) => ({
			text: node.textContent || '',
			points: node.querySelector('polyline')?.getAttribute('points') || '',
		}))
		assert.match(prosody.text, /音高上扬/)
		assert.match(prosody.text, /Hz/)
		assert.match(prosody.text, /起伏 7\.1 半音/)
		assert.ok(prosody.points.split(' ').length >= 8, '应渲染音高轮廓折线')
		await waitFor(async () => (await spoken()).length > beforeSpoken, 3000, '智能体回复被朗读')
		const replyChunks = (await spoken()).slice(beforeSpoken)
		assert.ok(replyChunks.length >= 2)
		assert.ok(replyChunks.every((item) => item.voice === 'zh-local-2'))
		assert.ok(replyChunks.some((item) => item.text.includes('今天晴') || item.text.includes('简短版') || item.text.includes('记下了') || item.text.includes('停下朗读')))
		assert.ok(new Set(replyChunks.map((item) => item.pitch)).size > 1, '回复的每句话应使用不同的音高')
		const text = await dockText()
		assert.match(text, /听到：(?:<strong>|)/)
	})

	await step('关闭「听出音调音高变化」：不展示音高徽章、也不附语调；重新开启后恢复', async () => {
		await page.click('#ts-prosody-enabled')
		await sleep(60)
		assert.equal(await page.$eval('#ts-prosody-to-message', (el) => el.disabled), true)
		const before = await messageCount()
		await clickByText('.pv-side button', '模拟听到一句话')
		await waitFor(async () => (await messageCount()) >= before + 2, 6000, '关闭音高分析后的消息')
		assert.equal(await page.$('[data-testid="ru-shi-wo-wen-prosody"]'), null)
		assert.doesNotMatch(await lastUserMessage(), /语调：/)
		assert.match(await lastUserMessage(), /帮我总结一下刚才的内容/)
		await page.click('#ts-prosody-enabled')
		await sleep(60)
		assert.equal(await page.$eval('#ts-prosody-to-message', (el) => el.disabled), false)
		await sleep(500)
	})

	await step('有草稿时：听到的话只接在草稿末尾，不自动发送', async () => {
		await clickByText('.pv-side button', '放一段草稿进输入框')
		await sleep(80)
		const before = await messageCount()
		const beforeSpoken = (await spoken()).length
		await clickByText('.pv-side button', '模拟听到一句话')
		await sleep(500)
		const draft = await draftText()
		assert.match(draft, /我有一段还没写完的草稿/)
		assert.match(draft, /今天天气怎么样|帮我总结|明早八点|慢一点/)
		assert.equal(await messageCount(), before, '有草稿时不应发送消息')
		const notice = await noticeText()
		assert.match(notice, /没有自动发送/)
		await sleep(100)
		assert.equal((await spoken()).length, beforeSpoken, '没有新回复，不应触发朗读')
		await clickByText('.pv-side button', '清空输入框草稿')
		await sleep(80)
	})

	console.log('\n[ui] 本地识别模型状态')
	await step('未准备状态：展示准备按钮；点击后变就绪', async () => {
		await clickByText('.pv-side button', '未准备')
		await waitFor(async () => (await dockText()).includes('本地模型尚未准备'), 2000, '未准备状态')
		assert.ok(await page.$('[data-testid="prepare-model"]'))
		await page.click('[data-testid="prepare-model"]')
		await waitFor(async () => (await dockText()).includes('本地识别就绪'), 3000, '准备完成')
		assert.match(await dockText(), /✓ 可离线识别/)
	})

	await step('下载中 40%：显示进度条与文案；就绪时开麦按钮可用', async () => {
		await clickByText('.pv-side button', '下载 40%')
		await waitFor(async () => (await dockText()).includes('正在下载离线模型 40%'), 2000, '下载进度')
		const width = await page.$eval('[data-testid="prep-card"] .ts-progress > span', (el) => el.style.width)
		assert.equal(width, '40%')
		await clickByText('.pv-side button', '就绪')
		await waitFor(async () => (await dockText()).includes('本地识别就绪'), 2000, '回到就绪')
	})

	await step('设置持久化：刷新页面后音色/语速/音调/音量保持（并为新页面重新设基线，不误读）', async () => {
		await page.reload({ waitUntil: 'load' })
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 8000 })
		await sleep(150)
		assert.equal((await spoken()).length, 0, '刷新后不应自动朗读历史')
		await clickByText('[data-testid="ru-shi-wo-wen-dock"] button', '设置')
		await page.waitForSelector('#ts-voice')
		const selected = await page.$eval('#ts-voice', (el) => el.value)
		assert.equal(selected, 'zh-local-2')
		const rate = await page.$eval('#ts-rate', (el) => el.value)
		assert.equal(rate, '1.25')
		const pitch = await page.$eval('#ts-pitch', (el) => el.value)
		assert.equal(pitch, '0.85')
		const pitchRange = await page.$eval('#ts-pitch-range', (el) => el.value)
		assert.equal(pitchRange, '1')
		assert.equal(await page.$eval('#ts-auto-pitch', (el) => el.checked), true)
		assert.equal(await page.$eval('#ts-prosody-enabled', (el) => el.checked), true)
		assert.equal(await page.$eval('#ts-prosody-to-message', (el) => el.checked), true)
	})

	console.log('\n[ui] 与《如我所书》中枢休息段共存：软锁时整条任务条不出现')
	await step('模拟休息软锁：休息条出现、如是我闻任务条与设置面板整条消失；点休息条「现在叫醒它」后恢复（设置保持）', async () => {
		// 先让一条新回复处于自动朗读中（假合成器保持不结束），进入休息段时应立即停读
		await page.evaluate(() => { window.__holdSpeech = true })
		const beforeHeldReply = (await spoken()).length
		await clickByText('.pv-side button', '模拟智能体新回复')
		await waitFor(async () => (await spoken()).length > beforeHeldReply, 1500, '开始自动朗读新回复')
		await page.waitForSelector('.ts-dock[data-status="speaking"]', { timeout: 2000 })
		const cancelledBeforeRest = await page.evaluate(() => window.__fakeSynthCancelled())
		await clickByText('.pv-side button', '模拟休息软锁')
		await waitFor(async () => (await page.$('[data-testid="ru-shi-wo-wen-dock"]')) === null, 2500, '任务条隐藏')
		assert.ok(await page.evaluate((before) => window.__fakeSynthCancelled() > before, cancelledBeforeRest), '进入休息段应停止正在进行的朗读')
		await page.evaluate(() => { window.__holdSpeech = false })
		assert.equal(await page.$('.ts-dock'), null)
		assert.equal(await page.$('[data-testid="ru-shi-wo-wen-panel"]'), null)
		await page.waitForSelector('[data-testid="preview-rest-bar"]', { timeout: 2000 })
		const restText = await page.$eval('[data-testid="preview-rest-bar"]', (el) => el.innerText)
		assert.match(restText, /它在休息/)
		assert.match(restText, /现在叫醒它/)
		// 预览页的会话与控制台不受影响
		assert.ok(await page.$('.pv-side'))
		// 休息段里即使后台产生新的智能体回复，也不能自动朗读；醒来后也不补读
		const spokenBeforeRestReply = (await spoken()).length
		await clickByText('.pv-side button', '模拟智能体新回复')
		await sleep(350)
		assert.equal((await spoken()).length, spokenBeforeRestReply, '休息段中不应自动朗读新回复')
		// 模拟点休息条上的「留句话到醒来」：草稿进输入框
		await clickByText('[data-testid="preview-rest-bar"] button', '留句话到醒来')
		await page.waitForSelector('[data-testid="preview-rest-note"]', { timeout: 2000 })
		assert.match(await page.$eval('.pv-input .pv-draft', (el) => el.innerText), /醒来后帮我看看今天的待办/)
		// 点休息条上的「现在叫醒它」：软锁解除，如是我闻任务条恢复
		await page.click('[data-testid="preview-wake"]')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 3000 })
		await sleep(350)
		assert.equal((await spoken()).length, spokenBeforeRestReply, '醒来后不应补读休息期间到达的回复')
		assert.equal(await page.$('[data-testid="preview-rest-bar"]'), null)
		assert.ok(await page.$('[data-testid="ru-shi-wo-wen-panel"]'), '恢复后仍保留原来展开的设置面板')
		const selected = await page.$eval('#ts-voice', (el) => el.value)
		assert.equal(selected, 'zh-local-2')
	})

	console.log('\n[ui] 感知路由与《如我所书》中枢状态对接')
	await step('已连接状态与临时醒着：设置显示休息段但本会话未被软锁，任务条可用；结束休息段回到清醒', async () => {
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-companion-status"]', { timeout: 3000 })
		assert.equal(await page.$eval('[data-testid="ru-shi-wo-wen-dock"]', (el) => el.getAttribute('data-companion')), 'connected')
		const statusText = await page.$eval('[data-testid="ru-shi-wo-wen-companion-status"]', (el) => el.textContent || '')
		assert.match(statusText, /已连接《如我所书》中枢/)
		assert.match(statusText, /休息段 23:30–08:00/)
		assert.match(statusText, /未被软锁/)
		assert.equal(await page.$eval('#ts-rest-policy', (el) => el.value), 'hold')
		assert.match(await page.$eval('[data-testid="ru-shi-wo-wen-inbox"]', (el) => el.textContent || ''), /暂存 0 条/)
		await waitFor(async () => (await page.$eval('[data-testid="organ-status-detail"]', (el) => el.textContent || '')).includes('落盘 2 条'), 2000, '器官日终状态')
		const organText = await page.$eval('[data-testid="ru-shi-wo-wen-organ-status"]', (el) => el.textContent || '')
		assert.match(organText, /daily-close/)
		assert.match(organText, /私有运行账/)
		assert.match(organText, /保留 1 条/)
		assert.match(organText, /草稿和休息收件箱/)
		assert.match(await page.$eval('[data-testid="organ-record-count"]', (el) => el.textContent || ''), /活跃账本 \d+ 条/)
		await clickByText('.pv-side button', '模拟 daily-close 落盘')
		await waitFor(async () => (await page.$eval('[data-testid="preview-organ-close-count"]', (el) => el.textContent || '')).includes('2 次'), 2000, '日终次数更新')
		await waitFor(async () => (await page.$eval('[data-testid="organ-status-detail"]', (el) => el.textContent || '')).includes('落盘 4 条'), 2000, '新落盘计数更新')
		// 结束休息段 → 回到清醒
		await clickByText('.pv-side button', '结束休息段')
		await waitFor(async () => {
			const text = await page.$eval('[data-testid="companion-status-detail"]', (el) => el.textContent || '')
			return text.includes('不在休息段')
		}, 2000, 'companion awake')
		assert.equal(await page.$eval('[data-testid="preview-companion-state"]', (el) => el.textContent || ''), '清醒')
	})

	await step('器官状态读取失败时显示失败态与自动重试提示，恢复后回到已接收日终信号', async () => {
		await page.click('[data-testid="preview-organ-fail"]')
		await waitFor(async () => (await page.$eval('[data-testid="ru-shi-wo-wen-organ-status"]', (el) => el.getAttribute('data-kind'))) === 'failed', 2000, 'organ failed card')
		const failedText = await page.$eval('[data-testid="ru-shi-wo-wen-organ-status"]', (el) => el.textContent || '')
		assert.match(failedText, /器官运行状态暂时读取失败/)
		assert.match(failedText, /稍后自动重试/)
		assert.match(failedText, /预览模拟/)
		assert.ok(!failedText.includes('正在读取器官运行状态'), '失败时不能仍显示正在读取')
		await page.click('[data-testid="preview-organ-fail"]')
		await waitFor(async () => (await page.$eval('[data-testid="ru-shi-wo-wen-organ-status"]', (el) => el.getAttribute('data-kind'))) === 'ready', 2000, 'organ recovered card')
		assert.match(await page.$eval('[data-testid="organ-status-detail"]', (el) => el.textContent || ''), /落盘 4 条/)
	})

	await step('休息中听到的话暂存到感知收件箱；现在叫醒它后放回输入框且不自动发送', async () => {
		// 清掉上一个用例留下的草稿
		const currentDraft = await draftText()
		if (currentDraft.trim() !== '' && !currentDraft.includes('输入框（模拟）：空')) {
			await clickByText('.pv-side button', '清空输入框草稿')
			await waitFor(async () => (await draftText()).includes('输入框（模拟）：空'), 1500, 'draft cleared')
		}
		const beforeMessages = await messageCount()
		await clickByText('.pv-side button', '模拟休息软锁')
		await page.waitForSelector('[data-testid="preview-rest-bar"]', { timeout: 2000 })
		await waitFor(async () => (await page.$('[data-testid="ru-shi-wo-wen-dock"]')) === null, 2000, 'dock hidden in rest')
		await waitFor(async () => (await page.$eval('[data-testid="preview-companion-state"]', (el) => el.textContent || '')).includes('休息段'), 2000, 'companion rest state')
		// 休息中听到一句 → 只能进感知收件箱，不能送进会话或写草稿
		await clickByText('.pv-side button', '模拟听到一句话')
		await waitFor(async () => (await page.$eval('[data-testid="preview-inbox-count"]', (el) => el.textContent || '')).includes('1 条'), 2000, 'held in inbox')
		assert.equal(await messageCount(), beforeMessages, '休息中听到的话不得送进会话')
		assert.match(await draftText(), /输入框（模拟）：空/, '休息中不得写草稿')
		assert.equal(await page.$('[data-testid="ru-shi-wo-wen-panel"]'), null)
		// 现在叫醒它：只清软锁，暂存按原顺序放回输入框，不自动发送
		await page.click('[data-testid="preview-wake"]')
		await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 3000 })
		await waitFor(async () => {
			const text = await draftText()
			return text.trim() !== '' && !text.includes('输入框（模拟）：空')
		}, 2000, 'pending flushed to draft')
		assert.equal(await messageCount(), beforeMessages, '醒来后放回草稿不得自动发送')
		assert.match(await noticeText(), /醒来后已把休息时收下的 1 条放回输入框/)
		assert.match(await draftText(), /语调：/, '暂存的听觉观察仍带上音高语调附注')
		assert.match(await page.$eval('[data-testid="ru-shi-wo-wen-inbox"]', (el) => el.textContent || ''), /暂存 0 条/)
		assert.match(await page.$eval('[data-testid="ru-shi-wo-wen-last-route"]', (el) => el.textContent || ''), /醒来后把 1 条暂存放回输入框/)
		const detail = await page.$eval('[data-testid="companion-status-detail"]', (el) => el.textContent || '')
		assert.match(detail, /休息段 23:30–08:00/)
		assert.match(detail, /未被软锁/)
	})

	const screenshot = join(root, 'design', '预览截图.png')
	await page.screenshot({ path: screenshot, fullPage: true })
	console.log(`\n截图已保存：${screenshot}`)
	console.log(`\n${passed} passed, ${failures.length} failed`)
	if (failures.length > 0) process.exitCode = 1
} finally {
	await browser.close()
}