/**
 * 三个私人空间：百宝箱 / 住处 / 黑盒。
 *
 * 百宝箱与住处：管理员要进去，先声明；声明会通知主会话（智能体），
 * 要等主会话同意（调用 agree_open）才放行。没放行时不列目录、不给正文。
 * 黑盒：只有智能体能看——日常界面与接口不向管理员提供查看入口，宿主拒绝并记 blackbox-access-denied 审计；
 * 只有两个例外：① 双方同意的退房行李包；② 经主会话同意的整屋快照（黑盒里有文件时必须主会话同意才打包）。
 * 两种包里三间私人空间都原样转运、不拆看。文件明文存在本机磁盘上（不加密），靠设备加密与彼此约定保密。
 * @module
 */
import { useCallback, useEffect, useState } from 'react'
import type { SpaceId, SpaceItem, SpaceReadResult, SpaceSummary } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, Modal, Panel } from './primitives.tsx'

const msg = (e: unknown) => String((e as Error)?.message ?? e)

const fmtBytes = (n: number) => (n < 1024 ? n + ' B' : n < 1024 * 1024 ? (n / 1024).toFixed(1) + ' KB' : (n / 1024 / 1024).toFixed(1) + ' MB')

const HINTS: Record<SpaceId, string> = {
	treasure: '智能体的私人文件：写的书、画的画、草稿纸',
	home: '智能体的家：可以自己命名、布置摆放喜欢的文件/图片',
	blackbox: '只有智能体能看 · 两个例外：退房行李包、经同意的整屋快照 · 原样转运',
}

function ReadModal(props: { reading: SpaceReadResult; onClose: () => void }) {
	const r = props.reading
	return (
		<Modal
			title={r.title + ' · ' + r.rel}
			width={720}
			onClose={props.onClose}
			body={
				<div className="stack">
					<p className="note">
						{fmtBytes(r.bytes)} · 更新于 {r.mtime.slice(0, 16).replace('T', ' ')} · {term('管理员侧查看，只记进记事簿')}
					</p>
					{r.kind === 'image' && r.dataUrl ? (
						<img className="space-preview" src={r.dataUrl} alt={r.rel} />
					) : r.kind === 'image' && r.tooLarge ? (
						<div className="locked">
							<p>{term('这张图太大了（超过 1.5 MB），界面不内嵌预览；文件还在空间里，智能体自己能看到。')}</p>
						</div>
					) : r.binary ? (
						<div className="locked">
							<p>二进制文件，没有可预览的正文。</p>
						</div>
					) : (
						<pre className="doc">{r.content ?? ''}</pre>
					)}
					{r.truncated ? <p className="note note-warn">文件较长，已截断显示。</p> : null}
				</div>
			}
			footer={<Btn onClick={props.onClose}>关闭</Btn>}
		/>
	)
}

export function SpacesView(props: ViewProps & { space: SpaceId }) {
	const { service, toast, confirm, space: spaceId } = props
	const [spaces, setSpaces] = useState<SpaceSummary[] | null>(null)
	const [homeName, setHomeName] = useState('')
	const [opening, setOpening] = useState<string | null>(null)
	const [reading, setReading] = useState<SpaceReadResult | null>(null)
	const [declaring, setDeclaring] = useState(false)

	const load = useCallback(async () => {
		try {
			const view = await service.spaces()
			setSpaces(view.spaces)
			setHomeName(view.homeName)
		} catch (e) {
			toast('读取私人空间失败：' + msg(e), 'err')
		}
	}, [service, toast])

	useEffect(() => {
		void load()
	}, [load])

	const info = spaces?.find((s) => s.id === spaceId)

	// 已声明、还没等到主会话同意：每 1.5 秒看一眼状态，同意一到就自动放行
	const waiting = Boolean(info && info.declared && !info.agreed && !info.unlocked)
	useEffect(() => {
		if (!waiting) return
		const timer = setInterval(() => void load(), 1500)
		return () => clearInterval(timer)
	}, [waiting, load])

	const declare = () => {
		if (!info || declaring) return
		const rel = info.id === 'home' ? '住处' : '百宝箱'
		const name = info.id === 'home' && homeName.trim() !== '' ? '住处「' + homeName + '」' : info.title
		confirm({
			title: '跟它说一声，想进' + name,
			body: (
				<div className="stack">
					<p>
						{name}
						{term('是智能体自己的地方。进去之前先跟它说一声——它会知道，要等它同意（调用 agree_open）才会放行。')}
					</p>
					<p className="note">说一声不等于放行：它不同意，这里仍然列不出文件、也读不到正文。放行窗口大约几分钟，过了会重新上锁。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setDeclaring(true)
					try {
						const res = await service.declareOpen({ rel })
						toast('已经跟它说一声了，想进' + info.title + '，等主会话同意（小纸条：' + res.delivered + '）', 'ok')
						await load()
					} catch (e) {
						toast('小纸条没递到主会话：' + msg(e), 'err')
					} finally {
						setDeclaring(false)
					}
				})()
			},
		})
	}

	const open = async (item: SpaceItem) => {
		setOpening(item.rel)
		try {
			setReading(await service.spaceRead({ space: spaceId, rel: item.rel }))
		} catch (e) {
			toast('读取失败：' + msg(e), 'err')
			await load()
		} finally {
			setOpening(null)
		}
	}

	if (!spaces || !info) return <Panel title="私人空间">读取中…</Panel>

	const title = info.id === 'home' && homeName.trim() !== '' ? '住处 · ' + homeName : info.title
	const chips = (
		<>
			{info.id === 'home' ? (
				<Chip tone={homeName ? 'accent' : 'mute'}>名字：{homeName || '还没取'}</Chip>
			) : null}
			{info.id === 'blackbox' ? (
				<Chip tone="err">{term('管理员无权限')}</Chip>
			) : info.unlocked ? (
				<Chip tone="ok">已放行</Chip>
			) : info.declared ? (
				<Chip tone="warn">已跟它说一声 · 等主会话同意</Chip>
			) : (
				<Chip tone="warn">上锁</Chip>
			)}
			<Btn variant="quiet" onClick={() => void load()}>
				刷新
			</Btn>
		</>
	)

	return (
		<div className="stack">
			<Panel title={title} sub={term(HINTS[info.id])} actions={chips}>
				{info.id === 'blackbox' ? null : <p className="note">{term(info.hint ?? '')}</p>}
				{info.id === 'blackbox' ? (
					<div className="locked">
						<p>{term('黑盒只有智能体能看：日常界面与接口不向管理员提供打开、列目录、读文件的入口，就算直接调接口也会被拒绝并记进记事簿（blackbox-access-denied）。')}</p>
						<p className="note">{term('只有两个例外：① 双方同意的退房行李包；② 经主会话同意的整屋快照（整屋快照按约定包含黑盒；黑盒里有文件时，必须主会话调用 agree_house_move 同意，30 分钟内有效，不同意就不打包）。两种包里三间私人空间都随包原样转运，界面不列黑盒文件清单、不提供预览；请按约定不拆看。')}</p>
						<p className="note">{term('它是真正的私密空间，但文件以明文存在本机磁盘上，并不加密；退房行李包也只是普通 zip，不是加密件。保密靠设备加密与彼此约定。')}</p>
						<p className="note">{term('智能体自己用 list_space_files / read_space_file / put_space_file 读写黑盒，静默只记进记事簿。')}</p>
					</div>
				) : info.unlocked ? (
					<p className="note">{term('已放行：窗口内可以列目录、看文件；管理员侧的查看只记进记事簿，不会重复递小纸条给主会话。')}</p>
				) : (
					<div className="locked">
						<p>{info.gate ?? '还没有放行。'}</p>
						{info.declared ? (
							<p className="note">{term('已经说过了，正在等主会话同意（它会调用 agree_open）。同意按空间生效：主会话同意之后整个空间都会放行，这里会自动打开，不用再点一次。')}</p>
						) : (
							<p className="note">{term('进去之前先跟它说一声；它同意（智能体）后才会放行。')}</p>
						)}
						{info.declared ? (
							<Btn variant="primary" disabled={declaring} onClick={declare}>
								再说一声
							</Btn>
						) : (
							<Btn variant="primary" disabled={declaring} onClick={declare}>
								{declaring ? '说着…' : info.id === 'home' ? '跟它说一声，进住处' : '跟它说一声，看百宝箱'}
							</Btn>
						)}
					</div>
				)}
			</Panel>

			{info.unlocked ? (
				<Panel title="里面有什么" sub={(info.items ?? []).length + ' 个文件'}>
					{(info.items ?? []).length === 0 ? (
						<Empty
							title="这里还是空的"
							hint={term(
								info.id === 'home'
									? '等智能体自己布置：摆一张画、放一篇文章（put_space_file）'
									: '等智能体放进来第一份：一本书、一张画、一张草稿纸（put_space_file）',
							)}
						/>
					) : (
						<ul className="stack-list">
							{(info.items ?? []).map((item) => (
								<li key={item.rel} className="stack-item">
									<div className="stack-item-head">
										<span className="stack-item-title">{item.rel}</span>
										<Chip tone={item.kind === 'image' ? 'accent' : 'mute'}>{item.kind === 'image' ? '图片' : '文件'}</Chip>
										<span className="muted">{fmtBytes(item.bytes)}</span>
										<span className="muted">{item.mtime.slice(0, 16).replace('T', ' ')}</span>
									</div>
									<div className="row-actions">
										<Btn disabled={opening === item.rel} onClick={() => void open(item)}>
											{opening === item.rel ? '读取中…' : item.kind === 'image' ? '查看图片' : '查看'}
										</Btn>
									</div>
								</li>
							))}
						</ul>
					)}
				</Panel>
			) : null}

			{reading ? <ReadModal reading={reading} onClose={() => setReading(null)} /> : null}
		</div>
	)
}
