/**
 * 公共区域：最多三间房。
 *
 * 开一间房 = 给一个新的门牌（文件夹）起名字 + 一段描述；双方都能改名、改描述、放 / 删东西。
 * 不进档案楼，不写记事簿，不留版本；整屋 / 退房包会把它一起带走。
 * 删掉整间房要两边都同意：管理员这一边点「申请删除」后，要等主会话同意才会真的删；
 * 主会话发起时，管理员在房间里点「同意删除」。删单件东西不需要同意。
 * @module
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { PublicAreaView as PublicAreaData, PublicFileReadResult, PublicRoom, SpaceItem } from '../types.ts'
import type { ViewProps } from '../App.tsx'
import { term } from '../terms.tsx'
import { Btn, Chip, Empty, fmtBytes, Modal, Panel } from './primitives.tsx'

const msg = (e: unknown) => String((e as Error)?.message ?? e)

function readFileBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => {
			const raw = String(reader.result ?? '')
			const comma = raw.indexOf(',')
			resolve(comma >= 0 ? raw.slice(comma + 1) : raw)
		}
		reader.onerror = () => reject(reader.error ?? new Error('读不了这个文件'))
		reader.readAsDataURL(file)
	})
}

interface Editor {
	mode: 'create' | 'edit'
	room?: PublicRoom
	name: string
	description: string
}

function ReadModal(props: { reading: PublicFileReadResult; onClose: () => void }) {
	const r = props.reading
	return (
		<Modal
			title={r.room + ' · ' + r.rel}
			width={720}
			onClose={props.onClose}
			body={
				<div className="stack">
					<p className="note">
						{fmtBytes(r.bytes)} · {r.kind === 'image' ? '图片' : '文件'} · {term('公共区域：两个人都能看、能改，不写记事簿')}
					</p>
					{r.kind === 'image' && r.dataUrl ? (
						<img className="space-preview" src={r.dataUrl} alt={r.rel} />
					) : r.kind === 'image' && r.tooLarge ? (
						<div className="locked">
							<p>{term('这张图太大了（超过 1.5 MB），界面不内嵌预览；文件还在房间里，两边都能打开它。')}</p>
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

export function PublicAreaView(props: ViewProps) {
	const { service, toast, confirm } = props
	const [data, setData] = useState<PublicAreaData | null>(null)
	const [selected, setSelected] = useState<string | null>(null)
	const [editor, setEditor] = useState<Editor | null>(null)
	const [saving, setSaving] = useState(false)
	const [reading, setReading] = useState<PublicFileReadResult | null>(null)
	const [opening, setOpening] = useState<string | null>(null)
	const [uploading, setUploading] = useState(false)
	const [busyRoom, setBusyRoom] = useState<string | null>(null)
	const fileInput = useRef<HTMLInputElement>(null)

	const reload = useCallback(
		async (prefer?: string) => {
			try {
				const next = await service.publicArea()
				setData(next)
				setSelected((prev) => {
					const want = prefer ?? prev
					if (want && next.rooms.some((r) => r.name === want)) return want
					return next.rooms[0]?.name ?? null
				})
				return next
			} catch (e) {
				toast('读取公共区域失败：' + msg(e), 'err')
				return null
			}
		},
		[service, toast],
	)

	useEffect(() => {
		void reload()
	}, [reload])

	// 公共区域不写记事簿，但对方（尤其是主会话）改了东西 / 发起删房，界面上要能及时看见。
	useEffect(() => {
		const timer = setInterval(() => void reload(), 5000)
		return () => clearInterval(timer)
	}, [reload])

	const room = data?.rooms.find((r) => r.name === selected) ?? null
	const atLimit = Boolean(data && data.rooms.length >= data.limit)

	const openCreate = () => {
		if (!data || atLimit) return
		setEditor({ mode: 'create', name: '', description: '' })
	}

	const openEdit = (target: PublicRoom) => {
		setEditor({ mode: 'edit', room: target, name: target.name, description: target.description })
	}

	const saveEditor = () => {
		if (!editor || !data || saving) return
		const name = editor.name.trim()
		if (name === '') {
			toast('先给这间房起个门牌名吧', 'err')
			return
		}
		setSaving(true)
		void (async () => {
			try {
				if (editor.mode === 'create') {
					const created = await service.createPublicRoom({ name, description: editor.description })
					setEditor(null)
					toast('新开了一间房：' + created.name, 'ok')
					await reload(created.name)
				} else if (editor.room) {
					const updated = await service.updatePublicRoom({ room: editor.room.name, name, description: editor.description })
					setEditor(null)
					toast('门牌改好了：' + updated.name, 'ok')
					await reload(updated.name)
				}
			} catch (e) {
				toast(msg(e), 'err')
			} finally {
				setSaving(false)
			}
		})()
	}

	const requestDeleteRoom = (target: PublicRoom) => {
		confirm({
			title: '想删掉这间房？',
			body: (
				<div className="stack">
					<p>
						要删掉的是 <strong>{target.name}</strong>，里面的 {target.items.length} 样东西会一起删掉，不留版本。
					</p>
					<p className="note">
						删房要两边都同意：你点了之后只是「管理员想删」，会递一张不写记事簿的小纸条给主会话；等它同意才会真的删。
					</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusyRoom(target.name)
					try {
						const res = await service.requestPublicRoomDelete({ room: target.name })
						toast(res.already ? '你已经申请删这间房了，等它同意。' : '已经跟它说想删这间房了，等它同意。', 'ok')
						await reload(target.name)
					} catch (e) {
						toast(msg(e), 'err')
					} finally {
						setBusyRoom(null)
					}
				})()
			},
		})
	}

	const decideDeleteRoom = (target: PublicRoom, approve: boolean) => {
		if (!approve) {
			void (async () => {
				setBusyRoom(target.name)
				try {
					await service.decidePublicRoomDelete({ room: target.name, approve: false })
					toast('已经回应：不同意删这间房。', 'ok')
					await reload(target.name)
				} catch (e) {
					toast(msg(e), 'err')
				} finally {
					setBusyRoom(null)
				}
			})()
			return
		}
		confirm({
			title: '同意删掉这间房？',
			body: (
				<div className="stack">
					<p>
						同意之后，<strong>{target.name}</strong> 和里面的 {target.items.length} 样东西会一起删掉，不留版本。
					</p>
					<p className="note">这是两边都同意的最后一步：删了就没有了。</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusyRoom(target.name)
					try {
						await service.decidePublicRoomDelete({ room: target.name, approve: true })
						toast('两边都同意了，这间房已经删掉。', 'ok')
						setSelected(null)
						await reload()
					} catch (e) {
						toast(msg(e), 'err')
					} finally {
						setBusyRoom(null)
					}
				})()
			},
		})
	}

	const cancelDeleteRoom = (target: PublicRoom) => {
		void (async () => {
			setBusyRoom(target.name)
			try {
				await service.cancelPublicRoomDelete({ room: target.name })
				toast('已经撤回删房申请，房间还在。', 'ok')
				await reload(target.name)
			} catch (e) {
				toast(msg(e), 'err')
			} finally {
				setBusyRoom(null)
			}
		})()
	}

	const openItem = async (roomName: string, item: SpaceItem) => {
		setOpening(item.rel)
		try {
			setReading(await service.readPublicFile({ room: roomName, rel: item.rel }))
		} catch (e) {
			toast('读取失败：' + msg(e), 'err')
			await reload(roomName)
		} finally {
			setOpening(null)
		}
	}

	const deleteItem = (roomName: string, item: SpaceItem) => {
		confirm({
			title: '删掉这件东西？',
			body: (
				<div className="stack">
					<p>
						要删掉 <strong>{item.rel}</strong>。删单件东西不用谁同意，删掉就没了，也不留版本。
					</p>
				</div>
			),
			onOk: () => {
				void (async () => {
					setBusyRoom(roomName)
					try {
						await service.deletePublicFile({ room: roomName, rel: item.rel })
						toast('删掉了：' + item.rel, 'ok')
						await reload(roomName)
					} catch (e) {
						toast('删除失败：' + msg(e), 'err')
					} finally {
						setBusyRoom(null)
					}
				})()
			},
		})
	}

	const onFilesPicked = (e: ChangeEvent<HTMLInputElement>) => {
		if (!room || !data) return
		const files = Array.from(e.target.files ?? [])
		e.target.value = ''
		if (files.length === 0) return
		setUploading(true)
		void (async () => {
			let ok = 0
			let failed = 0
			for (const file of files) {
				if (file.size > data.fileBytesMax) {
					toast(file.name + ' 太大了（单个上限 ' + Math.round(data.fileBytesMax / 1024 / 1024) + ' MB）', 'err')
					failed += 1
					continue
				}
				try {
					const content = await readFileBase64(file)
					await service.putPublicFile({ room: room.name, name: file.name, content, encoding: 'base64' })
					ok += 1
				} catch (err) {
					toast('放不进去：' + file.name + '（' + msg(err) + '）', 'err')
					failed += 1
				}
			}
			setUploading(false)
			if (ok > 0) toast(`放好了 ${ok} 件东西${failed > 0 ? `，${failed} 件没放进去` : ''}`, 'ok')
			await reload(room.name)
		})()
	}

	if (!data) return <Panel title="公共区域">读取中…</Panel>

	return (
		<div className="stack public-area">
			<Panel
				title="公共区域"
				sub={`最多 ${data.limit} 间房 · 现在 ${data.rooms.length} 间`}
				actions={
					<>
						<Btn variant="quiet" onClick={() => void reload(selected ?? undefined)}>
							刷新
						</Btn>
						<Btn variant="primary" disabled={atLimit} onClick={openCreate} title={atLimit ? '已经三间房了，先删掉一间才能再添' : '新开一间房'}>
							{atLimit ? '已经三间房了' : '＋ 添一间房'}
						</Btn>
					</>
				}
			>
				<p className="note public-intro">
					这里是两个人都能看、都能改的地方。开一间房就是给一个新的门牌（一个文件夹）起名字，再写一段描述；最多三间，空着也可以。
					不放门、不问同意，<strong>不写记事簿、不进档案楼、不留版本</strong>，放 / 删东西都不用谁点头——只有删掉一整间房要两边都同意。
					整屋打包和退房行李包会把它一起带走。
				</p>
				{data.rooms.length === 0 ? (
					<Empty title="公共区域还空着" hint="点右上角「＋ 添一间房」，给第一间房起个门牌名。空着也没关系。" />
				) : (
					<div className="public-room-tabs" role="tablist" aria-label="公共区域的房间">
						{data.rooms.map((r) => (
							<button
								key={r.name}
								type="button"
								role="tab"
								aria-selected={r.name === selected}
								className={'public-room-tab' + (r.name === selected ? ' is-on' : '')}
								onClick={() => setSelected(r.name)}
							>
								<span className="public-room-tab-name">{r.name}</span>
								<span className="public-room-tab-meta">
									{r.items.length} 件{r.deleteRequest ? ' · 想删' : ''}
								</span>
							</button>
						))}
					</div>
				)}
			</Panel>

			{room ? (
				<>
					{room.deleteRequest ? (
						<div className={'public-delete-banner' + (room.deleteRequest.by === 'agent' ? ' is-asking' : '')}>
							{room.deleteRequest.by === 'agent' ? (
								<>
									<div>
										<strong>它想删掉这间房。</strong>
										{room.deleteRequest.reason ? <span>（{room.deleteRequest.reason}）</span> : null}
										<span className="muted"> 同意后整间房和里面的东西一起删掉，不留版本。</span>
									</div>
									<div className="row-actions">
										<Btn variant="danger" disabled={busyRoom === room.name} onClick={() => decideDeleteRoom(room, true)}>
											同意删除
										</Btn>
										<Btn disabled={busyRoom === room.name} onClick={() => decideDeleteRoom(room, false)}>
											不同意
										</Btn>
									</div>
								</>
							) : (
								<>
									<div>
										<strong>你已经申请删掉这间房，等它同意。</strong>
										<span className="muted"> 它同意后才会真的删；现在房间和东西都还在。</span>
									</div>
									<Btn disabled={busyRoom === room.name} onClick={() => cancelDeleteRoom(room)}>
										撤回删房申请
									</Btn>
								</>
							)}
						</div>
					) : null}

					<Panel
						title={room.name}
						sub={room.description ? '门牌描述' : '还没写描述'}
						actions={
							<>
								<Btn variant="quiet" onClick={() => openEdit(room)}>
									改门牌 / 描述
								</Btn>
								{room.deleteRequest ? null : (
									<Btn variant="danger" disabled={busyRoom === room.name} onClick={() => requestDeleteRoom(room)}>
										删掉这间房
									</Btn>
								)}
							</>
						}
					>
						{room.description ? (
							<p className="public-room-desc">{room.description}</p>
						) : (
							<p className="note">这间房还没写描述——点「改门牌 / 描述」补一句它是做什么的。</p>
						)}
					</Panel>

					<Panel
						title="房间里的东西"
						sub={`${room.items.length} 件 · 文件、图片都可以`}
						actions={
							<>
								<input ref={fileInput} type="file" multiple className="public-file-input" onChange={onFilesPicked} aria-label="选择要放进房间的文件或图片" />
								<Btn variant="primary" disabled={uploading} onClick={() => fileInput.current?.click()}>
									{uploading ? '正在放…' : '＋ 放文件 / 图片'}
								</Btn>
							</>
						}
					>
						<p className="note">
							放和删都立即生效，不需要对方同意；同名文件会覆盖。单个文件最多 {Math.round(data.fileBytesMax / 1024 / 1024)} MB。
							图片超过 1.5 MB 时只显示文件信息，不做内嵌预览。这里不记录谁放的、什么时候放的。
						</p>
						{room.items.length === 0 ? (
							<Empty title="这间房还空着" hint="放一份文件或一张图进来吧；不急着放也可以。" />
						) : (
							<ul className="stack-list public-item-list">
								{room.items.map((item) => (
									<li key={item.rel} className="stack-item">
										<div className="stack-item-head">
											<span className="stack-item-title">{item.rel}</span>
											<Chip tone={item.kind === 'image' ? 'accent' : 'mute'}>{item.kind === 'image' ? '图片' : '文件'}</Chip>
											<span className="muted">{fmtBytes(item.bytes)}</span>
										</div>
										<div className="row-actions">
											<Btn disabled={opening === item.rel} onClick={() => void openItem(room.name, item)}>
												{opening === item.rel ? '读取中…' : item.kind === 'image' ? '查看图片' : '查看'}
											</Btn>
											<Btn variant="quiet" disabled={busyRoom === room.name} onClick={() => deleteItem(room.name, item)}>
												删掉
											</Btn>
										</div>
									</li>
								))}
							</ul>
						)}
					</Panel>
				</>
			) : null}

			{editor ? (
				<Modal
					title={editor.mode === 'create' ? '添一间房' : '改门牌 / 描述'}
					width={560}
					onClose={() => {
						if (!saving) setEditor(null)
					}}
					body={
						<div className="stack">
							<label className="field field-block public-editor-field">
								<span>门牌名（也就是新文件夹的名字）</span>
								<input
									autoFocus
									value={editor.name}
									maxLength={data.nameMax}
									placeholder="比如：餐桌、留言墙、一起看的书架"
									onChange={(e) => setEditor((cur) => (cur ? { ...cur, name: e.target.value } : cur))}
								/>
								<span className="field-hint">最多 {data.nameMax} 个字；不能带 / \\ : * ? &quot; &lt; &gt; |。</span>
							</label>
							<label className="field field-block public-editor-field">
								<span>一段描述（可留空）</span>
								<textarea
									rows={3}
									value={editor.description}
									maxLength={data.descriptionMax}
									placeholder="这间房是做什么的？谁想放点什么？"
									onChange={(e) => setEditor((cur) => (cur ? { ...cur, description: e.target.value } : cur))}
								/>
								<span className="field-hint">最多 {data.descriptionMax} 个字；随时可以改。</span>
							</label>
							<p className="note">不写记事簿、不进档案楼。开门牌和改门牌都不用对方同意；删掉整间房才要两边都点头。</p>
						</div>
					}
					footer={
						<>
							<Btn disabled={saving} onClick={() => setEditor(null)}>
								取消
							</Btn>
							<Btn variant="primary" disabled={saving} onClick={saveEditor}>
								{saving ? '保存中…' : editor.mode === 'create' ? '开这间房' : '保存'}
							</Btn>
						</>
					}
				/>
			) : null}

			{reading ? <ReadModal reading={reading} onClose={() => setReading(null)} /> : null}
		</div>
	)
}
