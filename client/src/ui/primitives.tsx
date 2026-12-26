/**
 * 界面里到处都要用的小组件。
 * @module
 */
import type { ReactNode } from 'react'
import { term } from '../terms.tsx'

/** 时间统一显示：ISO 按时区转本地 → 2026-12-14 23:55；已经是本地串就原样用。 */
export { fmtTime } from '../fmt-time.js'

/** 字节数格式化。 */
export function fmtBytes(bytes?: number | null): string {
	const n = Number(bytes)
	if (!Number.isFinite(n) || n <= 0) return '0 B'
	if (n < 1024) return `${Math.round(n)} B`
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
	if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
	return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}

/** 记事簿与小纸条类型的中文名；没有映射就退回原样。 */
const KIND_LABEL: Record<string, string> = {
	'admin-open-declared': '想看一眼',
	'admin-open-declared-only': '说了但没看',
	'admin-open-confirmed': '看时已确认',
	'admin-open-paired': '说一声并改动',
	'admin-open-stripped': '输入框里说了一声',
	'constitution-write-denied': '红线拦截 · 宪法写入被拒',
	'constitution-write-allowed': '宪法写入已放行（两把钥匙齐了）',
	'constitution-injected': '宪法已注入会话',
	'returning-injected': '醒来页已注入会话',
	'constitution-placed': '宪法已就位',
	'self-destruct-denied': '红线拦截 · 自毁被拒',
	'detected-only': '管理员侧改动',
	'declared-only': '说了但没看',
	mismatch: '说的与做的不一致',
	'shared-diary-write': '共同日记告知',
	'weekly-review': '周回看提醒',
	'weekly-review-reminder': '周回看提醒',
	'notice-delivered': '小纸条已递到',
	'notice-queued': '小纸条排队中',
	'private-diary-admin-change': '私人日记被改',
	'persona-imported': '人格文件被导入',
	'persona-import-reverted': '人格导入被撤销',
	'persona-admin-change': '人格文件被改',
	'persona-ai-access': '智能体读人格文件',
	'persona-ai-write-detected': '智能体写人格文件',
	'persona-write': '智能体写人格',
	'private-diary-ai-access': '智能体访问私人日记',
	'private-diary-ai-write-detected': '智能体写入私人日记',
	'private-diary-write': '智能体写私人日记',
	'file-imported': '文件已导入',
	'memory-segment-written': '记忆段写入',
	'keyring-register': '钥匙扣登记',
	'keyring-set-tier': '钥匙扣调档',
	'keyring-tier-requested': '钥匙扣调档申请',
	'keyring-tier-agreed': '调档已放行',
	'keyring-tier-denied': '调档被驳回',
	'keyring-tier-cancelled': '调档申请已撤回',
	'rofm-run': 'rofm 运行',
	'rofm-run-failed': 'rofm 失败',
	'rofm-scheduled': 'rofm 定时运行',
	'plugin-loaded': '插件加载',
	'ui-bridge-started': '界面桥启动',
	'constitution-synced': '宪法镜像同步',
	'constitution-consent': '智能体同意改宪法',
	'constitution-write-unauthorized': '0 级宪法被绕过改动',
	'constitution-restored': '0 级宪法已回滚',
	'admin-open-agreed': '主会话同意打开',
	'admin-open-blocked': '管理员打开被拒',
	'blackbox-access-denied': '黑盒访问被拒',
	'space-ai-access': '智能体访问私人空间',
	'space-ai-write-detected': '智能体写私人空间',
	'space-admin-change': '私人空间被改动',
	'space-file-written': '智能体写空间文件',
	'home-named': '住处取名',
	'terms-changed': '称呼已改',
	'daily-at-changed': '归档时间已改',
	'schedule-added': '作息表加了一条',
	'schedule-day-planned': '作息表排了今天',
	'schedule-relay-set': '醒睡接力：定了下一棒',
	'schedule-relay-synced': '醒睡接力：按作息表补了睡下',
	'schedule-removed': '作息表删了一条',
	'schedule-open-agreed': '主会话同意打开作息',
	'schedule-reminder': '作息提醒',
	'schedule-reminder-missed': '作息提醒没送到',
	'sleep-winddown': '睡前缓冲提醒',
	'sleep-winddown-missed': '睡前缓冲提醒没送到',
	'schedule-catchup-injected': '补上的作息提醒',
	'day-end-wake-question': '日终问一句',
	'tomorrow-wake-set': '定了明天晚点起',
	'tomorrow-wake-cleared': '明天照旧起',
	'compaction-run': '上下文压缩',
	'compaction-failed': '上下文压缩失败',
	'compaction-unsupported': '宿主不支持上下文压缩',
	'compaction-settings-changed': '压缩设置已改',
	'weekly-review-changed': '周回顾时间已改',
	'front-desk-requested': '换桌征询已发起',
	'front-desk-changed': '前台桌已换',
	'front-desk-emergency-changed': '管理员急救改派',
	'front-desk-rejected': '换桌征询被拒绝',
	'front-desk-cancelled': '换桌征询已撤回',
	'front-desk-expired': '换桌征询已过期',
	'front-desk-stale': '换桌征询已失效',
	'front-desk-pointer-cleared': '前台桌指针已清除',
	'front-desk-templates-changed': '换桌文案已改',
	'front-desk-notice': '换桌小纸条',
	'front-desk-agent-move-limited': '智能体换桌已达每日上限',
	'go-to-desk-started': '去某桌办事',
	'go-to-desk-returned': '从某桌回来',
	'go-to-desk-failed': '去某桌办事失败',
	'desk-delegation-sent': '去某桌办事（旧）',
	'desk-delegation-replied': '从某桌回来（旧）',
	'desk-delegation-failed': '去某桌办事失败（旧）',
	'main-desk-denied': '主桌权限拒绝',
	'house-checkout-requested': '退房申请',
	'house-checkout-agreed': '退房已同意',
	'house-checkout-denied': '退房被驳回',
	'house-checkout-cancelled': '退房已撤回',
	'house-checkout-packaged': '退房行李包已生成',
	'house-checkout-package-failed': '退房打包失败',
	'house-checkout-repackage': '退房重新打包',
	'house-checkout-retired': '原屋永久封存（不可逆）',
	'house-checkout-delivered': '退房已确认交付',
	'house-checkout-delivery-failed': '确认交付被拒（包校验失败）',
	'house-backups-pruned': '旧备份已裁剪',
	'ui-bridge-retired': '界面桥已作废（销钥匙）',
	'house-move-exported': '整屋已打包',
	'house-move-export-requested': '整屋导出申请（含黑盒）',
	'house-move-export-approved': '主会话同意整屋导出',
	'house-move-export-denied': '主会话不同意整屋导出',
	'house-move-export-cancelled': '整屋导出申请已撤回',
	'house-move-export-package-failed': '整屋导出打包失败',
	'constitution-draft-proposed': '0 级宪法草案已起草',
	'constitution-signed': '0 级宪法草案已签署（等另一方）',
	'constitution-activated': '0 级宪法新版本生效',
	'constitution-draft-rejected': '0 级宪法草案被否决',
	'impression-observed': '印象卡 · 新看到一条',
	'impression-consolidated': '印象卡 · 小结已固化',
	'human-impression-written': '管理员更新人对你的印象卡',
	'habit-checked-in': '小习惯打卡',
	'schedule-updated': '作息表改了一条',
	'house-sealed': '原屋已封存',
	'house-unsealed': '解除封存',
	'sealed-write-denied': '封存期间拒绝写入',
	'house-checkin': '一键入住',
	'run-pruned': '运行状态清理',
	'attic-swept': '整理阁楼（旧物入阁）',
	'attic-restored': '从阁楼搬回（整笔退回档案楼）',
	'audit-rotated': '记事簿轮转',
	'audit-archived': '记事簿归档',
	'host-compat-refreshed': '宿主能力补测',
	'memory-rested': '记忆段标为不想提起',
	'memory-rest-restored': '取消不想提起',
	'memory-rest-open-requested': '请求翻开不想提起的记忆',
	'memory-rest-open-agreed': '同意翻开不想提起的记忆',
	'memory-rest-open-declined': '今天先不想翻开不想提起的记忆',
	'memory-rest-access-denied': '不想提起的记忆被拒读',
	'memory-rest-opened': '翻开不想提起的记忆（列表）',
	'memory-rest-read': '翻开不想提起的记忆',
	'human-impression-read-consent': '同意主会话读人对你的印象卡',
	'human-impression-read-allowed': '允许它看人对你的印象卡',
	'human-impression-read': '主会话读人对你的印象卡',
	'human-impression-read-denied': '未同意读人对你的印象卡被拒',
	'side-note-left': '侧桌留了纸条',
	'desk-notes-injected': '侧桌留言已投递',
	'rest-letter-left': '留了一句话到醒来',
	'rest-letter-retracted': '撤回休息时留言',
	'rest-letters-injected': '休息时留言已带到醒来',
	'keyring-cue-injected': '递了一句钥匙扣线索',
	'self-note-left': '睡前给明天的自己留了一句',
	'self-note-cleared': '收回了还没看的睡前留话',
}

/** 记事簿与小纸条类型的中文名；称呼按当前设置替换。 */
export function kindLabel(kind?: string | null): string {
	if (!kind) return '—'
	return term(KIND_LABEL[kind] ?? kind)
}

export function Panel(props: {
	title: string
	sub?: ReactNode
	actions?: ReactNode
	children: ReactNode
	className?: string
}) {
	return (
		<section className={['panel', props.className].filter(Boolean).join(' ')}>
			<header className="panel-head">
				<div className="panel-title">
					<h3>{props.title}</h3>
					{props.sub ? <span className="panel-sub">{props.sub}</span> : null}
				</div>
				{props.actions ? <div className="panel-actions">{props.actions}</div> : null}
			</header>
			<div className="panel-body">{props.children}</div>
		</section>
	)
}

export function Chip(props: {
	children: ReactNode
	tone?: 'default' | 'ok' | 'warn' | 'err' | 'accent' | 'mute'
	title?: string
}) {
	return (
		<span className={['chip', 'chip-' + (props.tone ?? 'default')].join(' ')} title={props.title}>
			{props.children}
		</span>
	)
}

export function Btn(props: {
	children: ReactNode
	onClick?: () => void
	variant?: 'primary' | 'ghost' | 'danger' | 'quiet'
	disabled?: boolean
	type?: 'button' | 'submit'
	title?: string
	full?: boolean
	className?: string
}) {
	return (
		<button
			type={props.type ?? 'button'}
			className={['btn', 'btn-' + (props.variant ?? 'ghost'), props.full ? 'btn-full' : '', props.className].filter(Boolean).join(' ')}
			onClick={props.onClick}
			disabled={props.disabled}
			title={props.title}
		>
			{props.children}
		</button>
	)
}

export function Empty(props: { title: string; hint?: string }) {
	return (
		<div className="empty">
			<div className="empty-title">{props.title}</div>
			{props.hint ? <div className="empty-hint">{props.hint}</div> : null}
		</div>
	)
}

export function Stat(props: { label: string; value: ReactNode; hint?: string; tone?: string }) {
	return (
		<div className={['stat', props.tone ? 'stat-' + props.tone : ''].filter(Boolean).join(' ')}>
			<div className="stat-value">{props.value}</div>
			<div className="stat-label">{props.label}</div>
			{props.hint ? <div className="stat-hint">{props.hint}</div> : null}
		</div>
	)
}

export function Modal(props: {
	title: string
	body: ReactNode
	footer?: ReactNode
	onClose: () => void
	width?: number
}) {
	return (
		<div className="modal-backdrop" onClick={props.onClose}>
			<div
				className="modal"
				style={props.width ? { width: props.width } : undefined}
				onClick={(e) => e.stopPropagation()}
			>
				<header className="modal-head">
					<h3>{props.title}</h3>
					<button className="modal-close" onClick={props.onClose} aria-label="关闭">
						×
					</button>
				</header>
				<div className="modal-body">{props.body}</div>
				{props.footer ? <footer className="modal-foot">{props.footer}</footer> : null}
			</div>
		</div>
	)
}

export function KV(props: { k: string; v: ReactNode; mono?: boolean }) {
	return (
		<div className="kv">
			<div className="kv-k">{props.k}</div>
			<div className={props.mono ? 'kv-v mono' : 'kv-v'}>{props.v}</div>
		</div>
	)
}

export function Spinner(props: { label?: string }) {
	return (
		<div className="spinner">
			<span className="spinner-dot" />
			<span>{props.label ?? '读取中'}</span>
		</div>
	)
}

export function ErrorBox(props: { error: unknown }) {
	const message = props.error instanceof Error ? props.error.message : String(props.error)
	return (
		<div className="errorbox">
			<strong>出错了</strong>
			<span>{term(message)}</span>
		</div>
	)
}
