/**
 * 运行 → 搬家：整屋打包、双方同意的退房、换机后一键入住。
 * @module
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ArchiveChoice, CheckinResult, MovingView as MovingState, PackageSummary } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, Modal, Panel, fmtBytes, fmtTime } from './primitives.tsx'

const msg = (e: unknown) => String((e as Error)?.message ?? e)

type ArchiveGateKind = 'move' | 'request' | 'approve' | 'retry'

const ARCHIVE_GATE: Record<ArchiveGateKind, { title: string; archive: string; direct: string }> = {
	move: { title: '打包整屋前，先归档吗？', archive: '先归档，再打包', direct: '直接打包' },
	request: { title: '发起退房前，先归档吗？', archive: '先归档，再发起退房', direct: '直接发起退房' },
	approve: { title: '同意并打包前，先归档吗？', archive: '先归档，再同意并打包', direct: '直接同意并打包' },
	retry: { title: '重新打包行李前，先归档吗？', archive: '先归档，再重新打包', direct: '直接重新打包' },
}

function archiveErrorText(error: unknown): string {
	if (typeof error === 'string') return error
	if (error && typeof error === 'object' && 'error' in error) return String((error as { error?: unknown }).error ?? '未知错误')
	return '未知错误'
}

function bytesText(n?: number): string {
	const value = Number(n) || 0
	if (value < 1024) return value + ' B'
	if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB'
	return (value / 1048576).toFixed(1) + ' MB'
}

const ARCHIVE_CHOICE_LABEL: Record<ArchiveChoice, string> = {
	leave: '留在旧屋',
	take: '装进行李包',
	destroy: '交付后删旧屋那份',
}

function selectionText(selection?: { audit?: ArchiveChoice; backups?: ArchiveChoice } | null): string {
	const audit = selection?.audit ?? 'leave'
	const backups = selection?.backups ?? 'leave'
	return `审计/：${ARCHIVE_CHOICE_LABEL[audit]}；备份/：${ARCHIVE_CHOICE_LABEL[backups]}`
}

function ArchiveChoicePicker(props: {
	name: string
	title: string
	sub: string
	value: ArchiveChoice
	disabled?: boolean
	onChange: (value: ArchiveChoice) => void
}) {
	return (
		<div className="checkout-choice">
			<div className="checkout-choice-head">
				<strong>{props.title}</strong>
				<span className="muted">{props.sub}</span>
			</div>
			<div className="checkout-choice-options" role="radiogroup" aria-label={props.title}>
				{(['leave', 'take', 'destroy'] as ArchiveChoice[]).map((choice) => (
					<label key={choice} className={['checkout-choice-option', props.value === choice ? 'active' : ''].filter(Boolean).join(' ')}>
						<input
							type="radio"
							name={props.name}
							checked={props.value === choice}
							disabled={props.disabled}
							onChange={() => props.onChange(choice)}
						/>
						<span>{ARCHIVE_CHOICE_LABEL[choice]}</span>
					</label>
				))}
			</div>
		</div>
	)
}

function readBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onerror = () => reject(new Error('读文件失败'))
		reader.onload = () => {
			const text = String(reader.result ?? '')
			const comma = text.indexOf(',')
			resolve(comma >= 0 ? text.slice(comma + 1) : '')
		}
		reader.readAsDataURL(file)
	})
}

function downloadBase64(fileName: string, base64?: string) {
	if (!base64) return
	const binary = atob(base64)
	const bytes = new Uint8Array(binary.length)
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
	const blob = new Blob([bytes], { type: 'application/zip' })
	const url = URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = url
	a.download = fileName
	a.click()
	setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function MovingView(props: ViewProps) {
	const { service, toast, confirm, refresh, timeZone, navigate } = props
	const [view, setView] = useState<MovingState | null>(null)
	const [reason, setReason] = useState('')
	const [busy, setBusy] = useState('')
	const [gate, setGate] = useState<ArchiveGateKind | null>(null)
	const [gateError, setGateError] = useState('')
	const [picked, setPicked] = useState<{ name: string; base64: string; summary: PackageSummary } | null>(null)
	const [replace, setReplace] = useState(false)
	const [targetRoot, setTargetRoot] = useState('')
	const [checkin, setCheckin] = useState<CheckinResult | null>(null)
	const [sealArmed, setSealArmed] = useState(false)
	const [sealNote, setSealNote] = useState('')
	const [auditChoice, setAuditChoice] = useState<ArchiveChoice>('leave')
	const [backupsChoice, setBackupsChoice] = useState<ArchiveChoice>('leave')
	const fileRef = useRef<HTMLInputElement>(null)
	const loadSeq = useRef(0)
	/** 确认交付后界面桥可能已关闭（独立桥页面）；不再轮询，也不再把网络失败弹成 toast。 */
	const retiredRef = useRef(false)

	const load = useCallback(async () => {
		if (retiredRef.current) return
		const seq = ++loadSeq.current
		try {
			const next = await service.moving()
			if (seq === loadSeq.current) setView(next)
		} catch (e) {
			if (seq === loadSeq.current && !retiredRef.current) toast('读取搬家状态失败：' + msg(e), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		let timer: ReturnType<typeof setInterval> | undefined
		const start = () => {
			if (timer) clearInterval(timer)
			timer = setInterval(() => void load(), 2000)
		}
		const stop = () => {
			if (timer) clearInterval(timer)
			timer = undefined
		}
		const onVisibility = () => {
			if (document.hidden) {
				stop()
			} else {
				void load()
				start()
			}
		}
		void load()
		start()
		document.addEventListener('visibilitychange', onVisibility)
		return () => {
			stop()
			document.removeEventListener('visibilitychange', onVisibility)
		}
	}, [load])

	const run = async (name: string, task: () => Promise<void>) => {
		setBusy(name)
		try {
			await task()
		} catch (e) {
			toast(msg(e), 'err')
		} finally {
			setBusy('')
			await load()
		}
	}

	const openGate = (kind: ArchiveGateKind) => {
		setGateError('')
		setGate(kind)
	}

	const closeGate = () => {
		if (busy === 'archive') return
		setGate(null)
		setGateError('')
	}

	const doExportMove = () =>
		run('move', async () => {
			const res = await service.exportMove()
			if (res.needsConsent) {
				// 黑盒里有文件：不能直接打包，按约定要先经主会话同意（agree_house_move）
				toast('黑盒里有 ' + res.blackbox.files + ' 个文件：整屋快照按约定包含黑盒，要先等主会话同意；已递小纸条给它', 'info')
				await refresh()
				return
			}
			const info = res as { fileName: string; bytes: number }
			toast('整屋已打包：' + info.fileName + '（' + bytesText(info.bytes) + '）', 'ok')
			const dl = await service.downloadMove()
			if (dl.tooLarge) {
				toast('包太大，没有自动下载；文件在 ' + (dl.file ?? '运行/搬家/') + '，请直接从磁盘取。', 'info')
			} else {
				downloadBase64(dl.fileName, dl.base64)
			}
		})

	const cancelMoveExport = () =>
		confirm({
			title: '撤回整屋导出申请',
			body: <p>这条申请会作废；主会话之后再同意也不会打包。想导出可以重新申请。</p>,
			onOk: () =>
				void run('cancelMoveExport', async () => {
					await service.cancelMoveExport({ reason })
					toast('已撤回整屋导出申请', 'ok')
					await refresh()
				}),
		})

	const exportMove = () => openGate('move')

	const downloadMove = () =>
		run('downloadMove', async () => {
			const dl = await service.downloadMove()
			if (dl.tooLarge) toast('整屋包太大（' + bytesText(dl.bytes) + '），请直接从 ' + (dl.file ?? '运行/搬家/') + ' 取。', 'info')
			else {
				downloadBase64(dl.fileName, dl.base64)
				toast('整屋包已开始下载', 'ok')
			}
		})

	const doRequestCheckout = () =>
		run('request', async () => {
			const res = await service.requestCheckout({ reason, audit: auditChoice, backups: backupsChoice })
			toast(res.request?.by === 'admin' ? '已发起退房，等主会话同意' : '已同意退房', 'ok')
			setReason('')
		})

	const requestCheckout = () => openGate('request')

	const doApprove = (ok: boolean) =>
		run(ok ? 'approve' : 'deny', async () => {
			const res = await service.approveCheckout({
				approve: ok,
				reason,
				...(ok ? { audit: auditChoice, backups: backupsChoice } : {}),
			})
			if (res.packageError) toast('双方已同意，但打包失败：' + res.packageError, 'err')
			else toast(ok ? '已同意退房' : '已驳回退房', 'ok')
			setReason('')
		})

	const doConfirmDelivered = () =>
		run('confirmDelivery', async () => {
			const res = await service.confirmCheckoutDelivered()
			// 确认交付后界面桥会被关闭、令牌作废（独立桥页面无法再请求）；用返回值就地更新界面。
			retiredRef.current = true
			setView((prev) =>
				prev
					? {
							...prev,
							checkout: { ...prev.checkout, request: res.request },
							seal: res.seal,
							backups: res.destroyed?.backups ? { ...prev.backups, totalRuns: 0, keptRuns: 0, excessRuns: 0, totalBytes: 0, keptBytes: 0, excessBytes: 0, overLimit: false } : prev.backups,
						}
					: prev,
			)
			if (res.alreadyDelivered) {
				toast('已经确认交付过了（重复确认是幂等的）', 'info')
				return
			}
			const destroyed: string[] = []
			if (res.destroyed?.audit) destroyed.push('审计/')
			if (res.destroyed?.backups) destroyed.push('备份/')
			toast(
				'已确认收到行李包：原屋永久封存（不可逆）、界面桥令牌已作废。' +
					(destroyed.length > 0 ? ' 已删旧屋的 ' + destroyed.join('、') + '。' : '') +
					' 需要下载包时，内嵌界面（Remote 只读通道）仍可取到。',
				'ok',
			)
		})

	const confirmDelivered = () => {
		const sel = request?.selection ?? { audit: auditChoice, backups: backupsChoice }
		const destroyAudit = sel.audit === 'destroy'
		const destroyBackups = sel.backups === 'destroy'
		confirm({
			title: '确认已收到行李包？确认后旧屋永久封存（不可逆）',
			body: (
				<div className="stack">
					<p className="note">
						请先把行李包保存到你拿得到的地方（已下载，或确认能从界面/磁盘取到）。确认交付后：
					</p>
					<ul className="note">
						<li>
							旧屋立刻<strong>永久封存</strong>（sealed + retired / irreversible），以后不能解除；
						</li>
						<li>界面桥关闭、令牌作废、运行/ui-bridge.json 删除；后台调度器与待投通知停止；</li>
						<li>
							{destroyAudit || destroyBackups
								? `按你的 destroy 选择，旧屋的 ${[destroyAudit ? '审计/' : '', destroyBackups ? '备份/' : ''].filter(Boolean).join(' 与 ')} 此时才会被删除；`
								: '没有选 destroy：旧屋的 审计/ 与 备份/ 都保留（备份保留 ' + (view?.backups?.unlimited ? '全部' : '最新 ' + (view?.backups?.limit ?? 15) + ' 份') + '）；'}
						</li>
						<li>退房状态变为 delivered；内嵌界面仍可只读查看与下载包。</li>
					</ul>
					<p className="note note-danger">这一步不可撤销。确认已经拿到行李包再点。</p>
				</div>
			),
			onOk: () => void doConfirmDelivered(),
		})
	}

	const approve = (ok: boolean) => {
		if (ok) openGate('approve')
		else void doApprove(false)
	}

	const cancel = () =>
		confirm({
			title: '撤回退房申请',
			body: <p>这条申请会作废，双方都需要重新发起。已经生成的行李包不受影响。</p>,
			onOk: () =>
				void run('cancel', async () => {
					await service.cancelCheckout({ reason })
					setReason('')
					toast('已撤回退房申请', 'ok')
				}),
		})

	const doRetry = () =>
		run('retry', async () => {
			await service.retryCheckoutPackage({ reason })
			toast('行李包已重新生成', 'ok')
		})

	const retry = () => openGate('retry')

	const downloadCheckout = () =>
		run('download', async () => {
			const dl = await service.downloadCheckout()
			if (dl.tooLarge) toast('行李包太大（' + bytesText(dl.bytes) + '），请直接从 ' + (dl.file ?? '运行/退房/') + ' 取。', 'info')
			else {
				downloadBase64(dl.fileName, dl.base64)
				toast('行李包已开始下载', 'ok')
			}
		})

	const archiveOnly = () =>
		run('archiveOnly', async () => {
			const report = await service.rofmRun({ dryRun: false })
			const errors = Array.isArray(report.errors) ? report.errors : []
			if (errors.length > 0) throw new Error('rofm 有 ' + errors.length + ' 个错误：' + archiveErrorText(errors[0]))
			if (report.skipped) throw new Error('rofm 跳过：' + report.skipped)
			toast('rofm 归档完成，档案楼与索引已更新', 'ok')
		})

	const executeGate = async (kind: ArchiveGateKind) => {
		if (kind === 'move') await doExportMove()
		else if (kind === 'request') await doRequestCheckout()
		else if (kind === 'approve') await doApprove(true)
		else await doRetry()
	}

	const directGate = () => {
		if (!gate || busy) return
		const kind = gate
		setGate(null)
		setGateError('')
		void executeGate(kind)
	}

	const archiveThen = async () => {
		if (!gate || busy) return
		const kind = gate
		setGateError('')
		setBusy('archive')
		try {
			const report = await service.rofmRun({ dryRun: false })
			const errors = Array.isArray(report.errors) ? report.errors : []
			if (errors.length > 0) {
				setGateError('rofm 有 ' + errors.length + ' 个错误，没有继续：' + archiveErrorText(errors[0]))
				toast('rofm 归档有错误，没有继续。', 'err')
				return
			}
			if (report.skipped) {
				setGateError('rofm 跳过：' + report.skipped)
				toast('rofm 跳过了归档，没有继续。', 'err')
				return
			}
			setGate(null)
			toast('rofm 归档完成，继续下一步', 'ok')
			await executeGate(kind)
		} catch (e) {
			setGateError('rofm 归档失败：' + msg(e))
			toast('rofm 归档失败：' + msg(e), 'err')
		} finally {
			setBusy('')
			await load()
		}
	}

	const pickFile = async (file: File | undefined) => {
		if (!file) return
		setCheckin(null)
		setReplace(false)
		if (!/\.zip$/i.test(file.name)) {
			toast('只支持 .zip 行李包', 'err')
			return
		}
		if (file.size > 9 * 1024 * 1024) {
			toast('行李包太大（上限 9 MB；更大的包请直接从磁盘解压入住）', 'err')
			return
		}
		setBusy('inspect')
		try {
			const base64 = await readBase64(file)
			const summary = await service.inspectPackage({ fileName: file.name, base64 })
			setPicked({ name: file.name, base64, summary })
			toast('行李包校验通过：' + (summary.kind === 'move' ? '整屋搬家包' : '退房行李包'), 'ok')
		} catch (e) {
			setPicked(null)
			toast('这个包不能入住：' + msg(e), 'err')
		} finally {
			setBusy('')
			if (fileRef.current) fileRef.current.value = ''
		}
	}

	const doCheckin = () =>
		run('checkin', async () => {
			if (!picked) return
			const target = targetRoot.trim()
			const res = await service.checkinPackage({ fileName: picked.name, base64: picked.base64, replace, targetRoot: target || undefined })
			setCheckin(res)
			setPicked(null)
			setTargetRoot('')
			if (res.rootChangedTo) toast('已入住到新家：' + res.rootChangedTo + '；重启 DSH 后生效', 'ok')
			else toast('入住完成：导入 ' + res.imported + ' 个文件' + (res.backup ? '，原档案已备份' : ''), 'ok')
			await refresh()
		})

	const doSeal = () =>
		run('seal', async () => {
			const res = await service.sealHome({ note: sealNote })
			setSealArmed(false)
			setSealNote('')
			if (res.changed) toast('原屋已封存（只读）；需要时随时可以解除封存', 'ok')
			else toast('这个家已经是封存状态', 'info')
			await refresh()
		})

	const doUnseal = () =>
		run('unseal', async () => {
			const res = await service.unsealHome()
			if (res.changed) toast('已解除封存，这个家恢复可写', 'ok')
			else toast('这个家本来就没有封存', 'info')
			await refresh()
		})

	const request = view?.checkout.request ?? null
	const packageInfo = request?.package ?? null
	const moveReq = view?.moveExport?.request ?? null
	const moveBlackbox = view?.moveExport?.blackbox ?? { files: 0, bytes: 0 }
	const backups = view?.backups ?? null
	const backupUsage = view?.archiveUsage?.backups ?? null
	const auditUsage = view?.archiveUsage?.audit ?? { bytes: 0, files: 0 }
	const backupKeepLabel = backups?.unlimited ? '全部' : String(backups?.limit ?? 15)
	const retired = Boolean(view?.seal?.retired || view?.seal?.irreversible)
	const delivered = request?.status === 'delivered' || request?.delivered === true
	const selection = request?.selection ?? { audit: auditChoice, backups: backupsChoice }
	const usingOtherRoot = targetRoot.trim() !== ''
	const moveIntoNonEmpty = picked?.summary.kind === 'move' && !usingOtherRoot && Boolean(view && !view.home.pristine)
	const needsReplace = !usingOtherRoot && Boolean(view && !view.home.pristine) && picked?.summary.kind !== 'move' && !replace
	const sealed = Boolean(view?.seal?.sealed)
	/** 封存后（或状态还没读到时）整页的写按钮都锁住。 */
	const writeBlocked = Boolean(busy) || sealed || !view
	const rofmRunning = Boolean(view?.rofm?.running)
	const lastArchiveText = view ? (view.rofm?.lastRunAt ? fmtTime(view.rofm.lastRunAt, timeZone) : '还没有记录') : '读取中…'

	// 申请出现/切换时，把逐项选择同步成当前申请上的选择（审批方可以再改，改完随同意提交覆盖）。
	useEffect(() => {
		const sel = request?.selection
		if (sel) {
			setAuditChoice(sel.audit)
			setBackupsChoice(sel.backups)
		}
	}, [request?.id, request?.selection?.audit, request?.selection?.backups])

	const archiveChoicePicker = (
		<div className="checkout-choice-grid">
			<ArchiveChoicePicker
				name="checkout-audit"
				title="审计/（记事簿）"
				sub={`${auditUsage.files} 个文件 · ${fmtBytes(auditUsage.bytes)}`}
				value={auditChoice}
				disabled={Boolean(busy) || sealed}
				onChange={setAuditChoice}
			/>
			<ArchiveChoicePicker
				name="checkout-backups"
				title="备份/（含原始会话日志）"
				sub={
					backupUsage
						? `${backupUsage.totalRuns} 份 · ${fmtBytes(backupUsage.totalBytes)}（${backupUsage.keep === 0 ? '配置为不限制份数、打包带全部' : '打包只带最新 ' + backupUsage.keep + ' 份'}）`
						: '暂无备份'
				}
				value={backupsChoice}
				disabled={Boolean(busy) || sealed}
				onChange={setBackupsChoice}
			/>
			<p className="note">
				take 会把该项真的装进当前行李包；destroy 要到管理员在下方确认收到行李包之后才删旧屋那份；leave 留旧屋不删。备份仍受保留策略约束：打包成功并校验后{backupUsage?.keep === 0 ? '不裁剪（配置为不限制份数）' : `旧备份裁到最新 ${backupUsage?.keep ?? 15} 份`}，打包失败一份不删。
			</p>
		</div>
	)

	return (
		<div className="stack">
			<div className="home-hero">
				<div>
					<h2>搬家</h2>
					<p className="note">整屋带走、双方同意后退房、到新家一键入住。退房只带「人」；旧屋在管理员确认收到行李包之后才永久封存（不可逆）。</p>
				</div>
				<div className="home-stats">
					<Chip tone={view?.home.pristine ? 'ok' : 'accent'}>{view?.home.pristine ? '空家，可直接入住' : '已有档案'}</Chip>
					{view ? <Chip tone={sealed ? 'warn' : 'mute'}>{sealed ? '原屋已封存' : '未封存'}</Chip> : null}
					<span>记忆段 {view?.home.segments ?? '—'}</span>
					<span>原文 {view?.home.originals ?? '—'}</span>
					<span>钥匙扣 {view?.home.keyring ?? '—'}</span>
					<span>人格改动 {view?.home.persona ?? '—'}</span>
					<span>私人空间 {view?.home.spaces ?? '—'}</span>
					<span>公共区域 {view?.home.publicArea ?? 0}</span>
				</div>
			</div>

			<Panel title="归档检查" sub="打包 / 退房前">
				<div className="stack">
					<p className="note">整屋包和退房包只包含此刻已经归档到数据根里的内容；还没归档的对话仍在 DSH 的会话日志里。打包前建议先做一次 rofm。</p>
					<div className="note">
						上次 rofm 归档：{lastArchiveText}
						{rofmRunning ? ' · 正在归档…' : ''}
					</div>
					{backups?.overLimit ? (
						<p className="note note-danger">
							备份现在有 <strong>{backups.totalRuns} 份</strong>，超出保留份数 <strong>{backups.excessRuns} 份</strong>（保留最新 {backups.limit} 份）；共占用{' '}
							<strong>{fmtBytes(backups.totalBytes)}</strong>，其中超出部分 {fmtBytes(backups.excessBytes)}。打包成功并校验后会把旧备份裁到最新 {backups.limit} 份；平时 rofm
							不再自动删旧备份。这只是提示，不催主会话。
						</p>
					) : backups ? (
						<p className="note">
							备份 {backups.totalRuns} 份（{backups.unlimited ? '不限制份数' : '保留最新 ' + backups.limit + ' 份'}），占用 {fmtBytes(backups.totalBytes)}。打包时只带最新备份、打成一个 tar.gz 归档。
						</p>
					) : null}
					{sealed ? (
						<p className="note note-warn">
							{retired ? '原屋已随退房永久封存（不可逆），rofm 与写操作都已停止；包仍可只读下载。' : '原屋已封存，rofm 与打包都已暂停；请先解除封存。'}
						</p>
					) : null}
					<div className="row-actions">
						<Btn variant="primary" disabled={Boolean(busy) || sealed || !view || rofmRunning} onClick={() => void archiveOnly()}>
							{busy === 'archiveOnly' ? '归档中…' : '立即归档'}
						</Btn>
						{navigate ? (
							<Btn disabled={Boolean(busy)} onClick={() => navigate('rofm')}>
								去 rofm 页
							</Btn>
						) : null}
					</div>
				</div>
			</Panel>

			<div className="moving-grid">
				<Panel title="一键搬家" sub="整屋快照">
					<div className="stack">
						<p className="note">
							把整个家打成一个 zip：屋（公共区域、0 级宪法目录、运行态）+ 人（人格含历史、档案楼、钥匙扣、索引、私人空间）+ 审计 + {backups?.unlimited ? '全部备份' : `最新 ${backupKeepLabel} 份备份`}都在里面；不会带上界面令牌和锁文件。
						</p>
						<p className="note">
							最新备份打成一个 tar.gz 归档（<code>备份/原始日志备份-*.tar.gz</code>，单次 gzip，外层 zip 用 store），归档内有逐文件清单 / sha256 与还原脚本。打包成功并校验后，{backups?.unlimited ? '旧备份不裁剪（配置为不限制份数）' : `旧备份裁到最新 ${backups?.limit ?? 15} 份`}；打包失败一份不删。整屋包不会封存旧屋、不会销钥匙。
						</p>
						<p className="note">
							整屋快照<strong>按约定包含黑盒</strong>（只要黑盒里有文件，就不是预览、不是排除黑盒）：这是双方约定里与退房行李包并列的「整屋快照」那一个例外。黑盒里有文件时，
							{term('管理员不能自己点一下就打包')}——会先挂起一条申请并递小纸条给主会话，等它用 agree_house_move 同意（30 分钟内有效）；主会话不同意就不打包。
						</p>
						{moveReq && (moveReq.status === 'pending' || moveReq.status === 'approved' ? true : false) ? (
							<div className="consent-card">
								<div className="package-head">
									<strong>整屋快照 · 等主会话同意</strong>
									<Chip tone="warn">待同意</Chip>
								</div>
								<div className="note">
									黑盒里有 {moveReq.blackboxFiles} 个文件：整屋快照会原样带上它们（不拆看、不摘录）。已递小纸条给主会话，等它调用 agree_house_move 同意；30 分钟内没回应就自动过期。
									{moveReq.reason ? ' 申请说明：' + moveReq.reason : ''}
								</div>
								<div className="row-actions">
									<Btn disabled={Boolean(busy)} onClick={() => void cancelMoveExport()}>
										{busy === 'cancelMoveExport' ? '撤回中…' : '撤回申请'}
									</Btn>
									<span className="muted">申请于 {fmtTime(moveReq.createdAt, timeZone)}，有效至 {fmtTime(moveReq.expiresAt, timeZone)}</span>
								</div>
							</div>
						) : null}
						{moveReq && moveReq.status === 'packaged' ? (
							<div className="consent-card">
								<div className="package-head">
									<strong>主会话已同意：整屋快照可以下载了</strong>
									<Chip tone="ok">已同意</Chip>
								</div>
								<div className="note">
									{moveReq.aiAgreedAt ? '主会话同意于 ' + fmtTime(moveReq.aiAgreedAt, timeZone) : '主会话已经同意'}
									{moveReq.aiReason ? '（' + moveReq.aiReason + '）' : ''}。包是原样转运：包含黑盒 {moveReq.blackboxFiles} 个文件，管理员拿到的是 zip，界面不列黑盒文件清单、不提供预览。
								</div>
								<div className="row-actions">
									<Btn variant="primary" disabled={Boolean(busy)} onClick={() => void downloadMove()}>
										下载整屋包
									</Btn>
								</div>
							</div>
						) : null}
						{moveReq && moveReq.status === 'denied' ? (
							<div className="consent-card">
								<div className="package-head">
									<strong>主会话不同意这次整屋导出</strong>
									<Chip tone="warn">未打包</Chip>
								</div>
								<div className="note">主会话没有同意{moveReq.aiReason ? '：' + moveReq.aiReason : ''}。没有打包任何东西；家里的记录不变。</div>
							</div>
						) : null}
						{moveReq && (moveReq.status === 'cancelled' || moveReq.status === 'expired') ? (
							<div className="consent-card">
								<div className="package-head">
									<strong>{moveReq.status === 'cancelled' ? '整屋导出申请已撤回' : '整屋导出申请已过期'}</strong>
									<Chip tone="mute">{moveReq.status === 'cancelled' ? '已撤回' : '已过期'}</Chip>
								</div>
								<div className="note">没有打包。想导出可以重新点「打包整屋」。</div>
							</div>
						) : null}
						{view?.move ? (
							<div className="package-card">
								<div className="package-head">
									<strong>{view.move.fileName}</strong>
									<Chip tone="mute">{bytesText(view.move.bytes)}</Chip>
								</div>
								<div className="note">打包于 {fmtTime(view.move.createdAt, timeZone)}</div>
								<div className="row-actions">
									<Btn variant="primary" disabled={writeBlocked} onClick={() => void exportMove()}>
										{busy === 'move' ? '打包中…' : '重新打包整屋'}
									</Btn>
									<Btn disabled={Boolean(busy)} onClick={() => void downloadMove()}>
										下载
									</Btn>
								</div>
							</div>
						) : (
							<Empty title="还没有整屋包" hint="点一次「打包整屋」，会写到 运行/搬家/ 并自动下载" />
						)}
						{!view?.move ? (
							<Btn variant="primary" disabled={writeBlocked} onClick={() => void exportMove()}>
								{busy === 'move' ? '打包中…' : '打包整屋'}
							</Btn>
						) : null}
					</div>
				</Panel>

				<Panel title="一键退房" sub="双方同意才打包">
					<div className="stack">
						<p className="note">
							任意一方发起、另一方同意后，只把「人」打进行李包：人格（含历史）、档案楼、钥匙扣、索引、三间私人空间与个人设置；公共区域、0 级宪法与其余运行态留在旧屋。审计/ 与 备份/ 逐项可选；30 分钟内有效。原屋在管理员确认收到行李包后才永久封存（不可逆）。
						</p>

						{!request ? (
							<>
								<label className="field field-block">
									退房理由（可选）
									<textarea rows={2} value={reason} placeholder="比如：换一台电脑 / 换一个家" disabled={sealed} onChange={(e) => setReason(e.target.value)} />
								</label>
								{archiveChoicePicker}
								<Btn variant="primary" disabled={writeBlocked} onClick={() => void requestCheckout()}>
									{busy === 'request' ? '提交中…' : '发起退房'}
								</Btn>
							</>
						) : request.status === 'delivered' || request.delivered ? (
							<div className="package-card">
								<div className="package-head">
									<strong>{packageInfo?.fileName ?? '行李包已交付'}</strong>
									<Chip tone="ok">已确认交付 · 原屋永久封存</Chip>
								</div>
								<div className="note">
									{bytesText(packageInfo?.bytes)} · 生成于 {fmtTime(packageInfo?.createdAt, timeZone)}
									{request.deliveredAt ? ' · 确认交付于 ' + fmtTime(request.deliveredAt, timeZone) : ''}
								</div>
								<div className="note">选择：{selectionText(request.selection)}。旧屋已永久封存（不可逆），界面桥令牌已作废、调度器与待投通知已停止；destroy 项已在确认时删除。</div>
								{sealed ? (
									<p className="note note-warn">
										界面桥可能已关闭：独立桥页面不再可请求；在 DSH 内嵌界面（Remote 只读通道）里，封存/交付后仍可查看状态与下载行李包。包在磁盘上的位置：<code>{packageInfo?.file ?? '运行/退房/'}</code>
									</p>
								) : null}
								<div className="row-actions">
									<Btn variant="primary" disabled={Boolean(busy)} onClick={() => void downloadCheckout()}>
										{busy === 'download' ? '准备下载…' : '下载行李包'}
									</Btn>
								</div>
								<p className="note">退房完成。这个家不能再写；如需继续使用，请把行李包入住到新家。整屋包不会触发封存或销钥匙。</p>
							</div>
						) : request.status === 'packaged' ? (
							<div className="package-card">
								<div className="package-head">
									<strong>{packageInfo?.fileName ?? '行李包已生成'}</strong>
									<Chip tone="ok">已打包 · 已校验</Chip>
								</div>
								<div className="note">
									{bytesText(packageInfo?.bytes)} · 生成于 {fmtTime(packageInfo?.createdAt, timeZone)}
									{packageInfo?.verifiedAt ? ' · 重新读包校验于 ' + fmtTime(packageInfo.verifiedAt, timeZone) : ''}
									{packageInfo?.fileCount ? ' · ' + packageInfo.fileCount + ' 个文件' : ''}
								</div>
								<div className="note">
									选择：{selectionText(packageInfo?.selection ?? request.selection)}
									{packageInfo?.backups ? ' · 备份 ' + packageInfo.backups.runCount + ' 份（归档 ' + bytesText(packageInfo.backups.bytes) + '）' : ''}
									{packageInfo?.prunedCount ? ' · 已裁掉旧备份 ' + packageInfo.prunedCount + ' 份' : ''}
								</div>
								<div className="row-actions">
									<Btn variant="primary" disabled={Boolean(busy)} onClick={() => void downloadCheckout()}>
										{busy === 'download' ? '准备下载…' : '下载行李包'}
									</Btn>
									<Btn variant="danger" disabled={Boolean(busy) || !packageInfo} onClick={() => void confirmDelivered()}>
										{busy === 'confirmDelivery' ? '确认中…' : '我已收到，确认交付并永久封存旧屋'}
									</Btn>
								</div>
								<p className="note note-warn">
									先下载并确认拿得到包。点「确认交付」后旧屋永久封存（不可逆）、界面桥关闭并作废令牌、调度器与待投通知停止；
									{selection.audit === 'destroy' || selection.backups === 'destroy'
										? ' 选了 destroy 的 ' + [selection.audit === 'destroy' ? '审计/' : '', selection.backups === 'destroy' ? '备份/' : ''].filter(Boolean).join('、') + ' 到那时才删旧屋那份。'
										: ' 没有选 destroy，审计/ 与 备份/ 保留（备份保留 ' + (backups?.unlimited ? '全部' : '最新 ' + (backups?.limit ?? 15) + ' 份') + '）。'}
									封存后内嵌界面（Remote 只读通道）仍可查看与下载。
								</p>
								<p className="note">
									包里是人格（含历史）、档案楼、钥匙扣、索引、个人设置与百宝箱/住处/黑盒三间私人空间；公共区域与 0 级宪法目录留在旧屋，不进包。三间私人空间随包原样转运，界面不列清单、不提供预览；包是明文 zip，请按约定不拆看。
								</p>
							</div>
						) : request.status === 'pending' ? (
							<>
								<div className="consent-card">
									<div className="consent-row">
										<span>{term('管理员')}</span>
										<Chip tone={request.adminAgreed ? 'ok' : 'mute'}>{request.adminAgreed ? '已同意' : '未同意'}</Chip>
									</div>
									<div className="consent-row">
										<span>主会话</span>
										<Chip tone={request.aiAgreed ? 'ok' : 'mute'}>{request.aiAgreed ? '已同意' : '未同意'}</Chip>
									</div>
									<div className="note">
										{request.by === 'admin' ? '你发起的，等主会话在对话里同意或驳回。' : '主会话发起的，等你在这里点同意。'}
										{request.reason ? ' 理由：' + request.reason : ''}
									</div>
									<div className="note">发起方选择：{selectionText(request.selection)}</div>
								</div>
								{request.by === 'ai' ? (
									<>
										<p className="note">你可以直接同意，也可以在这里覆盖逐项选择（会随同意提交）：</p>
										{archiveChoicePicker}
									</>
								) : null}
								<div className="row-actions">
									{request.by === 'admin' ? (
										<>
											<Btn disabled={writeBlocked} onClick={cancel}>
												撤回
											</Btn>
											<span className="note">有效到 {fmtTime(request.expiresAt, timeZone)}</span>
										</>
									) : (
										<>
											<Btn variant="primary" disabled={writeBlocked} onClick={() => void approve(true)}>
												同意并打包
											</Btn>
											<Btn variant="danger" disabled={writeBlocked} onClick={() => void approve(false)}>
												驳回
											</Btn>
										</>
									)}
								</div>
							</>
						) : request.status === 'approved' ? (
							<div className="stack">
								<Chip tone="warn">双方已同意，行李包还没生成</Chip>
								<div className="note">选择：{selectionText(request.selection)}。重试会重新打包并校验；校验通过前不标 packaged，也不裁剪或删除旧备份。</div>
								<Btn variant="primary" disabled={writeBlocked} onClick={() => void retry()}>
									{busy === 'retry' ? '打包中…' : '重新打包并校验'}
								</Btn>
							</div>
						) : (
							<div className="stack">
								<Chip tone={request.status === 'expired' ? 'warn' : 'mute'}>
									{request.status === 'expired' ? '申请已过期' : request.status === 'denied' ? '已驳回' : '已撤回'}
								</Chip>
								<Btn variant="primary" disabled={writeBlocked} onClick={() => void requestCheckout()}>
									重新发起退房
								</Btn>
								{archiveChoicePicker}
							</div>
						)}
					</div>
				</Panel>
			</div>

			<Panel title="封存原屋" sub={retired ? '退房确认交付后 · 永久封存（不可逆）' : '搬家后的最后一步 · 可逆'}>
				<div className="stack">
					{!view ? (
						<p className="note">正在读取封存状态…</p>
					) : sealed ? (
						<>
							<div className="package-head">
								<strong>{retired ? '原屋已永久封存（不可逆）' : '原屋已封存（只读）'}</strong>
								<Chip tone={retired ? 'err' : 'warn'}>{retired ? '永久封存' : '可逆封存'}</Chip>
							</div>
							<p className="note">
								{retired ? '永久封存于 ' + fmtTime(view.seal.retiredAt ?? view.seal.at, timeZone) : '封存于 ' + fmtTime(view.seal.at, timeZone)}
								{view.seal.note ? ' · 备注：' + view.seal.note : ''}。封存期间，智能体的写类工具、界面里的写入与一键入住都会被拒绝；后台 rofm、周回顾与作息提醒暂停。整屋包、退房包和备份仍可下载。
							</p>
							{retired ? (
								<p className="note note-danger">
									这是退房确认交付后的永久封存（retired / irreversible），不能解除。旧屋保持只读；行李包已交付。界面桥已关闭并作废令牌；内嵌界面仍可只读查看与下载包。
								</p>
							) : (
								<>
									<p className="note">要回到这个家继续写东西，点「解除封存」即可，所有内容都还在。</p>
									<div className="row-actions">
										<Btn variant="primary" disabled={Boolean(busy)} onClick={() => void doUnseal()}>
											{busy === 'unseal' ? '解除中…' : '解除封存'}
										</Btn>
										<span className="note">可逆：不删除任何文件</span>
									</div>
								</>
							)}
						</>
					) : sealArmed ? (
						<>
							<div className="consent-card">
								<strong>确认封存原屋？</strong>
								<p className="note">
									封存后这个家在插件侧变为只读：智能体不能再写记忆、日记、人格、钥匙扣、私人空间、公共区域或作息，管理员侧的写入与一键入住也会被拒绝；后台 rofm、周回顾与作息提醒暂停。
								</p>
								<p className="note">不会删除任何文件，也不会改系统文件权限；随时可以点「解除封存」恢复。</p>
								<label className="field field-block">
									封存备注（可选）
									<textarea rows={2} value={sealNote} placeholder="比如：已搬到新电脑" onChange={(e) => setSealNote(e.target.value)} />
								</label>
							</div>
							<div className="row-actions">
								<Btn variant="danger" disabled={Boolean(busy)} onClick={() => void doSeal()}>
									{busy === 'seal' ? '封存中…' : '确认封存（改为只读）'}
								</Btn>
								<Btn disabled={Boolean(busy)} onClick={() => { setSealArmed(false); setSealNote('') }}>
									取消
								</Btn>
							</div>
						</>
					) : (
						<>
							<p className="note">
								搬家或退房拿到包之后，把旧屋封存为只读，避免旧家和新家同时“活着”。封存只影响插件侧：智能体写类工具、界面写入与一键入住被拒绝，后台 rofm、周回顾与作息提醒暂停。
							</p>
							<p className="note">可逆：随时点「解除封存」恢复，不删除文件，也不改系统文件权限。封存状态不会随整屋包或退房包带到新家。退房走「确认交付」后会永久封存（不可逆），不是这个按钮。</p>
							{!view?.move && !request ? <p className="note note-warn">还没有打包整屋或退房行李包；建议先打包，再封存原屋。</p> : null}
							<div className="row-actions">
								<Btn variant="danger" disabled={Boolean(busy) || !view} onClick={() => setSealArmed(true)}>
									封存原屋
								</Btn>
								<span className="note">点了之后还会再确认一次，防止按错</span>
							</div>
						</>
					)}
				</div>
			</Panel>

			<Panel title="一键入住" sub="展开行李包，导入人格、记忆、私人空间与备份归档">
				<div className="stack">
					{sealed ? (
						<p className="note note-warn">
							{retired ? '原屋已随退房永久封存（不可逆），一键入住不可用；请直接把行李包入住到新家。' : '原屋已封存，一键入住暂不可用；请先在上方「封存原屋」里解除封存。'}
						</p>
					) : null}
					<p className="note">
						选一个退房行李包（或整屋搬家包）。空家直接展开；已有档案会先自动备份到 <code>备份/入住前-*.zip</code>，确认后再覆盖。搬家包只能入住到空家。
					</p>
					<p className="note">
						新退房包只带「人」，不会清目标家已有的公共区域 / 0 级宪法目录；包里的备份归档会在入住时先校验 sha256、再还原到 <code>备份/&lt;runId&gt;/</code>。旧包（0.2.3，含公共区域/宪法）仍可入住，沿用旧覆盖行为。
					</p>
					<p className="note">
						含备份的大包（上限 9 MB 的界面传入放不下）请从磁盘入住：在插件目录运行 <code>node scripts/checkin-package.mjs &lt;包路径&gt; --root &lt;新家根目录&gt;</code>（可加 <code>--replace</code>）；它会流式校验整包并还原备份。
					</p>
					<label className="field field-block">
						入住到目标根目录（可选）
						<input
							value={targetRoot}
							placeholder="留空 = 当前根目录；填别的目录 = 入住到新家"
							disabled={sealed || Boolean(busy)}
							onChange={(e) => setTargetRoot(e.target.value)}
						/>
					</label>
					<p className="note">
						填了别的目录：入住到那个根目录（须为空，或勾选覆盖已有档案）；成功后把它设为下次启动的根目录；重启 DSH 才会切过去，当前家不动。
					</p>
					<input
						ref={fileRef}
						className="package-file-input"
						type="file"
						accept=".zip,application/zip"
						aria-label="选择退房行李包或整屋搬家包"
						disabled={sealed || Boolean(busy)}
						onChange={(e) => void pickFile(e.target.files?.[0])}
					/>
					{busy === 'inspect' ? <p className="note">正在校验行李包…</p> : null}
					{picked ? (
						<div className="package-card">
							<div className="package-head">
								<strong>{picked.name}</strong>
								<Chip tone="ok">校验通过</Chip>
							</div>
							<div className="note">
								{picked.summary.kind === 'move' ? '整屋搬家包' : '退房行李包'} · {fmtTime(picked.summary.createdAt, timeZone)} · {bytesText(picked.summary.bytes)} · {picked.summary.files} 个文件
							</div>
							<div className="note">
								人格 {picked.summary.counts.persona ?? 0} · 记忆段 {picked.summary.counts.segments ?? 0} · 原文 {picked.summary.counts.originals ?? 0} · 阁楼 {picked.summary.counts.attic ?? 0} · 钥匙扣 {picked.summary.counts.keyring ?? 0}
								{picked.summary.includesPrivateSpaces ? ' · 私人空间 ' + (picked.summary.counts.spaces ?? 0) : ' · 旧包（不含私人空间）'}
								{picked.summary.includesPublicArea ? ' · 公共区域 ' + (picked.summary.counts.publicArea ?? 0) : ''}
								{picked.summary.includesAudit ? ' · 审计 ' + (picked.summary.counts.audit ?? 0) : ''}
								{picked.summary.archive ? ' · 备份归档 ' + picked.summary.archive.runCount + ' 份（' + bytesText(picked.summary.archive.bytes) + '）' : ''}
								{picked.summary.legacyCheckout ? ' · 旧版退房包（含公共区域/宪法）' : ''}
								{picked.summary.homeName ? ' · 来自「' + picked.summary.homeName + '」' : ''}
							</div>
							{usingOtherRoot ? (
								picked.summary.kind === 'move' ? (
									<p className="note note-warn">入住到别的根目录：整屋搬家包要求目标目录为空；目标不是空家会被拒绝。</p>
								) : (
									<label className="field field-inline">
										<input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
										目标目录已有档案时覆盖（先自动备份）
									</label>
								)
							) : moveIntoNonEmpty ? (
								<p className="note note-warn">这是整屋搬家包，只能入住空家。当前家已有档案：请先退房拿到行李包，或换一个空家。</p>
							) : view && !view.home.pristine ? (
								<label className="field field-inline">
									<input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
									覆盖这个家现有的档案（先自动备份）
								</label>
							) : null}
							<div className="row-actions">
								<Btn variant="primary" disabled={Boolean(busy) || sealed || !view || moveIntoNonEmpty || needsReplace} onClick={() => void doCheckin()}>
									{busy === 'checkin' ? '入住中…' : '一键入住'}
								</Btn>
								<Btn disabled={Boolean(busy)} onClick={() => setPicked(null)}>
									取消
								</Btn>
							</div>
						</div>
					) : null}
					{checkin ? (
						<div className="package-card">
							<div className="package-head">
								<strong>入住完成</strong>
								<Chip tone="ok">导入 {checkin.imported} 个文件</Chip>
							</div>
							<div className="note">
								入住前：记忆段 {checkin.before.segments} / 钥匙扣 {checkin.before.keyring} / 私人空间 {checkin.before.spaces ?? 0} / 公共区域 {checkin.before.publicArea ?? 0} → 入住后：记忆段 {checkin.after.segments} / 钥匙扣 {checkin.after.keyring} / 私人空间 {checkin.after.spaces ?? 0} / 公共区域 {checkin.after.publicArea ?? 0}
							</div>
							{checkin.backup ? <div className="note">原档案已备份到 {checkin.backup.file}</div> : null}
							{checkin.restoredBackups ? (
								<div className="note">
									备份归档已校验并还原：{checkin.restoredBackups.runCount} 份、{checkin.restoredBackups.fileCount} 个文件（{bytesText(checkin.restoredBackups.rawBytes)}）→ <code>备份/&lt;runId&gt;/</code>
								</div>
							) : null}
							{checkin.rootChangedTo ? (
								<div className="note note-warn">
									已入住到新根目录：{checkin.rootChangedTo}。重启 DSH 后生效；当前界面读到的还是旧家。
								</div>
							) : null}
						</div>
					) : null}
				</div>
			</Panel>

			{gate ? (
				<Modal
					title={ARCHIVE_GATE[gate].title}
					width={600}
					onClose={closeGate}
					body={
						<div className="stack">
							<p className="note">
								整屋包和退房包只包含此刻已经归档到数据根里的内容；还没归档的对话仍在 DSH 的会话日志里。先运行一次 rofm，可以把它们收进档案楼与索引，再生成包。
							</p>
							<p className="note">
								上次 rofm 归档：{lastArchiveText}
								{rofmRunning ? ' · 正在归档中' : ''}
							</p>
							<p className="note">rofm 可能要一点时间，备份也会变大。直接打包不会替你归档；如果归档失败，会停在这里，不会继续。</p>
							{gateError ? <p className="note note-warn">{gateError}</p> : null}
						</div>
					}
					footer={
						<>
							<Btn variant="primary" disabled={Boolean(busy) || rofmRunning} onClick={() => void archiveThen()}>
								{busy === 'archive' ? '归档中…' : ARCHIVE_GATE[gate].archive}
							</Btn>
							<Btn disabled={Boolean(busy)} onClick={directGate}>
								{ARCHIVE_GATE[gate].direct}
							</Btn>
							<Btn disabled={busy === 'archive'} onClick={closeGate}>
								取消
							</Btn>
						</>
					}
				/>
			) : null}
		</div>
	)
}
