/**
 * 极小的外部状态存储，兼容 React useSyncExternalStore（返回不可变快照）。
 * @module
 */

/**
 * @template T
 * @param {T} initial
 */
export function createStore(initial) {
	let state = initial
	const listeners = new Set()
	return {
		getSnapshot() {
			return state
		},
		get() {
			return state
		},
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		/** @param {T | ((prev: T) => T)} next */
		set(next) {
			const value = typeof next === 'function' ? next(state) : next
			if (Object.is(value, state)) return
			state = value
			for (const listener of [...listeners]) {
				try { listener(state) } catch (error) { console.error('[ru-shi-wo-wen] store listener', error) }
			}
		},
		/** 合并对象字段（仅当快照是对象时） */
		patch(partial) {
			this.set({ ...state, ...partial })
		},
	}
}