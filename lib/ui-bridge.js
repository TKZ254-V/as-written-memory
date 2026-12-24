/**
 * 本地回环桥：把 UI 宿主服务暴露成一个只监听 127.0.0.1 的 JSON 端点。
 *
 * 为什么需要它：
 *   DSH 的浏览器侧与宿主之间有两套通道 —— Typert 生成的 Remote（需要仓库内的
 *   代码生成链，跨版本差异大）与本桥。前者留给后续版本对齐时接入；本桥不依赖
 *   任何 @deepseek-ai/* 包，在 0.2.1 与 0.3.x 上行为一致，管理员在本机打开
 *   一个地址就能看到真实档案楼。
 *
 * 安全边界：
 *   - 只允许监听回环地址（127.0.0.1 / ::1），配置成别的地址直接拒绝启动；
 *   - 每个进程生成一枚随机令牌，/api/* 必须带令牌（请求头或 ?token=）；
 *   - 页面由桥自己托管时，令牌直接注入页面，不出现在地址栏与浏览器历史里；
 *   - 写操作仍由宿主服务做范围校验（路径越界一律拒绝）。
 * @module
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { REMOTE_WRITE_METHODS } from './remote-contract.js'
import { ensureDir, writeFileAtomic } from './util.js'

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost'])

/** 同时在处理的 /api/* 请求上限：超出的排队等待，防止几十个 2 MB 请求同时解析把内存顶上天。 */
const MAX_INFLIGHT = 8
/** 排队等待上限（毫秒）：超过就直接告知繁忙。 */
const QUEUE_TIMEOUT_MS = 30000

/** 只读方法（不改变任何状态）。 */
const READ_METHODS = new Set([
	'meta',
	'overview',
	'dates',
	'read',
	'keyring',
	'recall',
	'notices',
	'audit',
	'rofmReports',
	'rofmSelfCheck',
	'config',
	'frontDesk',
	'returningPreview',
	'restState',
	'constitution',
	'persona',
	'spaces',
	'spaceList',
	'spaceRead',
	'attic',
	'atticRead',
	'terms',
	'schedule',
	'moving',
	'downloadMove',
	'downloadCheckout',
	'inspectPackage',
])

/** 无参方法：可以用 GET 直接取（带参数的方法必须 POST，否则参数会丢）。 */
const GET_SAFE_METHODS = new Set([
	'meta',
	'overview',
	'keyring',
	'notices',
	'audit',
	'rofmReports',
	'rofmSelfCheck',
	'config',
	'frontDesk',
	'returningPreview',
	'restState',
	'constitution',
	'persona',
	'spaces',
	'terms',
	'schedule',
	'moving',
	'downloadMove',
	'downloadCheckout',
])

/** 写方法：POST + 令牌 + 宿主侧审计（清单与远端契约共用一份，防止两边漏改）。 */
const WRITE_METHODS = new Set(REMOTE_WRITE_METHODS)

/** 页面里那段 JSON 的原文，桥会把它换成带令牌的版本。 */
const BOOT_TAG = '<script type="application/json" id="ru-wo-su-shu-boot">{"mode":"mock","api":"/api","token":""}</script>'

function packageRoot() {
	try {
		return fileURLToPath(new URL('..', import.meta.url))
	} catch {
		return process.cwd()
	}
}

/**
 * @param {{ service: any, paths: any, config: any, audit: any, logger: any }} deps
 */
export function createUiBridge({ service, paths, config, audit, logger }) {
	const ui = config.ui ?? {}
	let token = randomBytes(32).toString('hex')
	let server = null
	let url = null
	let startedAt = null
	let retired = false
	let inflight = 0
	const waiters = []

	/** 拿一个处理名额；满了就在队列里等（请求体此时还没被读进内存）。 */
	function acquireSlot() {
		const makeRelease = () => {
			let released = false
			return () => {
				if (released) return
				released = true
				const next = waiters.shift()
				if (next) {
					clearTimeout(next.timer)
					next.grant()
				} else {
					inflight -= 1
				}
			}
		}
		if (inflight < MAX_INFLIGHT) {
			inflight += 1
			return Promise.resolve(makeRelease())
		}
		return new Promise((resolve, reject) => {
			const waiter = { timer: null, grant: null, reject }
			waiter.grant = () => resolve(makeRelease())
			waiter.timer = setTimeout(() => {
				const i = waiters.indexOf(waiter)
				if (i >= 0) waiters.splice(i, 1)
				reject(new Error('界面桥繁忙，请稍后再试'))
			}, QUEUE_TIMEOUT_MS)
			waiters.push(waiter)
		})
	}

	function clearWaiters() {
		for (const w of waiters.splice(0)) {
			clearTimeout(w.timer)
			w.grant = null
			try {
				w.reject(new Error('界面桥已关闭'))
			} catch {
				// 忽略
			}
		}
	}

	function host() {
		return typeof ui.host === 'string' && ui.host.trim() !== '' ? ui.host.trim() : '127.0.0.1'
	}

	function pageHtml() {
		const file = `${packageRoot()}/design/如我所书-UI原型.html`
		if (!existsSync(file)) {
			return [
				'<!doctype html><meta charset="utf-8"><title>如我所书</title>',
				'<body style="font-family:system-ui;padding:32px;line-height:1.7">',
				'<h1>如我所书 · 界面</h1>',
				'<p>界面文件还没构建。在插件目录执行：</p>',
				'<pre style="background:#F5F7FA;padding:12px;border-radius:8px">npm run build:preview</pre>',
				'<p>然后刷新本页。API 端点已经可用（需要令牌）。</p>',
			].join('\n')
		}
		let html = readFileSync(file, 'utf8')
		const boot = JSON.stringify({ mode: 'live', api: '/api', token })
		html = html.replace(BOOT_TAG, `<script type="application/json" id="ru-wo-su-shu-boot">${boot}</script>`)
		return html
	}

	function checkToken(req, urlObj) {
		// 退房确认交付后 retire() 会把 token 清空：旧页面里的令牌立即作废，不再放行任何请求。
		if (retired || token === '') return false
		const header = req.headers['x-ru-wo-su-shu-token']
		const query = urlObj.searchParams.get('token')
		const given = typeof header === 'string' && header !== '' ? header : query ?? ''
		// 常数时间比较，避免时序侧信道（本地场景风险极低，顺手加固）。
		const a = Buffer.from(String(given), 'utf8')
		const b = Buffer.from(token, 'utf8')
		if (a.length !== b.length) return false
		return timingSafeEqual(a, b)
	}

	function send(res, status, body, headers = {}, cors = false) {
		const text = typeof body === 'string' ? body : JSON.stringify(body)
		const h = {
			'content-type': typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8',
			'cache-control': 'no-store',
			'x-content-type-options': 'nosniff',
			...headers,
		}
		if (cors) {
			// 仅 /api/* 开放跨域（仍须令牌）；页面绝不开放，见下。
			h['access-control-allow-origin'] = '*'
			h['access-control-allow-headers'] = 'content-type, x-ru-wo-su-shu-token'
			h['access-control-allow-methods'] = 'GET, POST, OPTIONS'
		} else {
			// N5 修复：页面内嵌令牌，必须禁止任意源跨域读取，否则恶意网站可 fetch 首页窃取令牌。
			h['cross-origin-resource-policy'] = 'same-origin'
			// 页面里带着本机令牌与写操作按钮：禁止被任何站点用 iframe 嵌入（防点击劫持）。
			h['x-frame-options'] = 'DENY'
			h['content-security-policy'] = "frame-ancestors 'none'"
			h['referrer-policy'] = 'no-referrer'
		}
		res.writeHead(status, h)
		res.end(text)
	}

	/**
 * 读请求体（上限 16 MB）。
 *
 * 不能用 `for await (… of req)` 里 throw：提前退出循环会调用流的 return() 把请求流销毁，
 * 底层 socket 直接 RST——超限请求虽然回了错误，但同一条 keep-alive 连接上的下一个请求
 * 会 ECONNRESET。这里用事件读完整个请求（超限后不再缓存、只丢弃数据），
 * 等 'end' 之后才回响应，连接可以继续复用；客户端中途断开则靠 'close' 及时收尾、释放并发名额。
 */
function readBody(req) {
	const MAX_BODY_BYTES = 16 * 1024 * 1024
	return new Promise((resolve, reject) => {
		let chunks = []
		let size = 0
		let tooLarge = false
		let done = false
		const settle = (fn, value) => {
			if (done) return
			done = true
			req.off('data', onData)
			req.off('end', onEnd)
			req.off('error', onError)
			req.off('close', onClose)
			fn(value)
		}
		const onData = (chunk) => {
			size += chunk.length
			if (size > MAX_BODY_BYTES) {
				tooLarge = true
				chunks = [] // 不再囤数据，后面只把剩余上传排空
				return
			}
			chunks.push(chunk)
		}
		const onEnd = () => {
			if (tooLarge) return settle(reject, new Error('请求体过大（上限 16 MB；内容上限 2 MB，JSON 转义后可能膨胀）'))
			if (chunks.length === 0) return settle(resolve, {})
			const text = Buffer.concat(chunks).toString('utf8')
			if (text.trim() === '') return settle(resolve, {})
			try {
				const parsed = JSON.parse(text)
				settle(resolve, parsed && typeof parsed === 'object' ? parsed : {})
			} catch {
				settle(reject, new Error('请求体不是合法 JSON'))
			}
		}
		const onError = (e) => settle(reject, e)
		const onClose = () => {
			if (!req.complete) settle(reject, new Error('请求被中断'))
		}
		req.on('data', onData)
		req.on('end', onEnd)
		req.on('error', onError)
		req.on('close', onClose)
	})
}

	async function handleApi(req, res, urlObj) {
		const method = urlObj.pathname.replace(/^\/api\//, '').replace(/^\//, '')
		// 先验令牌，再做任何方法判定：未授权的请求不该靠 404 / 405 的差别枚举出有哪些方法。
		if (!checkToken(req, urlObj)) {
			return send(res, 401, { ok: false, error: '令牌无效' }, {}, true)
		}
		if (!method) return send(res, 404, { ok: false, error: '缺少方法名' }, {}, true)
		if (!READ_METHODS.has(method) && !WRITE_METHODS.has(method)) {
			return send(res, 404, { ok: false, error: `未知方法 ${method}` }, {}, true)
		}
		if (req.method === 'GET' && !GET_SAFE_METHODS.has(method)) {
			return send(res, 405, { ok: false, error: '该方法需要 POST' }, {}, true)
		}
		// 并发闸门：名额满了先排队，等前面的请求处理完再读请求体——内存峰值有上界。
		let releaseSlot
		try {
			releaseSlot = await acquireSlot()
		} catch (e) {
			try { req.resume() } catch { /* 已关闭 */ }
			return send(res, 503, { ok: false, error: String(e?.message ?? e) }, {}, true)
		}
		try {
			let args
			try {
				args = req.method === 'GET' ? {} : await readBody(req)
			} catch (e) {
				// N12 修复：请求体被拒后排空剩余上传，避免 keep-alive 连接被重置、客户端下一请求 ECONNRESET。
				try { req.resume() } catch { /* 已关闭 */ }
				return send(res, 200, { ok: false, error: String(e?.message ?? e) }, {}, true)
			}
			try {
				const result = await service[method](args)
				return send(res, 200, { ok: true, result }, {}, true)
			} catch (e) {
				return send(res, 200, { ok: false, error: String(e?.message ?? e) }, {}, true)
			}
		} finally {
			releaseSlot()
		}
	}

	const server_ = createServer((req, res) => {
		let urlObj
		try {
			urlObj = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`)
		} catch {
			return send(res, 400, { ok: false, error: '非法请求' })
		}
		if (urlObj.pathname === '/api/health') {
			return send(res, 200, { ok: true, result: { service: 'ru-wo-su-shu', startedAt } })
		}
		if (urlObj.pathname.startsWith('/api/')) {
			// 预检只对 API 开放；页面不允许跨域（N5）。
			if (req.method === 'OPTIONS') {
				res.writeHead(204, {
					'access-control-allow-origin': '*',
					'access-control-allow-headers': 'content-type, x-ru-wo-su-shu-token',
					'access-control-allow-methods': 'GET, POST, OPTIONS',
					'cache-control': 'no-store',
				})
				return res.end()
			}
			return handleApi(req, res, urlObj)
		}
		if (req.method === 'OPTIONS') {
			return send(res, 404, { ok: false, error: '没有这个页面' })
		}
		if (req.method === 'GET' && (urlObj.pathname === '/' || urlObj.pathname === '/index.html' || urlObj.pathname === '/ui')) {
			return send(res, 200, pageHtml())
		}
		return send(res, 404, { ok: false, error: '没有这个页面' })
	})

	let errorLoggerAttached = false
	const attachErrorLogger = () => {
		if (errorLoggerAttached) return
		errorLoggerAttached = true
		server_.on('error', (e) => {
			logger?.error?.(`界面桥出错：${String(e?.message ?? e)}`)
		})
	}

	/**
	 * 启动桥。监听是异步的，所以这里等到 'listening' 再返回，调用方拿到的端口才是真的。
	 * @returns {Promise<{ url: string, token: string, port: number } | { error: string }>}
	 */
	async function start() {
		if (retired) {
			const message = '界面桥已在退房确认交付后作废，不再启动'
			logger?.warn?.(message)
			return { error: message }
		}
		if (server) return { url, token, port: server.address()?.port ?? 0 }
		const h = host()
		if (!LOOPBACK_HOSTS.has(h)) {
			const message = `ui.host=${h} 不是回环地址，界面桥拒绝启动`
			logger?.warn?.(message)
			return { error: message }
		}
		const port = Number.isInteger(ui.port) ? ui.port : 0
		server = server_
		try {
			await new Promise((resolve, reject) => {
				const onError = (e) => {
					server_.off('listening', onListening)
					reject(e)
				}
				const onListening = () => {
					server_.off('error', onError)
					resolve(undefined)
				}
				server_.once('error', onError)
				server_.once('listening', onListening)
				try {
					server_.listen(port, h)
				} catch (e) {
					server_.off('error', onError)
					server_.off('listening', onListening)
					reject(e)
				}
			})
		} catch (e) {
			// 监听失败（端口被占用等）不能把拒绝抛给调用方：index.js 是 fire-and-forget 调用，
			// 未处理的 Promise 拒绝会直接把宿主进程带崩；也不能让 server 留在「假运行」状态，
			// 否则 running 永远为 true、下次 start 还会返回空 url。
			server = null
			const message = `界面桥启动失败：${String(e?.message ?? e)}`
			logger?.warn?.(message)
			return { error: message }
		}
		const address = server.address()
		attachErrorLogger()
		const actualPort = typeof address === 'object' && address ? address.port : port
		url = `http://${h}:${actualPort}/`
		startedAt = new Date().toISOString()
		try {
			ensureDir(paths.runDir)
			// N16：信息文件里有本机 API 令牌，权限收紧到仅属主可读写（0600）
			const info = `${JSON.stringify({ url, port: actualPort, token, startedAt, pid: process.pid }, null, 2)}\n`
			writeFileAtomic(`${paths.runDir}/ui-bridge.json`, info, { mode: 0o600 })
		} catch (e) {
			logger?.warn?.(`界面桥信息写不进去：${String(e?.message ?? e)}`)
		}
		audit?.append?.({ kind: 'ui-bridge-started', url, port: actualPort, pid: process.pid })
		logger?.info?.(`界面桥已启动：${url}`)
		return { url, token, port: actualPort }
	}

	function dispose() {
		clearWaiters()
		if (!server) return
		try {
			server.close()
		} catch {
			// 已关闭
		}
		server = null
	}

	/**
	 * 退房确认交付后的「销钥匙」：停掉监听、作废令牌、清空等待队列、删掉
	 * 运行/ui-bridge.json。之后 start() 会拒绝重启；内嵌 Remote 的只读通道不受影响。
	 * 幂等；与 dispose() 不同，retire() 不可恢复。
	 */
	function retire() {
		retired = true
		token = ''
		url = null
		startedAt = null
		clearWaiters()
		if (server) {
			try {
				server.close()
			} catch {
				// 已关闭
			}
			server = null
		}
		let fileRemoved = false
		try {
			const infoFile = `${paths.runDir}/ui-bridge.json`
			if (existsSync(infoFile)) {
				rmSync(infoFile, { force: true })
				fileRemoved = true
			}
		} catch (e) {
			logger?.warn?.(`界面桥信息删除失败：${String(e?.message ?? e)}`)
		}
		try {
			audit?.append?.({ kind: 'ui-bridge-retired', fileRemoved })
		} catch {
			// 审计失败不影响收钥匙
		}
		return { retired: true, fileRemoved }
	}

	return {
		start,
		dispose,
		retire,
		get url() {
			return url
		},
		get token() {
			return token
		},
		get running() {
			return Boolean(server)
		},
		get retired() {
			return retired
		},
	}
}
