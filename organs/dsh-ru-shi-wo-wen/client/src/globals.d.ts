/** 构建期与宿主的全局声明（仅类型检查用，不参与打包）。 */

declare module '*.css' {
	const content: string
	export default content
}

declare const __RU_SHI_WO_WEN_VERSION__: string

interface Window {
	__ModuleLoader__?: {
		load(registration: { id: string; factory: (require: (id: string) => any) => any }): void
	}
	webkitSpeechRecognition?: any
	webkitOfflineAudioContext?: typeof OfflineAudioContext
}