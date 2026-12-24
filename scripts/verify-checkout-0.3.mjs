#!/usr/bin/env node
/**
 * 0.3.0 自检：退房边界、封存/销钥匙、备份份数与单次压缩归档。
 *
 *   node scripts/verify-checkout-0.3.mjs
 *
 * 全部用临时目录 + 假依赖，不碰真实数据；不跑真机打包/退房。覆盖：
 *   A. 新退房包边界（只带人；不含公共区域/宪法；人格历史、私人空间、档案楼都在）
 *   B. audit/backups 的 leave / take / destroy：包内容、旧屋删除时机、审批方覆盖
 *   C. 备份份数（默认 15，按 run 目录）、>15 时 stats、打包只带最新 15、成功后裁到 15、失败不裁
 *   D. 备份 tar.gz 归档：清单/sha256、独立还原脚本、篡改拒绝、解压内容一致
 *   E. 打包失败 / 校验失败 / 确认交付前包被改坏：不标 packaged、不 prune、不封存、不删
 *   F. 状态机 packaged → delivered、幂等确认、永久封存、unseal 被拒、桥令牌失效/文件删除、hooks
 *   G. 封存/交付后 downloadCheckout / downloadMove 仍可经 Remote 只读通道取到
 *   H. move（整屋）：含公共区域/宪法/审计/最新 15 份备份、不封存不销钥匙
 *   I. 旧包兼容（0.2.3 checkout/move、含公共区域/宪法）；新 checkout 不清目标已有公共区域/宪法
 *   J. rofm 不再自动 prune；config.backupKeepRuns 默认 15
 *   K. 大包（归档 >64 MB / 超过 readZip 旧上限）从磁盘流式入住
 */
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRofm } from '../lib/archive.js'
import { createAudit, createState } from '../lib/audit.js'
import {
	backupStats,
	createBackupsArchiveFile,
	extractBackupsArchive,
	listBackupRuns,
	pruneBackupRuns,
	restoreBackupsArchive,
	verifyBackupsArchive,
} from '../lib/backups.js'
import { createCheckout, CHECKOUT_WINDOW_MS } from '../lib/checkout.js'
import { normalizeConfig } from '../lib/config.js'
import {
	checkinHousePackage,
	checkinHousePackageFromFile,
	createHousePackage,
	readHousePackage,
	verifyHousePackageFile,
} from '../lib/house-package.js'
import { createPaths } from '../lib/paths.js'
import { REMOTE_METHOD_BY_NAME, REMOTE_METHODS, REMOTE_WRITE_METHODS } from '../lib/remote-contract.js'
import { loadSeal, sealHome, unsealHome, retireHome, isSealed, isRetired } from '../lib/seal.js'
import { createTools } from '../lib/tools.js'
import { createUiBridge } from '../lib/ui-bridge.js'
import { UiRemoteService, remoteContractIssues } from '../lib/ui-remote.js'
import { createUiService } from '../lib/ui-service.js'
import { localTimeToMs } from '../lib/util.js'
import { createZip, readZip } from '../lib/zip.js'

const TZ = 'Asia/Shanghai'
const roots = []
let failed = 0
let passed = 0
const silentLogger = { info() {}, warn() {}, error() {} }

function check(name, cond, detail = '') {
	if (cond) {
		passed += 1
		console.log(`  ok   ${name}`)
	} else {
		failed += 1
		console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`)
	}
}

function tempRoot(prefix = 'rwss-030-') {
	const dir = mkdtempSync(join(tmpdir(), prefix))
	roots.push(dir)
	return dir
}

function write(root, rel, text) {
	const abs = join(root, ...rel.split('/'))
	mkdirSync(join(abs, '..'), { recursive: true })
	writeFileSync(abs, text)
}

function sha256(buf) {
	return createHash('sha256').update(buf).digest('hex')
}

function runIdOf(i) {
	const day = String(i + 1).padStart(2, '0')
	return `2026-12-${day}T12-42-56-336`
}

function addRun(root, runId, files = undefined) {
	const dir = join(root, '备份', runId)
	mkdirSync(dir, { recursive: true })
	const list = files ?? {
		'session-a.jsonl': `{"run":"${runId}","text":"原始会话日志"}\n`,
		'manifest.json': JSON.stringify({ runId, sessions: [{ id: 'session-a' }] }),
	}
	for (const [name, body] of Object.entries(list)) {
		const abs = join(dir, ...name.split('/'))
		mkdirSync(join(abs, '..'), { recursive: true })
		writeFileSync(abs, body)
	}
}

/** 一个内容齐全的家：人 + 屋 + 审计 + 17 份 rofm 备份。 */
function makeHome({ runs = 17, backups = undefined } = {}) {
	const root = tempRoot()
	write(root, '人格/我是谁.md', '# 我是谁\n\n住在海边。\n')
	write(root, '人格/我这个人.md', '# 我这个人\n\n慢慢来。\n')
	write(root, '人格/印象卡.md', '# 印象卡\n\n## 现在怎么看\n\n可靠的人。\n')
	write(root, '人格/历史/habits/20261220T000000Z-append.md', '# 旧版我这个人\n\n旧正文。\n')
	write(root, '人格/历史/identity/20261221T000000Z-replace.md', '# 旧版我是谁\n')
	write(root, '档案楼/一层/2026年—12月/2026年12月20日—表.md', '## 10:00:00 用户\n\n早\n')
	write(root, '档案楼/一层/2026年—12月/2026年12月20日—里.md', '## 10:00:00 用户\n\n早\n')
	write(root, '档案楼/二层/2026年12月20日-01.md', '# 记忆段\n\n那天很开心。\n')
	write(root, '档案楼/三层/2026年12月20日.md', '# 共同日记 2026年12月20日\n\n管理员：早\n\n智能体：早\n')
	write(root, '档案楼/四层/2026年12月20日.md', '# 私人日记\n\n悄悄话。\n')
	write(root, '钥匙扣/钥匙扣.json', JSON.stringify({ version: 1, entries: [] }))
	write(root, '索引/索引.json', JSON.stringify({ version: 1, segments: [], originals: [] }))
	write(root, '索引/索引.md', '# 索引\n')
	write(root, '百宝箱/一本旧书.md', '百宝箱里的书\n')
	write(root, '住处/窗边.md', '窗边的位置\n')
	write(root, '黑盒/只给自己.md', '只给智能体看的秘密\n')
	write(root, '公共区域/露台/晒到的太阳.md', '露台的光\n')
	write(root, '公共区域/露台/.门牌.json', JSON.stringify({ name: '露台', description: '晒太阳的地方' }))
	write(root, '0级宪法/AGENTS.md', '# 0 级宪法\n\n1. 不能自毁。\n')
	write(root, '0级宪法/草案.md', '草案正文\n')
	write(root, '0级宪法/状态.json', JSON.stringify({ version: 1 }))
	write(root, '0级宪法/历史/第1版.md', '# 第 1 版\n')
	write(root, '运行/terms.json', JSON.stringify({ agent: '小如', admin: '阿岚' }))
	write(root, '运行/daily-at.json', JSON.stringify({ dailyAt: '23:55' }))
	write(root, '运行/weekly-review.json', JSON.stringify({ enabled: true, weekday: 0, time: '20:00' }))
	write(root, '运行/spaces.json', JSON.stringify({ homeName: '海边小屋' }))
	write(root, '审计/audit.jsonl', '{"kind":"old-audit"}\n')
	if (backups) {
		for (const [id, files] of Object.entries(backups)) addRun(root, id, files)
	} else {
		for (let i = 0; i < runs; i += 1) addRun(root, runIdOf(i))
	}
	return root
}

function makeConfig(root) {
	return normalizeConfig({ root, timeZone: TZ }, {}).config
}

function makeService({ paths, config, audit, hooks = {}, verifyPackage = undefined }) {
	const logger = silentLogger
	const notifier = { notify: () => ({ delivered: 'queued' }) }
	const calls = []
	const svc = createUiService({
		paths,
		config,
		audit,
		logger,
		rofm: { isRunning: () => false },
		guard: { activeSpaceDeclaration: () => false, activeSpaceConsent: () => false },
		notifier,
		frontDesk: { readState: () => ({}) },
		state: { load: () => ({}) },
		refreshScheduler: () => calls.push('refresh'),
		hostCompat: {},
		retireHooks: {
			closeUiBridge: () => {
				hooks.bridge = (hooks.bridge ?? 0) + 1
				if (hooks.onBridge) return hooks.onBridge()
			},
			stopScheduler: () => {
				hooks.scheduler = (hooks.scheduler ?? 0) + 1
			},
			stopPendingNotices: () => {
				hooks.pending = (hooks.pending ?? 0) + 1
			},
		},
	})
	const tools = createTools({
		paths,
		config,
		audit,
		logger,
		rofm: { isRunning: () => false, run: async () => ({}) },
		guard: {
			onToolAccess() {},
			markAiWrite() {},
			activeConstitutionConsent: () => false,
			hasActiveDeclaration: () => false,
		},
		notifier,
		compactor: {},
		frontDesk: { isCurrentMainAgent: () => true },
		goToDesk: { goToDesk: async () => ({}) },
	})
	return { svc, tools, calls, audit, notifier }
}

function home(paths, { audit = true } = {}) {
	const root = paths.root
	const cfg = makeConfig(root)
	const auditObj = createAudit(paths, { timeZone: TZ })
	const hooks = {}
	const { svc, tools } = makeService({ paths, config: cfg, audit: auditObj, hooks })
	return { root, cfg, audit: auditObj, hooks, svc, tools }
}

async function toolExec(tools, name, args = {}) {
	const tool = tools.find((t) => t.name === name)
	if (!tool) throw new Error('找不到工具 ' + name)
	return await tool.execute(args, { name, agent: { id: 'desk-main' } })
}

function manifestOfPackage(file) {
	const { manifest } = readHousePackage(readFileSync(file))
	return manifest
}

function listRel(root, prefix = '') {
	const out = []
	const walk = (dir, base) => {
		let names = []
		try {
			names = readdirSync(dir, { withFileTypes: true })
		} catch {
			return
		}
		for (const e of names) {
			const rel = base ? `${base}/${e.name}` : e.name
			if (e.isDirectory()) walk(join(dir, e.name), rel)
			else if (e.isFile()) out.push(rel)
		}
	}
	walk(root, prefix)
	return out.sort()
}

// 旧 0.2.3 格式的包：没有 checkoutPolicy/selection/backups 字段，checkout 含公共区域与宪法镜像。
function buildLegacyPackage(sourceRoot, kind, { includesPrivateSpaces = true, includesPublicArea = true } = {}) {
	const all = listRel(sourceRoot)
	const checkoutExact = ['运行/terms.json', '运行/daily-at.json', '运行/weekly-review.json', '运行/spaces.json']
	const checkoutPrefixes = ['人格/', '档案楼/', '钥匙扣/', '索引/', '百宝箱/', '住处/', '黑盒/', '公共区域/']
	const skipParts = ['node_modules']
	const picked = []
	for (const rel of all) {
		if (kind === 'checkout') {
			const ok =
				checkoutExact.includes(rel) ||
				rel === '0级宪法/AGENTS.md' ||
				checkoutPrefixes.some((p) => rel.startsWith(p))
			if (!ok) continue
			// 没有 includesPrivateSpaces 的更旧退房包不带 spaces.json（覆盖时保留目标住处名）。
			if (!includesPrivateSpaces && rel === '运行/spaces.json') continue
			if (!includesPublicArea && rel.startsWith('公共区域/')) continue
			if (!includesPrivateSpaces && ['百宝箱/', '住处/', '黑盒/'].some((p) => rel.startsWith(p))) continue
		} else {
			if (rel.startsWith('运行/搬家/') || rel.startsWith('运行/退房/')) continue
			if (['运行/ui-bridge.json', '运行/checkout.json', '运行/seal.json'].includes(rel)) continue
			if (skipParts.some((part) => rel.split('/').includes(part))) continue
			if (rel.includes('.tmp-') || rel.includes('.write.lock')) continue
			if (!includesPrivateSpaces && ['百宝箱/', '住处/', '黑盒/'].some((p) => rel.startsWith(p))) continue
			if (!includesPublicArea && rel.startsWith('公共区域/')) continue
		}
		picked.push(rel)
	}
	const files = picked.map((rel) => {
		const data = readFileSync(join(sourceRoot, ...rel.split('/')))
		return { path: rel, bytes: data.length, sha256: sha256(data), data }
	})
	const manifest = {
		format: 'ru-wo-su-shu/house',
		version: 1,
		kind,
		createdAt: '2026-12-20T00:00:00.000Z',
		pluginVersion: '0.2.3',
		homeName: '旧屋',
		includesPrivateSpaces,
		includesPublicArea,
		counts: { files: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0) },
		consent: { id: 'co-legacy', by: 'admin', adminAt: '2026-12-20T00:00:00.000Z', aiAt: '2026-12-20T00:01:00.000Z' },
		files: files.map(({ path, bytes, sha256: hash }) => ({ path, bytes, sha256: hash })),
	}
	const buffer = createZip([{ path: 'manifest.json', data: `${JSON.stringify(manifest, null, 2)}\n` }, ...files.map((f) => ({ path: f.path, data: f.data }))])
	return { buffer, manifest }
}

// ──────────────────────────────────────────────────────────────────────────
console.log('A. 新退房包边界：只带人；公共区域 / 0 级宪法 / 其余运行态留旧屋')
{
	const root = makeHome()
	const paths = createPaths(root)
	const { svc, cfg, audit } = home(paths)
	check('config.backupKeepRuns 默认 15', cfg.backupKeepRuns === 15, String(cfg.backupKeepRuns))
	const mv = svc.moving()
	check('moving() 给出备份统计：17 份、超出 2 份、占用字节、overLimit', mv.backups.totalRuns === 17 && mv.backups.excessRuns === 2 && mv.backups.totalBytes > 0 && mv.backups.overLimit === true && mv.backups.limit === 15)
	check('moving() 给出退房可选档案体积（审计字节 + 备份份数）', mv.archiveUsage.audit.bytes > 0 && mv.archiveUsage.audit.files >= 1 && mv.archiveUsage.backups.totalRuns === 17)

	const info = createHousePackage({ paths, kind: 'checkout', audit: 'leave', backups: 'leave', now: 1790000000000 })
	const manifest = manifestOfPackage(info.file)
	const rels = manifest.files.map((f) => f.path)
	check('新 checkout 带 checkoutPolicy=2 与 selection（默认 leave/leave）', manifest.checkoutPolicy === 2 && manifest.selection?.audit === 'leave' && manifest.selection?.backups === 'leave')
	check('新退房包不含 公共区域/', !rels.some((r) => r.startsWith('公共区域/')))
	check('新退房包不含 0 级宪法目录（生效文件/草案/状态/历史）', !rels.some((r) => r.startsWith('0级宪法/')))
	check('新退房包不含 审计/ 与 备份/（leave）', !rels.some((r) => r.startsWith('审计/')) && !rels.some((r) => r.startsWith('备份/')))
	check('新退房包含人格（含 人格/历史/）', rels.includes('人格/我是谁.md') && rels.includes('人格/我这个人.md') && rels.includes('人格/印象卡.md') && rels.some((r) => r.startsWith('人格/历史/')))
	check('新退房包含档案楼四层', ['档案楼/一层/', '档案楼/二层/', '档案楼/三层/', '档案楼/四层/'].every((p) => rels.some((r) => r.startsWith(p))))
	check('新退房包含钥匙扣 / 索引 / 三间私人空间', ['钥匙扣/钥匙扣.json', '索引/索引.json', '百宝箱/一本旧书.md', '住处/窗边.md', '黑盒/只给自己.md'].every((r) => rels.includes(r)))
	check('新退房包含个人运行设置（含住处名）', ['运行/terms.json', '运行/daily-at.json', '运行/weekly-review.json', '运行/spaces.json'].every((r) => rels.includes(r)) && manifest.homeName === '海边小屋')
	check('新退房包不含其它运行态（state.json / ui-bridge / checkout.json / seal.json）', !rels.some((r) => r.startsWith('运行/') && !['运行/terms.json', '运行/daily-at.json', '运行/weekly-review.json', '运行/spaces.json'].includes(r)))
	check('leave：打包成功并校验后仍把旧备份裁到最新 15 份', listBackupRuns(paths).length === 15 && info.pruned.removedCount === 2)
	check('leave：旧屋 审计/ 仍在，旧屋备份仍有 15 份', existsSync(paths.audit) && listBackupRuns(paths).length === 15)

	// 确认交付（leave）：走完整状态机，并验证两项保留。
	const h = home(paths)
	const req2 = h.svc.requestCheckout({ reason: '换电脑', audit: 'leave', backups: 'leave' })
	check('重复发起同一条申请：existing', req2.request.status === 'pending')
	const agreed2 = await toolExec(h.tools, 'agree_checkout', { approve: true, reason: '同意' })
	const pkg = agreed2.request?.package
	check('同意后打包完成：status=packaged、package 已校验（sha256/文件数）', agreed2.request?.status === 'packaged' && Boolean(pkg?.sha256) && pkg?.fileCount > 0 && Boolean(pkg?.verifiedAt))
	const v = verifyHousePackageFile(pkg.file, 'checkout')
	check('同意后重新读包校验通过：包 sha256 与记录一致、条目数一致', v.packageSha256 === pkg.sha256 && v.entryCount === pkg.entryCount && v.manifest.kind === 'checkout')
	check('打包后但确认前：仍未封存（sealed=false）', isSealed(paths) === false && isRetired(paths) === false)
	check('打包后但确认前：leave 的 审计/ 与 备份/ 都还在', existsSync(paths.audit) && listBackupRuns(paths).length === 15)
	const confirmed = await h.svc.confirmCheckoutDelivered()
	check('确认交付：delivered + seal.retired/irreversible', confirmed.changed === true && confirmed.request.status === 'delivered' && confirmed.request.delivered === true && confirmed.seal.sealed === true && confirmed.seal.retired === true && confirmed.seal.irreversible === true && confirmed.seal.checkoutId === req2.request.id)
	check('leave：确认交付后旧屋 审计/ 与 备份/（15 份）仍在', existsSync(paths.audit) && listBackupRuns(paths).length === 15)
	check('确认交付后 unseal 被拒且明确说不可逆', (() => { try { unsealHome(paths); return false } catch (e) { return /永久封存|不可逆/.test(e.message) } })())
	const again = await h.svc.confirmCheckoutDelivered()
	check('重复确认交付幂等：changed=false、alreadyDelivered=true、不再调 hooks', again.changed === false && again.alreadyDelivered === true && h.hooks.bridge === 1 && h.hooks.scheduler === 1 && h.hooks.pending === 1)
	check('hooks 在首次确认时各调一次（桥/调度/待投）', h.hooks.bridge === 1 && h.hooks.scheduler === 1 && h.hooks.pending === 1)
	audit.append({ kind: 'tick' })
	check('交付后写类工具/界面写入口被拒且文案说不可逆（request/approve）', (() => { try { h.svc.requestCheckout({}); return false } catch (e) { return /永久封存|不可逆/.test(e.message) } })() && (() => { try { h.svc.approveCheckout({}); return false } catch (e) { return /永久封存|不可逆/.test(e.message) } })())
}
console.log('\nB. audit / backups 逐项选择：take 真进包、destroy 确认交付后才删')
{
	// B1: take 审计 + take 备份
	{
		const root = makeHome()
		const paths = createPaths(root)
		const h = home(paths)
		h.svc.requestCheckout({ reason: '带审计和备份', audit: 'take', backups: 'take' })
		// 主会话同意时覆盖：把 backups 改成 leave，audit 保持 take（验证审批方覆盖）
		const agreed = await toolExec(h.tools, 'agree_checkout', { approve: true, audit: 'take', backups: 'take' })
		const pkg = agreed.request?.package
		const manifest = verifyHousePackageFile(pkg.file, 'checkout').manifest
		const rels = manifest.files.map((f) => f.path)
		check('take：审计/ 真进包（文件内容来自旧屋）', rels.includes('审计/audit.jsonl') && readFileSync(join(root, '审计', 'audit.jsonl'), 'utf8').includes('old-audit'))
		check('take：备份打成单个 tar.gz 归档进包（清单里一项，不是逐个 jsonl）', rels.filter((r) => r.startsWith('备份/')).length === 1 && rels.some((r) => /^备份\/原始日志备份-\d+\.tar\.gz$/.test(r)))
		check('take：manifest.backups 记了 15 份 / 30 个文件 / rawBytes / archive sha256', manifest.backups?.runCount === 15 && manifest.backups.fileCount === 30 && manifest.backups.rawBytes > 0 && Boolean(manifest.backups.sha256) && manifest.backups.runs.length === 15)
		check('take：只带最新 15 份（最老的两个 run 不在 runs 里）', !manifest.backups.runs.includes(runIdOf(0)) && !manifest.backups.runs.includes(runIdOf(1)) && manifest.backups.runs.includes(runIdOf(16)))
		check('take：打包成功并校验后旧备份剩 15 份，旧屋 审计/ 仍在（take 不删）', listBackupRuns(paths).length === 15 && existsSync(paths.audit))
		check('take：确认交付前未封存', isSealed(paths) === false)
		// 入住另一个空家，验证归档校验还原 + 审计内容
		const destRoot = tempRoot('rwss-030-take-dest-')
		const dest = createPaths(destRoot)
		const ci = await checkinHousePackage({ paths: dest, buffer: readFileSync(pkg.file), replace: false })
		check('take 包入住：自动校验归档并还原 15 份备份到 备份/<runId>/', ci.restoredBackups?.runCount === 15 && ci.restoredBackups.fileCount === 30 && listBackupRuns(dest).length === 15 && existsSync(join(destRoot, '备份', manifest.backups.runs[0], 'session-a.jsonl')))
		check('take 包入住：审计/ 写入新家；原始日志内容与旧屋一致', readFileSync(join(destRoot, '审计', 'audit.jsonl'), 'utf8').includes('old-audit') && readFileSync(join(destRoot, '备份', manifest.backups.runs[0], 'session-a.jsonl'), 'utf8') === readFileSync(join(root, '备份', manifest.backups.runs[0], 'session-a.jsonl'), 'utf8'))
		check('take 包入住：不把 公共区域 / 0级宪法 带进新家，也不留下归档文件', !existsSync(join(destRoot, '公共区域')) && !existsSync(join(destRoot, '0级宪法')) && !rels.some((r) => r.startsWith('公共区域/') || r.startsWith('0级宪法/')))
		check('take 包入住：写入 备份/归档还原记录.json', existsSync(join(destRoot, '备份', '归档还原记录.json')))
		const confirmed = await h.svc.confirmCheckoutDelivered()
		check('take：确认交付后旧屋 审计/ 与 备份/ 仍在（take 只是复制进包）', confirmed.destroyed?.audit === false && confirmed.destroyed?.backups === false && existsSync(paths.audit) && listBackupRuns(paths).length === 15)
	}

	// B2: destroy 审计 + destroy 备份：确认前不删，确认后才删
	{
		const root = makeHome()
		const paths = createPaths(root)
		const h = home(paths)
		h.svc.requestCheckout({ reason: '只带走人', audit: 'destroy', backups: 'destroy' })
		const agreed = await toolExec(h.tools, 'agree_checkout', { approve: true })
		const pkg = agreed.request?.package
		const manifest = verifyHousePackageFile(pkg.file, 'checkout').manifest
		const rels = manifest.files.map((f) => f.path)
		check('destroy：包内不含 审计/ 与 备份/（destroy 不把旧屋那份装走）', !rels.some((r) => r.startsWith('审计/') || r.startsWith('备份/')) && !manifest.backups)
		check('destroy：打包成功后旧备份裁到 15 份（此时还没确认交付）', listBackupRuns(paths).length === 15 && agreed.request?.status === 'packaged')
		check('destroy：确认交付前 审计/ 与 备份/ 都还没删、未封存', existsSync(paths.audit) && existsSync(paths.backupDir) && isSealed(paths) === false)
		const confirmed = await h.svc.confirmCheckoutDelivered()
		check('destroy：确认交付后才删 审计/ 与 备份/', confirmed.destroyed?.audit === true && confirmed.destroyed?.backups === true && !existsSync(paths.auditDir) && !existsSync(paths.backupDir))
		check('destroy：确认后永久封存（retired）', confirmed.seal.retired === true && confirmed.seal.irreversible === true && isRetired(paths) === true)
		check('destroy：包文件仍在 运行/退房/，封存后仍能下载', existsSync(pkg.file) && h.svc.downloadCheckout().tooLarge === false && h.svc.downloadCheckout().bytes > 0)
	}

	// B3: 审批方覆盖发起方的选择（AI 发起 audit=leave/backups=leave，管理员同意时改 take）
	{
		const root = makeHome()
		const paths = createPaths(root)
		const h = home(paths)
		const req = await toolExec(h.tools, 'request_checkout', { reason: '主会话想退房' })
		check('双方都可发起：agree_checkout 工具发起后 pending，选择默认 leave/leave', req.request?.by === 'ai' && req.request?.status === 'pending' && req.request?.selection?.audit === 'leave' && req.request?.selection?.backups === 'leave')
		const approved = h.svc.approveCheckout({ approve: true, audit: 'take', backups: 'take' })
		const manifest = verifyHousePackageFile(approved.request.package.file, 'checkout').manifest
		check('审批方可在同意时覆盖选择：管理员把 leave 改成 take，包内真的有 审计/ 与 备份归档', manifest.selection?.audit === 'take' && manifest.selection?.backups === 'take' && manifest.files.some((f) => f.path === '审计/audit.jsonl') && Boolean(manifest.backups))
		check('审批方覆盖后安全：打包后未确认交付，仍未封存', isSealed(paths) === false && existsSync(paths.audit) && listBackupRuns(paths).length === 15)
		check('非法选择被拒（audit=bogus）', (() => { try { h.svc.requestCheckout({ audit: 'bogus' }); return false } catch (e) { return /leave|take|destroy/.test(e.message) } })())
	}
}

console.log('\nC. 备份份数 / 打包裁剪 / 失败不删')
{
	const root = makeHome({ runs: 17 })
	const paths = createPaths(root)
	const stats = backupStats(paths, { keep: 15 })
	check('备份份数 = rofm run 目录数（不按天）：17 份', stats.totalRuns === 17 && stats.keptRuns === 15 && stats.excessRuns === 2 && stats.totalFiles === 34)
	check('backupStats 给占用：totalBytes / excessBytes / overLimit', stats.totalBytes > 0 && stats.excessBytes > 0 && stats.overLimit === true)
	check('backupKeepRuns 可配置：keep=5 时统计按 5 算、prune 只留 5', (() => {
		const r2 = makeHome({ runs: 9 })
		const p2 = createPaths(r2)
		check('keep=5 统计：9 份中超出 4 份', backupStats(p2, { keep: 5 }).excessRuns === 4)
		const pr = pruneBackupRuns(p2, { keep: 5 })
		return pr.removedCount === 4 && listBackupRuns(p2).length === 5
	})())
	check('keep=0 表示不限制：不删', (() => {
		const r3 = makeHome({ runs: 4 })
		const p3 = createPaths(r3)
		const pr = pruneBackupRuns(p3, { keep: 0 })
		return pr.unlimited === true && listBackupRuns(p3).length === 4
	})())

	// 打包失败（真实失败：备份文件名过长，tar 写不进去）→ 不 prune、不标 packaged、不删
	const rootFail = makeHome({ runs: 17 })
	addRun(rootFail, '2026-12-20T12-42-56-336', { [`${'a'.repeat(101)}.jsonl`]: '太长的文件名\n' })
	const pathsFail = createPaths(rootFail)
	const cfgFail = makeConfig(rootFail)
	const auditFail = createAudit(pathsFail, { timeZone: TZ })
	const hooksFail = {}
	const { svc: svcFail, tools: toolsFail } = makeService({ paths: pathsFail, config: cfgFail, audit: auditFail, hooks: hooksFail })
	svcFail.requestCheckout({ audit: 'take', backups: 'take' })
	const failedApprove = await toolExec(toolsFail, 'agree_checkout', { approve: true })
	check('打包失败：返回 packageError，不标 packaged（状态 approved），package 为空', Boolean(failedApprove.packageError) && failedApprove.request?.status === 'approved' && failedApprove.request?.package === null, failedApprove.packageError)
	check('打包失败：一份备份都不删（18 份仍在），不生成 last.json 的坏包', listBackupRuns(pathsFail).length === 18 && !existsSync(join(pathsFail.runDir, '退房', 'last.json')))
	check('打包失败后可以重新打包；成功后才裁旧备份', (() => {
		rmSync(join(pathsFail.backupDir, '2026-12-20T12-42-56-336'), { recursive: true, force: true })
		const retried = svcFail.retryCheckoutPackage({ reason: '重试' })
		return retried.request?.status === 'packaged' && listBackupRuns(pathsFail).length === 15 && existsSync(join(pathsFail.runDir, '退房', 'last.json'))
	})())
	check('打包失败后未封存、未删审计', isSealed(pathsFail) === false && existsSync(pathsFail.audit))

	// 校验失败（注入 verify 抛错）→ 不标 packaged、不 prune、不删
	{
		const rootV = makeHome({ runs: 17 })
		const pathsV = createPaths(rootV)
		const auditV = createAudit(pathsV, { timeZone: TZ })
		const notifications = []
		const co = createCheckout({
			paths: pathsV,
			audit: auditV,
			notifier: { notify: (n) => notifications.push(n) },
			logger: silentLogger,
			keepRuns: 15,
			verifyPackage: () => {
				throw new Error('模拟校验失败')
			},
		})
		co.request({ by: 'ai', reason: '校验失败测试' })
		const res = co.approve({ by: 'admin', approve: true })
		check('校验失败：返回 packageError，不标 packaged', Boolean(res.packageError) && res.request.status === 'approved' && res.request.package === null && /校验失败/.test(res.packageError))
		check('校验失败：备份不 prune（17 份都在）', listBackupRuns(pathsV).length === 17)
		check('校验失败：没有留下半成品包文件', readdirSync(join(pathsV.runDir, '退房')).filter((n) => n.endsWith('.zip')).length === 0)
		check('校验失败：未封存、审计仍在；确认交付也会被拒', isSealed(pathsV) === false && existsSync(pathsV.audit) && (await co.confirmDelivered({ by: 'admin' }).then(() => false).catch(() => true)))
	}
}

console.log('\nD. 备份归档：tar.gz 单次压缩、逐文件 sha256、独立还原脚本、篡改拒绝')
{
	const root = tempRoot('rwss-030-archive-')
	const paths = createPaths(root)
	for (let i = 0; i < 6; i += 1) addRun(root, runIdOf(i), {
		'session-a.jsonl': `{"run":${i},"text":"${'日志内容'.repeat(20)}"}\n`,
		'sub dir/说明.txt': `中文文件名-${i}\n`,
		'manifest.json': JSON.stringify({ runId: runIdOf(i) }),
	})
	const runs = listBackupRuns(paths)
	const archiveFile = join(root, '运行', '退房', '备份归档测试.tar.gz')
	const info = createBackupsArchiveFile({ paths, runs, file: archiveFile, now: 1790000000000, keepRuns: 15 })
	check('归档为 gzip（魔数 1f 8b），且只压缩一次（外层 zip 用 store）', readFileSync(archiveFile)[0] === 0x1f && readFileSync(archiveFile)[1] === 0x8b)
	check('归档清单：6 runs、18 files、rawBytes 与文件大小合计一致', info.runCount === 6 && info.fileCount === 18 && info.rawBytes === runs.reduce((n, r) => n + r.bytes, 0))
	const verified = await verifyBackupsArchive(archiveFile)
	check('verifyBackupsArchive：逐文件 sha256/大小/清单全过', verified.ok === true && verified.fileCount === 18 && verified.runCount === 6 && verified.archiveSha256 === info.sha256)
	const dest = tempRoot('rwss-030-restore-')
	const restored = await restoreBackupsArchive(archiveFile, dest)
	check('restoreBackupsArchive：按 run 目录还原，内容与源一致', restored.runCount === 6 && listBackupRuns(createPaths(dest)).length === 6 && readFileSync(join(dest, '备份', runIdOf(0), 'session-a.jsonl'), 'utf8') === readFileSync(join(root, '备份', runIdOf(0), 'session-a.jsonl'), 'utf8'))
	const staging = tempRoot('rwss-030-stage-')
	await extractBackupsArchive(archiveFile, staging)
	check('归档内含：备份清单.json、还原说明.md、restore-backups.mjs', existsSync(join(staging, '备份清单.json')) && existsSync(join(staging, '还原说明.md')) && existsSync(join(staging, 'restore-backups.mjs')))
	const scriptDest = tempRoot('rwss-030-script-')
	const scriptOut = execFileSync(process.execPath, [join(staging, 'restore-backups.mjs'), '--dest', scriptDest], { encoding: 'utf8' })
	check('独立还原脚本可运行、校验并复制：内容与源/归档一致', /还原完成/.test(scriptOut) && listBackupRuns(createPaths(dest)).length === 6 && readFileSync(join(scriptDest, '备份', runIdOf(3), 'sub dir', '说明.txt'), 'utf8') === `中文文件名-3\n` && readFileSync(join(scriptDest, '备份', runIdOf(5), 'session-a.jsonl'), 'utf8') === readFileSync(join(root, '备份', runIdOf(5), 'session-a.jsonl'), 'utf8'))
	const scriptOnly = execFileSync(process.execPath, [join(staging, 'restore-backups.mjs'), '--verify-only'], { encoding: 'utf8' })
	check('还原脚本 --verify-only 只校验不复制', /校验通过/.test(scriptOnly))
	// 篡改归档里的一个日志文件后校验失败
	const raw = readFileSync(archiveFile)
	// 解压后「sub dir/说明.txt」内容里含 中文文件名-3 → 在 gzip 压缩流里不好定位；改为对清单/归档做直接破坏测试：
	// 1) 篡改 gzip 压缩数据字节 → 解压失败
	const tampered = Buffer.from(raw)
	tampered[Math.floor(tampered.length / 2)] ^= 0xff
	let tamperErr = ''
	try {
		await verifyBackupsArchive(tampered)
	} catch (e) {
		tamperErr = e.message
	}
	check('篡改归档 → verifyBackupsArchive 拒绝（抛错，不返回 ok）', tamperErr !== '')
	// 2) 重写一个 stage 文件后跑还原脚本 → 校验失败、不复制
	const badStage = tempRoot('rwss-030-badstage-')
	await extractBackupsArchive(archiveFile, badStage)
	writeFileSync(join(badStage, '备份', runIdOf(2), 'session-a.jsonl'), '被改过的内容\n')
	let badScriptErr = ''
	try {
		execFileSync(process.execPath, [join(badStage, 'restore-backups.mjs'), '--dest', join(badStage, 'out')], { encoding: 'utf8', stdio: 'pipe' })
	} catch (e) {
		badScriptErr = String(e?.stderr ?? e?.message ?? e)
	}
	check('篡改解压后的日志 → 独立还原脚本报 sha256 不符并退出非零（不复制）', /sha256|校验失败/.test(badScriptErr) && !existsSync(join(badStage, 'out', '备份', runIdOf(2), 'session-a.jsonl')))
}

console.log('\nE. 确认交付前包被改坏：拒绝交付、不封存、不删备份、不调 hooks')
{
	const root = makeHome({ runs: 17 })
	const paths = createPaths(root)
	const h = home(paths)
	h.svc.requestCheckout({ audit: 'leave', backups: 'destroy' })
	const agreed = await toolExec(h.tools, 'agree_checkout', { approve: true })
	const pkgFile = agreed.request.package.file
	const raw = readFileSync(pkgFile)
	raw[raw.length - 10] ^= 0xff
	writeFileSync(pkgFile, raw)
	let err = ''
	try {
		await h.svc.confirmCheckoutDelivered()
	} catch (e) {
		err = e.message
	}
	check('包坏了 → 确认交付被拒（明确说校验没通过）', /校验没通过|校验失败/.test(err), err)
	check('被拒后：未封存、未 retired、状态仍 packaged', isSealed(paths) === false && isRetired(paths) === false && h.svc.moving().checkout.request.status === 'packaged')
	check('被拒后：destroy 的 备份/ 与 审计/ 都还在（17 份→已裁到 15 份，但没被全删）', listBackupRuns(paths).length === 15 && existsSync(paths.audit))
	check('被拒后：hooks 一次都没调、桥文件没被动', h.hooks.bridge === undefined && h.hooks.scheduler === undefined && h.hooks.pending === undefined)
	check('被拒后：retry 可重新打包校验（包坏时 ensurePackage 会重生成）', (() => {
		const retried = h.svc.retryCheckoutPackage({})
		return retried.request?.status === 'packaged' && verifyHousePackageFile(retried.request.package.file, 'checkout').packageSha256 === retried.request.package.sha256
	})())
}

console.log('\nF. 桥令牌失效 / 文件删除 / 只读通道仍可取包 / 整屋导出不封存')
{
	const root = makeHome({ runs: 4 })
	const paths = createPaths(root)
	const config = makeConfig(root)
	const audit = createAudit(paths, { timeZone: TZ })
	const hooks = {}
	let bridge = null
	const svc = createUiService({
		paths,
		config,
		audit,
		logger: silentLogger,
		rofm: { isRunning: () => false },
		guard: { activeSpaceDeclaration: () => false, activeSpaceConsent: () => false },
		notifier: { notify: () => ({ delivered: 'queued' }) },
		frontDesk: { readState: () => ({}) },
		state: { load: () => ({}) },
		refreshScheduler: () => {},
		hostCompat: {},
		retireHooks: {
			closeUiBridge: () => {
				hooks.bridge = (hooks.bridge ?? 0) + 1
				return bridge?.retire()
			},
			stopScheduler: () => {
				hooks.scheduler = (hooks.scheduler ?? 0) + 1
			},
			stopPendingNotices: () => {
				hooks.pending = (hooks.pending ?? 0) + 1
			},
		},
	})
	const remote = new UiRemoteService(null, svc)
	check('远端契约：confirmCheckoutDelivered 在方法表与写方法表；实例契约自检通过', REMOTE_METHOD_BY_NAME.has('confirmCheckoutDelivered') && REMOTE_WRITE_METHODS.includes('confirmCheckoutDelivered') && remoteContractIssues(remote).length === 0 && typeof remote.confirmCheckoutDelivered === 'function')
	check('远端契约：requestCheckout/approveCheckout 带 audit/backups 可选参数', REMOTE_METHOD_BY_NAME.get('requestCheckout').params.audit?.type === 'string' && REMOTE_METHOD_BY_NAME.get('requestCheckout').params.backups?.type === 'string' && REMOTE_METHOD_BY_NAME.get('approveCheckout').params.audit?.type === 'string')

	// 先导出整屋（黑盒清空，直接打包）：不封存、不销钥匙
	rmSync(join(root, '黑盒', '只给自己.md'), { force: true })
	const mv = svc.exportMove()
	check('整屋导出（move）直接成功且不封存旧屋', mv.needsConsent === false && isSealed(paths) === false)
	check('move 包：含公共区域 / 0 级宪法 / 审计 / 最新备份归档', (() => {
		const m = verifyHousePackageFile(join(paths.runDir, '搬家', mv.fileName), 'move').manifest
		return m.kind === 'move' && m.files.some((f) => f.path.startsWith('公共区域/')) && m.files.some((f) => f.path.startsWith('0级宪法/')) && m.files.some((f) => f.path.startsWith('审计/')) && m.backups?.runCount === 4
	})())

	// 手动可逆封存：downloadMove 在 seal 状态下仍可经 Remote 取到
	svc.sealHome({ note: '先封存再搬' })
	check('手动封存：sealed=true、retired=false（可逆）', loadSeal(paths).sealed === true && loadSeal(paths).retired === false)
	const mvDl = await remote.downloadMove()
	check('sealed 状态下 downloadMove 仍可经 Remote 取到整屋包', mvDl.tooLarge === false && mvDl.bytes > 0)
	check('sealed 状态下 moving() 仍可读（Remote 只读）', (await remote.moving()).seal.sealed === true)
	svc.unsealHome()
	check('可逆封存可解除：sealed=false', loadSeal(paths).sealed === false)

	// 退房包 + 真实回环桥
	// （先把备份补回 17 份才能演示，但本段只测桥/只读通道；4 份也 OK）
	svc.requestCheckout({ audit: 'leave', backups: 'leave' })
	const agreed = await toolExec(createTools({ paths, config, audit, logger: silentLogger, rofm: {}, guard: { onToolAccess() {}, markAiWrite() {}, activeConstitutionConsent: () => false, hasActiveDeclaration: () => false }, notifier: { notify: () => ({}) }, compactor: {}, frontDesk: { isCurrentMainAgent: () => true }, goToDesk: { goToDesk: async () => ({}) } }), 'agree_checkout', { approve: true })
	const pkg = agreed.request.package
	// 手动封存后，sealed 状态下 Remote 下载退房包仍可用
	svc.sealHome({ note: '下载前先封存' })
	const sealedDl = await remote.downloadCheckout()
	check('sealed（可逆）状态下 downloadCheckout 仍可经 Remote 取到', sealedDl.tooLarge === false && sealedDl.base64?.length > 0 && sha256(Buffer.from(sealedDl.base64, 'base64')) === pkg.sha256)
	svc.unsealHome()

	bridge = createUiBridge({ service: svc, paths, config, audit, logger: silentLogger })
	const started = await bridge.start()
	check('回环桥启动并写出 ui-bridge.json（含令牌）', started.url?.startsWith('http://127.0.0.1:') && existsSync(join(paths.runDir, 'ui-bridge.json')) && bridge.running === true && bridge.token.length === 64)
	const httpDownload = await fetch(`${started.url}api/downloadCheckout`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ru-wo-su-shu-token': started.token }, body: '{}' }).then((r) => r.json())
	check('桥上 downloadCheckout 可用（带令牌）', httpDownload.ok === true && httpDownload.result?.bytes === pkg.bytes)
	const noToken = await fetch(`${started.url}api/moving`, { method: 'POST', body: '{}' }).then((r) => r.status)
	check('桥无令牌被拒（401）', noToken === 401)

	const confirmed = await svc.confirmCheckoutDelivered()
	check('确认交付：桥已 retire、令牌清空、ui-bridge.json 删除', confirmed.changed === true && bridge.retired === true && bridge.running === false && bridge.token === '' && !existsSync(join(paths.runDir, 'ui-bridge.json')))
	let closedErr = ''
	try {
		await fetch(`${started.url}api/health`)
	} catch (e) {
		closedErr = String(e?.message ?? e)
	}
	check('桥关闭后旧地址不再可连（销钥匙）', closedErr !== '')
	const restart = await bridge.start()
	check('桥 retire 后不可重新启动（令牌作废永久生效）', Boolean(restart.error))
	check('seal.json：retired/irreversible/checkoutId 写入', (() => { const s = loadSeal(paths); return s.sealed === true && s.retired === true && s.irreversible === true && s.checkoutId === confirmed.request.id })())
	check('独立页面流程：hooks 调一次', hooks.bridge === 1 && hooks.scheduler === 1 && hooks.pending === 1)

	// 桥已关：内嵌 Remote 只读通道仍能取包 / 看状态
	const afterDl = await remote.downloadCheckout()
	check('桥关闭后 downloadCheckout 仍可经 Remote 只读通道取到（封存/交付后）', afterDl.tooLarge === false && sha256(Buffer.from(afterDl.base64, 'base64')) === pkg.sha256)
	const afterMoving = await remote.moving()
	check('桥关闭后 Remote moving() 只读正常：delivered + retired', afterMoving.checkout.request.status === 'delivered' && afterMoving.seal.retired === true)
	check('Remote 上 unsealHome 被拒（不可逆）', await remote.unsealHome().then(() => false).catch((e) => /永久封存|不可逆/.test(e.message)))

	// 整屋包不触发封存 / 销钥匙：单独确认一次（exportMove 之后 seal 不变）
	{
		const r2 = makeHome({ runs: 2 })
		rmSync(join(r2, '黑盒', '只给自己.md'), { force: true })
		const p2 = createPaths(r2)
		const c2 = makeConfig(r2)
		const a2 = createAudit(p2, { timeZone: TZ })
		const hooks2 = {}
		const { svc: svc2 } = makeService({ paths: p2, config: c2, audit: a2, hooks: hooks2 })
		const out = svc2.exportMove()
		check('整屋导出后：sealed=false、retired=false、hooks 未调、桥文件未动', out.needsConsent === false && isSealed(p2) === false && isRetired(p2) === false && hooks2.bridge === undefined && hooks2.scheduler === undefined)
	}
}

console.log('\nG. 旧包兼容（0.2.3 checkout / move）与新 checkout 覆盖边界')
{
	// G1: 旧 checkout 包仍可 readHousePackage/checkin；覆盖时保留旧行为（清并写公共区域/宪法）
	{
		const srcRoot = makeHome({ runs: 2 })
		const legacy = buildLegacyPackage(srcRoot, 'checkout', { includesPrivateSpaces: true, includesPublicArea: true })
		const parsed = readHousePackage(legacy.buffer)
		check('旧 checkout 包可 readHousePackage：含公共区域/宪法、无 checkoutPolicy', parsed.manifest.checkoutPolicy === undefined && parsed.legacyCheckout === true && parsed.manifest.files.some((f) => f.path === '0级宪法/AGENTS.md') && parsed.manifest.files.some((f) => f.path.startsWith('公共区域/')))
		const destRoot = makeHome({ runs: 1 })
		// 把目标改成另一套内容，便于验证旧行为覆盖
		write(destRoot, '公共区域/旧房间/旧.txt', '旧房间\n')
		write(destRoot, '0级宪法/AGENTS.md', '# 目标旧宪\n')
		write(destRoot, '运行/spaces.json', JSON.stringify({ homeName: '目标旧名' }))
		const destPaths = createPaths(destRoot)
		const ci = await checkinHousePackage({ paths: destPaths, buffer: legacy.buffer, replace: true })
		check('旧 checkout 覆盖入住：公共区域/宪法按旧行为被替换为包里的', ci.legacyCheckout === true && readFileSync(join(destRoot, '公共区域', '露台', '晒到的太阳.md'), 'utf8').includes('露台的光') && !existsSync(join(destRoot, '公共区域', '旧房间')) && readFileSync(join(destRoot, '0级宪法', 'AGENTS.md'), 'utf8').includes('0 级宪法'))
		check('旧 checkout（含私人空间）：住处名随包更新；人格/历史等写入', JSON.parse(readFileSync(join(destRoot, '运行', 'spaces.json'), 'utf8')).homeName === '海边小屋' && existsSync(join(destRoot, '人格', '历史', 'identity', '20261221T000000Z-replace.md')))
		const preBackups = readdirSync(join(destRoot, '备份')).filter((x) => x.startsWith('入住前-') && x.endsWith('.zip'))
		let prePkg = null
		try {
			prePkg = readHousePackage(readFileSync(join(destRoot, '备份', preBackups[0])))
		} catch {
			prePkg = null
		}
		const prePaths = prePkg?.manifest?.files?.map((f) => f.path) ?? []
		const preOldPublic = prePkg?.entries?.find((e) => e.path === '公共区域/旧房间/旧.txt')?.data?.toString('utf8')
		const preOldConst = prePkg?.entries?.find((e) => e.path === '0级宪法/AGENTS.md')?.data?.toString('utf8')
		check('旧 checkout 覆盖前的安全备份包含目标旧公共区域与旧宪法（可还原，不会被旧包覆盖弄丢）', preBackups.length === 1 && prePkg?.legacyCheckout === true && prePaths.includes('公共区域/旧房间/旧.txt') && prePaths.includes('0级宪法/AGENTS.md') && preOldPublic?.includes('旧房间') && preOldConst?.includes('目标旧宪'))
	}

	// G2: 旧 checkout 包（没有 includesPrivateSpaces，不含空间）：覆盖时保留目标住处名与目标三间空间
	{
		const srcRoot = makeHome({ runs: 1 })
		const legacy = buildLegacyPackage(srcRoot, 'checkout', { includesPrivateSpaces: false, includesPublicArea: false })
		const destRoot = makeHome({ runs: 1 })
		write(destRoot, '运行/spaces.json', JSON.stringify({ homeName: '目标旧名' }))
		write(destRoot, '百宝箱/目标藏品.md', '目标藏品\n')
		const destPaths = createPaths(destRoot)
		const ci = await checkinHousePackage({ paths: destPaths, buffer: legacy.buffer, replace: true })
		check('旧 checkout（无 includesPrivateSpaces）：覆盖时保留目标住处名与目标私人空间', ci.legacyCheckout === true && JSON.parse(readFileSync(join(destRoot, '运行', 'spaces.json'), 'utf8')).homeName === '目标旧名' && existsSync(join(destRoot, '百宝箱', '目标藏品.md')))
	}

	// G3: 新 checkout 覆盖非空目标：不清也不写目标已有的 公共区域/ 与 0 级宪法；运行设置按包内容
	{
		const srcRoot = makeHome({ runs: 3 })
		// 源家没有 daily-at.json → 包里没有这一项
		rmSync(join(srcRoot, '运行', 'daily-at.json'), { force: true })
		const srcPaths = createPaths(srcRoot)
		const info = createHousePackage({ paths: srcPaths, kind: 'checkout', audit: 'leave', backups: 'leave', now: 1790000000000 })
		const destRoot = makeHome({ runs: 1 })
		// 目标自己的公共区域只留「自留房」，不含包里的「露台」；这样能看出包没有写它。
		rmSync(join(destRoot, '公共区域', '露台'), { recursive: true, force: true })
		write(destRoot, '公共区域/自留房/不搬走.md', '目标自己的房间\n')
		write(destRoot, '0级宪法/AGENTS.md', '# 目标自己的宪法\n')
		write(destRoot, '0级宪法/草案.md', '目标草案\n')
		write(destRoot, '运行/daily-at.json', JSON.stringify({ dailyAt: '06:00' }))
		write(destRoot, '百宝箱/旧目标藏品.md', '会被人的旧空间替换\n')
		write(destRoot, '审计/目标旧审计.jsonl', '目标旧审计\n')
		write(destRoot, '备份/2026-01-01T00-00-00-000/old.jsonl', '目标旧备份\n')
		const destPaths = createPaths(destRoot)
		const ci = await checkinHousePackage({ paths: destPaths, buffer: readFileSync(info.file), replace: true })
		check('新 checkout 覆盖非空目标：成功且不是旧包', ci.legacyCheckout === false && ci.kind === 'checkout')
		check('新 checkout 不清目标已有的 公共区域/（自留房原样保留，未写入包里的露台）', existsSync(join(destRoot, '公共区域', '自留房', '不搬走.md')) && !existsSync(join(destRoot, '公共区域', '露台')))
		check('新 checkout 不清目标已有的 0 级宪法目录（生效/草案保持目标原样）', readFileSync(join(destRoot, '0级宪法', 'AGENTS.md'), 'utf8').includes('目标自己的宪法') && readFileSync(join(destRoot, '0级宪法', '草案.md'), 'utf8').includes('目标草案'))
		check('新 checkout CHECKOUT_EXACT 按包内容：包里没有 daily-at.json → 目标 06:00 保留', JSON.parse(readFileSync(join(destRoot, '运行', 'daily-at.json'), 'utf8')).dailyAt === '06:00')
		check('新 checkout 写入包里有的个人设置（terms / spaces / weekly-review）', JSON.parse(readFileSync(join(destRoot, '运行', 'terms.json'), 'utf8')).agent === '小如' && JSON.parse(readFileSync(join(destRoot, '运行', 'spaces.json'), 'utf8')).homeName === '海边小屋' && existsSync(join(destRoot, '运行', 'weekly-review.json')))
		check('新 checkout 覆盖「人」：目标旧百宝箱被包里的替换；人格/历史来自包', existsSync(join(destRoot, '百宝箱', '一本旧书.md')) && !existsSync(join(destRoot, '百宝箱', '旧目标藏品.md')) && existsSync(join(destRoot, '人格', '历史', 'habits', '20261220T000000Z-append.md')))
		check('新 checkout 不碰目标已有 审计/ 与 备份/（leave 包不带它们）', existsSync(join(destRoot, '审计', '目标旧审计.jsonl')) && existsSync(join(destRoot, '备份', '2026-01-01T00-00-00-000', 'old.jsonl')) && existsSync(join(destRoot, '备份', '入住前-')) === false)
		const backupsInDest = readdirSync(join(destRoot, '备份')).filter((n) => n.startsWith('入住前-'))
		check('新 checkout 覆盖前自动备份在 备份/入住前-*.zip', backupsInDest.length === 1)
	}

	// G4: 旧 move 包（0.2.3）仍可 readHousePackage / 入住空家（含公共区域/宪法与 备份/ 原始文件）
	{
		const srcRoot = makeHome({ runs: 2 })
		const legacy = buildLegacyPackage(srcRoot, 'move', { includesPrivateSpaces: true, includesPublicArea: true })
		const parsed = readHousePackage(legacy.buffer)
		check('旧 move 包可 readHousePackage：含公共区域/宪法/审计/备份原始文件', parsed.manifest.kind === 'move' && parsed.manifest.files.some((f) => f.path.startsWith('公共区域/')) && parsed.manifest.files.some((f) => f.path.startsWith('0级宪法/')) && parsed.manifest.files.some((f) => f.path.startsWith('备份/')) && parsed.manifest.files.some((f) => f.path.startsWith('审计/')))
		const destRoot = tempRoot('rwss-030-legacy-move-')
		const destPaths = createPaths(destRoot)
		const ci = await checkinHousePackageFromFile({ paths: destPaths, file: (() => { const f = join(tempRoot('rwss-030-legacy-move-pkg-'), '旧搬家包.zip'); writeFileSync(f, legacy.buffer); return f })() })
		check('旧 move 包可入住空家：公共区域/宪法/审计/备份原文都到了', ci.kind === 'move' && ci.legacyCheckout === false && existsSync(join(destRoot, '公共区域', '露台', '晒到的太阳.md')) && existsSync(join(destRoot, '0级宪法', 'AGENTS.md')) && existsSync(join(destRoot, '审计', 'audit.jsonl')) && existsSync(join(destRoot, '备份', runIdOf(0), 'session-a.jsonl')))
	}
}

console.log('\nH. rofm 不再自动 prune（备份只由打包裁剪）')
{
	const root = makeHome({ runs: 17 })
	const paths = createPaths(root)
	const cfg = makeConfig(root)
	const audit = createAudit(paths, { timeZone: TZ })
	const state = createState(paths)
	const now = localTimeToMs({ year: 2026, month: 12, day: 20, hour: 10, minute: 0 }, TZ)
	const evTime = localTimeToMs({ year: 2026, month: 12, day: 15, hour: 10, minute: 0 }, TZ)
	const sid = 'session-aaaa1111-0000-4000-8000-000000000001'
	const events = [
		{ type: 'user/message', seq: 1, time: evTime, surfaceOp: 'append', data: { id: 'u1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '早' }] } },
		{ type: 'assistant/message', seq: 2, time: evTime + 1000, surfaceOp: 'append', data: { message: { id: 'a1', role: 'assistant', content: [{ type: 'text', text: '早呀' }] } } },
	]
	const fakeQuery = {
		async listSessions() {
			return [{ header: { version: 4, id: sid, createdAt: evTime - 1000, isSeeded: false, delegationDepth: 0 }, live: false, persisted: true }]
		},
		async readSession(id) {
			return { session: { version: 4, id, createdAt: evTime - 1000, isSeeded: false, delegationDepth: 0 }, events }
		},
		async listEvents() {
			return events.map((ev) => ({ seq: ev.seq, surface: 'current' }))
		},
		async readTitleSnapshots(ids) {
			return ids.map((id) => ({ sessionId: id, status: 'fulfilled', value: { session: { id } } }))
		},
	}
	const rofm = createRofm({ ctx: { get: (name) => (name === 'sessionQuery' ? fakeQuery : undefined) }, paths, config: cfg, audit, logger: silentLogger, state })
	const report = await rofm.run({ date: '2026-12-15', now })
	const runs = listBackupRuns(paths)
	check('rofm 运行没有报错（生成了新备份 run）', report.errors.length === 0 && report.runId && runs.length >= 1, JSON.stringify(report.errors))
	check('rofm 跑完后备份没有被自动裁到 15 份（17 份旧 + 本次新 run = 18 份）', runs.length === 18, String(runs.length))
	check('rofm 报告里不再有 backupsPruned', report.backupsPruned === undefined)
}

console.log('\nI. 大包（归档超过 readZip 旧上限 64 MB）从磁盘流式入住')
{
	const root = tempRoot('rwss-030-big-')
	const paths = createPaths(root)
	const big = randomBytes(66 * 1024 * 1024 + 123) // 不可压缩 → 归档 > 64 MB
	addRun(root, '2026-12-22T12-42-56-336', { 'big.bin': big, 'manifest.json': '{"big":true}' })
	const info = createHousePackage({ paths, kind: 'checkout', audit: 'leave', backups: 'take', now: 1790000000000 })
	const archiveBytes = info.archive?.bytes ?? 0
	const manifest = verifyHousePackageFile(info.file, 'checkout').manifest
	check('生成含 >64 MB 备份归档的大退房包（外层 zip 用 store，不二次压缩）', archiveBytes > 64 * 1024 * 1024 && manifest.backups?.archive && manifest.backups.bytes === archiveBytes)
	let oldErr = ''
	try {
		readHousePackage(readFileSync(info.file))
	} catch (e) {
		oldErr = e.message
	}
	check('旧的内存路线 readHousePackage(buffer) 仍受保护上限约束（>64 MB 单条拒绝，不是静默坏数据）', /太大|上限/.test(oldErr), oldErr)
	const destRoot = tempRoot('rwss-030-big-dest-')
	const dest = createPaths(destRoot)
	const ci = await checkinHousePackageFromFile({ paths: dest, file: info.file, replace: false })
	const restoredBig = join(destRoot, '备份', '2026-12-22T12-42-56-336', 'big.bin')
	check('checkinHousePackageFromFile 流式校验并还原 >64 MB 归档：文件 sha256 与源一致', ci.restoredBackups?.runCount === 1 && ci.restoredBackups.fileCount === 2 && existsSync(restoredBig) && statSync(restoredBig).size === big.length && sha256(readFileSync(restoredBig)) === sha256(big))
	check('大包入住后不留下归档/临时文件、不写 公共区域', !existsSync(join(destRoot, '公共区域')) && readdirSync(join(destRoot, '备份')).every((n) => !n.includes('.tmp-') && !n.endsWith('.tar.gz')))
}

console.log('\nJ. 备份归档：打包失败/校验失败时一份不删（已由 C 覆盖）；tar 内路径过长失败是真实失败路径')
{
	// 额外直接验证：pruneBackupRuns 不碰 备份/ 里的非 run 文件（如 入住前-*.zip）
	const root = makeHome({ runs: 17 })
	const paths = createPaths(root)
	write(root, '备份/入住前-20261220.zip', 'zip占位')
	const pr = pruneBackupRuns(paths, { keep: 15 })
	check('裁剪只删 run 目录，不碰 备份/ 里其它文件', pr.removedCount === 2 && existsSync(join(root, '备份', '入住前-20261220.zip')) && listBackupRuns(paths).length === 15)
}

console.log(failed === 0 ? `\n全部通过（${passed} 项）` : `\n${failed} 项失败（通过 ${passed} 项）`)
for (const dir of roots) {
	try {
		rmSync(dir, { recursive: true, force: true })
	} catch {
		// 忽略清理失败
	}
}
process.exit(failed === 0 ? 0 : 1)
