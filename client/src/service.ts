/**
 * 界面与宿主之间的传输层。
 *
 * 两种接法：
 *   - httpBridge：连本机回环桥（插件默认提供），令牌由页面注入；
 *   - mock：没有宿主时用示例数据，界面照样能完整跑一遍。
 *
 * 界面代码只认 UiService，不关心底下是哪种接法。
 * @module
 */
import type { UiService } from './types.ts'

export interface BootInfo {
	mode: 'live' | 'mock'
	api: string
	token: string
}

export function readBootInfo(): BootInfo {
	const fallback: BootInfo = { mode: 'mock', api: '/api', token: '' }
	try {
		const el = document.getElementById('ru-wo-su-shu-boot')
		if (!el?.textContent) return fallback
		const parsed = JSON.parse(el.textContent) as Partial<BootInfo>
		return {
			mode: parsed.mode === 'live' ? 'live' : 'mock',
			api: typeof parsed.api === 'string' && parsed.api !== '' ? parsed.api : '/api',
			token: typeof parsed.token === 'string' ? parsed.token : '',
		}
	} catch {
		return fallback
	}
}

export class BridgeError extends Error {
	constructor(message: string) {
		super(message)
		this.name = 'BridgeError'
	}
}

/** 连本机回环桥的传输。 */
export function createHttpService(boot: BootInfo): UiService {
	const call = async (method: string, args: unknown = {}, method2?: 'GET'): Promise<unknown> => {
		const headers: Record<string, string> = { 'content-type': 'application/json' }
		if (boot.token) headers['x-ru-wo-su-shu-token'] = boot.token
		const useGet = method2 === 'GET' || (method2 === undefined && GET_SAFE_METHODS.has(method))
		const url = useGet
			? `${boot.api}/${method}`
			: `${boot.api}/${method}`
		const res = await fetch(url, {
			method: useGet ? 'GET' : 'POST',
			headers,
			body: useGet ? undefined : JSON.stringify(args ?? {}),
		})
		if (!res.ok) throw new BridgeError(`桥返回 HTTP ${res.status}`)
		const payload = (await res.json()) as { ok: boolean; result?: unknown; error?: string }
		if (!payload.ok) throw new BridgeError(payload.error ?? '调用失败')
		return payload.result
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

/** 无参的只读方法：可以用 GET 直接取。 */
export const GET_SAFE_METHODS = new Set([
	'meta',
	'overview',
	'keyring',
	'notices',
	'audit',
	'rofmReports',
	'config',
	'frontDesk',
	'constitution',
	'persona',
	'spaces',
	'publicArea',
	'terms',
	'schedule',
	'returningPreview',
	'restState',
	'hubAdmin',
])
