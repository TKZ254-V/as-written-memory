/**
 * 档案楼的写锁。
 *
 * 为什么需要：导入、保存共同日记这类操作都是「读文件 → 改 → 原子写回」，
 * 索引又是整文件 JSON。DSH 宿主、CLI、回环桥可能同时是多个进程，
 * 没有锁的时候两个进程会各读各的旧内容，后写的把先写的整段覆盖掉。
 *
 * 做法：每个档案楼根目录一把锁文件（`运行/.write.lock`），
 * 用 `O_EXCL` 抢占，抢不到就短暂退避重试；同一个进程里嵌套调用是可重入的
 * （用 AsyncLocalStorage 认「是不是同一个异步上下文拿的锁」——同一条调用链里嵌套才重入；
 * 同进程里另一条并发的异步调用会排队等锁，不会误闯临界区）。
 * 持锁进程被强杀留下的锁会通过 pid 存活检测立刻回收；持锁进程卡死超过 staleMs 的锁也会被回收。
 * 锁文件里带本次持有的随机 token：回收别的进程的锁串行经过 `.write.lock.reclaim` 目录锁，
 * 释放时核对 token——已被回收/换手的锁绝不会被原持有者误删。
 *
 * @module
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { randomBytes } from 'node:crypto'
import { closeSync, mkdirSync, openSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync, writeSync } from 'node:fs'
import { join } from 'node:path'
import { ensureDir } from './util.js'

/** root → { token, depth, waiters[] }：当前进程持有的锁。 */
const held = new Map()
/** 记录当前异步调用链里已经拿到的锁（root → token），只有 token 对得上才算可重入。 */
const lockStore = new AsyncLocalStorage()
const WAIT = new Int32Array(new SharedArrayBuffer(4))

function sleepSync(ms) {
	Atomics.wait(WAIT, 0, 0, ms)
}

function newToken() {
	return randomBytes(8).toString('hex')
}

function lockFileOf(root) {
	return join(root, '运行', '.write.lock')
}

function contextToken(root) {
	const store = lockStore.getStore()
	return store ? store.get(root) : undefined
}

/** 锁文件里记录的 pid 是否还活着（进程被强杀后能立刻认出陈旧锁）。 */
function pidAlive(pid) {
	if (!Number.isInteger(pid) || pid <= 0) return false
	try {
		process.kill(pid, 0)
	} catch (e) {
		// EPERM = 进程存在但无权发信号，仍算活着
		if (e?.code !== 'EPERM') return false
	}
	// Linux 上已退出但还没被父进程回收的「僵尸进程」kill(pid, 0) 仍会成功；
	// 读 /proc/<pid>/stat 看状态是不是 Z（僵尸），是就当它死了，锁可以立刻回收。
	try {
		const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
		const end = stat.lastIndexOf(')')
		if (end >= 0) {
			const state = stat.slice(end + 2, end + 3)
			if (state === 'Z' || state === 'X') return false
		}
	} catch {
		// 非 Linux 或进程刚消失：按存活处理，交给 staleMs 兜底
	}
	return true
}

function readLockInfo(lockFile) {
	try {
		const info = JSON.parse(readFileSync(lockFile, 'utf8'))
		return info && typeof info === 'object' ? info : undefined
	} catch {
		return undefined
	}
}

/**
 * 判断锁文件是否已经陈旧。
 * 1) 记录的 pid 已经不在了 → 立刻算陈旧（进程被强杀，不等 staleMs）；
 * 2) 锁文件是坏 JSON / 空文件，且已经超过 2 秒 → 算陈旧（进程在 open 与 write 之间崩溃）；
 * 3) 活着但持锁超过 staleMs（卡死）→ 算陈旧。
 */
function lockIsStale(lockFile, mtimeMs, staleMs) {
	const age = Date.now() - mtimeMs
	const info = readLockInfo(lockFile)
	const pid = Number(info?.pid)
	if (Number.isInteger(pid) && pid > 0) {
		if (!pidAlive(pid)) return true
		return age > staleMs
	}
	return age > Math.min(2000, staleMs)
}

/**
 * 回收陈旧锁：用目录锁 `.write.lock.reclaim` 把「检查陈旧 → 删除」串行化。
 *
 * 没有这层串行时，两个进程可能同时判定旧锁陈旧：A 删掉旧锁并建了新锁，
 * B 接着执行 unlink，就把 A 刚拿到的新锁删了。拿到目录锁后必须重新 stat 再判一次。
 */
function reclaimIfStale(dir, lockFile, staleMs) {
	const guard = join(dir, '.write.lock.reclaim')
	try {
		mkdirSync(guard)
	} catch (e) {
		if (e?.code !== 'EEXIST') return
		// 回收者自己崩了留下的目录锁：超过 2 秒就清掉，让后来者继续
		try {
			const st = statSync(guard)
			if (Date.now() - st.mtimeMs > 2000) {
				try {
					rmdirSync(guard)
				} catch {
					// 别人先清掉了
				}
			}
		} catch {
			// 目录锁刚被释放
		}
		return
	}
	try {
		let st
		try {
			st = statSync(lockFile)
		} catch {
			return // 锁已经被持有者释放
		}
		if (!lockIsStale(lockFile, st.mtimeMs, staleMs)) return
		try {
			unlinkSync(lockFile)
		} catch {
			// 已不存在
		}
	} finally {
		try {
			rmdirSync(guard)
		} catch {
			// 已不存在
		}
	}
}

/** 抢锁文件（跨进程互斥）；返回本次持有的 token。 */
function acquireFileLock(dir, lockFile, timeoutMs, staleMs) {
	const started = Date.now()
	for (;;) {
		const token = newToken()
		try {
			const fd = openSync(lockFile, 'wx')
			try {
				writeSync(fd, JSON.stringify({ pid: process.pid, at: Date.now(), token }))
			} finally {
				try {
					closeSync(fd)
				} catch {
					// 已关闭
				}
			}
			return token
		} catch (e) {
			if (e?.code !== 'EEXIST') throw e
			try {
				const st = statSync(lockFile)
				if (lockIsStale(lockFile, st.mtimeMs, staleMs)) {
					reclaimIfStale(dir, lockFile, staleMs)
					continue
				}
			} catch {
				// 锁刚被释放，直接重试
				continue
			}
			if (Date.now() - started > timeoutMs) {
				throw new Error('档案楼正在被另一个进程写入，请稍后再试')
			}
			sleepSync(4 + Math.floor(Math.random() * 8))
		}
	}
}

/** 释放锁文件：只删自己的那一份（token 对得上）。已被换手/回收的锁不碰。 */
function releaseFileLock(lockFile, token) {
	const info = readLockInfo(lockFile)
	if (!info || info.token !== token) return
	try {
		unlinkSync(lockFile)
	} catch {
		// 已被清理
	}
}

/**
 * 把锁交给下一个排队者，或真正释放。
 * 深度计数归零时调用；排队者之间直接换 token 交接，不经历「先删再抢」的空窗。
 */
function releaseOne(root, state) {
	state.depth -= 1
	if (state.depth > 0) return
	const lockFile = lockFileOf(root)
	const next = state.waiters.shift()
	if (!next) {
		held.delete(root)
		releaseFileLock(lockFile, state.token)
		return
	}
	clearTimeout(next.timer)
	const nextToken = newToken()
	try {
		writeFileSync(lockFile, JSON.stringify({ pid: process.pid, at: Date.now(), token: nextToken }), 'utf8')
	} catch {
		// 写不进去也要把锁交出去，内存里的 token 仍然唯一
	}
	state.token = nextToken
	state.depth = 1
	next.grant(nextToken)
}

/** 嵌套调用（同一异步上下文已持锁）：只增减深度，不碰锁文件、不把锁交出去。 */
function invokeNested(state, fn) {
	let result
	try {
		result = fn()
	} catch (e) {
		state.depth -= 1
		throw e
	}
	if (result && typeof result.then === 'function') {
		return result.then(
			(value) => {
				state.depth -= 1
				return value
			},
			(error) => {
				state.depth -= 1
				throw error
			},
		)
	}
	state.depth -= 1
	return result
}

/** 在已拿到的锁里执行 fn：绑定异步上下文，完成后归还/交接。 */
function invokeHolding(root, state, fn) {
	const token = state.token
	const run = () => {
		let result
		try {
			result = fn()
		} catch (e) {
			releaseOne(root, state)
			throw e
		}
		if (result && typeof result.then === 'function') {
			return result.then(
				(value) => {
					releaseOne(root, state)
					return value
				},
				(error) => {
					releaseOne(root, state)
					throw error
				},
			)
		}
		releaseOne(root, state)
		return result
	}
	return lockStore.run(new Map([[root, token]]), run)
}

/** 同进程里另一条异步调用链在等锁：排队，等持锁者归还后按顺序执行。 */
function enqueue(root, state, fn, timeoutMs) {
	return new Promise((resolve, reject) => {
		const waiter = { fn, timer: null, grant: null }
		const remove = () => {
			const i = state.waiters.indexOf(waiter)
			if (i >= 0) state.waiters.splice(i, 1)
		}
		waiter.timer = setTimeout(() => {
			remove()
			reject(new Error('档案楼正在被另一个进程写入，请稍后再试'))
		}, timeoutMs)
		waiter.grant = (token) => {
			let result
			try {
				result = lockStore.run(new Map([[root, token]]), () => fn())
			} catch (e) {
				reject(e)
				releaseOne(root, state)
				return
			}
			if (result && typeof result.then === 'function') {
				result.then(
					(value) => {
						resolve(value)
						releaseOne(root, state)
					},
					(error) => {
						reject(error)
						releaseOne(root, state)
					},
				)
			} else {
				resolve(result)
				releaseOne(root, state)
			}
		}
		state.waiters.push(waiter)
	})
}

/**
 * 在档案楼的写锁内执行 fn（同步或异步都支持）。
 *
 * @template T
 * @param {string} root 档案楼根目录。
 * @param {() => T} fn 要执行的临界区。
 * @param {{ timeoutMs?: number, staleMs?: number }} [options]
 * @returns {T}
 */
export function withRootLock(root, fn, { timeoutMs = 20000, staleMs = 30000 } = {}) {
	const state = held.get(root)
	if (state) {
		// 只有同一条异步调用链（同一个 token 上下文）里才算重入；并发的另一条链必须排队
		if (contextToken(root) === state.token) {
			state.depth += 1
			return invokeNested(state, fn)
		}
		return enqueue(root, state, fn, timeoutMs)
	}
	const dir = join(root, '运行')
	ensureDir(dir)
	const lockFile = lockFileOf(root)
	const token = acquireFileLock(dir, lockFile, timeoutMs, staleMs)
	const newState = { token, depth: 1, waiters: [] }
	held.set(root, newState)
	return invokeHolding(root, newState, fn)
}

/**
 * 辅助用途的独占锁（比如「同一时间只允许一个进程跑 rofm」）。
 * 非阻塞：拿不到返回 null；拿到返回 token，用完调用 releaseAuxLock。
 */
export function acquireAuxLock(root, name, { staleMs = 30 * 60 * 1000 } = {}) {
	return withRootLock(root, () => {
		const dir = join(root, '运行')
		ensureDir(dir)
		const file = join(dir, name)
		try {
			const st = statSync(file)
			if (!lockIsStale(file, st.mtimeMs, staleMs)) return null
			try {
				unlinkSync(file)
			} catch {
				// 已不存在
			}
		} catch {
			// 没有旧锁
		}
		const token = newToken()
		const fd = openSync(file, 'wx')
		try {
			writeSync(fd, JSON.stringify({ pid: process.pid, at: Date.now(), token }))
		} finally {
			try {
				closeSync(fd)
			} catch {
				// 已关闭
			}
		}
		return token
	})
}

/** 释放 acquireAuxLock 拿到的锁（只删自己的 token）。 */
export function releaseAuxLock(root, name, token) {
	if (!token) return
	try {
		withRootLock(root, () => {
			const file = join(root, '运行', name)
			const info = readLockInfo(file)
			if (info && info.token === token) {
				try {
					unlinkSync(file)
				} catch {
					// 已不存在
				}
			}
		})
	} catch {
		// 释放失败不影响主流程
	}
}