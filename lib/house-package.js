/**
 * 「整条鱼」的打包与入住。
 *
 * 两种包（0.3.0 起边界分开）：
 *   - move：整屋快照（屋 + 人 + 审计 + 最新备份；不含令牌、锁、临时文件、生成过的包）。
 *   - checkout：退房行李包，只带「人」——人格（含 人格/历史/）、档案楼、钥匙扣、索引、
 *     三间私人空间（百宝箱 / 住处 / 黑盒），以及个人运行设置（terms / daily-at /
 *     weekly-review / spaces，保住处名）。公共区域与 0 级宪法目录（生效文件、草案、状态、
 *     历史）属于「屋」，留在旧屋，不进退房包；其余运行态也不进。
 *     审计/ 与 备份/ 是逐项可选档案：默认 leave（不进包），take 才进包，destroy 由
 *     退房流程在确认交付后删旧屋那一份。
 *
 * 备份（无论 checkout 的 take 还是 move）：只带最新 N 份 rofm run（默认 15），打成一个
 * gzip 的 tar 归档（`备份/原始日志备份-<stamp>.tar.gz`），外层 zip 用 store 不再二次
 * 压缩；归档内有逐文件清单 / sha256 与还原脚本。打包成功并校验后，旧备份裁到只剩最新 N
 * 份；打包失败一份不删。平时 rofm 不再自动删旧备份。
 *
 * 包内固定有一份 manifest.json：格式、版本、类型、创建时间、文件清单与 sha256。
 * 入住只写 manifest 里列出的文件，路径必须落在允许的前缀下，避免借压缩包越界写文件。
 * 0.2.3 的旧包（含公共区域 / 宪法目录、没有 checkoutPolicy 标记）仍可读、可入住，并
 * 沿用旧 checkout 的覆盖行为；新 checkout 包不会清目标家已有的公共区域 / 宪法目录。
 * @module
 */
import { createHash } from 'node:crypto'
import { closeSync, copyFileSync, existsSync, lstatSync, openSync, readFileSync, readdirSync, readSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { BACKUPS_ARCHIVE_DIR, DEFAULT_BACKUP_KEEP, backupsArchiveName, createBackupsArchiveFile, listBackupRuns, pruneBackupRuns, restoreBackupsArchive, verifyBackupsArchive } from './backups.js'
import { PERSONA_TEMPLATES } from './persona.js'
import { PUBLIC_AREA_NAME } from './public-area.js'
import { loadKeyring, rebuildIndex } from './store.js'
import { ensureDir, isoTime, readJson, writeFileAtomic, writeJson } from './util.js'
import { createZipFile, extractZipEntryToFile, readZip, readZipFile, safeZipPath } from './zip.js'
import { withRootLock } from './lock.js'

export const PACKAGE_FORMAT = 'ru-wo-su-shu/house'
export const PACKAGE_VERSION = 1
export const PACKAGE_KINDS = Object.freeze(['checkout', 'move'])
/** 新 checkout 包的边界标记；0.2.3 旧包没有这个字段，按旧行为处理。 */
export const CHECKOUT_POLICY_VERSION = 2
/** 逐项可选档案：leave 默认 / take 进包 / destroy 交付后删旧屋那一份。 */
export const ARCHIVE_CHOICES = Object.freeze(['leave', 'take', 'destroy'])

/** 「人」的目录：退房包必带，整屋包也带。档案楼与阁楼永远随人走，不参与逐项选择。 */
const PERSON_PREFIXES = Object.freeze(['人格/', '档案楼/', '阁楼/', '钥匙扣/', '索引/', '百宝箱/', '住处/', '黑盒/'])
/** 旧 checkout 包（0.2.3）还会带公共区域与宪法镜像；只用于兼容读取/入住。 */
const LEGACY_CHECKOUT_PREFIXES = Object.freeze([...PERSON_PREFIXES, `${PUBLIC_AREA_NAME}/`])
const CHECKOUT_LEGACY_CONSTITUTION = '0级宪法/AGENTS.md'
/** 逐项可选档案目录：只有 审计/ 与 备份/。 */
const CHECKOUT_OPTIONAL_PREFIXES = Object.freeze(['审计/', '备份/'])
const CHECKOUT_EXACT = Object.freeze(['运行/terms.json', '运行/daily-at.json', '运行/weekly-review.json', '运行/spaces.json'])
const CHECKOUT_SPACE_DIRS = Object.freeze(['百宝箱', '住处', '黑盒'])
const MOVE_SKIP_PREFIXES = Object.freeze(['运行/搬家/', '运行/退房/'])
const MOVE_SKIP_EXACT = Object.freeze(['运行/ui-bridge.json', '运行/checkout.json', '运行/seal.json'])
const MOVE_SKIP_PARTS = Object.freeze(['node_modules'])
const MOVE_ALLOWED_PREFIXES = Object.freeze(['人格/', '档案楼/', '阁楼/', '钥匙扣/', '索引/', '0级宪法/', '百宝箱/', '住处/', '黑盒/', `${PUBLIC_AREA_NAME}/`, '备份/', '审计/', '运行/'])

const RUN_ID_RE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}$/
const BIG_ZIP_LIMIT = 0xfffffff0

function pluginVersion() {
	try {
		const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
		return typeof pkg.version === 'string' ? pkg.version : '0.0.0'
	} catch {
		return '0.0.0'
	}
}

function hashBuffer(buf) {
	return createHash('sha256').update(buf).digest('hex')
}

function sha256FileSync(file) {
	const hash = createHash('sha256')
	const fd = openSync(file, 'r')
	try {
		const buf = Buffer.allocUnsafe(1024 * 1024)
		for (;;) {
			const n = readSync(fd, buf, 0, buf.length, null)
			if (n <= 0) break
			hash.update(buf.subarray(0, n))
		}
	} finally {
		closeSync(fd)
	}
	return hash.digest('hex')
}

function toPosix(path) {
	return path.split(sep).join('/')
}

function normalizeChoice(raw, field, fallback = 'leave') {
	if (raw === undefined || raw === null || raw === '') return fallback
	if (typeof raw === 'string' && ARCHIVE_CHOICES.includes(raw.trim())) return raw.trim()
	throw new Error(`${field} 只能是 leave / take / destroy 之一（收到：${String(raw)}）`)
}

/** 归一化退房逐项选择（audit / backups）：默认 leave；非法值报错，不静默放过。 */
export function normalizeCheckoutSelection(input = {}) {
	const src = input && typeof input === 'object' ? input : {}
	return {
		audit: normalizeChoice(src.audit, 'audit'),
		backups: normalizeChoice(src.backups, 'backups'),
	}
}

function walkFiles(root) {
	const out = []
	const visit = (dir) => {
		let names = []
		try {
			names = readdirSync(dir)
		} catch {
			return
		}
		for (const name of names) {
			if (name === 'node_modules' || name === '.git') continue
			const abs = join(dir, name)
			let st
			try {
				st = lstatSync(abs)
			} catch {
				continue
			}
			if (st.isSymbolicLink()) continue
			if (st.isDirectory()) visit(abs)
			else if (st.isFile()) out.push(abs)
		}
	}
	visit(root)
	return out
}

function shouldSkipMove(rel) {
	if (MOVE_SKIP_EXACT.includes(rel)) return true
	if (MOVE_SKIP_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))) return true
	if (MOVE_SKIP_PARTS.some((part) => rel.split('/').includes(part))) return true
	if (rel.includes('.tmp-') || basename(rel).startsWith('.write.lock') || rel.includes('.write.lock.reclaim')) return true
	return false
}

function allowedForCheckout(rel, legacy = false) {
	if (!legacy) {
		if (CHECKOUT_OPTIONAL_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))) return true
		if (CHECKOUT_EXACT.includes(rel)) return true
		return PERSON_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))
	}
	// 0.2.3 旧退房包：公共区域 / 宪法镜像仍在白名单里，仍可读、可入住。
	if (rel === CHECKOUT_LEGACY_CONSTITUTION) return true
	if (CHECKOUT_OPTIONAL_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))) return true
	if (LEGACY_CHECKOUT_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))) return true
	return CHECKOUT_EXACT.includes(rel)
}

function isLegacyCheckout(manifest) {
	return manifest?.kind === 'checkout' && manifest?.checkoutPolicy !== CHECKOUT_POLICY_VERSION
}

/**
 * 包的路径白名单：包内只能出现「家里该有的东西」。
 * 这不是只防 `..`，还防有人拿一个合法 zip 覆盖插件代码、桥令牌或运行时状态。
 */
function allowedForPackagePath(rel, kind, manifest = undefined) {
	if (kind === 'checkout') return allowedForCheckout(rel, isLegacyCheckout(manifest))
	if (kind !== 'move') return false
	if (!MOVE_ALLOWED_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p))) return false
	return !shouldSkipMove(rel)
}

function collect(paths, kind, selection = { audit: 'leave', backups: 'leave' }) {
	const root = paths.root
	const files = []
	for (const abs of walkFiles(root)) {
		const rel = toPosix(relative(root, abs))
		if (rel === '') continue
		if (kind === 'checkout') {
			// 备份统一由 createBackupsArchiveFile 处理；审计只在 take 时直接进包。
			if (rel === BACKUPS_ARCHIVE_DIR || rel.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) continue
			if (rel === '审计' || rel.startsWith('审计/')) {
				if (selection.audit !== 'take') continue
			}
			if (!allowedForCheckout(rel, false)) continue
		} else {
			// 备份统一走「最新 N 份 → 单个 tar.gz 归档」，不直接逐个塞进 zip；备份/ 里的
			// 非 run 文件（如 入住前-*.zip）也不进包。旧的 move 包仍可读旧的 备份/ 原始文件。
			if (rel === BACKUPS_ARCHIVE_DIR || rel.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) continue
			if (shouldSkipMove(rel)) continue
		}
		files.push({ abs, rel })
	}
	files.sort((a, b) => a.rel.localeCompare(b.rel, 'zh-Hans-CN'))
	return files
}

function countsOf(paths, files, archive = null) {
	const count = (prefix) => files.filter((f) => f.rel.startsWith(prefix)).length
	const bytes = files.reduce((sum, f) => sum + (f.data ? f.data.length : statSync(f.abs).size), 0)
	return {
		files: files.length + (archive ? 1 : 0),
		bytes: bytes + (archive ? archive.bytes : 0),
		persona: count('人格/'),
		segments: count('档案楼/二层/'),
		originals: count('档案楼/一层/'),
		attic: count('阁楼/'),
		shared: count('档案楼/三层/'),
		private: count('档案楼/四层/'),
		keyring: count('钥匙扣/'),
		index: count('索引/'),
		spaces: count('百宝箱/') + count('住处/') + count('黑盒/'),
		publicArea: count(`${PUBLIC_AREA_NAME}/`),
		audit: count('审计/'),
		backupRuns: archive ? archive.runCount : 0,
		backupFiles: archive ? archive.fileCount : 0,
		backupRawBytes: archive ? archive.rawBytes : 0,
		backupArchiveBytes: archive ? archive.bytes : 0,
	}
}

function homeName(paths) {
	const spaces = readJson(paths.spacesState, undefined)
	return typeof spaces?.homeName === 'string' && spaces.homeName.trim() !== '' ? spaces.homeName.trim().slice(0, 40) : ''
}

function uniquePackageFile(folder, kind, now) {
	const stamp = new Date(now).toISOString().replace(/[-:T]/g, '').slice(0, 14)
	const base = `如我所书-${kind === 'checkout' ? '退房' : '搬家'}-${stamp}`
	let name = `${base}.zip`
	let n = 2
	while (existsSync(join(folder, name))) name = `${base}-${n++}.zip`
	return { fileName: name, file: join(folder, name) }
}

/**
 * 打包。
 *
 * 同步完成：备份归档用同步、分块、落盘的 gzip 写入（不把原始日志整份读进内存），
 * 外层 zip 用流式写；写完后用 verifyHousePackageFile 重新读包校验（sha256 / 大小 /
 * 文件数 / 清单）；全部通过后才裁剪旧备份并写 last.json。任何一步失败都会删掉本次
 * 半成品包，不 prune 任何备份。
 *
 * @param {{
 *   paths: any,
 *   kind: 'checkout'|'move',
 *   consent?: Record<string, unknown> | null,
 *   now?: number,
 *   keepRuns?: number,
 *   audit?: 'leave'|'take'|'destroy',
 *   backups?: 'leave'|'take'|'destroy',
 *   pruneBackups?: boolean,
 *   verify?: (file: string, kind: string) => any,
 *   auditLog?: any,
 * }} input
 */
export function createHousePackage({
	paths,
	kind,
	consent = null,
	now = Date.now(),
	keepRuns = DEFAULT_BACKUP_KEEP,
	audit: auditChoice = undefined,
	backups: backupsChoice = undefined,
	pruneBackups = true,
	verify = verifyHousePackageFile,
	auditLog = null,
} = {}) {
	if (!PACKAGE_KINDS.includes(kind)) throw new Error(`未知的包类型：${kind}`)
	const selection = kind === 'move' ? { audit: 'take', backups: 'take' } : normalizeCheckoutSelection({ audit: auditChoice, backups: backupsChoice })
	const keep = Number.isInteger(keepRuns) && keepRuns >= 0 ? keepRuns : DEFAULT_BACKUP_KEEP
	const files = collect(paths, kind, selection)
	const includeBackups = kind === 'move' || selection.backups === 'take'
	const allRuns = includeBackups ? listBackupRuns(paths) : []
	const backupRuns = keep > 0 ? allRuns.slice(0, keep) : allRuns
	if (files.length === 0 && backupRuns.length === 0) throw new Error('没有可打包的内容')
	const folder = join(paths.runDir, kind === 'checkout' ? '退房' : '搬家')
	ensureDir(folder)
	const nonce = `${process.pid}-${Math.random().toString(16).slice(2, 10)}`
	const { fileName, file } = uniquePackageFile(folder, kind, now)
	const tmp = `${file}.tmp-${nonce}`
	const archiveTemp = join(folder, `.tmp-backups-${nonce}.tar.gz`)
	const archiveName = backupsArchiveName(now)
	const archiveRel = `${BACKUPS_ARCHIVE_DIR}/${archiveName}`
	const loadedFiles = []
	let archive = null
	let info = null
	let pruned = { keep, unlimited: false, removed: [], removedRunIds: [], removedCount: 0, removedFiles: 0, removedBytes: 0, keptRunIds: backupRuns.map((r) => r.runId), at: isoTime(now) }
	try {
		// 非备份文件读入内存（档案楼 / 人格 / 空间等）；备份不走这里。
		for (const f of files) loadedFiles.push({ ...f, data: readFileSync(f.abs) })
		if (backupRuns.length > 0) {
			try {
				archive = createBackupsArchiveFile({ paths, runs: backupRuns, file: archiveTemp, now, keepRuns: keep })
			} catch (e) {
				throw new Error(`备份归档生成失败：${String(e?.message ?? e)}`)
			}
		}
		const stats = countsOf(paths, loadedFiles, archive)
		const manifest = {
			format: PACKAGE_FORMAT,
			version: PACKAGE_VERSION,
			kind,
			createdAt: new Date(now).toISOString(),
			pluginVersion: pluginVersion(),
			homeName: homeName(paths),
			// 新包总带三间私人空间；旧包没有这个标记，覆盖入住时不清理旧三间。
			includesPrivateSpaces: true,
			// 公共区域属于「屋」：新 checkout 不带走；move 带走。
			includesPublicArea: kind === 'move' ? loadedFiles.some((f) => f.rel.startsWith(`${PUBLIC_AREA_NAME}/`)) : false,
			counts: stats,
			consent: consent ?? undefined,
			files: [
				...loadedFiles.map((f) => ({ path: f.rel, bytes: f.data.length, sha256: hashBuffer(f.data) })),
				...(archive ? [{ path: archiveRel, bytes: archive.bytes, sha256: archive.sha256, stored: true, backupArchive: true }] : []),
			],
		}
		if (kind === 'checkout') {
			manifest.checkoutPolicy = CHECKOUT_POLICY_VERSION
			manifest.selection = { audit: selection.audit, backups: selection.backups }
			manifest.includesAudit = selection.audit === 'take'
			manifest.includesBackups = selection.backups === 'take'
		}
		if (archive) {
			manifest.backups = {
				format: 'tar.gz',
				archive: archiveRel,
				fileName: archiveName,
				bytes: archive.bytes,
				sha256: archive.sha256,
				runCount: archive.runCount,
				fileCount: archive.fileCount,
				rawBytes: archive.rawBytes,
				runs: archive.manifest.runs,
				keepRuns: keep,
			}
		}
		const entries = [
			{ path: 'manifest.json', data: `${JSON.stringify(manifest, null, 2)}\n` },
			...loadedFiles.map((f) => ({ path: f.rel, data: f.data })),
			...(archive ? [{ path: archiveRel, file: archiveTemp }] : []),
		]
		// 流式写 zip：备份归档这一项 store（不再二次压缩），其余条目按旧逻辑 deflate。
		createZipFile(tmp, entries)
		renameSync(tmp, file)
		// 重新读包校验：清单、路径白名单、每个文件大小与 sha256、条目数、包字节数。
		if (typeof verify !== 'function') throw new Error('打包校验器不可用')
		let verified
		try {
			verified = verify(file, kind)
		} catch (e) {
			throw new Error(`行李包校验失败：${String(e?.message ?? e)}`)
		}
		if (!verified || !verified.manifest || verified.manifest.kind !== kind) throw new Error('行李包校验失败：清单不可读')
		if (verified.manifest.files.length !== manifest.files.length) throw new Error('行李包校验失败：文件数与清单不符')
		if (verified.entryCount !== manifest.files.length + 1) throw new Error('行李包校验失败：压缩包条目数与清单不符')
		const packageSha256 = sha256FileSync(file)
		if (verified.packageSha256 && verified.packageSha256 !== packageSha256) throw new Error('行李包校验失败：包 sha256 不一致')
		const packageBytes = statSync(file).size
		if (verified.fileBytes !== undefined && verified.fileBytes !== packageBytes) throw new Error('行李包校验失败：包大小不一致')
		info = {
			kind,
			file,
			fileName,
			bytes: packageBytes,
			sha256: packageSha256,
			createdAt: manifest.createdAt,
			counts: stats,
			homeName: manifest.homeName,
			selection,
			verifiedAt: isoTime(Date.now()),
		}
		// 校验通过后才裁旧备份；打包失败不会走到这里。
		if (pruneBackups) {
			pruned = pruneBackupRuns(paths, { keep, protect: backupRuns.map((r) => r.runId), now })
			if (pruned.removedCount > 0) {
				try {
					auditLog?.append?.({
						kind: 'house-backups-pruned',
						via: 'package',
						keep,
						removedCount: pruned.removedCount,
						removedRuns: pruned.removedRunIds,
						removedBytes: pruned.removedBytes,
						at: pruned.at,
					})
				} catch {
					// 审计写不进去不影响打包结果
				}
			}
		}
		const last = { version: 1, ...info, pruned: { removedCount: pruned.removedCount, removedRuns: pruned.removedRunIds, removedBytes: pruned.removedBytes } }
		writeJson(join(folder, 'last.json'), last)
		return { ...info, manifest, pruned, archive: manifest.backups ?? null }
	} catch (e) {
		// 打包失败：删掉本次半成品包与临时归档；一份备份都不删。
		try {
			rmSync(tmp, { force: true })
		} catch {
			// 忽略
		}
		try {
			if (existsSync(file) && !info) rmSync(file, { force: true })
		} catch {
			// 忽略
		}
		throw e
	} finally {
		try {
			rmSync(tmp, { force: true })
		} catch {
			// 忽略
		}
		try {
			rmSync(archiveTemp, { force: true })
		} catch {
			// 忽略
		}
	}
}

function parseManifest(manifestEntry) {
	let manifest
	try {
		manifest = JSON.parse(manifestEntry.data.toString('utf8'))
	} catch {
		throw new Error('manifest.json 不是合法 JSON')
	}
	if (manifest?.format !== PACKAGE_FORMAT) throw new Error('压缩包格式不对，不是《如我所书》的行李包')
	if (manifest.version !== PACKAGE_VERSION) throw new Error(`行李包版本不支持：${String(manifest.version)}`)
	if (!PACKAGE_KINDS.includes(manifest.kind)) throw new Error('行李包类型不对')
	if (!Array.isArray(manifest.files) || manifest.files.length === 0) throw new Error('行李包里没有文件清单')
	return manifest
}

/**
 * 统一的清单校验。`entries` 至少要有 { path, size, sha256 } 或 { path, data }。
 * @param {{ path: string, data?: Buffer, size?: number, sha256?: string }[]} entries
 * @param {'checkout'|'move'|undefined} expectedKind
 * @param {{ withData?: boolean }} [options]
 */
function validateHousePackage(entries, expectedKind = undefined, { withData = false } = {}) {
	const map = new Map(entries.map((e) => [e.path, e]))
	const manifestEntry = map.get('manifest.json')
	if (!manifestEntry) throw new Error('压缩包里没有 manifest.json，不是《如我所书》的行李包')
	const manifest = parseManifest(manifestEntry)
	if (expectedKind && manifest.kind !== expectedKind) {
		throw new Error(`这是${manifest.kind === 'move' ? '搬家' : '退房'}包，不是${expectedKind === 'move' ? '搬家' : '退房'}包`)
	}
	if (manifest.files.length + 1 !== entries.length) throw new Error('行李包里有清单之外的文件')
	const listed = new Set()
	const output = []
	for (const item of manifest.files) {
		const rel = safeZipPath(item?.path)
		if (!allowedForPackagePath(rel, manifest.kind, manifest)) throw new Error(`行李包里有不允许入住的路径：${rel}`)
		if (listed.has(rel)) throw new Error(`行李包清单里有重复路径：${rel}`)
		listed.add(rel)
		const entry = map.get(rel)
		if (!entry) throw new Error(`行李包缺少文件：${rel}`)
		const size = typeof entry.size === 'number' ? entry.size : entry.data?.length
		if (size !== item.bytes) throw new Error(`行李包文件大小不符：${rel}`)
		const sha = typeof entry.sha256 === 'string' && entry.sha256 !== '' ? entry.sha256 : hashBuffer(entry.data)
		if (sha !== item.sha256) throw new Error(`行李包文件校验失败：${rel}`)
		if (withData) output.push({ path: rel, data: entry.data })
	}
	if (manifest.backups !== undefined) {
		const archive = safeZipPath(manifest.backups?.archive)
		if (!archive.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) throw new Error('行李包里的备份归档路径不在 备份/ 下')
		if (!listed.has(archive)) throw new Error('行李包清单缺少备份归档')
		if (!manifest.backups.sha256 || !manifest.backups.bytes || !Number.isInteger(manifest.backups.runCount)) throw new Error('行李包里的备份归档信息不完整')
		const entry = map.get(archive)
		if (entry && typeof entry.size === 'number' && entry.size !== manifest.backups.bytes) throw new Error('行李包里的备份归档大小不符')
	}
	return { manifest, entries: output, legacyCheckout: isLegacyCheckout(manifest) }
}

/**
 * 读包并校验 manifest：只接受 manifest 里列出的文件，大小与 sha256 都要对上。
 * 适合小包（内存里读整份 zip）；大包（含备份归档）用 verifyHousePackageFile 流式校验。
 * @param {Buffer} buffer
 * @param {'checkout'|'move'|undefined} expectedKind
 */
export function readHousePackage(buffer, expectedKind = undefined, options = {}) {
	const entries = readZip(buffer, options)
	const { manifest, entries: output, legacyCheckout } = validateHousePackage(entries, expectedKind, { withData: true })
	return { manifest, entries: output, legacyCheckout }
}

/**
 * 流式读包校验（不把整个 zip / 大归档读进内存）：逐条验大小、CRC、sha256、条目数、
 * 清单路径白名单；返回 manifest 与整包 sha256 / 大小。checkin 的重新校验、确认交付前
 * 校验、以及 createHousePackage 自己的打包后校验都用它。
 *
 * @param {string} file
 * @param {'checkout'|'move'|undefined} expectedKind
 */
export function verifyHousePackageFile(file, expectedKind = undefined) {
	const zip = readZipFile(file, {
		capture: ['manifest.json'],
		maxEntryBytes: BIG_ZIP_LIMIT,
		maxTotalBytes: BIG_ZIP_LIMIT,
	})
	const manifestEntry = zip.entries.find((e) => e.path === 'manifest.json')
	if (!manifestEntry?.data) throw new Error('压缩包里没有 manifest.json，不是《如我所书》的行李包')
	const { manifest, legacyCheckout } = validateHousePackage(zip.entries, expectedKind, { withData: false })
	return {
		manifest,
		legacyCheckout,
		entryCount: zip.entries.length,
		totalBytes: zip.totalBytes,
		fileBytes: statSync(file).size,
		packageSha256: sha256FileSync(file),
		archive: manifest.backups ?? null,
	}
}

/** 这个家现在有没有东西：人格是否还是模板、档案楼有没有段、钥匙扣有没有条目。 */
export function inspectHome(paths) {
	const memoryFiles = (dir) => {
		if (!existsSync(dir)) return 0
		return walkFiles(dir).filter((f) => f.endsWith('.md')).length
	}
	const spaceFiles = (dir) => (existsSync(dir) ? walkFiles(dir).length : 0)
	const segments = memoryFiles(paths.segmentsDir)
	const originals = memoryFiles(paths.originalsDir)
	const attic = memoryFiles(paths.atticSegmentsDir) + memoryFiles(paths.atticOriginalsDir)
	const shared = memoryFiles(paths.sharedDir)
	const privateDiary = memoryFiles(paths.privateDir)
	const spaces = spaceFiles(paths.treasureDir) + spaceFiles(paths.homeDir) + spaceFiles(paths.blackboxDir)
	const publicArea = spaceFiles(paths.publicAreaDir)
	let keyring = 0
	try {
		keyring = loadKeyring(paths).entries.length
	} catch {
		keyring = 0
	}
	let personaChanged = 0
	for (const [kind, template] of Object.entries(PERSONA_TEMPLATES)) {
		const file = paths.persona(kind)
		if (!existsSync(file)) continue
		const text = readFileSync(file, 'utf8')
		if (text.trim() === '') continue
		if (text !== template) personaChanged++
	}
	return {
		pristine: segments + originals + attic + shared + privateDiary + keyring + personaChanged + spaces + publicArea === 0,
		segments,
		originals,
		attic,
		shared,
		private: privateDiary,
		keyring,
		persona: personaChanged,
		spaces,
		publicArea,
	}
}

/** 入住前确认目标路径上没有符号链接：不让压缩包借本机已有的软链接写到根外。 */
function assertNoSymlink(paths, rel) {
	const parts = rel.split('/')
	let current = paths.root
	for (let i = 0; i < parts.length; i++) {
		current = join(current, parts[i])
		if (!existsSync(current)) continue
		let st
		try {
			st = lstatSync(current)
		} catch {
			continue
		}
		if (st.isSymbolicLink()) throw new Error(`入住路径上有符号链接，拒绝写入：${parts.slice(0, i + 1).join('/')}`)
	}
}

/**
 * 覆盖入住前给旧档案留一份安全备份（只含会被清掉的人格 / 档案楼 / 索引 / 空间等）。
 * 不裁剪备份（pruneBackups: false），也不带备份归档——它是入住流程的一部分，不是退房。
 *
 * 注意：旧 checkout 包（0.2.3，无 checkoutPolicy）覆盖时会按旧行为清掉目标家的
 * 公共区域 / 0 级宪法；这份安全备份也必须把它们（以及旧 checkout 的精确设置）装进去，
 * 否则「旧包覆盖」会先删掉没备份的东西。所以 legacy 分支按旧退房包的边界单独打一份。
 */
function backupBeforeReplace(paths, now, { legacyCheckout = false } = {}) {
	ensureDir(paths.backupDir)
	const stamp = new Date(now).toISOString().replace(/[-:T]/g, '').slice(0, 14)
	let target = join(paths.backupDir, `入住前-${stamp}.zip`)
	let n = 2
	while (existsSync(target)) target = join(paths.backupDir, `入住前-${stamp}-${n++}.zip`)
	if (legacyCheckout) {
		// 旧退房包覆盖会清公共区域 / 0级宪法：安全备份按旧退房包的内容来，保证可还原。
		const picked = []
		for (const abs of walkFiles(paths.root)) {
			const rel = toPosix(relative(paths.root, abs))
			if (rel === '') continue
			if (rel === BACKUPS_ARCHIVE_DIR || rel.startsWith(`${BACKUPS_ARCHIVE_DIR}/`)) continue
			if (rel === '审计' || rel.startsWith('审计/')) continue
			const ok =
				LEGACY_CHECKOUT_PREFIXES.some((p) => rel === p.slice(0, -1) || rel.startsWith(p)) ||
				rel === CHECKOUT_LEGACY_CONSTITUTION ||
				CHECKOUT_EXACT.includes(rel)
			if (!ok) continue
			picked.push({ abs, rel })
		}
		picked.sort((a, b) => a.rel.localeCompare(b.rel, 'zh-Hans-CN'))
		const loaded = picked.map((f) => ({ ...f, data: readFileSync(f.abs) }))
		const manifest = {
			format: PACKAGE_FORMAT,
			version: PACKAGE_VERSION,
			kind: 'checkout',
			createdAt: new Date(now).toISOString(),
			pluginVersion: pluginVersion(),
			homeName: homeName(paths),
			includesPrivateSpaces: true,
			includesPublicArea: loaded.some((f) => f.rel.startsWith(`${PUBLIC_AREA_NAME}/`)),
			counts: countsOf(paths, loaded, null),
			files: loaded.map((f) => ({ path: f.rel, bytes: f.data.length, sha256: hashBuffer(f.data) })),
		}
		const tmp = `${target}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 8)}`
		try {
			createZipFile(tmp, [
				{ path: 'manifest.json', data: `${JSON.stringify(manifest, null, 2)}\n` },
				...loaded.map((f) => ({ path: f.rel, data: f.data })),
			])
			renameSync(tmp, target)
		} finally {
			try {
				rmSync(tmp, { force: true })
			} catch {
				// 忽略
			}
		}
		return { file: target, bytes: statSync(target).size, sha256: sha256FileSync(target) }
	}
	const info = createHousePackage({ paths, kind: 'checkout', now, audit: 'leave', backups: 'leave', pruneBackups: false })
	writeFileAtomic(target, readFileSync(info.file), { mode: 0o600 })
	return { file: target, bytes: info.bytes, sha256: info.sha256 }
}

/**
 * 入住：把包里的文件写进当前根目录。
 *
 * - 空家（只有模板）直接展开；已有档案必须显式 `replace: true`，会先把现有内容打一份
 *   备份到 `备份/入住前-*.zip`；
 * - 新 checkout 包：只带人，不清、不写目标家已有的 公共区域/ 与 0级宪法/；运行设置按
 *   包内容处理（包里没有的那一项不动）；
 * - 旧 checkout 包（0.2.3，无 checkoutPolicy）：沿用旧行为（清 人格/档案楼/钥匙扣/索引/
 *   0级宪法、包含的私人空间与公共区域；旧包不含私人空间时保留目标住处名；旧的精确设置
 *   覆盖逻辑照旧）；
 * - 包里有备份归档时：先校验归档，入住时逐文件验 sha256 后还原到 `备份/<runId>/...`
 *   （归档本身不留在新家）；`restoreBackups: false` 时保留归档文件供手动还原；
 * - 只写允许前缀，绝不跟随符号链接。
 */
async function performCheckin({ paths, manifest, entries, legacyCheckout, replace, now, restoreBackups }) {
		const newCheckout = manifest.kind === 'checkout' && !legacyCheckout
		const includesPrivateSpaces = manifest.includesPrivateSpaces === true
		const includesPublicArea =
			manifest.includesPublicArea === true ||
			(manifest.kind === 'move' && manifest.files.some((f) => typeof f?.path === 'string' && f.path.startsWith(`${PUBLIC_AREA_NAME}/`)))

		// 先做完整预检：路径、前缀、符号链接都过了再动现有档案。
		// 这样恶意包不会出现「删了一半、写到一半才报错」的半个家。
		const prepared = entries.map((entry) => {
			const rel = safeZipPath(entry.path)
			const ok = manifest.kind === 'move' ? allowedForPackagePath(rel, 'move', manifest) : allowedForPackagePath(rel, 'checkout', manifest)
			if (!ok) throw new Error(`行李包里有不允许入住的路径：${rel}`)
			assertNoSymlink(paths, rel)
			return { rel, data: entry.data, file: entry.file }
		})
		const archiveRel = manifest.backups ? safeZipPath(manifest.backups.archive) : ''
		const archiveEntry = archiveRel ? prepared.find((p) => p.rel === archiveRel) : null
		if (archiveRel && !archiveEntry) throw new Error('行李包缺少备份归档文件')
		const archiveSourceValue = archiveEntry ? archiveEntry.file || archiveEntry.data : null
		if (archiveEntry && !archiveSourceValue) throw new Error('行李包缺少备份归档文件')
		// 归档先完整校验一遍（文件数、大小、sha256），失败时不碰现有档案。
		let archiveCheck = null
		if (archiveEntry) {
			try {
				archiveCheck = await verifyBackupsArchive(archiveSourceValue)
			} catch (e) {
				throw new Error(`备份归档校验失败：${String(e?.message ?? e)}`)
			}
			if (
				archiveCheck.runCount !== manifest.backups.runCount ||
				archiveCheck.fileCount !== manifest.backups.fileCount ||
				archiveCheck.rawBytes !== manifest.backups.rawBytes
			) {
				throw new Error('备份归档与行李包清单不一致')
			}
		}
		const writeEntries = prepared.filter((p) => p.rel !== archiveRel)

		const before = inspectHome(paths)
		if (manifest.kind === 'move' && !before.pristine) {
			throw new Error(
				`搬家包只能入住空家；当前家已有档案（记忆段 ${before.segments}、原文 ${before.originals}、钥匙扣 ${before.keyring}、人格改动 ${before.persona}、私人空间 ${before.spaces}）。请使用退房行李包，或换一个空家。`,
			)
		}
		if (!before.pristine && replace !== true) {
			throw new Error(
				`这个家已经有档案了（记忆段 ${before.segments}、原文 ${before.originals}、钥匙扣 ${before.keyring}、人格改动 ${before.persona}、私人空间 ${before.spaces}）。` +
					'确认要覆盖的话，请勾选「覆盖现有档案（先自动备份）」。',
			)
		}
		let backup = null
		if (!before.pristine) backup = backupBeforeReplace(paths, now, { legacyCheckout: manifest.kind === 'checkout' && legacyCheckout })

		const topDirs = ['人格', '档案楼', '阁楼', '钥匙扣', '索引']
		if (newCheckout) {
			// 新退房包：只清「人」的目录；公共区域 / 0级宪法 / 审计 / 备份 都不清（包里也不会带公共区域/宪法）。
			if (includesPrivateSpaces) topDirs.push(...CHECKOUT_SPACE_DIRS)
		} else {
			// 旧 checkout 与 move：保留旧行为。
			topDirs.push('0级宪法')
			if (includesPrivateSpaces) topDirs.push(...CHECKOUT_SPACE_DIRS)
			if (includesPublicArea) topDirs.push(PUBLIC_AREA_NAME)
		}
		if (!before.pristine) {
			for (const name of topDirs) rmSync(join(paths.root, name), { recursive: true, force: true })
			if (newCheckout) {
				// 运行设置按包内容处理：包里没有的那一项（例如没有 terms.json）不动目标家已有的。
				const incoming = new Set(writeEntries.map((e) => e.rel))
				for (const rel of CHECKOUT_EXACT) {
					if (incoming.has(rel)) rmSync(join(paths.root, ...rel.split('/')), { force: true })
				}
			} else {
				for (const rel of CHECKOUT_EXACT) {
					// 旧包（没有 includesPrivateSpaces）覆盖时保留目的地已有的住处名；新包才整组替换。
					if (rel === '运行/spaces.json' && !includesPrivateSpaces) continue
					rmSync(join(paths.root, ...rel.split('/')), { force: true })
				}
			}
		}

		let imported = 0
		let bytes = 0
		for (const entry of writeEntries) {
			if (!entry.data) throw new Error(`行李包缺少文件：${entry.rel}`)
			const abs = join(paths.root, ...entry.rel.split('/'))
			writeFileAtomic(abs, entry.data, { mode: 0o600 })
			imported++
			bytes += entry.data.length
		}
		let restoredBackups = null
		if (archiveEntry) {
			if (restoreBackups) {
				try {
					restoredBackups = await restoreBackupsArchive(archiveSourceValue, paths.root)
				} catch (e) {
					throw new Error(`备份还原失败：${String(e?.message ?? e)}`)
				}
				imported += restoredBackups.fileCount
				bytes += restoredBackups.rawBytes
				writeJson(join(paths.backupDir, '归档还原记录.json'), {
					version: 1,
					restoredAt: isoTime(now),
					archive: archiveRel,
					archiveSha256: manifest.backups.sha256,
					runs: restoredBackups.runs,
					runCount: restoredBackups.runCount,
					fileCount: restoredBackups.fileCount,
					rawBytes: restoredBackups.rawBytes,
				})
			} else {
				// 选择手动还原：把归档原样放进 备份/，里面带清单与 restore-backups.mjs。
				const abs = join(paths.root, ...archiveRel.split('/'))
				if (archiveEntry.data) writeFileAtomic(abs, archiveEntry.data, { mode: 0o600 })
				else {
					ensureDir(dirname(abs))
					copyFileSync(archiveEntry.file, abs)
				}
				imported++
				bytes += archiveEntry.data ? archiveEntry.data.length : statSync(archiveEntry.file).size
			}
		}
		if (existsSync(paths.segmentsDir)) {
			try {
				rebuildIndex(paths)
			} catch {
				// 索引重建失败不影响入住本身；下次检索会按现有段重建
			}
		}
		return {
			kind: manifest.kind,
			imported,
			bytes,
			backup,
			before,
			after: inspectHome(paths),
			homeName: manifest.homeName ?? '',
			createdAt: manifest.createdAt,
			legacyCheckout,
			restoredBackups: restoredBackups
				? { runCount: restoredBackups.runCount, fileCount: restoredBackups.fileCount, rawBytes: restoredBackups.rawBytes, runs: restoredBackups.runs }
				: null,
			backupArchive: archiveRel || null,
		}
}

/**
 * 入住（内存里的整份包）：适合 ≤ 十几 MB 的包（界面 base64 路线）。含大备份归档的包
 * 会超过 readZip 的 64 MB 单条 / 256 MB 总量保护，请用 checkinHousePackageFromFile。
 * @param {{ paths: any, buffer: Buffer, replace?: boolean, now?: number, restoreBackups?: boolean }} input
 */
export async function checkinHousePackage({ paths, buffer, replace = false, now = Date.now(), restoreBackups = true }) {
	// 入住会删旧档案再写新档案：必须和 智能体的写入、另一个入住请求排在同一条锁上。
	return withRootLock(paths.root, () => {
		const { manifest, entries, legacyCheckout } = readHousePackage(buffer)
		return performCheckin({
			paths,
			manifest,
			entries: entries.map((e) => ({ path: e.path, data: e.data })),
			legacyCheckout,
			replace,
			now,
			restoreBackups,
		})
	})
}

/**
 * 入住（磁盘上的包文件）：流式读包、不把大备份归档读进内存，适合含最新 15 份备份的
 * 大包（真实数据常 >2 GB 原始日志 / 数百 MB 压缩归档）。
 *
 * 做法：
 *   1. verifyHousePackageFile 流式校验整包（每个条目大小 / CRC / sha256 / 清单）；
 *   2. 只把非归档条目读进内存（人格、档案楼、空间等），归档条目用 extractZipEntryToFile
 *      流式解到临时文件（不经过内存）；
 *   3. 校验归档清单与每个文件 sha256 后，逐文件还原到 `备份/<runId>/...`；
 *   4. 临时归档在结束时清掉。
 *
 * @param {{ paths: any, file: string, replace?: boolean, now?: number, restoreBackups?: boolean }} input
 */
export async function checkinHousePackageFromFile({ paths, file, replace = false, now = Date.now(), restoreBackups = true }) {
	if (typeof file !== 'string' || file.trim() === '') throw new Error('没有提供行李包文件路径')
	if (!existsSync(file)) throw new Error('行李包文件不存在')
	return withRootLock(paths.root, async () => {
		const verified = verifyHousePackageFile(file)
		const manifest = verified.manifest
		const archiveRel = manifest.backups ? safeZipPath(manifest.backups.archive) : ''
		const listed = manifest.files.map((f) => safeZipPath(f.path))
		// 归档条目故意不 capture：它可能几百 MB，走临时文件流式处理。
		const capture = ['manifest.json', ...listed.filter((p) => p !== archiveRel)]
		const zip = readZipFile(file, { capture, maxEntryBytes: BIG_ZIP_LIMIT, maxTotalBytes: BIG_ZIP_LIMIT })
		const validated = validateHousePackage(zip.entries, undefined, { withData: false })
		const byPath = new Map(zip.entries.map((e) => [e.path, e]))
		let tempArchive = ''
		try {
			const entries = []
			for (const item of manifest.files) {
				const rel = safeZipPath(item.path)
				if (rel === archiveRel) {
					ensureDir(paths.runDir)
					tempArchive = join(paths.runDir, `.tmp-checkin-${process.pid}-${Math.random().toString(16).slice(2, 8)}.tar.gz`)
					extractZipEntryToFile(file, rel, tempArchive)
					if (statSync(tempArchive).size !== manifest.backups.bytes) throw new Error('备份归档大小不符')
					entries.push({ path: rel, file: tempArchive })
					continue
				}
				const entry = byPath.get(rel)
				if (!entry?.data) throw new Error(`行李包缺少文件：${rel}`)
				entries.push({ path: rel, data: entry.data })
			}
			return await performCheckin({
				paths,
				manifest,
				entries,
				legacyCheckout: validated.legacyCheckout,
				replace,
				now,
				restoreBackups,
			})
		} finally {
			if (tempArchive) {
				try {
					rmSync(tempArchive, { force: true })
				} catch {
					// 忽略清理失败
				}
			}
		}
	})
}

export { CHECKOUT_EXACT }
