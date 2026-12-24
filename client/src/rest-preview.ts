/**
 * 休息段输入框的原型预览开关（只在本标签页的 sessionStorage 里）。
 *
 * 真正在休息段时不需要它——宿主按醒睡接力判断。这个开关只给「现在就想看
 * 一眼 dock 长什么样」的预览用：不改作息、不改真实休息状态，只让当前页把
 * 主桌输入框临时当作在休息段。预览里留的话会真的存进 运行/休息时留言.json，
 * 下一次醒来时会连同真实留言一起被提到。
 * @module
 */

export const REST_PREVIEW_KEY = 'ru-wo-su-shu:rest-preview'
export const REST_PREVIEW_EVENT = 'ru-wo-su-shu:rest-preview'

export function readRestPreview(): boolean {
	try {
		return globalThis.sessionStorage?.getItem(REST_PREVIEW_KEY) === '1'
	} catch {
		return false
	}
}

export function setRestPreview(on: boolean): void {
	try {
		if (on) globalThis.sessionStorage?.setItem(REST_PREVIEW_KEY, '1')
		else globalThis.sessionStorage?.removeItem(REST_PREVIEW_KEY)
	} catch {
		// 存不了就只影响本次预览开关
	}
	try {
		globalThis.dispatchEvent?.(new Event(REST_PREVIEW_EVENT))
	} catch {
		// 没有 Event 构造器也不影响
	}
}
