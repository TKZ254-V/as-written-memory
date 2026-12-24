/**
 * lib/remote-contract.js 的类型面：宿主与界面共用的远端契约。
 * @module
 */

/** 贡献包名。 */
export declare const REMOTE_PACKAGE: string
/** Cordis 服务键。 */
export declare const REMOTE_SERVICE_KEY: string
/** 线路命名空间。 */
export declare const REMOTE_NAMESPACE: string
/** 带参方法的参数名。 */
export declare const REMOTE_PARAM: string
/** 字段类型白名单。 */
export declare const FIELD_TYPES: string[]

/** 字段规格。 */
export interface RemoteFieldSpec {
	type: 'string' | 'number' | 'boolean' | 'string[]'
	required: boolean
}

/** 方法表项。 */
export interface RemoteMethodSpec {
	name: string
	params: Record<string, RemoteFieldSpec> | null
}

/** 远端方法表。 */
export declare const REMOTE_METHODS: RemoteMethodSpec[]
/** 方法名 → 方法表项。 */
export declare const REMOTE_METHOD_BY_NAME: Map<string, RemoteMethodSpec>

/**
 * 校验一份参数对象是否符合某个方法的字段规格。
 * @param method 方法名。
 * @param value 待校验的参数对象。
 * @returns 出错时的中文说明；合法时返回 undefined。
 */
export declare function checkRemoteParams(method: string, value: unknown): string | undefined
