/**
 * 设置：称呼、主桌（前台桌）、根目录、运行状态清理、只读配置与兼容性。
 * @module
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
	CleanupPreview,
	CleanupResult,
	ConfigView,
	FrontDeskTemplates,
	FrontDeskView,
	HubAdminView,
	HubConnectionEvent,
	HubSlotView,
} from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { DEFAULT_TERMS, term, useTermsContext } from '../terms.tsx'
import { useTheme } from '../theme.tsx'
import {
	BRANDING_KEYS,
	BRANDING_LIMITS,
	DEFAULT_BRANDING,
	brandingOverridden,
	normalizeBranding,
	useBranding,
} from '../branding.tsx'
import type { Branding, BrandingKey } from '../branding.tsx'
import { Btn, Chip, ErrorBox, fmtBytes, fmtTime, KV, Panel, Spinner } from './primitives.tsx'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 与 lib/client.tsx 的 apply() 一一对应：只列真正注册了的新入口（左侧栏全局入口 + 主区整页面板）。 */
const MOUNTS = [
	{ slot: 'sidebar.panellist', ver: '0.3.x', use: '左侧栏全局入口组的「档案楼」图标（id=ru-wo-su-shu，order 5，在「插件」与「自动化任务」之间）' },
	{ slot: 'main', ver: '0.3.x', use: '主区整页全局面板：如我所书（keyed slot，id=ru-wo-su-shu）' },
]

/** 称呼（术语）：按方向拆分归属——管理员只改「对智能体的称呼」；「对管理员的称呼」归主会话写在「我这个人」里，只读。 */
function TermsPanel(props: { service: ViewProps['service']; toast: ViewProps['toast'] }) {
	const { service, toast } = props
	const { terms, setTerms } = useTermsContext()
	const [agentDraft, setAgentDraft] = useState(terms.agent)
	const [adminTerm, setAdminTerm] = useState(terms.admin)
	const [busy, setBusy] = useState(false)

	const reload = useCallback(async () => {
		try {
			const view = await service.terms()
			setAgentDraft(view.terms.agent)
			setAdminTerm(view.terms.admin)
		} catch {
			// 读不到就沿用当前称呼
		}
	}, [service])

	useEffect(() => {
		setAgentDraft(terms.agent)
		void reload()
	}, [terms.agent, reload])

	const save = async (reset: boolean) => {
		setBusy(true)
		try {
			// 只提交 agent：「对管理员的称呼」归主会话写，界面只读（宿主会拒绝 admin 字段）
			const res = await service.updateTerms(reset ? { reset: true } : { agent: agentDraft })
			setTerms(res.terms)
			setAgentDraft(res.terms.agent)
			setAdminTerm(res.terms.admin)
			toast(reset ? '对智能体的称呼已恢复默认' : '称呼已改：界面、小纸条、记事簿和工具说明都跟着变', 'ok')
		} catch (e) {
			toast('保存失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	return (
		<Panel
			title="称呼"
			sub={term('两个方向 · 各归各的主人')}
			actions={
				<>
					<Btn disabled={busy} onClick={() => void save(true)}>
						恢复默认
					</Btn>
					<Btn variant="primary" disabled={busy} onClick={() => void save(false)}>
						{busy ? '保存中…' : '保存称呼'}
					</Btn>
				</>
			}
		>
			<p className="note">
				{term(
					'称呼按方向分两份、各归各的主人：你怎么叫智能体，由你在这里改；智能体怎么叫你，由主会话自己写在「我这个人」的 ## 称呼 里，你只读。改完立刻全局生效（界面文案、小纸条、记事簿、给模型看的工具说明）。称呼只是叫法，不是名字：不会改动人格「我是谁」里的名字。',
				)}
			</p>
			<div className="stack">
				<label className="field field-block">
					{term('你对智能体的称呼（你改）')}
					<input
						value={agentDraft}
						maxLength={20}
						placeholder={DEFAULT_TERMS.agent}
						onChange={(e) => setAgentDraft(e.target.value)}
					/>
				</label>
				<div className="field field-block">
					<span>{term('智能体对你的称呼（它写 · 你只读）')}</span>
					<div className="readonly-value" aria-readonly="true">
						<strong>{adminTerm || DEFAULT_TERMS.admin}</strong>
					</div>
					<p className="note">
						{term('这一项归主会话自己写：它写在「我这个人」的 ## 称呼 里（对管理员的称呼：……），界面里只读、不能改。想换叫法，请直接告诉主会话，由它自己改。')}
					</p>
				</div>
			</div>
		</Panel>
	)
}

/** 主桌（前台桌）默认文案的五段：五段都可以改，空串 = 恢复这一项的默认。 */
const FRONT_DESK_DEFAULT_FIELDS: { key: keyof FrontDeskTemplates; label: string; hint: string; rows: number }[] = [
	{ key: 'askText', label: '征询（管理员发起 · 给当前主桌 / 旧主桌）', hint: '管理员发起时，当前主桌收到的征询文案；它同意后才会换桌。', rows: 4 },
	{ key: 'oldText', label: '生效后 · 给旧桌', hint: '当前主桌同意后，旧桌收到的小纸条。', rows: 3 },
	{ key: 'newText', label: '生效后 · 给新桌', hint: '当前主桌同意后，新桌收到的小纸条。', rows: 3 },
	{
		key: 'agentOldText',
		label: '主桌自行换桌 · 旧桌收到的小纸条',
		hint: '当前主桌不经管理员征询、自行发起换桌（move_front_desk）时，旧桌收到的小纸条；会进入旧桌正文并唤醒它。',
		rows: 3,
	},
	{
		key: 'agentNewText',
		label: '主桌自行换桌 · 新桌收到的小纸条',
		hint: '当前主桌自行发起换桌（move_front_desk）后，新桌收到的小纸条；会进入新桌正文并唤醒它。',
		rows: 3,
	},
]

/** 单次征询可改的三段（默认取自当前默认文案）。 */
const FRONT_DESK_REQUEST_FIELDS: { key: 'askText' | 'oldText' | 'newText'; label: string; rows: number }[] = [
	{ key: 'askText', label: '征询（给当前主桌 / 旧主桌）', rows: 4 },
	{ key: 'oldText', label: '生效后 · 给旧桌的小纸条', rows: 3 },
	{ key: 'newText', label: '生效后 · 给新桌的小纸条', rows: 3 },
]

const FRONT_DESK_PLACEHOLDER_HINT =
	'可用占位符：{{oldId}}、{{oldTitle}}、{{oldShort}}、{{oldSnippet}}、{{oldLastActiveAt}}、{{newId}}、{{newTitle}}、{{newShort}}、{{newSnippet}}、{{newLastActiveAt}}、{{reason}}、{{time}}、{{actor}}、{{actorId}}、{{requestId}}、{{expiresAt}}'

const FRONT_DESK_SOURCE_LABEL: Record<string, string> = {
	'front-desk': '明确锁定（主桌）',
	config: '配置 mainSessionId（仅默认收件 · 非主桌）',
	auto: '自动选择（仅默认收件 · 非主桌）',
}

const FRONT_DESK_EVENT_LABEL: Record<
	string,
	{ label: string; tone: 'default' | 'ok' | 'warn' | 'err' | 'accent' | 'mute' }
> = {
	requested: { label: '发起征询', tone: 'warn' },
	changed: { label: '已换桌', tone: 'ok' },
	rejected: { label: '被旧主桌驳回', tone: 'err' },
	cancelled: { label: '已撤回', tone: 'mute' },
	expired: { label: '已过期', tone: 'mute' },
	stale: { label: '已失效', tone: 'warn' },
	'agent-moved': { label: '主桌发起换桌', tone: 'accent' },
	'emergency-changed': { label: '急救改派 / 锁定主桌', tone: 'warn' },
	'pointer-missing': { label: '指针已清除', tone: 'warn' },
}

const frontDeskError = (e: unknown) => String((e as Error)?.message ?? e)

/** 与宿主 extractSessionId 同规则：从粘贴的 session ID / 会话地址里取出 session-…（不保留令牌）。 */
function frontDeskExtractSessionId(raw: string): string | null {
	const s = raw.trim()
	if (s === '') return null
	const m = s.match(/session-[A-Za-z0-9_-]+/i)
	if (m) return m[0].replace(/[-_]+$/u, '')
	if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return `session-${s}`
	return null
}

/** 「经由」来自宿主的 by 记录，尽量翻成人话。 */
function frontDeskByText(by: Record<string, unknown> | null): string {
	if (!by) return '—'
	const kind = typeof by.kind === 'string' ? by.kind : ''
	const via = typeof by.via === 'string' ? by.via : ''
	const sid = typeof by.sessionId === 'string' ? by.sessionId : ''
	const parts: string[] = []
	if (via === 'emergency') parts.push('管理员急救改派')
	else if (via === 'initial-lock') parts.push('管理员锁定主桌')
	else if (kind === 'admin') parts.push('管理员征询')
	else if (kind === 'agent') parts.push('当前主桌发起')
	else if (kind) parts.push(kind)
	if (via === 'old-main-consent') parts.push('旧主桌同意')
	if (sid) parts.push(sid)
	return parts.join(' · ') || '—'
}

function FrontDeskLiveChip(props: { live: boolean }) {
	return (
		<Chip tone={props.live ? 'ok' : 'mute'} title={props.live ? '宿主当前有这张桌的会话' : '会话记录在磁盘上，当前没有运行'}>
			{props.live ? '在线' : '已持久化'}
		</Chip>
	)
}

/** 主桌（明确锁定的前台桌）：锁定状态、默认收件、常规征询、急救改派、默认文案与换桌簿。 */
function FrontDeskPanel(props: { service: ViewProps['service']; toast: ViewProps['toast']; sealed: boolean; timeZone?: string }) {
	const { service, toast, sealed, timeZone } = props
	const [view, setView] = useState<FrontDeskView | null>(null)
	const [loading, setLoading] = useState(true)
	const [busy, setBusy] = useState('')
	const [error, setError] = useState<unknown>(null)
	const [target, setTarget] = useState('')
	const [reason, setReason] = useState('')
	const [emergencyTarget, setEmergencyTarget] = useState('')
	const [emergencyReason, setEmergencyReason] = useState('')
	const [templatesDraft, setTemplatesDraft] = useState<FrontDeskTemplates | null>(null)
	const [requestDrafts, setRequestDrafts] = useState<FrontDeskTemplates | null>(null)
	const loadSeq = useRef(0)

	const load = useCallback(
		async (quiet = false) => {
			const seq = ++loadSeq.current
			if (!quiet) setLoading(true)
			try {
				const next = await service.frontDesk()
				if (seq !== loadSeq.current) return
				setView(next)
				setError(null)
			} catch (e) {
				if (seq !== loadSeq.current) return
				setError(e)
				if (!quiet) toast('读取主桌状态失败：' + frontDeskError(e), 'err')
			} finally {
				if (seq === loadSeq.current) setLoading(false)
			}
		},
		[service, toast],
	)

	useEffect(() => {
		void load()
	}, [load])

	const refresh = () => void load()

	const afterMutation = (next: FrontDeskView) => {
		// 写操作返回的是最新视图：让还在飞的旧读取结果作废，别把刚拿到的状态盖回去。
		loadSeq.current += 1
		setLoading(false)
		setView(next)
		setError(null)
	}

	const submitRequest = async () => {
		if (!view || sealed || busy !== '' || view.pending) return
		if (!view.mainLocked) {
			toast('当前没有明确主桌：请先锁定主桌，或使用急救改派。', 'err')
			return
		}
		if (target.trim() === '') {
			toast('先选一张候选桌，或粘贴目标桌的 session ID / 会话地址', 'err')
			return
		}
		const texts = requestDrafts ?? view.templates
		setBusy('request')
		try {
			const next = await service.requestFrontDesk({
				sessionId: target.trim(),
				reason: reason.trim(),
				askText: texts.askText,
				oldText: texts.oldText,
				newText: texts.newText,
			})
			afterMutation(next)
			setTarget('')
			setReason('')
			setRequestDrafts(null)
			toast('换桌征询已发出；当前主桌同意前主桌不变。当前主桌答复后点「刷新」看结果。', 'ok')
		} catch (e) {
			toast('发起换桌征询失败：' + frontDeskError(e), 'err')
			void load(true)
		} finally {
			setBusy('')
		}
	}

	const cancelPending = async () => {
		if (!view?.pending || sealed || busy !== '') return
		if (!window.confirm('确认撤回这条换桌征询？主桌不会变。')) return
		setBusy('cancel')
		try {
			const next = await service.cancelFrontDeskRequest({})
			afterMutation(next)
			toast('换桌征询已撤回；主桌没有变。', 'ok')
		} catch (e) {
			toast('撤回换桌征询失败：' + frontDeskError(e), 'err')
			void load(true)
		} finally {
			setBusy('')
		}
	}

	const submitEmergency = async () => {
		if (!view || sealed || busy !== '') return
		const mainLocked = view.mainLocked === true
		const actionLabel = mainLocked ? '急救改派' : '锁定主桌'
		const targetId = frontDeskExtractSessionId(emergencyTarget)
		const reasonText = emergencyReason.trim()
		if (targetId === null) {
			toast('先选一张候选顶层桌，或粘贴目标桌的 session ID / 会话地址', 'err')
			return
		}
		if (reasonText === '') {
			toast(actionLabel + '必须填写原因（最多 500 字）', 'err')
			return
		}
		if (mainLocked && view.current?.sessionId === targetId) {
			toast('目标就是当前已锁定的主桌；急救改派请选另一张顶层桌', 'err')
			return
		}
		const targetDesk = view.candidates.find((c) => c.sessionId === targetId)
		const targetName = targetDesk?.title ?? targetId
		const oldTitle = view.current?.title ?? null
		const message = [
			`确认${actionLabel}？`,
			'',
			mainLocked && oldTitle
				? `会立即把主桌从「${oldTitle}」改为「${targetName}」（${targetId}），无需旧主桌同意。`
				: mainLocked
					? `会立即把「${targetName}」（${targetId}）设为新的主桌，无需旧主桌同意。`
					: `当前没有明确主桌；会立即把「${targetName}」（${targetId}）锁定为主桌，无需旧主桌同意。`,
			mainLocked
				? '正常征询会被取消（任何待同意的常规换桌征询作废）；旧主桌会收到改派小纸条。'
				: '正常征询会被取消（如有待同意的常规换桌征询则作废）；旧主桌（如有）会收到小纸条。',
			'',
			`原因：${reasonText}`,
			'',
			'确定后立即生效，此操作会记入换桌簿与记事簿。',
		].join('\n')
		if (!window.confirm(message)) return
		setBusy('emergency')
		try {
			const next = await service.emergencySetMainDesk({ sessionId: targetId, reason: reasonText, confirm: true })
			afterMutation(next)
			setEmergencyTarget('')
			setEmergencyReason('')
			const latest = next.current?.title ?? targetName
			toast(`${actionLabel}已生效：当前主桌是「${latest}」，已锁定。`, 'ok')
		} catch (e) {
			toast(`${actionLabel}失败：` + frontDeskError(e), 'err')
			void load(true)
		} finally {
			setBusy('')
		}
	}

	const saveTemplates = async () => {
		if (!view || sealed || busy !== '' || !templatesDraft) return
		// 只提交改过的字段：没动过的项不写入覆盖；清空的项传空串 = 恢复这一项默认。
		const patch: Partial<FrontDeskTemplates> = {}
		for (const key of Object.keys(templatesDraft) as (keyof FrontDeskTemplates)[]) {
			if (templatesDraft[key] !== view.templates[key]) patch[key] = templatesDraft[key]
		}
		if (Object.keys(patch).length === 0) {
			setTemplatesDraft(null)
			return
		}
		setBusy('templates')
		try {
			const next = await service.updateFrontDeskTemplates(patch)
			afterMutation(next)
			setTemplatesDraft(null)
			toast('默认文案已保存；只影响之后发起的征询与小纸条。', 'ok')
		} catch (e) {
			toast('保存默认文案失败：' + frontDeskError(e), 'err')
			void load(true)
		} finally {
			setBusy('')
		}
	}

	const resetTemplates = async () => {
		if (!view || sealed || busy !== '') return
		if (!window.confirm('把五段换桌文案全部恢复默认？已保存的自定义文案和未保存的修改都会被清掉。')) return
		setBusy('reset')
		try {
			const next = await service.updateFrontDeskTemplates({ reset: true })
			afterMutation(next)
			setTemplatesDraft(null)
			toast('五段换桌文案都恢复默认了。', 'ok')
		} catch (e) {
			toast('恢复默认文案失败：' + frontDeskError(e), 'err')
			void load(true)
		} finally {
			setBusy('')
		}
	}

	if (!view) {
		return (
			<Panel
				title="主桌（前台桌）"
				sub="一屋多桌 · 明确锁定 / 急救改派"
				actions={
					<Btn disabled={loading} onClick={refresh}>
						{loading ? '读取中…' : '刷新'}
					</Btn>
				}
			>
				{error ? <ErrorBox error={error} /> : null}
				<p className="note">{loading ? '正在读取主桌状态…' : '还没有读到主桌状态；点「刷新」再试。'}</p>
			</Panel>
		)
	}

	const current = view.current
	const pending = view.pending
	const templates = templatesDraft ?? view.templates
	const templateDirty =
		templatesDraft !== null &&
		(Object.keys(templatesDraft) as (keyof FrontDeskTemplates)[]).some((key) => templatesDraft[key] !== view.templates[key])
	const requestTexts = requestDrafts ?? view.templates
	const requestDirty =
		requestDrafts !== null &&
		(['askText', 'oldText', 'newText'] as const).some((key) => requestDrafts[key] !== view.templates[key])
	const mainLocked = view.mainLocked === true
	const targetId = frontDeskExtractSessionId(target)
	const selectedCandidate = view.candidates.find((c) => c.sessionId === targetId) ?? null
	const targetIsCurrent = selectedCandidate?.isCurrent === true || (targetId !== null && current?.sessionId === targetId)
	const emergencyTargetId = frontDeskExtractSessionId(emergencyTarget)
	const emergencyCandidate = view.candidates.find((c) => c.sessionId === emergencyTargetId) ?? null
	const emergencyTargetIsCurrentLocked = mainLocked && emergencyTargetId !== null && current?.sessionId === emergencyTargetId
	const emergencyTargetIsCurrentDefault = !mainLocked && emergencyTargetId !== null && current?.sessionId === emergencyTargetId
	const formLocked = sealed || busy !== ''
	const requestFormLocked = formLocked || !mainLocked
	const emergencyReady =
		!formLocked && emergencyTargetId !== null && emergencyReason.trim() !== '' && !emergencyTargetIsCurrentLocked
	const emergencyLabel = mainLocked ? '急救改派' : '锁定主桌'
	const busyAny = busy !== '' || loading

	const candidateTitle = (sessionId: string): string | null => {
		const hit = view.candidates.find((c) => c.sessionId === sessionId)
		if (hit) return hit.title
		if (current?.sessionId === sessionId) return current.title
		if (pending?.old.sessionId === sessionId) return pending.old.title
		if (pending?.target.sessionId === sessionId) return pending.target.title
		return null
	}

	const editTemplate = (key: keyof FrontDeskTemplates, value: string) => {
		setTemplatesDraft({ ...(templatesDraft ?? view.templates), [key]: value })
	}

	const editRequestText = (key: 'askText' | 'oldText' | 'newText', value: string) => {
		setRequestDrafts({ ...(requestDrafts ?? view.templates), [key]: value })
	}

	return (
		<Panel
			title="主桌（前台桌）"
			sub="一屋多桌 · 明确锁定 / 急救改派"
			actions={
				<Btn disabled={busyAny} onClick={refresh}>
					{loading ? '读取中…' : '刷新'}
				</Btn>
			}
		>
			{error ? <ErrorBox error={error} /> : null}
			<div className="stack">
				{sealed ? (
					<p className="note note-warn">
						{term('原屋已封存（只读）：主桌状态仍可查看，但不能发起或撤回征询、不能急救改派 / 锁定主桌，也不能保存默认文案。请先到「运行 → 搬家 → 封存原屋」解除封存。')}
					</p>
				) : null}
				<p className="note">
					{term('一个智能体有多张桌：人格、记忆、日记和档案都是同一份；主桌（前台桌）是明确锁定的那张桌，也是「没有明确来源的系统小纸条」默认送到的地方。搬桌只改这根指针，不复制旧对话。')}
				</p>
				<p className="note">
					{term('主桌可以去别的桌办点事（go_to_desk）：比如去某张桌写东西、整理一段档案。还是同一个人、同一份人格 / 记忆，只是这次用那张桌的上下文去办；主桌不动，办完把那边的话带回主桌。没等到就先回「已到那边」，办完后另递一条消息回主桌。go_to_desk 不会换主桌，也不会改作息表；要换掉当前主桌本身才用 move_front_desk。')}
				</p>
				<p className="note">
					{term('主桌权限：只有当前主桌能改人格（write_persona / revert_persona_import）和发起换桌（move_front_desk）。管理员常规换桌征询要先向当前主桌（旧主桌）征询，它调用 agree_front_desk 同意后才生效；管理员另有「急救改派 / 锁定主桌」可直接指定，无需旧主桌同意。')}
				</p>
				<p className="note">
					{term('当前主桌也可以自己在对话里发起换桌（move_front_desk，不必经过管理员审查）：每天最多自己发起 1 次（只算这种自行换桌；管理员征询与急救改派不占次数）。可以搬去已有的顶层桌，也可以用 newDesk: true 自己新开一张顶层桌再搬过去。普通换桌时旧、新两张桌都会在切换那一刻被叫醒——旧桌或目标桌如果当前不在线，会先恢复成在线会话再唤醒；急救改派只恢复并唤醒新主桌，不强行拉起旧主桌。每次换桌都会在对应两张桌的正文各递一张对那张桌说话的知会小纸条；不是主桌的桌没有这项权限。')}
				</p>

				<div className="chips">
					<Chip tone={mainLocked ? 'ok' : 'warn'}>{mainLocked ? term('主桌已锁定') : term('未锁定主桌')}</Chip>
					<Chip tone={view.pointerMissing ? 'warn' : 'mute'}>
						{view.pointerMissing ? term('主桌指针曾失效（已清除）') : term('主桌指针正常')}
					</Chip>
					<Chip tone="mute">
						{term('候选顶层桌')} {view.candidates.length}
						{view.candidatesTruncated ? term('（已截断）') : ''}
					</Chip>
					<Chip tone={view.pendingNotices.length > 0 ? 'warn' : 'mute'}>
						{term('待投递换桌小纸条')} {view.pendingNotices.length}
					</Chip>
					{view.agentMoves ? (
						<Chip tone={view.agentMoves.remaining > 0 ? 'mute' : 'warn'}>
							{term('今日自行换桌')} {view.agentMoves.used}/{view.agentMoves.limit}
						</Chip>
					) : null}
					{view.updatedAt ? (
						<Chip tone="mute">
							{term('状态更新于')} {fmtTime(view.updatedAt, timeZone)}
						</Chip>
					) : null}
				</div>

				{view.notes.length > 0 ? (
					<ul className="note-list note-warn">
						{view.notes.map((noteText, index) => (
							<li key={index}>{noteText}</li>
						))}
					</ul>
				) : null}

				{!mainLocked ? (
					<div className="stack-item front-desk-lock-status" style={{ borderColor: 'var(--warn)' }}>
						<div className="stack-item-head">
							<span className="stack-item-title">{term('当前没有明确主桌')}</span>
							<Chip tone="warn">{term('未锁定主桌')}</Chip>
						</div>
						<p className="note note-warn">
							{term('自动选择（source=auto）和旧配置 mainSessionId（source=config）只决定「没有明确来源的小纸条」默认送到哪张桌（默认收件），不赋主桌权限。')}
						</p>
						<p className="note note-warn">
							{term('锁定主桌之前：所有桌都不能改人格（write_persona / revert_persona_import），也不能发起换桌（move_front_desk）；常规换桌征询同样不可用。请在下方「锁定主桌」里指定一张顶层桌。')}
						</p>
					</div>
				) : null}

				<div className="stack-item">
					<div className="stack-item-head">
						<span className="stack-item-title">{term(mainLocked ? '当前主桌' : '当前默认收件（非主桌）')}</span>
						{current ? (
							<>
								{mainLocked ? <Chip tone="ok">{term('已锁定')}</Chip> : <Chip tone="warn">{term('非主桌 · 无主桌权限')}</Chip>}
								<Chip tone={mainLocked ? 'accent' : 'mute'}>
									{term(FRONT_DESK_SOURCE_LABEL[current.source] ?? current.source)}
								</Chip>
								<FrontDeskLiveChip live={current.live} />
							</>
						) : null}
					</div>
					{current ? (
						<>
							<div className="kv-grid">
								<KV k="标题" v={current.title} />
								<KV k="sessionId" v={current.sessionId} mono />
								<KV k="shortId" v={current.shortId} mono />
								<KV k="来源" v={term(FRONT_DESK_SOURCE_LABEL[current.source] ?? current.source)} />
								<KV k="生效时间" v={fmtTime(current.since, timeZone)} mono />
								<KV k="最近活跃" v={fmtTime(current.lastActiveAt, timeZone)} mono />
								<KV k="原因" v={current.reason || '—'} />
								<KV k="经由" v={term(frontDeskByText(current.by))} />
								{current.requestId ? <KV k="申请编号" v={current.requestId} mono /> : null}
							</div>
							{current.snippet ? (
								<p className="note">
									{term('最近一句')}：{current.snippet}
								</p>
							) : null}
						</>
					) : (
						<p className="note note-warn">
							{mainLocked
								? term('没有读到可用的主桌：主桌指针可能已失效，或会话列表暂时不可用。')
								: term('没有读到可用的顶层桌，也没有可自动选择的在线桌：当前没有默认收件桌，也没有明确主桌。没有明确来源的小纸条暂时没有默认收件桌。')}
						</p>
					)}
					<p className="note">
						{term('来源：明确锁定（主桌）= 管理员锁定 / 急救改派，或旧主桌同意的换桌；配置 mainSessionId = 旧配置兜底默认收件；自动选择 = 没有显式主桌时选最近活跃的在线顶层桌兜底默认收件。后两者只是默认收件（非主桌），不赋主桌权限。')}
					</p>
					{mainLocked ? (
						<p className="note">
							{term('主桌已锁定：没有明确来源的系统小纸条默认送到这里；也只有当前主桌能改人格、发起换桌（move_front_desk）。')}
						</p>
					) : current ? (
						<p className="note note-warn">
							{term('这张桌只是默认收件（非主桌）：按「自动选择」或旧配置 mainSessionId 兜底，没有主桌权限，不能改人格，也不能发起换桌。')}
						</p>
					) : null}
					<p className="note">
						{term('旧配置 mainSessionId')}：
						{view.configMainSessionId ? <span className="mono">{view.configMainSessionId}</span> : term('（未设）')}
					</p>
				</div>

				{pending ? (
					<div className="stack-item">
						<div className="stack-item-head">
							<span className="stack-item-title">{term('待同意的换桌征询')}</span>
							<Chip tone="warn">{term('等旧主桌同意')}</Chip>
							<Chip tone="mute">{pending.id}</Chip>
						</div>
						<div className="kv-grid">
							<KV
								k={term('旧主桌')}
								v={
									<span>
										{pending.old.title} <FrontDeskLiveChip live={pending.old.live} />
									</span>
								}
							/>
							<KV k={term('旧主桌 sessionId')} v={pending.old.sessionId} mono />
							<KV k={term('旧主桌 shortId')} v={pending.old.shortId} mono />
							<KV
								k={term('目标桌')}
								v={
									<span>
										{pending.target.title} <FrontDeskLiveChip live={pending.target.live} />
									</span>
								}
							/>
							<KV k={term('目标桌 sessionId')} v={pending.target.sessionId} mono />
							<KV k={term('目标桌 shortId')} v={pending.target.shortId} mono />
							<KV k={term('原因')} v={pending.reason || term('未说明原因')} />
							<KV k={term('发起时间')} v={fmtTime(pending.createdAt, timeZone)} mono />
							<KV k={term('有效期至')} v={fmtTime(pending.expiresAt, timeZone)} mono />
							<KV k={term('目标桌最近活跃')} v={fmtTime(pending.target.lastActiveAt, timeZone)} mono />
						</div>
						{pending.target.snippet ? (
							<p className="note">
								{term('目标桌最近一句')}：{pending.target.snippet}
							</p>
						) : null}
						{!mainLocked ? (
							<p className="note note-warn">
								{term('当前没有明确主桌：这条待同意的征询无法被同意。请撤回，或用下方「锁定主桌」重新指定主桌（会取消这条征询）。')}
							</p>
						) : null}
						<p className="note">
							{term('征询已经送到当前主桌（旧主桌）；在它同意前主桌不会变。当前主桌可以在自己的对话里同意或拒绝（agree_front_desk），答复后点右上角「刷新」看结果。')}
						</p>
						<details className="fold">
							<summary>{term('查看这次征询的三段文案')}</summary>
							<div className="stack">
								<div>
									<div className="note">{term('征询 · 给旧主桌')}</div>
									<pre className="doc">{pending.texts.ask || '（空）'}</pre>
								</div>
								<div>
									<div className="note">{term('生效后 · 给旧桌')}</div>
									<pre className="doc">{pending.texts.old || '（空）'}</pre>
								</div>
								<div>
									<div className="note">{term('生效后 · 给新桌')}</div>
									<pre className="doc">{pending.texts.new || '（空）'}</pre>
								</div>
							</div>
						</details>
						<div className="row-actions">
							<Btn variant="danger" disabled={formLocked} onClick={() => void cancelPending()}>
								{busy === 'cancel' ? '撤回中…' : '撤回征询'}
							</Btn>
							<span className="note">{term('撤回只取消这次征询；主桌本来就没动。')}</span>
						</div>
					</div>
				) : null}

				<div className="stack-item">
					<div className="stack-item-head">
						<span className="stack-item-title">{term('发起换桌征询')}</span>
						<Chip tone="mute">{term('管理员发起 · 当前主桌同意才生效')}</Chip>
					</div>
					<p className="note">
						{term('向当前主桌发起：选一张候选顶层桌，或粘贴目标桌的 session ID / 会话地址（只提取 session-…，不保存令牌）。写清原因后发起征询：这一步不改主桌，当前主桌调用 agree_front_desk 同意后才生效。')}
					</p>
					{!mainLocked ? (
						<p className="note note-warn">
							{term('当前没有明确主桌：常规「发起换桌征询」不可用（后端也会拒绝）。请先在下方「锁定主桌」，或直接使用急救改派。')}
						</p>
					) : null}
					{pending ? (
						<p className="note note-warn">{term('已有一条待同意的征询；先撤回，或等当前主桌答复 / 过期后再发起。')}</p>
					) : null}
					<div className="stack">
						<label className="field field-block">
							{term('从候选顶层桌里选')}
							<select
								value={selectedCandidate ? selectedCandidate.sessionId : ''}
								disabled={requestFormLocked}
								onChange={(e) => setTarget(e.target.value)}
							>
								<option value="">{term('（从候选里选一张…）')}</option>
								{view.candidates.map((c) => (
									<option key={c.sessionId} value={c.sessionId} disabled={c.isCurrent}>
										{c.title}
										{c.isCurrent ? term(mainLocked ? '（当前主桌）' : '（当前默认收件 · 非主桌）') : ''} · {c.shortId}
										{c.live ? ' · 在线' : ' · 已持久化'}
									</option>
								))}
							</select>
						</label>
						<label className="field field-block">
							{term('或粘贴 session ID / 会话地址')}
							<input
								className="mono"
								value={target}
								placeholder="session-… / https://…/?session=session-…"
								disabled={requestFormLocked}
								onChange={(e) => setTarget(e.target.value)}
							/>
						</label>
						{selectedCandidate ? (
							<p className="note">
								{term('目标')}：{selectedCandidate.title} · <span className="mono">{selectedCandidate.sessionId}</span> ·{' '}
								{selectedCandidate.live ? term('在线') : term('已持久化')}
								{selectedCandidate.snippet ? ` · ${term('最近一句')}：${selectedCandidate.snippet}` : ''}
							</p>
						) : target.trim() !== '' ? (
							<p className="note">
								{term('这张桌不在候选列表里（或粘贴的是会话地址）；后端会校验它是不是可用的顶层主桌。')}
							</p>
						) : null}
						{targetIsCurrent ? (
							<p className="note note-warn">
								{mainLocked
									? term('选中的就是当前主桌，不用搬。')
									: term('选中的是当前默认收件桌（非主桌）；要把它设为主桌，请用下方「锁定主桌」。')}
							</p>
						) : null}
						<label className="field field-block">
							{term('原因（可选，最多 500 字）')}
							<textarea
								rows={2}
								maxLength={500}
								value={reason}
								placeholder={term('比如：去那张桌聊归档 / 换个安静的地方')}
								disabled={requestFormLocked}
								onChange={(e) => setReason(e.target.value)}
							/>
						</label>
						<details className="fold">
							<summary>
								{term('本次征询的三段文案（已按默认预填，可改）')}
								{requestDirty ? <Chip tone="accent">{term('本次已改')}</Chip> : null}
							</summary>
							<div className="stack">
								{FRONT_DESK_REQUEST_FIELDS.map((f) => (
									<label key={f.key} className="field field-block">
										{term(f.label)}
										<textarea
											rows={f.rows}
											value={requestTexts[f.key]}
											disabled={requestFormLocked}
											onChange={(e) => editRequestText(f.key, e.target.value)}
										/>
									</label>
								))}
								<p className="note">
									{term(FRONT_DESK_PLACEHOLDER_HINT)}。{term('某一项留空 = 这一次用当前默认文案。')}
								</p>
								<div className="row-actions">
									<Btn variant="quiet" disabled={!requestDirty || requestFormLocked} onClick={() => setRequestDrafts(null)}>
										{term('本次恢复默认')}
									</Btn>
									<span className="note">{term('只用于这一次征询，不会改动下面的默认文案。')}</span>
								</div>
							</div>
						</details>
						<div className="row-actions">
							<Btn
								variant="primary"
								disabled={
									formLocked || !mainLocked || Boolean(pending) || target.trim() === '' || targetIsCurrent
								}
								onClick={() => void submitRequest()}
							>
								{busy === 'request' ? '发起中…' : '发起征询'}
							</Btn>
							<span className="note">
								{pending
									? term('已有待同意的征询，暂时不能发起第二条。')
									: !mainLocked
										? term('当前没有明确主桌：先锁定主桌，或使用下方急救改派。')
										: term('发起后不会立刻换桌：当前主桌同意前主桌不变。')}
							</span>
						</div>
						{view.candidatesTruncated ? (
							<p className="note note-warn">
								{term('候选顶层桌太多，只列出了前')} {view.candidates.length} {term('张；可直接粘贴目标桌的 session ID / 会话地址。')}
							</p>
						) : null}
						<details className="fold">
							<summary>
								{term('候选顶层桌')}（{view.candidates.length}）
							</summary>
							{view.candidates.length === 0 ? (
								<p className="note">{term('没有读到候选顶层桌（顶层根会话）。')}</p>
							) : (
								<table className="table">
									<thead>
										<tr>
											<th>{term('桌')}</th>
											<th>shortId</th>
											<th>{term('状态')}</th>
											<th>{term('最近活跃')}</th>
											<th>{term('最近一句')}</th>
											<th />
										</tr>
									</thead>
									<tbody>
										{view.candidates.map((c) => (
											<tr key={c.sessionId}>
												<td>
													{c.title}{' '}
													{c.isCurrent ? (
														<Chip tone="accent">{term(mainLocked ? '当前主桌' : '当前默认收件（非主桌）')}</Chip>
													) : null}
												</td>
												<td className="mono">{c.shortId}</td>
												<td>
													<FrontDeskLiveChip live={c.live} />
												</td>
												<td className="mono">{fmtTime(c.lastActiveAt, timeZone)}</td>
												<td>{c.snippet ?? '—'}</td>
												<td>
													{c.isCurrent ? (
														<span className="note">{term(mainLocked ? '当前主桌' : '当前默认收件（非主桌）')}</span>
													) : (
														<Btn disabled={requestFormLocked} onClick={() => setTarget(c.sessionId)}>
															{term('选为目标')}
														</Btn>
													)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							)}
						</details>
					</div>
				</div>

				<div className="stack-item front-desk-emergency" style={{ borderColor: 'var(--warn)' }}>
					<div className="stack-item-head">
						<span className="stack-item-title">{term(emergencyLabel)}</span>
						<Chip tone="warn">{term('管理员专用 · 立即生效')}</Chip>
						<Chip tone="mute">{term('无需旧主桌同意')}</Chip>
					</div>
					<p className="note note-warn">
						{mainLocked
							? term('当前已有明确主桌。急救改派绕过常规征询：直接指定一张新的顶层桌为主桌并立即生效，不需要旧主桌同意；未决的常规换桌征询会被取消，旧主桌会收到小纸条。')
							: term('当前没有明确主桌。锁定主桌会直接指定一张顶层桌为主桌并立即生效，之后它才拥有主桌权限（改人格、发起换桌）；旧主桌（如有）会收到小纸条。')}
					</p>
					<div className="stack">
						<label className="field field-block">
							{term('选择候选顶层桌')}
							<select
								value={emergencyCandidate ? emergencyCandidate.sessionId : ''}
								disabled={formLocked}
								onChange={(e) => setEmergencyTarget(e.target.value)}
							>
								<option value="">
									{term(mainLocked ? '（从候选里选一张桌…）' : '（从候选里选一张桌作为主桌…）')}
								</option>
								{view.candidates.map((c) => {
									const blocked = mainLocked && c.isCurrent
									return (
										<option key={c.sessionId} value={c.sessionId} disabled={blocked}>
											{c.title}
											{blocked
												? term('（当前主桌 · 不能作为改派目标）')
												: !mainLocked && c.isCurrent
													? term('（当前默认收件 · 可锁定为主桌）')
													: ''}{' '}
											· {c.shortId}
											{c.live ? ' · 在线' : ' · 已持久化'}
										</option>
									)
								})}
							</select>
						</label>
						<label className="field field-block">
							{term('或粘贴 session ID / 会话地址')}
							<input
								className="mono"
								value={emergencyTarget}
								placeholder="session-… / https://…/?session=session-…"
								disabled={formLocked}
								onChange={(e) => setEmergencyTarget(e.target.value)}
							/>
						</label>
						{emergencyCandidate ? (
							<p className="note">
								{term('目标')}：{emergencyCandidate.title} ·{' '}
								<span className="mono">{emergencyCandidate.sessionId}</span> ·{' '}
								{emergencyCandidate.live ? term('在线') : term('已持久化')}
								{emergencyCandidate.snippet ? ` · ${term('最近一句')}：${emergencyCandidate.snippet}` : ''}
							</p>
						) : emergencyTargetId !== null ? (
							<p className="note">
								{term('这张桌不在候选列表里（或粘贴的是会话地址）；后端会校验它是不是可用的顶层主桌。')}
							</p>
						) : emergencyTarget.trim() !== '' ? (
							<p className="note note-warn">{term('没认出 session ID：请粘贴 session-… 或含 session-… 的会话地址。')}</p>
						) : null}
						{emergencyTargetIsCurrentLocked ? (
							<p className="note note-warn">
								{term('这张就是当前已锁定的主桌，不能作为急救改派的目标；请选另一张顶层桌。')}
							</p>
						) : emergencyTargetIsCurrentDefault ? (
							<p className="note">{term('这张是当前默认收件桌（非主桌）；锁定后它就是明确主桌。')}</p>
						) : null}
						<label className="field field-block">
							{term('原因（必填，最多 500 字）')}
							<textarea
								rows={2}
								maxLength={500}
								value={emergencyReason}
								placeholder={term(
									mainLocked ? '比如：原主桌卡住 / 失联，急需改派' : '比如：还没有明确主桌，先把聊天桌锁定为主桌',
								)}
								disabled={formLocked}
								onChange={(e) => setEmergencyReason(e.target.value)}
							/>
						</label>
						<div className="row-actions">
							<Btn variant="danger" disabled={!emergencyReady} onClick={() => void submitEmergency()}>
								{busy === 'emergency' ? '提交中…' : mainLocked ? '急救改派（立即生效）' : '锁定主桌（立即生效）'}
							</Btn>
							<span className="note">
								{sealed
									? term('原屋已封存（只读），不能急救改派 / 锁定主桌。')
									: mainLocked
										? term('点击后会再弹出一次确认：立即改主桌、取消常规征询、递小纸条给旧主桌。')
										: term('点击后会再弹出一次确认：锁定主桌并立即生效。')}
							</span>
						</div>
						<p className="note">
							{term('原因必填；提交时会带 confirm=true。成功后主桌立即变为所选桌（source=front-desk，已锁定），待同意的常规征询会被清空，并记入换桌簿与记事簿。')}
						</p>
					</div>
				</div>

				{view.pendingNotices.length > 0 ? (
					<div className="stack-item">
						<div className="stack-item-head">
							<span className="stack-item-title">{term('待投递的换桌小纸条')}</span>
							<Chip tone="warn">
								{view.pendingNotices.length} {term('条')}
							</Chip>
						</div>
						<p className="note">
							{term('这些小纸条还在可靠队列里，等对应的桌在线（或下次醒来）时投递；投递成功后才会移出队列。')}
						</p>
						<ul className="note-list">
							{view.pendingNotices.map((n) => {
								const title = candidateTitle(n.sessionId)
								const roleLabel = n.role === 'ask' ? '征询' : n.role === 'old' ? '旧桌小纸条' : n.role === 'new' ? '新桌小纸条' : n.role
								return (
									<li key={n.id}>
										<Chip tone="mute">{term(roleLabel)}</Chip> {title ? <strong>{title}</strong> : null}{' '}
										<span className="mono">{n.sessionId}</span> · {n.summary}
										{n.createdAt ? <span className="note">（{fmtTime(n.createdAt, timeZone)}）</span> : null}
									</li>
								)
							})}
						</ul>
					</div>
				) : null}

				<div className="stack-item">
					<div className="stack-item-head">
						<span className="stack-item-title">{term('换桌默认文案')}</span>
						<Chip tone="mute">{term('五段可改')}</Chip>
						{view.templatesOverridden.length > 0 ? (
							<Chip tone="accent">
								{term('已自定义')} {view.templatesOverridden.length} {term('段')}
							</Chip>
						) : (
							<Chip tone="mute">{term('全部默认')}</Chip>
						)}
						{templateDirty ? <Chip tone="warn">{term('有未保存的修改')}</Chip> : null}
					</div>
					<p className="note">
						{term('这五段是之后发起的常规征询 / 小纸条的默认文案；已发出的征询不会跟着改。急救改派 / 锁定主桌不走这些文案。某一项清空后保存 = 这一项恢复默认；也可以一键全部恢复。')}
					</p>
					<p className="note">{term(FRONT_DESK_PLACEHOLDER_HINT)}。</p>
					<div className="stack">
						{FRONT_DESK_DEFAULT_FIELDS.map((f) => (
							<label key={f.key} className="field field-block">
								<span>
									{term(f.label)} {view.templatesOverridden.includes(f.key) ? <Chip tone="accent">{term('已改')}</Chip> : null}
								</span>
								<textarea
									rows={f.rows}
									value={templates[f.key]}
									disabled={formLocked}
									onChange={(e) => editTemplate(f.key, e.target.value)}
								/>
								<span className="note">{term(f.hint)}</span>
							</label>
						))}
					</div>
					<div className="row-actions">
						<Btn variant="primary" disabled={formLocked || !templateDirty} onClick={() => void saveTemplates()}>
							{busy === 'templates' ? '保存中…' : '保存默认文案'}
						</Btn>
						<Btn disabled={formLocked || view.templatesOverridden.length === 0} onClick={() => void resetTemplates()}>
							{busy === 'reset' ? '恢复中…' : '五段全部恢复默认'}
						</Btn>
						{templateDirty ? (
							<Btn variant="quiet" disabled={busy !== ''} onClick={() => setTemplatesDraft(null)}>
								{term('放弃未保存的修改')}
							</Btn>
						) : null}
						<span className="note">{term('保存只影响之后新发起的征询与小纸条。')}</span>
					</div>
				</div>

				<div className="stack-item">
					<div className="stack-item-head">
						<span className="stack-item-title">{term('换桌簿')}</span>
						<Chip tone="mute">
							{term('最近')} {view.history.length} {term('条')}
						</Chip>
					</div>
					{view.history.length === 0 ? (
						<p className="note">
							{term('还没有换桌记录。发起一次征询、当前主桌答复、主桌自行发起换桌，或管理员急救改派 / 锁定主桌后会记在这里。')}
						</p>
					) : (
						<table className="table">
							<thead>
								<tr>
									<th>{term('时间')}</th>
									<th>{term('事件')}</th>
									<th>{term('摘要')}</th>
									<th>{term('经由')}</th>
								</tr>
							</thead>
							<tbody>
								{view.history.map((item, index) => {
									const meta = FRONT_DESK_EVENT_LABEL[item.event]
									return (
										<tr key={`${item.at}-${item.event}-${item.requestId ?? ''}-${index}`}>
											<td className="mono">{fmtTime(item.at, timeZone)}</td>
											<td>
												<Chip tone={meta?.tone ?? 'mute'}>{term(meta?.label ?? item.event)}</Chip>
											</td>
											<td>
												{item.summary}
												{item.reason ? <div className="note">{term('原因')}：{item.reason}</div> : null}
											</td>
											<td>{term(item.by === 'admin' ? '管理员' : item.by === 'agent' ? '主桌' : '系统')}</td>
										</tr>
									)
								})}
							</tbody>
						</table>
					)}
				</div>
			</div>
		</Panel>
	)
}

/** 根目录：显示家在哪；换根 → 写根目录选择，DSH 重启后生效。 */
function RootPanel(props: { service: ViewProps['service']; toast: ViewProps['toast']; config: ConfigView }) {
	const { service, toast, config } = props
	const [target, setTarget] = useState('')
	const [migrate, setMigrate] = useState(true)
	const [busy, setBusy] = useState(false)
	const [done, setDone] = useState<{ root: string; migrated: boolean } | null>(null)
	const explicit = config.rootSource === 'explicit'
	const sealed = Boolean(config.sealed)
	const sourceLabel =
		config.rootSource === 'explicit'
			? 'cordis.patch.yml 的 root 显式指定（优先）'
			: config.rootSource === 'pointer'
				? '设置页选择（重启后生效）'
				: '默认位置'

	const run = async () => {
		const next = target.trim()
		if (next === '') {
			toast('先填写新的根目录路径', 'err')
			return
		}
		const message = migrate
			? `确认把当前整个家复制到新根目录？\n\n${next}\n\n复制完成后，重启 DeepSeek Harness 才会改用新根目录；旧家保留不动。`
			: `确认只切换根目录？\n\n${next}\n\n新目录是空家还是已有之家，以后台校验为准；重启 DeepSeek Harness 后生效；旧家保留不动。`
		if (!window.confirm(message)) return
		setBusy(true)
		try {
			const res = await service.changeRoot({ root: next, migrate })
			setDone({ root: res.root, migrated: res.migrated })
			setTarget('')
			toast(res.migrated ? '已把家复制到新根目录；重启 DSH 后生效' : '已选择新根目录；重启 DSH 后生效', 'ok')
		} catch (e) {
			toast('换根目录失败：' + (e instanceof Error ? e.message : String(e)), 'err')
		} finally {
			setBusy(false)
		}
	}

	return (
		<Panel title="根目录" sub="换家">
			<div className="kv-grid">
				<KV k="当前根目录" v={config.root} mono />
				<KV k="来源" v={sourceLabel} />
			</div>
			{sealed ? <p className="note note-warn">原屋已封存，换根不可用；请先在「搬家」里解除封存。</p> : null}
			{explicit ? (
				<p className="note note-warn">
					根目录由 cordis.patch.yml 的 root 显式指定，优先级高于这里的换根；要换家请先修改那份配置（或删掉 root 字段）。
				</p>
			) : (
				<>
					<p className="note">
						换根目录后要重启 DeepSeek Harness 才会生效，旧家原样保留。勾选「把当前整个家复制到新根目录」会把档案楼、人格、私人空间、备份与记事簿等整屋复制过去（不含界面令牌与锁文件）。
					</p>
					<div className="stack">
						<label className="field field-block">
							新根目录（绝对路径）
							<input
								value={target}
								placeholder="例如 D:\\我的如我所书"
								onChange={(e) => setTarget(e.target.value)}
								disabled={busy || sealed}
							/>
						</label>
						<label className="field field-inline">
							<input type="checkbox" checked={migrate} onChange={(e) => setMigrate(e.target.checked)} disabled={busy || sealed} />
							把当前整个家复制到新根目录（推荐；新目录须为空）
						</label>
						<div className="row-actions">
							<Btn variant="primary" disabled={busy || sealed || target.trim() === ''} onClick={() => void run()}>
								{busy ? '正在换家…' : migrate ? '把家搬到这里' : '只切换根目录'}
							</Btn>
							<span className="note">只切换：空目录或已有的如我所书之家</span>
						</div>
					</div>
					{done ? (
						<p className="note note-warn">
							已写入根目录选择：{done.root}。{done.migrated ? '当前家已整屋复制过去，旧家未动。' : '原家未动。'}重启 DSH 后生效。
						</p>
					) : null}
				</>
			)}
		</Panel>
	)
}

/** 运行状态清理：先只读预览，再确认执行；封存时禁用。 */
function CleanupPanel(props: { service: ViewProps['service']; toast: ViewProps['toast']; sealed: boolean; timeZone?: string }) {
	const { service, toast, sealed } = props
	const [preview, setPreview] = useState<CleanupPreview | null>(null)
	const [result, setResult] = useState<CleanupResult | null>(null)
	const [busy, setBusy] = useState(false)

	const loadPreview = async () => {
		setBusy(true)
		try {
			const res = (await service.runCleanup({ dryRun: true })) as CleanupPreview
			setPreview(res)
			setResult(null)
		} catch (e) {
			toast('预览清理失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	const execute = async () => {
		if (!preview) return
		if (preview.items.length > 0) {
			const ok = window.confirm(
				`确认删除以上 ${preview.summary.count} 项（约 ${fmtBytes(preview.summary.bytes)}）？
只清理 运行/ 里的旧报告、旧包和超时临时文件；不会动 备份/、历史记忆或状态文件。`,
			)
			if (!ok) return
		}
		setBusy(true)
		try {
			const res = (await service.runCleanup({ dryRun: false })) as CleanupResult
			setResult(res)
			setPreview(null)
			toast(`已清理 ${res.removedCount} 项，释放 ${fmtBytes(res.freedBytes)}`, 'ok')
		} catch (e) {
			toast('清理失败：' + String((e as Error).message), 'err')
		} finally {
			setBusy(false)
		}
	}

	return (
		<Panel
			title="运行状态清理"
			sub="先预览，再执行"
			actions={
				<>
					<Btn disabled={busy || sealed} onClick={() => void loadPreview()}>
						{busy ? '读取中…' : preview ? '重新预览' : '预览清理'}
					</Btn>
					{preview && preview.items.length > 0 ? (
						<Btn variant="primary" disabled={busy || sealed} onClick={() => void execute()}>
							立即清理运行状态
						</Btn>
					) : null}
				</>
			}
		>
			<p className="note">
				只清理 运行/ 里的 rofm 报告（留最近 50 份或 90 天）、压缩报告（同上）、旧搬家包（留 3 个）、旧退房包（留 5 个）、超过 24 小时的 .tmp-* 与遗留锁文件。永不删除 last.json 指向的当前包与状态文件，也绝不动 备份/ 或历史记忆。每天 rofm 结束时自动清理一次（只清前天及以前）。
			</p>
			{sealed ? (
				<p className="note note-warn">原屋已封存（只读），清理不可用。请先到「运行 → 搬家 → 封存原屋」解除封存。</p>
			) : null}
			{preview ? (
				preview.items.length === 0 ? (
					<p className="note">没有需要清理的文件。</p>
				) : (
					<>
						<p className="note">
							预览（{fmtTime(preview.generatedAt, props.timeZone)}）：将删除 <strong>{preview.summary.count}</strong> 项，约{' '}
							<strong>{fmtBytes(preview.summary.bytes)}</strong>。
						</p>
						{preview.truncated ? (
							<p className="note note-warn">
								文件较多，下表只展示前 {preview.displayCount ?? preview.items.length} 项；确认执行后仍会清理全部{' '}
								{preview.summary.count} 项。
							</p>
						) : null}
						<table className="table">
							<thead>
								<tr>
									<th>类别</th>
									<th>文件</th>
									<th>原因</th>
									<th>大小</th>
								</tr>
							</thead>
							<tbody>
								{preview.items.map((item) => (
									<tr key={item.rel}>
										<td>
											<Chip tone="mute">{item.label}</Chip>
										</td>
										<td className="mono">{item.rel}</td>
										<td>{item.reason}</td>
										<td className="mono">{fmtBytes(item.bytes)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</>
				)
			) : null}
			{result ? (
				<p className="note">
					上次清理完成：删除 {result.removedCount} 项，释放 {fmtBytes(result.freedBytes)}；已记进记事簿（run-pruned）。
				</p>
			) : null}
		</Panel>
	)
}

/** 外观：深色 / 浅色两套皮肤，选择记在当前浏览器里。 */
function AppearancePanel() {
	const { theme, setTheme } = useTheme()
	const choices = [
		{ id: 'dark' as const, name: '深色', hint: '星穹夜色 · 烫金', swatch: 'theme-preview-dark' },
		{ id: 'light' as const, name: '浅色', hint: '晨光纸页 · 墨金', swatch: 'theme-preview-light' },
	]
	return (
		<Panel title="外观" sub="深色 / 浅色可选">
			<p className="note">
				两套皮肤可以随时换：<strong>深色</strong>是星穹书册的夜色与烫金，<strong>浅色</strong>是晨光里的纸页与墨金。选好会记在当前浏览器里，下次打开仍是这一套；只改《如我所书》自己的界面，不动宿主设置。
			</p>
			<div className="theme-options" role="group" aria-label="界面主题">
				{choices.map((choice) => {
					const on = theme === choice.id
					return (
						<button
							key={choice.id}
							type="button"
							className={'theme-option' + (on ? ' is-on' : '')}
							aria-pressed={on}
							onClick={() => setTheme(choice.id)}
						>
							<span className={'theme-preview ' + choice.swatch} aria-hidden="true">
								<i />
								<i />
								<i />
							</span>
							<span className="theme-option-copy">
								<strong>{choice.name}</strong>
								<span>{choice.hint}</span>
							</span>
							<span className="theme-option-check" aria-hidden="true">
								{on ? '✓' : ''}
							</span>
						</button>
					)
				})}
			</div>
		</Panel>
	)
}

/** 名字与封面：封面标题 / 封面题记 / 左上角印记 / 书侧名字，四处各自可改，记在当前浏览器里。 */
function BrandingPanel(props: { toast: ViewProps['toast'] }) {
	const { toast } = props
	const { branding, saveBranding, resetBranding } = useBranding()
	const [draft, setDraft] = useState<Branding>(() => ({ ...branding }))

	// 别的标签页改了（或刚保存/恢复默认）时，让草稿跟上已保存的值
	useEffect(() => {
		setDraft({ ...branding })
	}, [branding])

	const setField = (key: BrandingKey, value: string) => {
		setDraft((prev) => ({ ...prev, [key]: value }))
	}
	const dirty = BRANDING_KEYS.some((key) => draft[key] !== branding[key])
	const overridden = brandingOverridden(branding)
	const isFieldOverridden = (key: BrandingKey) => branding[key] !== DEFAULT_BRANDING[key]

	const save = () => {
		const next = normalizeBranding(draft)
		saveBranding(next)
		setDraft({ ...next })
		toast('名字与封面已保存；侧栏与封面已更新（记在当前浏览器）', 'ok')
	}

	const reset = () => {
		resetBranding()
		setDraft({ ...DEFAULT_BRANDING })
		toast('名字与封面已恢复默认', 'ok')
	}

	return (
		<Panel
			title="名字与封面"
			sub="四处文字 · 单独可改 · 记在当前浏览器"
			actions={
				<>
					<Btn disabled={overridden.length === 0 && !dirty} onClick={reset}>
						恢复默认
					</Btn>
					<Btn variant="primary" disabled={!dirty} onClick={save}>
						保存
					</Btn>
				</>
			}
		>
			<p className="note">
				封面标题、封面题记、左上角印记和书侧名字都可以单独改，<strong>留空 = 用这一项的默认</strong>。保存后侧栏与封面立刻生效，和主题一样记在当前浏览器里，下次打开仍是这一套；只改界面显示，不改插件名、数据目录与工具。封面标题若改成别的，原来的拼音「RU WO SU SHU」会自动收起。
			</p>
			<div className="branding-form">
				<div className="branding-row">
					<label className="field field-block">
						<span className="branding-field-label">
							左上角印记
							{isFieldOverridden('brandMark') ? <Chip tone="accent">已改</Chip> : null}
						</span>
						<input
							value={draft.brandMark}
							maxLength={BRANDING_LIMITS.brandMark}
							placeholder={DEFAULT_BRANDING.brandMark}
							onChange={(e) => setField('brandMark', e.target.value)}
						/>
						<span className="field-hint">书册左上角圆印里的 1–4 个字</span>
					</label>
					<label className="field field-block">
						<span className="branding-field-label">
							书侧名字
							{isFieldOverridden('brandTitle') ? <Chip tone="accent">已改</Chip> : null}
						</span>
						<input
							value={draft.brandTitle}
							maxLength={BRANDING_LIMITS.brandTitle}
							placeholder={DEFAULT_BRANDING.brandTitle}
							onChange={(e) => setField('brandTitle', e.target.value)}
						/>
						<span className="field-hint">侧栏书名，最多 12 字；长了会自动缩小或换行</span>
					</label>
				</div>
				<label className="field field-block">
					<span className="branding-field-label">
						封面标题
						{isFieldOverridden('coverTitle') ? <Chip tone="accent">已改</Chip> : null}
					</span>
					<input
						value={draft.coverTitle}
						maxLength={BRANDING_LIMITS.coverTitle}
						placeholder={DEFAULT_BRANDING.coverTitle}
						onChange={(e) => setField('coverTitle', e.target.value)}
					/>
					<span className="field-hint">翻开前的大标题，最多 12 字；改过后原拼音自动收起</span>
				</label>
				<label className="field field-block">
					<span className="branding-field-label">
						封面题记
						{isFieldOverridden('coverQuote') ? <Chip tone="accent">已改</Chip> : null}
					</span>
					<textarea
						value={draft.coverQuote}
						rows={3}
						maxLength={BRANDING_LIMITS.coverQuote}
						placeholder={DEFAULT_BRANDING.coverQuote}
						onChange={(e) => setField('coverQuote', e.target.value)}
					/>
					<span className="field-hint">封面上的小字，可换行，最多 80 字；留空用默认题记</span>
				</label>
			</div>
		</Panel>
	)
}

const HUB_CONNECTION_LABEL: Record<HubConnectionEvent['kind'], string> = {
	connected: '接入',
	disconnected: '断开',
}

const HUB_CONNECTION_REASON_LABEL: Record<string, string> = {
	registered: '新接入',
	're-registered': '同版本身份重登记',
	replaced: '被新版本替换',
	disposed: '插件释放',
	'hub-disposed': '中枢关闭',
}

const HUB_CAPABILITY_LABEL: Record<string, string> = {
	listen: '听事件',
	speak: '可说话',
	'rest-state-reader': '读休息状态',
	'rhythm-event-listener': '节律监听',
	'daily-close-handler': '日终收尾',
}

function hubConnectionDetail(event: HubConnectionEvent, slotTitles: Map<string, string>): string {
	const parts: string[] = []
	if (event.slot) parts.push(slotTitles.get(event.slot) ?? event.slot)
	if (event.name || event.moduleId) parts.push(event.name || event.moduleId || '')
	if (event.moduleVersion) parts.push(`v${event.moduleVersion}`)
	if (event.reason) parts.push(HUB_CONNECTION_REASON_LABEL[event.reason] ?? event.reason)
	return parts.filter(Boolean).join(' · ')
}

function HubSlotCard(props: {
	slot: HubSlotView
	slotTitles: Map<string, string>
	busy: boolean
	onToggle: (slot: HubSlotView, enabled: boolean) => void
}) {
	const { slot, slotTitles, busy, onToggle } = props
	const overlaps = slot.overlaps.map((id) => slotTitles.get(id) ?? id).join('、')
	const moduleName = slot.module?.name || slot.module?.id || ''
	const scheduleOff = slot.scheduleEnabled === false || slot.eventEnabled === false
	const schedulePaused = slot.schedulePaused === true && !scheduleOff
	const compactBlank = slot.generic === true && !slot.module && !slot.blockedBy

	const statusChip = !slot.module ? (
		<Chip tone="mute">空槽位</Chip>
	) : scheduleOff ? (
		<Chip tone="warn">已接入 · 作息断传</Chip>
	) : schedulePaused ? (
		<Chip tone="warn">已接入 · 睡眠暂停</Chip>
	) : (
		<Chip tone="ok">已接入 · 作息通道中</Chip>
	)

	return (
		<div
			className={[
				'stack-item hub-slot',
				scheduleOff || schedulePaused ? 'hub-slot-paused' : '',
				compactBlank ? 'hub-slot-blank' : '',
			]
				.filter(Boolean)
				.join(' ')}
		>
			<div className="stack-item-head">
				<span className="stack-item-title">{slot.title}</span>
				{statusChip}
				{slot.reserved ? <Chip tone="mute">预留</Chip> : null}
				{slot.blockedBy ? <Chip tone="warn">与 {slotTitles.get(slot.blockedBy) ?? slot.blockedBy} 互斥</Chip> : null}
			</div>
			{!compactBlank ? <p className="note">{slot.summary}</p> : null}
			{slot.module ? (
				<div className="hub-module">
					<div className="hub-module-name">
						<strong>{moduleName}</strong>
						<span className="mono">{slot.module.version}</span>
					</div>
					{slot.module.capabilities.length > 0 ? (
						<div className="chips">
							{slot.module.capabilities.map((capability) => (
								<Chip key={capability} tone="accent">
									{HUB_CAPABILITY_LABEL[capability] ?? capability}
								</Chip>
							))}
						</div>
					) : null}
					<p className="note">
						{slot.module.hasOnEvent ? '可接收作息通道与 rofm 日终信号' : '未注册事件回调'}
						{slot.module.hasWakeContent ? ' · 可提供醒来页段落' : ''}
						{slot.module.registeredAt ? ` · 接入于 ${fmtTime(slot.module.registeredAt)}` : ''}
					</p>
				</div>
			) : (
				<p className="note">
					{slot.blockedBy
						? `当前被「${slotTitles.get(slot.blockedBy) ?? slot.blockedBy}」占用；${overlaps ? `与 ${overlaps} 互斥。` : ''}`
						: compactBlank
							? '等待器官接入；接入后在此显示名称、版本和能力。'
							: overlaps
								? `可接入；与 ${overlaps} 互斥。`
								: '等待后续器官接入。'}
				</p>
			)}
			{slot.module && schedulePaused ? (
				<p className="note note-warn">作息处于睡眠 / 休息段：普通作息提醒暂停传递，仅睡下、休息开始、休息结束和醒来边界事件仍会送达。</p>
			) : null}
			<div className="hub-slot-actions">
				{slot.module ? (
					<Btn
						variant={scheduleOff ? 'primary' : 'danger'}
						disabled={busy}
						onClick={() => onToggle(slot, scheduleOff)}
					>
						{busy ? '保存中…' : scheduleOff ? '恢复作息传递' : '停止作息传递'}
					</Btn>
				) : (
					<Btn disabled>未接入器官</Btn>
				)}
				{slot.module && scheduleOff ? (
					<span className="note note-warn">仅停止继续传递作息信息；插件仍登记在线，醒来页主动采集和器官自有账本不受影响。</span>
				) : null}
			</div>
		</div>
	)
}

/** 设置页：中枢 / 已接入器官。管理员可看节律与主桌状态，并按槽位暂停事件分发。 */
function HubPanel(props: { service: ViewProps['service']; toast: ViewProps['toast']; timeZone?: string }) {
	const { service, toast, timeZone } = props
	const [view, setView] = useState<HubAdminView | null>(null)
	const [error, setError] = useState<unknown>(null)
	const [loading, setLoading] = useState(true)
	const [pendingSlot, setPendingSlot] = useState<string | null>(null)
	const [refreshing, setRefreshing] = useState(false)
	const requestSeq = useRef(0)
	const aliveRef = useRef(true)

	useEffect(() => {
		aliveRef.current = true
		return () => {
			aliveRef.current = false
			requestSeq.current += 1
		}
	}, [])

	const load = useCallback(async () => {
		const seq = ++requestSeq.current
		setLoading(true)
		setError(null)
		try {
			const next = await service.hubAdmin()
			if (aliveRef.current && seq === requestSeq.current) setView(next)
		} catch (e) {
			if (aliveRef.current && seq === requestSeq.current) setError(e)
		} finally {
			if (aliveRef.current && seq === requestSeq.current) setLoading(false)
		}
	}, [service])

	useEffect(() => {
		void load()
	}, [load])

	const toggleSlot = async (slot: HubSlotView, eventEnabled: boolean) => {
		if (!eventEnabled) {
			const organName = slot.module?.name || slot.module?.id || slot.title
			const ok = window.confirm(
				`停止向「${organName}」继续传递作息信息？\n\n它仍保持插件安装、中枢登记和醒来页主动采集；只是不再收到后续作息 / 节律推送。器官自己的运行账仍由器官插件记录。`,
			)
			if (!ok) return
		}
		const seq = ++requestSeq.current
		setPendingSlot(slot.slot)
		try {
			const next = await service.updateHubSlot({ slot: slot.slot, eventEnabled })
			if (aliveRef.current && seq === requestSeq.current) {
				setView(next)
				toast(eventEnabled ? `已恢复向「${slot.title}」传递作息信息` : `已停止向「${slot.title}」传递作息信息`, 'ok')
			}
		} catch (e) {
			toast('槽位设置失败：' + String((e as Error).message), 'err')
			await load()
		} finally {
			if (aliveRef.current && seq === requestSeq.current) setPendingSlot(null)
		}
	}

	const refreshRhythm = async () => {
		const seq = ++requestSeq.current
		setRefreshing(true)
		try {
			const next = await service.refreshHub()
			if (aliveRef.current && seq === requestSeq.current) {
				setView(next)
				toast('已推进一次中枢节律对账', 'ok')
			}
		} catch (e) {
			toast('节律刷新失败：' + String((e as Error).message), 'err')
			await load()
		} finally {
			if (aliveRef.current && seq === requestSeq.current) setRefreshing(false)
		}
	}

	const slotTitles = new Map((view?.slots ?? []).map((slot) => [slot.slot, slot.title]))
	const state = view?.state
	const mainDesk = state?.mainDesk
	const connectedCount = view?.slots?.filter((slot) => slot.module).length ?? 0
	const pausedCount = view?.slots?.filter((slot) => slot.module && (slot.scheduleEnabled === false || slot.eventEnabled === false)).length ?? 0
	const schedulePausedCount =
		view?.slots?.filter((slot) => slot.module && slot.scheduleEnabled !== false && slot.eventEnabled !== false && slot.schedulePaused === true).length ?? 0

	return (
		<Panel
			title="中枢 / 已接入器官"
			sub="作息传递、器官真实上下线与 rofm 日终信号；开关不会断开插件"
			actions={
				<Btn variant="primary" disabled={loading || refreshing || pendingSlot !== null || view?.available !== true} onClick={() => void refreshRhythm()}>
					{refreshing ? '对账中…' : '立即节律对账'}
				</Btn>
			}
		>
			{loading && !view ? <Spinner label="读取中枢状态…" /> : null}
			{error ? (
				<div className="stack">
					<ErrorBox error={error} />
					<div>
						<Btn onClick={() => void load()}>重试</Btn>
					</div>
				</div>
			) : null}
			{!error && view && view.available === false ? (
				<div className="stack">
					<Chip tone="mute">中枢未挂载</Chip>
					<p className="note">{view.reason ?? '当前基座没有暴露 shengWuZhong 管理接口。'}</p>
					<div>
						<Btn onClick={() => void load()}>重新检测</Btn>
					</div>
				</div>
			) : null}
			{!error && view?.available === true ? (
				<div className="stack hub-admin">
					<div className="kv-grid">
						<KV
							k="中枢版本"
							v={
								<div className="chips">
									<span className="mono">{view.version ?? '未知'}</span>
									<Chip tone="accent">{view.title ?? '如我所书 · 中枢'}</Chip>
									<Chip tone="mute">协议 {view.protocol ?? '?'}</Chip>
								</div>
							}
						/>
						<KV
							k="当前节律"
							v={
								<div className="chips">
									<Chip tone={state?.resting ? 'warn' : 'ok'}>{state?.resting ? '休息段' : state?.phase ?? '活动中'}</Chip>
									<span className="mono">
										{[state?.day, state?.time].filter(Boolean).join(' ')}
										{state?.timeZone ? `（${state.timeZone}）` : ''}
									</span>
									{state?.window ? <Chip tone="mute">{state.window}</Chip> : null}
									{state?.relayActive ? <Chip tone="accent">醒睡接力运行中</Chip> : null}
									{state?.resting && view.management?.scheduleGate ? (
										<Chip tone="warn">器官普通作息提醒已按睡眠状态暂停</Chip>
									) : null}
								</div>
							}
						/>
						<KV
							k="当前主桌"
							v={
								mainDesk ? (
									<div className="chips">
										<Chip tone={mainDesk.locked ? 'ok' : 'mute'}>{mainDesk.locked ? '明确锁定' : '未锁定'}</Chip>
										<span>{mainDesk.title || mainDesk.sessionId || '未命名桌'}</span>
										{mainDesk.sessionId ? <span className="mono">{mainDesk.sessionId}</span> : null}
									</div>
								) : (
									'—'
								)
							}
						/>
						<KV
							k="下一棒"
							v={
								state?.next ? (
									<span className="mono">
										{[state.next.kind, state.next.date, state.next.time, state.next.source].filter(Boolean).join(' · ')}
									</span>
								) : (
									'暂无排程'
								)
							}
						/>
						<KV
							k="器官概览"
							v={
								<div className="chips">
									<Chip tone="ok">已接入 {connectedCount}</Chip>
									<Chip tone={pausedCount > 0 ? 'warn' : 'mute'}>作息断传 {pausedCount}</Chip>
									<Chip tone={schedulePausedCount > 0 ? 'warn' : 'mute'}>作息暂停 {schedulePausedCount}</Chip>
									<Chip tone="mute">槽位总数 {view.slots?.length ?? 0}</Chip>
								</div>
							}
						/>
					</div>

					<p className="note note-warn">{view.management?.note}</p>

					<div className="hub-section">
						<div className="hub-section-head">
							<h4>器官槽位</h4>
							<span className="note">合体槽与单槽互斥；空槽位只表示尚未登记。</span>
						</div>
						<div className="hub-slot-grid">
							{(view.slots ?? []).map((slot) => (
								<HubSlotCard
									key={slot.slot}
									slot={slot}
									slotTitles={slotTitles}
									busy={pendingSlot === slot.slot || refreshing}
									onToggle={(target, enabled) => void toggleSlot(target, enabled)}
								/>
							))}
						</div>
					</div>

					<div className="hub-section">
						<div className="hub-section-head">
							<h4>接入 / 断开记录</h4>
							<span className="note">只持久记录器官真实接入与断开；作息提醒、说话内容和器官自身运行账由器官插件记录。</span>
						</div>
						{view.connections && view.connections.length > 0 ? (
							<ul className="hub-event-list" aria-label="器官接入断开记录">
								{view.connections.map((event, index) => (
									<li key={`${event.at}-${event.kind}-${event.moduleId ?? ''}-${index}`} className="hub-event-item">
										<time className="mono">{fmtTime(event.at, timeZone)}</time>
										<div>
											<strong>{HUB_CONNECTION_LABEL[event.kind] ?? event.kind}</strong>
											{hubConnectionDetail(event, slotTitles) ? (
												<span className="note">{hubConnectionDetail(event, slotTitles)}</span>
											) : null}
										</div>
									</li>
								))}
							</ul>
						) : (
							<div className="empty">
								<div className="empty-title">还没有器官接入记录</div>
								<div className="empty-hint">器官插件真正完成登记或释放后，会在这里留下持久记录。</div>
							</div>
						)}
					</div>
				</div>
			) : null}
		</Panel>
	)
}

export function SettingsView(props: ViewProps) {
	const { service, toast } = props
	const [config, setConfig] = useState<ConfigView | null>(null)

	useEffect(() => {
		void service
			.config()
			.then(setConfig)
			.catch((e) => toast('读取配置失败：' + String((e as Error).message), 'err'))
	}, [service, toast])

	if (!config) return <Panel title="设置">读取中…</Panel>

	const yaml = [
		'- insert:',
		'    - id: ru-wo-su-shu',
		'      name: dsh-ru-wo-su-shu',
		'      config:',
		'        root: "' + config.root + '"',
		'        timeZone: "' + config.timeZone + '"',
		'        dailyAt: "' + config.dailyAt + '"',
		'        dayStartHour: ' + config.dayStartHour,
		'        backupSinceHour: ' + config.backupSinceHour,
		'        dedupWindowMs: ' + config.dedupWindowMs,
		'        sleepLeadMinutes: ' + config.sleepLeadMinutes,
		'        compaction:',
		'          enabled: ' + config.compaction.enabled,
		'          thresholdRatio: ' + config.compaction.thresholdRatio,
		'          keepRounds: ' + config.compaction.keepRounds,
		'          contextWindow: ' + config.compaction.contextWindow,
		'          notice: "' + config.compaction.notice + '"',
		'        ui:',
		'          enabled: ' + config.ui.enabled,
		'          host: "' + config.ui.host + '"',
		'          port: ' + config.ui.port,
	].join('\n')

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(yaml)
			toast('配置片段已复制', 'ok')
		} catch {
			toast('复制失败，请手动选中', 'err')
		}
	}

	return (
		<div className="stack">
			<Panel title="先说清楚：这里的锁守的是什么" sub="约定和护栏，不是加密保证">
				<p>
					这间屋子里的档案楼、人格、私人日记、黑盒和备份都是<strong>本机磁盘上的明文文件</strong>。能直接接触这台电脑磁盘的人（包括管理员）在技术上都能读到它们；请不要把密码或必须绝对保密的东西放进来。黑盒不向管理员界面和接口开放，日常能守住的是彼此的约定。
				</p>
				<p className="note">
					「不想提起」的折叠、印象卡的同意窗口、钥匙扣、记事簿，是我们彼此商量出来的边界和记账；同意窗口只在本次进程内存里，重启就清空、重新上锁。它们是护栏，不是对抗恶意读取的加密证明。
				</p>
			</Panel>

			<AppearancePanel />

			<BrandingPanel toast={toast} />

			<TermsPanel service={service} toast={toast} />

			<HubPanel service={service} toast={toast} timeZone={props.timeZone} />

			<FrontDeskPanel service={service} toast={toast} sealed={config.sealed} timeZone={props.timeZone} />

			<RootPanel service={service} toast={toast} config={config} />

					<CleanupPanel service={service} toast={toast} sealed={config.sealed} timeZone={props.timeZone} />

			<Panel title="配置" sub="只读" actions={<Btn onClick={() => void copy()}>复制为 YAML</Btn>}>
				<div className="kv-grid">
					<KV k="root" v={config.root} mono />
					<KV k="timeZone" v={config.timeZone} mono />
					<KV
						k="dailyAt"
						v={
							<div className="chips">
								<span className="mono">{config.dailyAt}</span>
								{config.dailyAtOverridden ? <Chip tone="accent">界面改过（原 {config.dailyAtDefault}）</Chip> : null}
							</div>
						}
					/>
					<KV k="dayStartHour" v={config.dayStartHour} mono />
					<KV k="backupSinceHour" v={config.backupSinceHour} mono />
					<KV k="maxCatchUpDays" v={config.maxCatchUpDays} mono />
					<KV k="catchUpOnStart" v={String(config.catchUpOnStart)} mono />
					<KV k="dedupWindowMs" v={config.dedupWindowMs} mono />
					<KV k="aiTouchWindowMs" v={config.aiTouchWindowMs} mono />
					<KV k="sleepLeadMinutes" v={`提前 ${config.sleepLeadMinutes} 分钟（2–5）`} />
					<KV k="watchIntervalMs" v={config.watchIntervalMs} mono />
					<KV k="mainSessionId（旧配置兜底）" v={config.mainSessionId || '（未设；按运行期指针/自动选择）'} mono />
					<KV k="adminOpenPrefix" v={config.adminOpenPrefix} mono />
					<KV
						k="weeklyReview"
						v={
							config.weeklyReview.enabled
								? `${WEEKDAYS[config.weeklyReview.weekday] ?? '周日'} ${config.weeklyReview.time}`
								: '关闭'
						}
						mono
					/>
					<KV
						k="compaction"
						v={
							<div className="chips">
								<Chip tone={config.compaction.enabled ? 'ok' : 'mute'}>
									压缩 {config.compaction.enabled ? '开' : '关'}
								</Chip>
								<Chip tone="mute">
									阈值 {Math.round(config.compaction.thresholdRatio * 100)}%
								</Chip>
								<Chip tone="mute">保留 {config.compaction.keepRounds} 轮</Chip>
								<Chip tone="mute">
									窗口 {config.compaction.contextWindow > 0 ? config.compaction.contextWindow : '宿主报告'}
								</Chip>
							</div>
						}
					/>
					<KV k="compaction.notice" v={config.compaction.notice} />
					<KV
						k="features"
						v={
							<div className="chips">
								{Object.entries(config.features).map(([k, v]) => (
									<Chip key={k} tone={v ? 'ok' : 'mute'}>
										{k} {v ? '开' : '关'}
									</Chip>
								))}
							</div>
						}
					/>
					<KV
						k="ui"
						v={
							<div className="chips">
								<Chip tone={config.ui.enabled ? 'ok' : 'mute'}>界面桥 {config.ui.enabled ? '开' : '关'}</Chip>
								<Chip tone="mute">
									{config.ui.host}:{config.ui.port || '随机'}
								</Chip>
							</div>
						}
					/>
				</div>
			</Panel>

			<Panel title="配置片段" sub="可直接粘进 cordis.patch.yml">
				<pre className="doc">{yaml}</pre>
			</Panel>

			<Panel title="兼容性">
				<div className="kv-grid">
					<KV k="engines.dsh" v={config.engines.dsh} mono />
					<KV k="宿主版本" v={config.compat?.version ?? '未探测'} mono />
					<KV
						k="宿主能力"
						v={
							<div className="chips">
								{Object.entries(
									config.compat?.capabilities ?? {
										tools: false,
										agents: false,
										sessionQuery: false,
										reflect: false,
										events: false,
									},
								).map(([key, ok]) => (
									<Chip key={key} tone={ok ? 'ok' : 'mute'}>
										{key} {ok ? '✓' : '✗'}
									</Chip>
								))}
							</div>
						}
					/>
					<KV k="结论" v="两个版本共用同一份客户端代码；缺失的可选服务会在启动时降级并写明警告，Remote 挂载前会做契约自检" />
				</div>
				{config.compat && config.compat.warnings.length > 0 ? (
					<ul className="note-list">
						{config.compat.warnings.map((w) => (
							<li key={w}>{w}</li>
						))}
					</ul>
				) : null}
			</Panel>

			<Panel title="界面出现在哪里">
				<table className="table">
					<thead>
						<tr>
							<th>挂载点</th>
							<th>版本</th>
							<th>作用</th>
						</tr>
					</thead>
					<tbody>
						{MOUNTS.map((m) => (
							<tr key={m.slot}>
								<td className="mono">{m.slot}</td>
								<td>
									<Chip tone="mute">{m.ver}</Chip>
								</td>
								<td>{m.use}</td>
							</tr>
						))}
					</tbody>
				</table>
				<p className="note">只列客户端实际注册的入口；宿主没有的槽位或服务不会出现在这里。</p>
			</Panel>
		</div>
	)
}
