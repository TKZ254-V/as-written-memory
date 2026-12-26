/**
 * 《如我所书》记忆体系 —— DeepSeek Harness 插件。
 *
 * 兼容 DSH 0.2.1-rc.2 及以上（含 0.3.x）。
 * 刻意不 import 任何 `@deepseek-ai/*` 包：只通过 ctx 上的公共事件与服务工作，
 * 因此不随 DSH 小版本漂移，也不需要 peerDependencies。
 *
 * @module
 */
import { createRofm } from './archive.js'
import { ensureAttic } from './attic.js'
import { createAudit, createState, maintainAudit } from './audit.js'
import { createCompactor } from './compaction.js'
import { normalizeConfig } from './config.js'
import { createDiaryGuard } from './diary-guard.js'
import { createFrontDesk } from './front-desk.js'
import { createGoToDesk } from './go-to-desk.js'
import { createHub, HUB_EVENTS, HUB_SERVICE_KEY, HUB_VERSION, SLOT_IDS } from './hub.js'
import { installHubRemote } from './hub-remote.js'
import { installHooks } from './hooks.js'
import { createConstitutionSync, ensureConstitution, globalAgentsChain } from './constitution.js'
import { createNotifier } from './notify.js'
import { attachOrganCloseToRofm } from './organ-close.js'
import { HUMAN_IMPRESSION_TEMPLATE, PERSONA_KINDS, PERSONA_TEMPLATES } from './persona.js'
import { createPaths } from './paths.js'
import { maybeRemindRelayStart } from './relay-onboarding.js'
import { createScheduler } from './scheduler.js'
import { loadCompactionSettings, loadDailyAt, loadWeeklyReview } from './settings.js'
import { loadTerms, migrateTerms } from './terms.js'
import { createTools } from './tools.js'
import { createToolShelf } from './tool-shelf.js'
import { createUiBridge } from './ui-bridge.js'
import { mountUiRemote, probeHost, refreshHostCompat, REQUIRED_DSH_RANGE } from './host-compat.js'
import { createUiService } from './ui-service.js'
import { ensureDir, readTextIfExists, writeFileAtomic } from './util.js'

export const name = 'ru-wo-su-shu'
export { HUB_EVENTS, HUB_SERVICE_KEY, HUB_VERSION, SLOT_IDS }

/**
 * 两个可选服务：缺失时数据层、界面与调度仍可用，只关闭对应入口（启动时由 probeHost 探测并写日志）。
 * sessionQuery / compaction / tokenMeter / reflect 等用 ctx.get() 按需取。
 */
// 测试修复：Cordis 4.x 的 Inject.resolve 只认「数组」或「服务名→拦截配置」对象，
// 原写法 { required: [], optional: [...] } 会被当成依赖名为 required / optional 的服务，
// 在真实 DSH 里永远 pending。这里改为真实的两个核心服务名：
// Cordis 会等 tools / agents 就绪后再 apply，probeHost 才能探测到它们。
export const inject = ['tools', 'agents']

/**
 * 0 级宪法不再随安装自动播种：原来的 6 条模板已降级为
 * `CONSTITUTION_SUGGESTIONS`（lib/constitution.js），由管理员与主会话共同起草、双方各自点头后生效。
 */
function ensureLayout(paths, audit, logger) {
	for (const dir of [
		paths.constitutionDir,
		paths.constitutionMirrorDir,
		paths.constitutionHistoryDir,
		paths.personaDir,
		paths.treasureDir,
		paths.homeDir,
		paths.blackboxDir,
		paths.publicAreaDir,
		paths.originalsDir,
		paths.segmentsDir,
		paths.sharedDir,
		paths.privateDir,
		paths.keyringDir,
		paths.indexDir,
		paths.backupDir,
		paths.filingDir,
		paths.auditDir,
		paths.runDir,
	]) {
		ensureDir(dir)
	}
	// 阁楼：目录 + 空册子（已有册子不覆盖）。
	ensureAttic(paths)
	// 0 级宪法 = 全局 AGENTS（为主）；档案楼那份是镜像。启动对齐：全局缺了用镜像迁移；
	// 两边都没有时只在 0级宪法/草案.md 留占位（待共同起草），不再自动写模板。
	const placed = ensureConstitution({
		path: paths.constitution,
		mirror: paths.constitutionMirror,
		draft: paths.constitutionDraft,
	})
	if (placed.error) {
		logger.warn(`0 级宪法落位失败：${placed.error}`)
	} else if (placed.action !== 'kept') {
		audit.append({
			kind: 'constitution-placed',
			action: placed.action,
			path: placed.path,
			mirror: placed.mirror,
		})
	}
	for (const kind of PERSONA_KINDS) {
		const file = paths.persona(kind)
		if (readTextIfExists(file) === undefined) {
			writeFileAtomic(file, PERSONA_TEMPLATES[kind])
		}
	}
	// 人对智能体的印象卡（管理员写、主会话只读）：安装时就位，留空模板。
	if (readTextIfExists(paths.humanImpression) === undefined) {
		writeFileAtomic(paths.humanImpression, HUMAN_IMPRESSION_TEMPLATE)
	}
	// 旧版称呼：terms.json 里的 admin 迁进「我这个人」的「称呼」段（只迁一次）。
	try {
		migrateTerms(paths)
	} catch (e) {
		logger.warn(`旧称呼迁移失败：${String(e?.message ?? e)}`)
	}
}

/**
 * @param {any} ctx Cordis 上下文
 * @param {Record<string, unknown>} [rawConfig] 挂载配置
 */
export function apply(ctx, rawConfig) {
	const { config, warnings } = normalizeConfig(rawConfig)
	const logger = {
		info: (m) => ctx.logger?.info?.(`ru-wo-su-shu: ${m}`),
		warn: (m) => ctx.logger?.warn?.(`ru-wo-su-shu: ${m}`),
		error: (m) => ctx.logger?.error?.(`ru-wo-su-shu: ${m}`),
	}
	for (const w of warnings) logger.warn(w)

	const hostCompat = probeHost(ctx)
	for (const warning of hostCompat.warnings) logger.warn(warning)
	const caps = hostCompat.capabilities
	logger.info(
		`宿主兼容探测：DSH ${hostCompat.version}；` +
			`tools=${caps.tools ? '✓' : '✗'} agents=${caps.agents ? '✓' : '✗'} sessionQuery=${caps.sessionQuery ? '✓' : '✗'} ` +
			`reflect=${caps.reflect ? '✓' : '✗'} events=${caps.events ? '✓' : '✗'}（适配范围 ${REQUIRED_DSH_RANGE}）`,
	)

	const paths = createPaths(config.root, { globalAgents: globalAgentsChain() })
	ensureDir(paths.auditDir)
	const audit = createAudit(paths, { timeZone: config.timeZone })
	// DSH 冷启动时 sessionQuery / tokenMeter 等可选服务可能晚于插件 apply 注册。
	// 启动后短窗口内重探并就地补全 hostCompat 快照（界面设置页与 plugin-loaded 审计不再误报 ✗）。
	const compatTimers = []
	let compatTries = 0
	const refreshCompat = () => {
		try {
			refreshHostCompat(ctx, hostCompat, { audit, logger })
		} catch (e) {
			logger.warn(`宿主能力补测失败：${String(e?.message ?? e)}`)
		}
		compatTries += 1
		const ready = ['sessionQuery', 'tokenMeter', 'compaction'].every((key) => hostCompat.capabilities[key])
		if (!ready && compatTries < 20) {
			const timer = setTimeout(refreshCompat, 500)
			if (timer && typeof timer.unref === 'function') timer.unref()
			compatTimers.push(timer)
		}
	}
	{
		const timer = setTimeout(refreshCompat, 150)
		if (timer && typeof timer.unref === 'function') timer.unref()
		compatTimers.push(timer)
	}
	ensureLayout(paths, audit, logger)
	try {
		const maintained = maintainAudit(paths, { timeZone: config.timeZone, audit })
		if (maintained.rotated) logger.info(`审计已轮转：${maintained.rotated.to}`)
		if (maintained.archived.length > 0) logger.info(`审计已归档 ${maintained.archived.length} 个旧分片`)
	} catch (e) {
		logger.warn(`审计维护失败：${String(e?.message ?? e)}`)
	}
	const state = createState(paths)
	// 称呼（术语）：运行时可改，通知与给模型看的工具描述都跟着走
	const getTerms = () => loadTerms(paths)
	const frontDesk = createFrontDesk({ ctx, paths, config, audit, logger, getTerms })
	const notifier = createNotifier({ ctx, paths, config, audit, logger, getTerms })
	frontDesk.setNotifier(notifier)
	// 0.8.0：基座自带中枢（脑 + 脑干），不是独立插件。
	// 先建中枢并挂到宿主，让器官插件在 apply / inject 时就能发现 shengWuZhong。
	const hub = createHub({ paths, config, logger, frontDesk, version: HUB_VERSION })
	let hubMount = { instance: null, dispose: null, mounted: false }
	try {
		hubMount = installHubRemote(ctx, hub)
	} catch (e) {
		logger.warn(`中枢接口挂载失败（基座内部仍可用）：${String(e?.message ?? e)}`)
	}
	if (hubMount.mounted) logger.info(`中枢接口已就绪：${HUB_SERVICE_KEY}，${SLOT_IDS.length} 个器官槽位`)
	else logger.info('中枢接口未挂到宿主（无 reflect.provide 或已被占用）；基座内部仍可用')
	const goToDesk = createGoToDesk({ ctx, paths, config, audit, logger, notifier, frontDesk })
	const guard = createDiaryGuard({ paths, config, audit, logger, notifier })
	const rofm = attachOrganCloseToRofm(createRofm({ ctx, paths, config, audit, logger, state }), hub, logger)
	// 压缩设置可以在界面里改：每次用之前现读覆盖文件，改完立刻生效
	const getCompactionSettings = () => loadCompactionSettings(paths, config).settings
	const compactor = createCompactor({ ctx, paths, config, audit, logger, notifier, rofm, getSettings: getCompactionSettings })
	// 0 级宪法镜像同步：改任一份同步到另一份（全局为主）。
	const constitutionSync = createConstitutionSync({ paths, audit, logger })
	const hooks = caps.events
		? installHooks({
				ctx,
				paths,
				config,
				audit,
				logger,
				guard,
				notifier,
				compactor,
				frontDesk,
				hub,
				syncConstitution: () => constitutionSync.syncNow('tool-write'),
				// 兜底：有工具绕过了两把钥匙改了 0 级宪法 → 就地回滚并通知主会话
				restoreConstitution: (reason) => constitutionSync.restore(reason),
			})
		: { dispose() {} }
	// 日终归档时间可以在界面里改：每次排程现读生效值
	const getDailyAt = () => loadDailyAt(paths, config).value
	const getWeeklyReview = () => loadWeeklyReview(paths, config)
	const scheduler = createScheduler({ config, rofm, notifier, audit, logger, state, paths, getDailyAt, getWeeklyReview, hub })

	// 测试修复：Cordis 4.2 先取 ctx.get，直接读未 inject 的服务属性会抛。
	let toolsService
	try {
		toolsService = ctx.get?.('tools')
	} catch {
		toolsService = undefined
	}
	if (!toolsService) {
		try {
			toolsService = ctx.tools
		} catch {
			toolsService = undefined
		}
	}
	const tools = caps.tools
		? createTools({ paths, config, audit, logger, rofm, guard, notifier, compactor, frontDesk, goToDesk, hub })
		: []
	// 0.3.0：工具单。先注册原有工具（必要时仍可退回全量），再给每张桌按会话收窄工具集。
	let shelf = null
	if (caps.tools && typeof toolsService?.register === 'function') {
		for (const def of tools) toolsService.register(def)
		try {
			shelf = createToolShelf({
				ctx,
				paths,
				toolNames: tools.map((def) => def.name),
				frontDesk,
				guard,
				notifier,
				logger,
				audit,
				isRoot: (agent) => {
					try {
						return Boolean(notifier.isRoot?.(agent))
					} catch {
						return false
					}
				},
			})
			toolsService.register(shelf.tool)
			tools.push(shelf.tool)
			shelf.start()
		} catch (e) {
			shelf = null
			logger.warn(`工具单初始化失败，本次按全量工具运行：${String(e?.message ?? e)}`)
		}
	} else if (caps.tools) {
		logger.warn('宿主 tools 服务没有 register()：跳过智能体工具注册')
	}

	// 界面宿主服务：界面取数的唯一接口；与界面无关，任何前端都能复用。
	const uiService = createUiService({
		paths,
		config,
		audit,
		logger,
		rofm,
		guard,
		notifier,
		frontDesk,
		hub,
		state,
		hostCompat,
		// 界面改了日终时间：立刻重排，不等下次重启
		refreshScheduler: () => scheduler.refresh(),
		// 0.3.0：退房确认交付后的「销钥匙」——关桥/作废桥令牌、停调度器、清待投通知。
		// closeUiBridge 闭包引用下面才创建的 const uiBridge；只在确认交付时调用，那时已初始化。
		retireHooks: {
			closeUiBridge: () => uiBridge.retire(),
			stopScheduler: () => scheduler.dispose(),
			stopPendingNotices: () => {
				writeFileAtomic(paths.pending, '')
				return true
			},
		},
	})
	const uiBridge = createUiBridge({ service: uiService, paths, config, audit, logger })
	// 同一个宿主服务挂两个面：回环桥（进程内直连）与 Typert Remote（DSH Web 内嵌）。
	// 挂 Remote 前先做契约自检；失败只禁用 Remote，不影响回环桥与独立预览。
	const remoteMount = mountUiRemote(ctx, uiService, logger)

	guard.start()
	constitutionSync.start()
	scheduler.start()
	// 0.2.1：装好后给主桌一次性的「可以开始醒睡接力」提醒；已启用 / 已提醒过都不再发。
	{
		const timer = setTimeout(() => {
			try {
				maybeRemindRelayStart({ paths, notifier, logger })
			} catch (e) {
				logger.warn(`醒睡接力开始提醒失败：${String(e?.message ?? e)}`)
			}
		}, 1200)
		if (timer && typeof timer.unref === 'function') timer.unref()
		compatTimers.push(timer)
	}
	// 启动后短窗口内清一次失效指针（旧主桌会话已删除）并补投上次关机时没送出的换桌通知。
	{
		const timer = setTimeout(() => {
			void Promise.resolve()
				.then(() => frontDesk.view({ historyLimit: 1, candidateLimit: 1 }))
				.then(() => frontDesk.flushOutbox())
				.catch((e) => logger.warn?.(`前台桌启动核对失败：${String(e?.message ?? e)}`))
		}, 300)
		if (timer && typeof timer.unref === 'function') timer.unref()
		compatTimers.push(timer)
	}
	if (config.ui.enabled) {
		// start() 自己会把监听失败收成 { error }；这里再兜一层 catch，任何意外拒绝都不该带崩宿主进程。
		void uiBridge
			.start()
			.then((started) => {
				if (started?.error) logger.warn(started.error)
			})
			.catch((e) => logger.warn(`界面桥启动失败：${String(e?.message ?? e)}`))
	}

	const teardown = () => {
		for (const timer of compatTimers) clearTimeout(timer)
		shelf?.dispose?.()
		scheduler.dispose()
		goToDesk.dispose()
		constitutionSync.dispose()
		guard.dispose()
		hooks.dispose()
		uiBridge.dispose()
		hub.dispose()
		void hubMount.dispose?.()
		void remoteMount.dispose?.()
	}
	if (typeof ctx.effect === 'function') {
		ctx.effect(() => teardown, 'ru-wo-su-shu: teardown')
	}

	audit.append({
		kind: 'plugin-loaded',
		root: config.root,
		timeZone: config.timeZone,
		dailyAt: getDailyAt(),
		host: { version: hostCompat.version, capabilities: hostCompat.capabilities },
		hub: {
			service: HUB_SERVICE_KEY,
			version: HUB_VERSION,
			mounted: hubMount.mounted,
			slots: SLOT_IDS.length,
			modules: hub.slots().filter((item) => item.filled).map((item) => item.module?.id).filter(Boolean),
		},
	})
	if (uiBridge.running) logger.info('界面已就绪：' + uiBridge.url)
	logger.info(
		`已加载（root=${config.root}，tz=${config.timeZone}，rofm 每日 ${getDailyAt()}，` +
			`tools=${tools.length}，remote=${remoteMount.mounted ? 'on' : 'off'}，hub=${hubMount.mounted ? 'on' : 'off'}）`,
	)
}

// 同时提供默认导出：两个版本的 Loader 都按 `exports.default ?? exports` 取插件，
// 有 default 时不会受模块命名空间形态变化影响。
export default { name, apply, inject }
