#!/usr/bin/env node
/**
 * 端到端语音识别验证（可选，需真实 DSH 宿主 + 已准备本地 SenseVoice 模型 + ffmpeg）：
 *   1) 用 ffmpeg(flite) 合成一段带尾静音的语音：见文件头下方注释命令；
 *   2) node scripts/verify-asr-e2e.mjs '<DSH_WEB_URL>' /tmp/speech-test.wav
 * 无头 Chromium 以 --use-file-for-fake-audio-capture 把该 WAV 当麦克风输入，真实点击「开始聆听」，
 * 观察任务条出现「听见你说话了… → 正在聆听… 听到：“…” → 已把听到的话送出」。
 *
 *   ffmpeg -y -f lavfi -i "flite=text='Hello! Can you hear me? This is a local speech recognition test.':voice=slt" \
 *     -af "aresample=16000,apad=pad_dur=2.5" -ac 1 -ar 16000 -c:a pcm_s16le /tmp/speech-test.wav
 */
import puppeteer from 'puppeteer-core'
const url = process.argv[2]
const audioFile = process.argv[3]
const browser = await puppeteer.launch({
	executablePath: '/usr/local/bin/chromium', headless: true,
	args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=1440,960',
		'--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${audioFile}`,
		'--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 960 })
const logs = []
page.on('console', m => { if (m.type() === 'error' || m.text().includes('[ru-shi-wo-wen]')) logs.push(`[${m.type()}] ${m.text().slice(0, 400)}`) })
page.on('pageerror', e => logs.push(`[pageerror] ${String(e).slice(0, 600)}`))
const sleep = ms => new Promise(r => setTimeout(r, ms))
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
await sleep(5000)
const clickText = async (text, selector='button, [role="button"], a, [role="option"], li') => page.evaluate((s, t) => {
  const wanted = t.replace(/\s+/g,'')
  const hit = [...document.querySelectorAll(s)].find(n => ((n.textContent||'')+(n.getAttribute('aria-label')||'')).replace(/\s+/g,'').includes(wanted) && !n.disabled)
  if (!hit) return false; hit.click(); return true
}, selector, text)
await clickText('Continue'); await sleep(1500)
// close Get started dialog via Close button if present
await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); d?.querySelector('[aria-label="Close"]')?.click() }); await sleep(900)
if (!(await page.$('[data-testid="ru-shi-wo-wen-dock"]'))) {
  if (await clickText('Add workspace')) { await sleep(900); const e = await page.$('[aria-label="Edit path"]'); if (e) { await e.click(); await sleep(300); const i = await page.$('[role="dialog"] input'); if (i) { await i.evaluate(el => el.select()); await i.type('/home/user/Doubao/chats/38461847593734402'); await page.keyboard.press('Enter'); await sleep(800); await clickText('Open'); await sleep(1800) } } }
}
await page.waitForSelector('[data-testid="ru-shi-wo-wen-dock"]', { timeout: 20000 })
await sleep(1500)
// close any modal that might still be open
await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); d?.querySelector('[aria-label="Close"]')?.click() }); await sleep(500)
const dockText = () => page.$eval('[data-testid="ru-shi-wo-wen-dock"]', n => n.innerText.replace(/\n+/g, ' | '))
const listenBtn = await page.evaluateHandle(() => [...document.querySelectorAll('[data-testid="ru-shi-wo-wen-dock"] button')].find(b => (b.textContent || '').includes('开始聆听')))
if (!listenBtn.asElement()) { console.log('no listen button'); console.log(await dockText()); process.exit(1) }
await listenBtn.asElement().click()
console.log('clicked 开始聆听（真实鼠标点击）')
let last = ''
for (let i = 0; i < 50; i++) {
	await sleep(600)
	const now = await dockText()
	if (now !== last) { console.log(`t+${((i+1)*0.6).toFixed(1)}s: ${now.slice(0, 260)}`); last = now }
	if (/听到：|已把听到|识别失败|麦克风/.test(now) && i > 3) break
}
await page.screenshot({ path: '/tmp/dsh-e2e-asr.png' })
console.log('logs:', logs.slice(0, 15).join('\n') || '(none)')
await browser.close()
