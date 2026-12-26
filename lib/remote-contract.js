/**
 * 宿主与界面之间的「远端契约」。
 *
 * Typert Remote 通道的两端（宿主的 lib/ui-remote.js 与界面的
 * client/src/remote-service.ts）都只读这张表：方法名、参数名、字段形状
 * 两边一致，就不会因为改了宿主而界面还在调老接口。
 *
 * 这份文件不 import 任何东西，也不依赖任何运行时，宿主（Node）与界面
 * （浏览器打包产物）都能直接引用。
 *
 * 约定：
 *   - 无参方法在表里写 params: null；
 *   - 带参方法一律只有一个参数，名字固定为 REMOTE_PARAM；
 *   - 网关在 SRC 模式下从 JS 签名里读参数名，所以方法签名必须是
 *     async xxx(options) 这种单个普通标识符，不能写默认值、不能解构。
 * @module
 */

/** 贡献包名：Typert 用它标识一份 Remote 贡献。 */
export const REMOTE_PACKAGE = 'dsh-ru-wo-su-shu'

/** Cordis 服务键：宿主把它注册成一个 service，网关按它派发调用。 */
export const REMOTE_SERVICE_KEY = 'ruWoSuShu'

/** 线路命名空间：端点名形如 ruWoSuShu/overview。 */
export const REMOTE_NAMESPACE = 'ruWoSuShu'

/** 带参方法的参数名。 */
export const REMOTE_PARAM = 'options'

/** 字段类型白名单。 */
export const FIELD_TYPES = ['string', 'number', 'boolean', 'string[]']

/**
 * 远端方法表。
 *
 * params 为 null 表示无参方法；否则是「字段名 → 字段规格」的映射，
 * 字段规格是 { type, required }。
 */
export const REMOTE_METHODS = [
	{ name: 'meta', params: null },
	{ name: 'overview', params: null },
	{ name: 'dates', params: { month: { type: 'string', required: false } } },
	{ name: 'read', params: { rel: { type: 'string', required: true }, maxChars: { type: 'number', required: false } } },
	{ name: 'declareOpen', params: { rel: { type: 'string', required: true }, note: { type: 'string', required: false } } },
	{ name: 'keyring', params: null },
	{
		name: 'requestTierChange',
		params: {
			keyword: { type: 'string', required: true },
			tier: { type: 'string', required: true },
			reason: { type: 'string', required: false },
		},
	},
	{ name: 'cancelTierRequest', params: { keyword: { type: 'string', required: true } } },
	{ name: 'promoteCandidate', params: { keyword: { type: 'string', required: true } } },
	{
		name: 'recall',
		params: {
			query: { type: 'string', required: true },
			depth: { type: 'string', required: false },
			limit: { type: 'number', required: false },
			maxChars: { type: 'number', required: false },
		},
	},
	{ name: 'notices', params: { since: { type: 'string', required: false }, limit: { type: 'number', required: false } } },
	{
		name: 'audit',
		params: {
			kinds: { type: 'string[]', required: false },
			since: { type: 'string', required: false },
			limit: { type: 'number', required: false },
		},
	},
	{ name: 'rofmReports', params: { limit: { type: 'number', required: false } } },
	{ name: 'rofmRun', params: { date: { type: 'string', required: false }, dryRun: { type: 'boolean', required: false } } },
	/** rofm 自检（只读）：对账表 / 里 / 索引 / 状态 / 报告 / 阁楼册子；默认再用 dryRun 看有没有待归档的新对话。 */
	{ name: 'rofmSelfCheck', params: { pending: { type: 'boolean', required: false } } },
	/** 运行状态清理：dryRun=true 预览，false 执行（执行受封存守卫） */
	{ name: 'runCleanup', params: { dryRun: { type: 'boolean', required: false } } },
	{ name: 'config', params: null },
	/** 前台桌：当前默认收件桌、待同意征询、换桌簿、可定文案、可选顶层桌。 */
	{ name: 'frontDesk', params: null },
	{ name: 'returningPreview', params: null },
	/** 休息段状态 + 休息时留言（原型，只读）：给浏览器输入框 dock 用。 */
	{ name: 'restState', params: null },
	/** 在休息段留一句话到醒来：只存不唤；不在休息段时拒绝。 */
	{ name: 'leaveRestLetter', params: { text: { type: 'string', required: true }, preview: { type: 'boolean', required: false } } },
	/** 撤回一条还没被领取的休息时留言。 */
	{ name: 'deleteRestLetter', params: { id: { type: 'string', required: true } } },
	/** 设置页中枢管理：槽位 / 已接入器官 / 节律状态 / 最近事件（只读）。 */
	{ name: 'hubAdmin', params: null },
	/** 暂停或恢复某个槽位的事件分发；不卸载器官插件。 */
	{
		name: 'updateHubSlot',
		params: {
			slot: { type: 'string', required: true },
			eventEnabled: { type: 'boolean', required: true },
			reason: { type: 'string', required: false },
		},
	},
	/** 手动推进一次中枢节律对账。 */
	{ name: 'refreshHub', params: null },
	/** 管理员发起换桌征询：只生成待同意申请，指针要等旧主桌同意后才动。 */
	{
		name: 'requestFrontDesk',
		params: {
			sessionId: { type: 'string', required: true },
			reason: { type: 'string', required: false },
			askText: { type: 'string', required: false },
			oldText: { type: 'string', required: false },
			newText: { type: 'string', required: false },
		},
	},
	{ name: 'cancelFrontDeskRequest', params: { reason: { type: 'string', required: false } } },
	/**
	 * 管理员急救改派 / 首次锁定主桌：直接改明确主桌，不需要旧主桌同意。
	 * 必须 confirm=true 且 reason 非空；后端会取消挂起征询、通知双方并记审计。
	 */
	{
		name: 'emergencySetMainDesk',
		params: {
			sessionId: { type: 'string', required: true },
			reason: { type: 'string', required: true },
			confirm: { type: 'boolean', required: true },
		},
	},
	{
		name: 'updateFrontDeskTemplates',
		params: {
			askText: { type: 'string', required: false },
			oldText: { type: 'string', required: false },
			newText: { type: 'string', required: false },
			agentOldText: { type: 'string', required: false },
			agentNewText: { type: 'string', required: false },
			reset: { type: 'boolean', required: false },
		},
	},
	{ name: 'constitution', params: null },
	/** 管理员起草（或替换）0 级宪法草案；新草案要两边重新签署。 */
	{ name: 'saveConstitutionDraft', params: { content: { type: 'string', required: true }, reason: { type: 'string', required: false } } },
	/** 管理员签署（approve 默认 true）或否决（approve=false）当前 0 级宪法草案。 */
	{ name: 'signConstitution', params: { approve: { type: 'boolean', required: false }, reason: { type: 'string', required: false } } },
	{ name: 'persona', params: null },
	{ name: 'memoryRest', params: null },
	/** 运行 → 阁楼（只读）：存了什么、册子记录、按给定阈值还能搬什么进阁楼。 */
	{
		name: 'attic',
		params: {
			memoryDays: { type: 'number', required: false },
			originalDays: { type: 'number', required: false },
		},
	},
	/** 整理阁楼：把够条件的旧记忆段 / 旧原文搬进 阁楼/，并在册子上记一条；省略阈值时走 config.attic。原文只按日期成对搬，不看关键词。 */
	{
		name: 'atticSweep',
		params: {
			memoryDays: { type: 'number', required: false },
			originalDays: { type: 'number', required: false },
		},
	},
	/** 从阁楼搬回：按册子里的一条搬入记录整笔搬回档案楼，删掉这条记录并重建索引；先整笔预检，失败会回滚。 */
	{
		name: 'atticRestore',
		params: {
			entryId: { type: 'string', required: true },
		},
	},
	/** 读阁楼里的一个文件（只允许 阁楼/ 之下）。 */
	{
		name: 'atticRead',
		params: {
			rel: { type: 'string', required: true },
			maxChars: { type: 'number', required: false },
		},
	},
	/** 管理员请求翻开「不想提起」的记忆段（先递小纸条，等主会话同意）。 */
	{ name: 'requestMemoryRestOpen', params: { note: { type: 'string', required: false } } },
	/** 管理员同意主会话读「人对你的印象卡」（15 分钟窗口）。 */
	{ name: 'allowHumanImpressionRead', params: null },
	/** 管理员更新「人对你的印象卡」：重写「管理员对智能体的看法」（只留这一个框）。 */
	{ name: 'updateHumanImpression', params: { view: { type: 'string', required: true } } },
	{ name: 'spaces', params: null },
	{ name: 'spaceList', params: { space: { type: 'string', required: true } } },
	{ name: 'spaceRead', params: { space: { type: 'string', required: true }, rel: { type: 'string', required: true } } },
	/** 公共区域：最多三间房；不写记事簿、不进档案楼；整屋/退房包会带走。 */
	{ name: 'publicArea', params: null },
	{ name: 'createPublicRoom', params: { name: { type: 'string', required: true }, description: { type: 'string', required: false } } },
	{ name: 'updatePublicRoom', params: { room: { type: 'string', required: true }, name: { type: 'string', required: false }, description: { type: 'string', required: false } } },
	{ name: 'putPublicFile', params: { room: { type: 'string', required: true }, name: { type: 'string', required: true }, content: { type: 'string', required: true }, encoding: { type: 'string', required: false } } },
	{ name: 'readPublicFile', params: { room: { type: 'string', required: true }, rel: { type: 'string', required: true } } },
	{ name: 'deletePublicFile', params: { room: { type: 'string', required: true }, rel: { type: 'string', required: true } } },
	{ name: 'requestPublicRoomDelete', params: { room: { type: 'string', required: true }, reason: { type: 'string', required: false } } },
	{ name: 'decidePublicRoomDelete', params: { room: { type: 'string', required: true }, approve: { type: 'boolean', required: false } } },
	{ name: 'cancelPublicRoomDelete', params: { room: { type: 'string', required: true } } },
	{
		name: 'writeSharedDiary',
		params: {
			date: { type: 'string', required: true },
			section: { type: 'string', required: true },
			content: { type: 'string', required: true },
		},
	},
	{
		name: 'importFile',
		params: {
			layer: { type: 'string', required: true },
			date: { type: 'string', required: true },
			fileName: { type: 'string', required: true },
			content: { type: 'string', required: true },
			keywords: { type: 'string[]', required: false },
			/** 一层导入成表层（table，默认）还是里层（inner） */
			target: { type: 'string', required: false },
		},
	},
	{
		name: 'updateCompaction',
		params: {
			enabled: { type: 'boolean', required: false },
			thresholdRatio: { type: 'number', required: false },
			keepRounds: { type: 'number', required: false },
			contextWindow: { type: 'number', required: false },
			fallbackContextWindow: { type: 'number', required: false },
			notice: { type: 'string', required: false },
			archiveBeforeCompact: { type: 'boolean', required: false },
			wake: { type: 'boolean', required: false },
			cooldownMs: { type: 'number', required: false },
			/** 全部恢复成挂载配置 */
			reset: { type: 'boolean', required: false },
		},
	},
	{
		name: 'importPersona',
		params: {
			kind: { type: 'string', required: true },
			fileName: { type: 'string', required: true },
			content: { type: 'string', required: true },
		},
	},
	{
		name: 'revertPersonaImport',
		params: {
			kind: { type: 'string', required: true },
			id: { type: 'string', required: true },
		},
	},
	/**
	 * 称呼按方向拆分：只有「管理员 → 智能体」的 agent 归管理员在界面改（存 运行/terms.json）；
	 * 「智能体 → 管理员」的 admin 归主会话自己写在「我这个人」里，管理员侧只读，这里传了会报错。
	 */
	{ name: 'terms', params: null },
	{
		name: 'updateTerms',
		params: {
			/** 管理员对智能体的称呼（原文里的「智能体 / AI」在管理员侧界面与通知里替换）；空串 = 恢复默认 */
			agent: { type: 'string', required: false },
			/** 恢复默认（只恢复 agent 这一项） */
			reset: { type: 'boolean', required: false },
		},
	},
	/** 作息表（只读；不可见条目要两把钥匙才给正文） */
	{ name: 'schedule', params: null },
	{
		name: 'updateDailyAt',
		params: {
			/** 日终归档时间 HH:mm */
			dailyAt: { type: 'string', required: false },
			/** 恢复成挂载配置里的时间 */
			reset: { type: 'boolean', required: false },
		},
	},
	{
		name: 'updateWeeklyReview',
		params: {
			enabled: { type: 'boolean', required: false },
			/** 0 = 周日，1 = 周一 … 6 = 周六 */
			weekday: { type: 'number', required: false },
			/** 24 小时制 HH:mm */
			time: { type: 'string', required: false },
			/** 恢复成挂载配置 */
			reset: { type: 'boolean', required: false },
		},
	},
	/**
	 * 换根目录（换家）：校验新目录 →（可选）把当前整屋复制过去 → 写根目录选择；
	 * DSH 重启后生效。root 由 cordis.patch.yml 显式指定时拒绝（显式配置优先）。
	 */
	{
		name: 'changeRoot',
		params: {
			root: { type: 'string', required: true },
			migrate: { type: 'boolean', required: false },
		},
	},
	/** 运行模块：这个家的状态、退房申请、最近的搬家包 */
	{ name: 'moving', params: null },
	/** 封存原屋（单独按钮，可随时解除）：封存后插件侧只读 */
	{ name: 'sealHome', params: { note: { type: 'string', required: false } } },
	{ name: 'unsealHome', params: null },
	/**
	 * 整屋快照导出：黑盒为空时直接打包；黑盒有文件时挂起一条申请，等当前主会话
	 * agree_house_move 同意后才打包（needsConsent: true）。
	 */
	{ name: 'exportMove', params: { reason: { type: 'string', required: false } } },
	/** 撤回还没处理的整屋导出申请。 */
	{ name: 'cancelMoveExport', params: { reason: { type: 'string', required: false } } },
	{ name: 'downloadMove', params: null },
	/**
	 * 退房：audit / backups 逐项选择（leave 默认 / take 进包 / destroy 交付后删旧屋那一份）。
	 * 发起方给默认选择，审批方可在同意时覆盖。
	 */
	{ name: 'requestCheckout', params: { reason: { type: 'string', required: false }, audit: { type: 'string', required: false }, backups: { type: 'string', required: false } } },
	{ name: 'approveCheckout', params: { approve: { type: 'boolean', required: false }, reason: { type: 'string', required: false }, audit: { type: 'string', required: false }, backups: { type: 'string', required: false } } },
	{ name: 'cancelCheckout', params: { reason: { type: 'string', required: false } } },
	{ name: 'retryCheckoutPackage', params: { reason: { type: 'string', required: false } } },
	/** 管理员确认行李包已交付：仅在 packaged 且重读校验通过后允许；之后永久封存、销钥匙、按 destroy 清旧屋那份。幂等。 */
	{ name: 'confirmCheckoutDelivered', params: null },
	{ name: 'downloadCheckout', params: null },
	{
		name: 'inspectPackage',
		params: { fileName: { type: 'string', required: false }, base64: { type: 'string', required: true } },
	},
	{
		name: 'checkinPackage',
		params: {
			fileName: { type: 'string', required: false },
			base64: { type: 'string', required: true },
			replace: { type: 'boolean', required: false },
			targetRoot: { type: 'string', required: false },
		},
	},
]

/** 写方法：回环桥用 POST + 令牌，启动自检会检查它们都在方法表里。 */
export const REMOTE_WRITE_METHODS = Object.freeze([
	'declareOpen',
	'requestTierChange',
	'cancelTierRequest',
	'promoteCandidate',
	'rofmRun',
	'runCleanup',
	'writeSharedDiary',
	'importFile',
	'importPersona',
	'revertPersonaImport',
	'updateCompaction',
	'requestFrontDesk',
	'cancelFrontDeskRequest',
	'emergencySetMainDesk',
	'updateFrontDeskTemplates',
	'saveConstitutionDraft',
	'signConstitution',
	'updateHumanImpression',
	'requestMemoryRestOpen',
	'allowHumanImpressionRead',
	'updateTerms',
	'updateDailyAt',
	'updateWeeklyReview',
	'changeRoot',
	'sealHome',
	'unsealHome',
	'exportMove',
	'cancelMoveExport',
	'requestCheckout',
	'approveCheckout',
	'cancelCheckout',
	'retryCheckoutPackage',
	'confirmCheckoutDelivered',
	'checkinPackage',
	'createPublicRoom',
	'updatePublicRoom',
	'putPublicFile',
	'deletePublicFile',
	'requestPublicRoomDelete',
	'decidePublicRoomDelete',
	'cancelPublicRoomDelete',
	'leaveRestLetter',
	'deleteRestLetter',
	'updateHubSlot',
	'refreshHub',
	'atticSweep',
	'atticRestore',
])

/** 方法名 → 方法表项。 */
export const REMOTE_METHOD_BY_NAME = new Map(REMOTE_METHODS.map((method) => [method.name, method]))

/**
 * 校验一份参数对象是否符合某个方法的字段规格。
 *
 * 界面侧在发请求前用；宿主侧还有自己的一套（lib/ui-service.js），两边都过一遍更稳。
 *
 * @param {string} method 方法名。
 * @param {unknown} value 待校验的参数对象。
 * @returns {string | undefined} 出错时的中文说明；合法时返回 undefined。
 */
export function checkRemoteParams(method, value) {
	const spec = REMOTE_METHOD_BY_NAME.get(method)
	if (spec === undefined) return '未知方法 ' + method
	if (spec.params === null) {
		return value === undefined || value === null ? undefined : '方法 ' + method + ' 不接受参数'
	}
	if (value === undefined || value === null) return '方法 ' + method + ' 需要参数'
	if (typeof value !== 'object' || Array.isArray(value)) return '方法 ' + method + ' 的参数必须是对象'
	const record = value
	for (const [field, rule] of Object.entries(spec.params)) {
		const present = Object.hasOwn(record, field) && record[field] !== undefined
		if (!present) {
			if (rule.required) return '方法 ' + method + ' 缺少参数 ' + field
			continue
		}
		const actual = record[field]
		const ok =
			rule.type === 'string'
				? typeof actual === 'string'
				: rule.type === 'number'
					? typeof actual === 'number' && Number.isFinite(actual)
					: rule.type === 'boolean'
						? typeof actual === 'boolean'
						: Array.isArray(actual) && actual.every((item) => typeof item === 'string')
		if (!ok) return '方法 ' + method + ' 的参数 ' + field + ' 类型不对（应为 ' + rule.type + '）'
	}
	return undefined
}
