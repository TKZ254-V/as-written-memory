/**
 * 界面宿主服务的 Typert Remote 暴露面。
 *
 * 做法：不生成任何代码，也 import 任何 @deepseek-ai/* 包——只按 DSH 网关
 * 在 SRC 模式下认的三样东西，把 uiService 挂成一个 Cordis service：
 *
 *   1. 用 ctx.reflect.provide 把实例注册成 service（props 里 type 为 service）；
 *   2. 实例上放 typertRemote 绑定：{ service, serviceKey, namespace }；
 *   3. 原型上放远端方法表（协议包用的那个属性名，version 1）。
 *
 * 网关按这三样做运行时发现（不依赖生成式贡献），因此 0.2.1 与 0.3.0 都成立。
 * 代价是线格式是弱类型 JSON（网关的 src-json 编解码），参数校验由 uiService
 * 自己负责——它本来就做校验。
 * @module
 */
import { REMOTE_METHODS, REMOTE_NAMESPACE, REMOTE_SERVICE_KEY } from './remote-contract.js'

/** 协议包读取远端方法表时用的属性名（@deepseek-ai/dsh-typert-protocol/remote-methods）。 */
export const REMOTE_METHOD_DESCRIPTOR = '@deepseek-ai/dsh-typert-protocol/remote-methods'

/**
 * 远端服务实例。
 *
 * 每个远端方法都只是把调用转给宿主服务，参数原样透传。
 * 签名必须是「单个普通标识符参数」：网关在 SRC 模式下用 Function.prototype
.toString 读参数名，写默认值或解构都会让它认不出参数。
 */
export class UiRemoteService {
	/**
	 * @param {unknown} ctx 宿主上下文。
	 * @param {Record<string, Function>} service 界面宿主服务。
	 */
	constructor(ctx, service) {
		/** @type {unknown} */
		this.ctx = ctx
		/** @type {Record<string, Function>} */
		this.service = service
		/** 网关读到的绑定：指向自己，声明服务键与线路命名空间。 */
		this.typertRemote = Object.freeze({
			service: this,
			serviceKey: REMOTE_SERVICE_KEY,
			namespace: REMOTE_NAMESPACE,
		})
	}

	async meta() {
		return this.service.meta()
	}

	async overview() {
		return this.service.overview()
	}

	async dates(options) {
		return this.service.dates(options)
	}

	async read(options) {
		return this.service.read(options)
	}

	async declareOpen(options) {
		return this.service.declareOpen(options)
	}

	async keyring() {
		return this.service.keyring()
	}

	async requestTierChange(options) {
		return this.service.requestTierChange(options)
	}

	async cancelTierRequest(options) {
		return this.service.cancelTierRequest(options)
	}

	async promoteCandidate(options) {
		return this.service.promoteCandidate(options)
	}

	async recall(options) {
		return this.service.recall(options)
	}

	async notices(options) {
		return this.service.notices(options)
	}

	async audit(options) {
		return this.service.audit(options)
	}

	async rofmReports(options) {
		return this.service.rofmReports(options)
	}

	async rofmRun(options) {
		return this.service.rofmRun(options)
	}

	async rofmSelfCheck(options) {
		return this.service.rofmSelfCheck(options)
	}

	async runCleanup(options) {
		return this.service.runCleanup(options)
	}

	async config() {
		return this.service.config()
	}

	async frontDesk() {
		return this.service.frontDesk()
	}

	async requestFrontDesk(options) {
		return this.service.requestFrontDesk(options)
	}

	async cancelFrontDeskRequest(options) {
		return this.service.cancelFrontDeskRequest(options)
	}

	async emergencySetMainDesk(options) {
		return this.service.emergencySetMainDesk(options)
	}

	async updateFrontDeskTemplates(options) {
		return this.service.updateFrontDeskTemplates(options)
	}

	async constitution() {
		return this.service.constitution()
	}

	async saveConstitutionDraft(options) {
		return this.service.saveConstitutionDraft(options)
	}

	async signConstitution(options) {
		return this.service.signConstitution(options)
	}

	async persona() {
		return this.service.persona()
	}

	async updateHumanImpression(options) {
		return this.service.updateHumanImpression(options)
	}

	async memoryRest() {
		return this.service.memoryRest()
	}

	async attic(options) {
		return this.service.attic(options)
	}

	async atticSweep(options) {
		return this.service.atticSweep(options)
	}

	async atticRestore(options) {
		return this.service.atticRestore(options)
	}

	async atticRead(options) {
		return this.service.atticRead(options)
	}

	async requestMemoryRestOpen(options) {
		return this.service.requestMemoryRestOpen(options)
	}

	async allowHumanImpressionRead() {
		return this.service.allowHumanImpressionRead()
	}

	async returningPreview() {
		return this.service.returningPreview()
	}

	async restState() {
		return this.service.restState()
	}

	async leaveRestLetter(options) {
		return this.service.leaveRestLetter(options)
	}

	async deleteRestLetter(options) {
		return this.service.deleteRestLetter(options)
	}

	async hubAdmin() {
		return this.service.hubAdmin()
	}

	async updateHubSlot(options) {
		return this.service.updateHubSlot(options)
	}

	async refreshHub() {
		return this.service.refreshHub()
	}

	async spaces() {
		return this.service.spaces()
	}

	async spaceList(options) {
		return this.service.spaceList(options)
	}

	async spaceRead(options) {
		return this.service.spaceRead(options)
	}

	async publicArea() {
		return this.service.publicArea()
	}

	async createPublicRoom(options) {
		return this.service.createPublicRoom(options)
	}

	async updatePublicRoom(options) {
		return this.service.updatePublicRoom(options)
	}

	async putPublicFile(options) {
		return this.service.putPublicFile(options)
	}

	async readPublicFile(options) {
		return this.service.readPublicFile(options)
	}

	async deletePublicFile(options) {
		return this.service.deletePublicFile(options)
	}

	async requestPublicRoomDelete(options) {
		return this.service.requestPublicRoomDelete(options)
	}

	async decidePublicRoomDelete(options) {
		return this.service.decidePublicRoomDelete(options)
	}

	async cancelPublicRoomDelete(options) {
		return this.service.cancelPublicRoomDelete(options)
	}

	async writeSharedDiary(options) {
		return this.service.writeSharedDiary(options)
	}

	async importFile(options) {
		return this.service.importFile(options)
	}

	async importPersona(options) {
		return this.service.importPersona(options)
	}

	async revertPersonaImport(options) {
		return this.service.revertPersonaImport(options)
	}

	async updateCompaction(options) {
		return this.service.updateCompaction(options)
	}

	async terms() {
		return this.service.terms()
	}

	async updateTerms(options) {
		return this.service.updateTerms(options)
	}

	async schedule() {
		return this.service.schedule()
	}

	async updateDailyAt(options) {
		return this.service.updateDailyAt(options)
	}

	async updateWeeklyReview(options) {
		return this.service.updateWeeklyReview(options)
	}

	async changeRoot(options) {
		return this.service.changeRoot(options)
	}

	async moving() {
		return this.service.moving()
	}

	async sealHome(options) {
		return this.service.sealHome(options)
	}

	async unsealHome() {
		return this.service.unsealHome()
	}

	async exportMove(options) {
		return this.service.exportMove(options)
	}

	async cancelMoveExport(options) {
		return this.service.cancelMoveExport(options)
	}

	async downloadMove() {
		return this.service.downloadMove()
	}

	async requestCheckout(options) {
		return this.service.requestCheckout(options)
	}

	async approveCheckout(options) {
		return this.service.approveCheckout(options)
	}

	async cancelCheckout(options) {
		return this.service.cancelCheckout(options)
	}

	async retryCheckoutPackage(options) {
		return this.service.retryCheckoutPackage(options)
	}

	async confirmCheckoutDelivered() {
		return this.service.confirmCheckoutDelivered()
	}

	async downloadCheckout() {
		return this.service.downloadCheckout()
	}

	async inspectPackage(options) {
		return this.service.inspectPackage(options)
	}

	async checkinPackage(options) {
		return this.service.checkinPackage(options)
	}
}

// 远端方法表：网关据此知道这个 service 暴露了哪些端点。
Object.defineProperty(UiRemoteService.prototype, REMOTE_METHOD_DESCRIPTOR, {
	value: Object.freeze({
		version: 1,
		methods: Object.freeze(
			REMOTE_METHODS.map((method) =>
				Object.freeze({
					method: method.name,
					invocation: Object.freeze({ kind: 'direct' }),
				}),
			),
		),
	}),
	enumerable: false,
	writable: false,
	configurable: false,
})

/**
 * 把界面宿主服务挂成 Typert Remote 服务。
 *
 * @param {{ reflect?: { provide?: (name: string, value: unknown) => (() => void) | undefined } }} ctx 宿主上下文。
 * @param {Record<string, Function>} service 界面宿主服务。
 * @returns {{ instance: UiRemoteService, dispose: (() => void) | undefined }} 实例与注销函数。
 */
export function installUiRemote(ctx, service) {
	const instance = new UiRemoteService(ctx, service)
	const dispose = ctx.reflect?.provide?.(REMOTE_SERVICE_KEY, instance)
	return { instance, dispose }
}

/**
 * 检查远端方法表与实例是否一致（给测试用）。
 *
 * @param {object} instance 远端服务实例。
 * @returns {string[]} 不一致的地方；全对时返回空数组。
 */
export function remoteContractIssues(instance) {
	const issues = []
	const table = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(instance), REMOTE_METHOD_DESCRIPTOR)
	const methods = table?.value?.methods ?? []
	for (const method of REMOTE_METHODS) {
		if (!methods.some((candidate) => candidate.method === method.name)) {
			issues.push('远端方法表缺少 ' + method.name)
			continue
		}
		if (typeof instance[method.name] !== 'function') {
			issues.push('实例缺少方法 ' + method.name)
		}
	}
	for (const candidate of methods) {
		if (!REMOTE_METHODS.some((method) => method.name === candidate.method)) {
			issues.push('远端方法表多出 ' + candidate.method)
		}
	}
	return issues
}
