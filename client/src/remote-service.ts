/**
 * Typert Remote 通道的界面侧。
 *
 * DSH 的 Web 前端里，浏览器与宿主之间有一条官方通道：Remote。
 * 宿主把服务注册成 Cordis service，浏览器这边挂一份「贡献」，
 * 之后就能像调本地方法一样调宿主——不经过本机回环桥，也不需要令牌。
 *
 * 这一份文件负责：
 *   1. 按 lib/remote-contract.js 的方法表生成客户端侧的调用描述子；
 *   2. 把挂载好的命名空间包成界面认识的 UiService。
 *
 * 描述子里的参数用「严格」编解码器，编解码器带一个自己的校验函数：
 * 发请求前先按契约表查一遍，参数不对就地报错，不白跑一趟。
 * 结果用弱类型（src-json）：宿主返回的就是普通 JSON，界面自己再解释。
 * @module
 */
import {
	checkRemoteParams,
	REMOTE_METHODS,
	REMOTE_METHOD_BY_NAME,
	REMOTE_NAMESPACE,
	REMOTE_PACKAGE,
	REMOTE_PARAM,
	REMOTE_SERVICE_KEY,
} from '../../lib/remote-contract.js'
import type { UiService } from './types.ts'

/** Remote 失败分支。 */
export interface RemoteFailure {
	code: string
	message: string
	details?: Record<string, unknown>
}

/** Remote 一次调用的结果：成功给值，失败给错误。 */
export type RemoteResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: RemoteFailure }

/** 一个远端命名空间：方法名 → 调用函数。 */
export type RemoteNamespace = Record<string, (...args: unknown[]) => Promise<RemoteResult<unknown>>>

/** 客户端侧挂载贡献需要的形状（只用到 $mount 与命名空间本身）。 */
export interface RemoteHost {
	$mount(contribution: { package: string; descriptors: readonly unknown[] }): Promise<() => Promise<void>>
	[REMOTE_NAMESPACE]: RemoteNamespace
}

/** Remote 调用失败。 */
export class RemoteCallError extends Error {
	/** 失败码：remote 通道的错误码，或本地校验错误码。 */
	code: string

	constructor(message: string, code = 'remote/failed') {
		super(message)
		this.name = 'RemoteCallError'
		this.code = code
	}
}

/**
 * 参数的严格编解码器：create() 出来的解析器按契约表校验一次。
 *
 * @param method 方法名。
 * @returns 编解码器。
 */
function paramCodec(method: string) {
	return {
		mode: 'strict' as const,
		typeSymbol: REMOTE_NAMESPACE + '.' + method + 'Options',
		create: () => ({
			parse: (value: unknown): unknown => {
				const problem = checkRemoteParams(method, value)
				if (problem !== undefined) throw new RemoteCallError(problem, 'remote/invalid-params')
				return value
			},
		}),
	}
}

/**
 * 生成客户端侧的 Remote 贡献。
 *
 * 端点名形如 ruWoSuShu/overview；带参方法的参数只有一个，线路字段名固定是 options。
 *
 * @returns 可直接交给 ctx.remote.$mount 的贡献。
 */
export function buildRemoteContribution(): { package: string; descriptors: unknown[] } {
	const descriptors = REMOTE_METHODS.map((method) => ({
		id: REMOTE_PACKAGE + '#' + REMOTE_NAMESPACE + '/' + method.name,
		service: REMOTE_SERVICE_KEY,
		namespace: REMOTE_NAMESPACE,
		method: method.name,
		invocation: { kind: 'direct' as const },
		parameters:
			method.params === null
				? []
				: [
						{
							name: REMOTE_PARAM,
							wire: REMOTE_PARAM,
							source: 'json' as const,
							codec: paramCodec(method.name),
						},
					],
		result: { mode: 'src-json' as const },
	}))
	return { package: REMOTE_PACKAGE, descriptors }
}

/**
 * 把挂载好的远端命名空间包成界面认识的 UiService。
 *
 * @param namespace 已挂载的命名空间。
 * @returns 与回环桥那份同形状的服务。
 */
export function createRemoteService(namespace: RemoteNamespace): UiService {
	const call = async (method: string, args?: unknown): Promise<unknown> => {
		const fn = namespace[method]
		if (typeof fn !== 'function') throw new RemoteCallError('远端方法 ' + method + ' 未挂载', 'remote/unmounted')
		const spec = REMOTE_METHOD_BY_NAME.get(method)
		const wantsArgs = spec !== undefined && spec.params !== null
		// 带参方法收到 undefined 时用空对象兜底：DSH Remote 要求线路上的参数是对象，
		// 而 dates(undefined) 之类「参数全可选」的调用在 HTTP 桥（args ?? {}）下本来就能过。
		const value = wantsArgs ? (args ?? {}) : undefined
		// DSH 的客户端并不会真的调用参数解析器，所以参数要在发出去之前自己查一遍。
		const problem = checkRemoteParams(method, value)
		if (problem !== undefined) throw new RemoteCallError(problem, 'remote/invalid-params')
		const result = wantsArgs ? await fn(value) : await fn()
		if (result === null || typeof result !== 'object' || !('ok' in result)) {
			throw new RemoteCallError('远端返回格式不对：' + method, 'remote/malformed')
		}
		if (!result.ok) {
			const failure = result.error
			throw new RemoteCallError(failure?.message ?? '远端调用失败', failure?.code ?? 'remote/failed')
		}
		return result.value
	}
	return {
		meta: () => call('meta') as never,
		overview: () => call('overview') as never,
		dates: (params) => call('dates', params) as never,
		read: (params) => call('read', params) as never,
		declareOpen: (params) => call('declareOpen', params) as never,
		keyring: () => call('keyring') as never,
		requestTierChange: (params) => call('requestTierChange', params) as never,
		cancelTierRequest: (params) => call('cancelTierRequest', params) as never,
		promoteCandidate: (params) => call('promoteCandidate', params) as never,
		recall: (params) => call('recall', params) as never,
		notices: (params) => call('notices', params) as never,
		audit: (params) => call('audit', params) as never,
		rofmReports: (params) => call('rofmReports', params) as never,
		rofmRun: (params) => call('rofmRun', params) as never,
		rofmSelfCheck: (params) => call('rofmSelfCheck', params) as never,
		runCleanup: (params) => call('runCleanup', params) as never,
		config: () => call('config') as never,
		frontDesk: () => call('frontDesk') as never,
		requestFrontDesk: (params) => call('requestFrontDesk', params) as never,
		cancelFrontDeskRequest: (params = {}) => call('cancelFrontDeskRequest', params) as never,
		emergencySetMainDesk: (params) => call('emergencySetMainDesk', params) as never,
		updateFrontDeskTemplates: (params) => call('updateFrontDeskTemplates', params) as never,
		constitution: () => call('constitution') as never,
		saveConstitutionDraft: (params) => call('saveConstitutionDraft', params) as never,
		signConstitution: (params) => call('signConstitution', params) as never,
		persona: () => call('persona') as never,
		updateHumanImpression: (params) => call('updateHumanImpression', params) as never,
		attic: (params) => call('attic', params) as never,
		atticSweep: (params) => call('atticSweep', params) as never,
		atticRestore: (params) => call('atticRestore', params) as never,
		atticRead: (params) => call('atticRead', params) as never,
		memoryRest: () => call('memoryRest') as never,
		requestMemoryRestOpen: (params) => call('requestMemoryRestOpen', params) as never,
		allowHumanImpressionRead: () => call('allowHumanImpressionRead') as never,
		spaces: () => call('spaces') as never,
		spaceList: (params) => call('spaceList', params) as never,
		spaceRead: (params) => call('spaceRead', params) as never,
		publicArea: () => call('publicArea') as never,
		createPublicRoom: (params) => call('createPublicRoom', params) as never,
		updatePublicRoom: (params) => call('updatePublicRoom', params) as never,
		putPublicFile: (params) => call('putPublicFile', params) as never,
		readPublicFile: (params) => call('readPublicFile', params) as never,
		deletePublicFile: (params) => call('deletePublicFile', params) as never,
		requestPublicRoomDelete: (params) => call('requestPublicRoomDelete', params) as never,
		decidePublicRoomDelete: (params) => call('decidePublicRoomDelete', params) as never,
		cancelPublicRoomDelete: (params) => call('cancelPublicRoomDelete', params) as never,
		writeSharedDiary: (params) => call('writeSharedDiary', params) as never,
		importFile: (params) => call('importFile', params) as never,
		importPersona: (params) => call('importPersona', params) as never,
		revertPersonaImport: (params) => call('revertPersonaImport', params) as never,
		updateCompaction: (params) => call('updateCompaction', params) as never,
		terms: () => call('terms') as never,
		updateTerms: (params) => call('updateTerms', params) as never,
		schedule: () => call('schedule') as never,
		returningPreview: () => call('returningPreview') as never,
		restState: () => call('restState') as never,
		leaveRestLetter: (params) => call('leaveRestLetter', params) as never,
		deleteRestLetter: (params) => call('deleteRestLetter', params) as never,
		hubAdmin: () => call('hubAdmin') as never,
		updateHubSlot: (params) => call('updateHubSlot', params) as never,
		refreshHub: () => call('refreshHub') as never,
		updateDailyAt: (params) => call('updateDailyAt', params) as never,
		updateWeeklyReview: (params) => call('updateWeeklyReview', params) as never,
		changeRoot: (params) => call('changeRoot', params) as never,
		moving: () => call('moving') as never,
		sealHome: (params) => call('sealHome', params) as never,
		unsealHome: () => call('unsealHome') as never,
		exportMove: (params) => call('exportMove', params) as never,
		cancelMoveExport: (params) => call('cancelMoveExport', params) as never,
		downloadMove: () => call('downloadMove') as never,
		requestCheckout: (params) => call('requestCheckout', params) as never,
		approveCheckout: (params) => call('approveCheckout', params) as never,
		cancelCheckout: (params) => call('cancelCheckout', params) as never,
		retryCheckoutPackage: (params) => call('retryCheckoutPackage', params) as never,
		confirmCheckoutDelivered: () => call('confirmCheckoutDelivered') as never,
		downloadCheckout: () => call('downloadCheckout') as never,
		inspectPackage: (params) => call('inspectPackage', params) as never,
		checkinPackage: (params) => call('checkinPackage', params) as never,
	}
}
