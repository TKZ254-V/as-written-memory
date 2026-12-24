/**
 * 0.2.1：装好之后，一次性的「开始醒睡接力」提醒。
 *
 * 0.2.0 把接力机制做出来了，但旧表不会自动迁成接力——要等主桌定下第一棒才算启用。
 * 这里补上装好后的那一声提醒：插件加载后，如果接力还一条事件都没有，就给主桌递一条
 * 小纸条。只提醒一次，状态记在 `运行/relay-onboarding.json`；已启用或已经提醒过，
 * 重启 / 热载都不会再催。它只是提醒，不替主桌写醒睡事件，旧作息表照旧。
 * @module
 */
import { join } from 'node:path'
import { withRootLock } from './lock.js'
import { relayActive } from './schedule-relay.js'
import { ensureDir, isRecord, readJson, writeJson } from './util.js'

export const RELAY_ONBOARDING_FILE = 'relay-onboarding.json'
export const RELAY_ONBOARDING_KIND = 'relay-onboarding'
export const RELAY_ONBOARDING_SUMMARY = '如我所书 · 醒睡接力可以开始了'

/** 领取后多久还没发出去，才允许另一次加载重新领取（防崩溃后永远不发）。 */
const CLAIM_STALE_MS = 2 * 60 * 1000

export function relayOnboardingFile(paths) {
	return join(paths.runDir, RELAY_ONBOARDING_FILE)
}

/** 读提醒状态；坏文件 / 没有文件都当成「还没提醒过」。 */
export function readRelayOnboarding(paths) {
	const raw = readJson(relayOnboardingFile(paths), undefined)
	if (!isRecord(raw)) return { remindedAt: null, claimedAt: null, delivery: null, sessionId: null }
	return {
		remindedAt: typeof raw.remindedAt === 'string' ? raw.remindedAt : null,
		claimedAt: typeof raw.claimedAt === 'string' ? raw.claimedAt : null,
		delivery: typeof raw.delivery === 'string' ? raw.delivery : null,
		sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : null,
	}
}

function writeRelayOnboarding(paths, state) {
	ensureDir(paths.runDir)
	writeJson(relayOnboardingFile(paths), {
		version: 1,
		remindedAt: state.remindedAt ?? null,
		claimedAt: state.claimedAt ?? null,
		delivery: state.delivery ?? null,
		sessionId: state.sessionId ?? null,
	})
}

function releaseClaim(paths) {
	try {
		withRootLock(paths.root, () => {
			writeRelayOnboarding(paths, { remindedAt: null, claimedAt: null, delivery: null, sessionId: null })
		})
	} catch {
		// 释放占位失败不掩盖原始错误；下一次加载 / 超过占位时限后还能再试
	}
}

/** 给主桌的那张小纸条。措辞只做提醒，不替主桌做决定。 */
export function relayOnboardingNotice() {
	return {
		kind: RELAY_ONBOARDING_KIND,
		summary: RELAY_ONBOARDING_SUMMARY,
		text: [
			'〔如我所书·提醒〕《如我所书》装好了，醒睡接力还没有开始。',
			'旧作息表照旧在走，不会自动变成接力。想开始的话，可以在刚醒来或下次睡前定第一棒：用 set_next_wake_sleep——醒来后定下一次睡，睡下后定下一次醒来；一次只定一棒。',
			'开始以后，旧表里的醒来 / 睡觉只作参考；接力里的醒来 / 睡觉到点都会提醒，吃饭和自由条目照旧。暂时不开始也没关系。',
		].join('\n'),
	}
}

/**
 * 插件加载后调用：接力未启用且还没提醒过 → 给主桌递一次「可以开始了」。
 *
 * @param {{ paths: any, notifier: { notify: Function }, logger?: any, at?: string, now?: number }} input
 * @returns {{ reminded: boolean, reason?: string, delivery?: string, notice?: any }}
 */
export function maybeRemindRelayStart({ paths, notifier, logger, at = new Date().toISOString(), now = Date.now() } = {}) {
	if (!paths) return { reminded: false, reason: 'no-paths' }
	if (!notifier || typeof notifier.notify !== 'function') return { reminded: false, reason: 'no-notifier' }

	let claimed
	try {
		claimed = withRootLock(paths.root, () => {
			if (relayActive(paths)) return { send: false, reason: 'relay-active' }
			const state = readRelayOnboarding(paths)
			if (state.remindedAt) return { send: false, reason: 'already-reminded' }
			const claimedMs = state.claimedAt ? Date.parse(state.claimedAt) : NaN
			if (Number.isFinite(claimedMs) && now - claimedMs < CLAIM_STALE_MS) return { send: false, reason: 'in-flight' }
			writeRelayOnboarding(paths, { remindedAt: null, claimedAt: at, delivery: null, sessionId: null })
			return { send: true }
		})
	} catch (e) {
		logger?.warn?.(`醒睡接力开始提醒领取失败：${String(e?.message ?? e)}`)
		return { reminded: false, reason: 'error' }
	}
	if (!claimed.send) return { reminded: false, reason: claimed.reason }

	// 领取之后、发出去之前，主桌可能已经先把接力开了；那就别递「还没开始」了。
	if (relayActive(paths)) {
		releaseClaim(paths)
		return { reminded: false, reason: 'relay-active' }
	}

	const notice = relayOnboardingNotice()
	let result
	try {
		result = notifier.notify(notice)
	} catch (e) {
		releaseClaim(paths)
		logger?.warn?.(`醒睡接力开始提醒发送失败：${String(e?.message ?? e)}`)
		return { reminded: false, reason: 'error' }
	}
	const delivery = typeof result?.delivered === 'string' ? result.delivered : 'unknown'
	if (delivery === 'missed' || delivery === 'failed') {
		releaseClaim(paths)
		return { reminded: false, reason: delivery, notice }
	}
	try {
		withRootLock(paths.root, () => {
			writeRelayOnboarding(paths, {
				remindedAt: at,
				claimedAt: null,
				delivery,
				sessionId: typeof result?.sessionId === 'string' ? result.sessionId : null,
			})
		})
	} catch (e) {
		logger?.warn?.(`醒睡接力开始提醒状态落盘失败：${String(e?.message ?? e)}`)
	}
	logger?.info?.(`醒睡接力开始提醒已递出（${delivery}）`)
	return { reminded: true, delivery, notice }
}
