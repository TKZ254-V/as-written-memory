# 更新日志

## 0.1.4（2026-12-26）查错加固：账本完整性、热重载与状态读取

- **累计日终次数与门控**：`daily-closed` 标记写入 `dailyCloseCount` / `gate`，跨日窗口归档旧标记后累计次数不再恒为 1，休息中压缩后门控仍正确；旧版标记向下兼容。
- **账本零丢行**：合法 JSON 非账本行按损坏行保留；损坏行重写时按原文写回；归档与活跃账本改为原子写；同 runId 重复投递幂等，有新记录时合并归档不覆盖。
- **热重载重新登记**：记住登记的 hub 实例、总是挂 `ctx.inject`；基座换实例后记 `hub-reloaded` 断开并重新登记；旧宿主轮询放慢到 1s 校验实例。
- **状态读取与界面**：`organStatus` 汇总缓存（ino + size + mtimeNs）；修复读取失败被“正在读取…”吞掉的分支；runtime 轮询不叠加在途请求；`installOrganRemote` 增加 `ctx.get('reflect')` 优先回退。
- **验证**：`npm test` 全过（core 72、hub-slot 87 / 0、UI 17）；新增 `stress:organ` 20 / 0；重建客户端与预览页。

## 0.1.3（2026-12-26）器官日终状态界面

- **设置面板可见**：「感知路由」新增器官运行状态卡，展示中枢登记态、作息门控、活跃账本条数、累计日终落盘次数和最近一次 `daily-close` 的区间落盘 / 保留计数。
- **只读状态接口**：宿主新增可选 `remote.ruShiWoWen.organStatus()`，由器官自己的私有账本汇总白名单计数；不返回原始事件行、语音、回复、人格、记忆或留言正文。
- **边界不变**：界面不提供手动清理或补跑按钮，日终仍只跟随基座真实 rofm 成功后的 `daily-close`；基础设置、输入框草稿和休息收件箱保留。预览页新增「模拟 daily-close 落盘」演示按钮。
- **验证**：`npm test` 全过：version-lock、TypeScript、core 70、hub-slot 51、UI 16。

## 0.1.2（2026-12-26）跟随 rofm 区间日落盘

- **日终信号替代归档钩子**：不再暴露 `dailyArchive` 方法；收到中枢 `daily-close` 后执行日终收尾。信号携带 `runId` 与 rofm `window.start/end`。
- **区间运行账落盘**：把窗口内的接入、断开、作息接收、暂停 / 恢复等私有账本记录写入 `日终运行账/YYYY-MM-DD-<runId>.jsonl`，并从活跃 `器官运行记录.jsonl` 移除；窗口外记录和损坏 JSON 行保留。
- **保留待发送内容**：日终只压缩宿主运行账和可重建状态，不清浏览器基础设置、输入框草稿或休息收件箱，避免删掉尚未发送的话。
- **跟随基座补跑**：不维护器官自己的 rofm 调度；基座停机补跑成功并发出 `daily-close` 时，按补跑窗口落盘。
- **验证**：`verify-hub-slot` 覆盖信号常量、能力声明、区间落盘、窗口外 / 损坏行保留；完整 `npm test` 发布前复跑。

## 0.1.1（2026-12-26）器官自有运行账与日终归档

- **职责边界**：中枢只传递作息通道并记录真实上下线；本插件在自己的 `$DSH_HOME/ru-shi-wo-wen/器官运行记录.jsonl` 记录 `hub-connected`、`hub-disconnected`、实际收到的 `schedule-received`，以及由睡下 / 休息开始、醒来 / 休息结束推导出的 `schedule-paused` / `schedule-resumed`。不记录听到的话、回复正文、人格、记忆或留言。
- **作息通道对齐**：只接收 `wake / sleep / rest-start / rest-end / reminder`；不再期待 `main-desk-change` 等基座内部事件。
- **日终清理**：实现可选 `dailyArchive` 钩子。默认保留活跃账本 30 天，更早记录按月移入 `运行账归档/器官运行账-YYYY-MM.jsonl`，并在活跃账本留一条仅含计数的 `daily-archived`。rofm dry-run、跳过或失败时不会触发。
- **验证**：`npm test` 全过：version-lock、TypeScript、core 70、hub-slot、UI 16。

## 0.1.0（2026-12-26）器官身份接入《如我所书》自带中枢

- **架构归位**：中枢由基座《如我所书》0.8.0 自带（`shengWuZhong`），不再是独立插件。本包只作为器官：登记 `ear-mouth`（耳朵 + 口）、读 `restState`、听事件，不碰人格 / 记忆 / 作息数据。
- **宿主登记**：`lib/index.js` 改为优先找 `ctx.get('shengWuZhong')`，中枢晚加载时 `ctx.inject(['shengWuZhong'], …)` 补登记（无 inject 时 150ms 短轮询）；manifest 升级为 `version 0.1.0`、能力增加 `rhythm-event-listener`、新增 `onEvent` 只处理 `wake / sleep / rest-start / rest-end / main-desk-change`，只记事件名与时间；登记失败告警去重，中枢没装时安静独立运行；teardown 释放登记。不提交 `mainDesk / applyText / wakeContent`。
- **文案 / 构建**：客户端与预览页把「《生物钟》」统一改为「《如我所书》中枢」（`remote.shengWuZhong.restState()` 优先，旧 `remote.ruWoSuShu.restState()` 回退逻辑不变）；重建 `lib/client.js`、`design/如是我闻-界面预览.html` 与预览截图。
- **验证**：新增 `scripts/verify-hub-slot.mjs`（34 / 0，纳入 `verify-all.mjs`）；`tsc --noEmit`、`verify-core` 70 / 0、`verify-ui` 16 / 0 全过。

## 0.0.3（2026-12-26）界面打磨与统一升版

- 三包版本统一升到 **0.0.3**：`package.json` / `package-lock.json` / `lib/index.js` 的 `PACKAGE_VERSION` 同步；`ear-mouth` 登记版本随包版本输出。
- 客户端样式追加低风险打磨层：统一选区、细滚动条与键盘焦点环，补充按钮悬浮 / 按压反馈、粗指针触屏尺寸和 `prefers-reduced-motion` 降级；继续沿用既有 `--ts-*` 与 DSH `--dsw-alias-*` 主题令牌，深 / 浅主题均生效。
- 重建 `lib/client.js` 与 `design/如是我闻-界面预览.html`；`npm test` 的类型检查、70 项核心验证和 16 项 UI 走查全部通过，真实 DSH 0.3.0-rc.4 中枢整合验证通过（`ear-mouth@0.0.3`）。

### 0.0.3 修订（同版号，2026-12-26）

- **修复整合预览主题同步**：`client/src/mock/preview.tsx` 新增 `storage` 事件监听。此前外壳把 iframe 的 `data-theme` 改掉后，页内 `theme` React 状态仍停在旧值，主题按钮文案变成「☀ 切到浅色」但实际已是浅色，点一次没有反应；现在外壳切主题时按钮与页面同步，页内按钮切主题也会反向同步外壳与其他模块。重建预览并回归 16 项 UI 走查通过。
- **文案纠错**：`lib/index.js` 版本注释与 `cordis.patch.yml` 的 0.0.1 版本说明更新为 0.0.3。

## 0.0.1（2026-12-26）版号统一重置

- 按用户要求，三包版本号统一重置为 **0.0.1**（新基线起点）：`package.json`、`lib/index.js` 的登记 `version`（改为 `PACKAGE_VERSION = '0.0.1'`）与 lock 文件全部改为 `0.0.1`；功能、界面与 1.3.0 一致，无行为变更。
- 与完全分离版《如我所书》0.0.1、《生物钟》0.0.1 配套：`ear-mouth` 登记为 `ru-shi-wo-wen@0.0.1`，`persona-memory` 为 `ru-wo-su-shu@0.0.1`。
- **0.0.1 加固修订（同版号，2026-12-26 晚）**：客户端 `styles.css` 补齐深浅双主题兜底令牌（`--ts-*`，仅当宿主未提供 `--dsw-*` 时生效）与 `preview.css` 显式主题令牌；预览页新增深 / 浅主题切换按钮（`data-testid="preview-theme-toggle"`，记忆到 localStorage）；界面可见文案与预览统一从《如我所书》改为《生物钟》（状态读 `remote.shengWuZhong.restState()`，旧接口仅作回退）；新增 `scripts/verify-all.mjs`（`npm test`：版号守卫 + `tsc --noEmit` + `verify-core` 70/0 + `verify-ui` 16/0）。双主题对比度巡检 `.pv-page *` 101 节点 × 两主题 0 违规。

## 1.3.0（2026-12-25）接入《生物钟》中枢：耳朵 + 口（ear-mouth 槽位）

- **客户端读休息状态改走中枢**：新增 `remote.shengWuZhong.restState()` 优先（`client/src/companion.js` 新增 `HUB_NAMESPACE = 'shengWuZhong'`、`COMPANION_NAMESPACES`；`runtime.js` 的 `attachCompanion(service, source)` 记录来源，休息状态与旧接口同形：`resting / mainSessionId / since / until / window`，仍然**不读** `letters` 留言正文、人格、记忆、日记）。`client/src/client.tsx` 先 `ctx.inject(['remote', 'remote.shengWuZhong'])` 挂中枢，再 `ctx.inject(['remote', 'remote.ruWoSuShu'])` 作回退——两份都在时以本次挂上的来源为准（中枢优先，不被旧接口顶替）；两份都不在 / 读取失败照旧 fail-open 降级，独立运行不受影响。`lib/client.js` 重建（约 157 KB（161,035 B））。
- **宿主登记 `ear-mouth` 槽位**：`lib/index.js` 的 `apply(ctx)` 不再为空——发现 `ctx.get('shengWuZhong')?.registerModule` 就登记 `{ slot:'ear-mouth', id:'ru-shi-wo-wen', name:'如是我闻', version:'1.3.0', capabilities:['listen','speak','rest-state-reader'] }`；中枢没装时不报错、不影响听说。**加载顺序无关**：本插件先于《生物钟》加载时用 `ctx.inject(['shengWuZhong'], …)` 等服务出现后补登记（无 inject 的宿主退回轮询），卸载时 `dispose`。
- **兼容**：仍不 import 任何 `@deepseek-ai/*` 包；DSH ≥ 0.2.2-rc.5（含 0.3.x）。

### 验证（2026-12-25）

- `npm run build:client` 重建 `lib/client.js` **约 157 KB（161,035 B）**；`node scripts/verify-core.mjs` **70 / 0** 通过（含新增中枢来源优先 / 回退旧接口断言）。
- 真实 DSH **0.2.2-rc.5 / 0.3.0-rc.1 / 0.3.0-rc.4** 三种加载顺序整合验证通过（见《生物钟》`scripts/verify-hub-runtime.mjs`）：`ear-mouth` 槽位登记为 `ru-shi-wo-wen@1.3.0`，`persona-memory` 为 `ru-wo-su-shu@0.7.0`。
- 浏览器点按走查（`verify-host.mjs` / 真麦克风）本环境未跑。

## 1.2.0（2026-12-25）

### 新增：对接《如我所书》0.6.0 的作息状态与感知路由

- **只读作息状态桥**（`client/src/companion.js`）：通过 `ctx.inject(['remote', 'remote.ruWoSuShu'])` 挂接《如我所书》公开 remote 命名空间，只调用 `restState()`，只保留 `resting / mainSessionId / since / until / window`；**不读取** `letters` 留言正文、人格、记忆或日记。挂接后立即刷新并每 15 秒轮询，并发/迟到响应用序号丢弃，卸载或 dispose 时清理；读取失败 fail-open，避免用户被永久扣在收件箱。
- **统一感知事件 v1**（`client/src/perception.js`）：定义模态无关的 `dsh.perception.v1` 观察信封（`modality / kind / source / content / metadata / occurredAt / sessionId`）、内存收件箱（上限 16 条、按会话隔离、不落盘、不保存原始音频或画面）与注意力路由纯决策；听觉先接入（`modality: "auditory"`、`kind: "speech"`、`metadata.prosody` 带音高语调），后续《所见所得》可复用同一约定（字段与接入建议见 `PERCEPTION.md`）。
- **休息中听到的话：暂存或丢弃**：`handleHeard` 先把识别文本封装为观察事件，再按 `restGateFor` 路由：
  - `restHeardPolicy: "hold"`（默认）：进感知收件箱，不写草稿、不调用 `submit()`；
  - `restHeardPolicy: "discard"`：直接丢弃，不写草稿、不送会话；
  - 软锁（`conversation.blocks`）仍是会话级主门控：有 blocks 服务时按当前会话软锁判断；无 blocks 的旧宿主退回 `restState.resting` 且只影响休息中的主桌会话；软锁为空但 `resting: true` 标记为「临时醒着」，正常聆听/朗读，不误扣暂存；
  - 醒来或点「现在叫醒它」后，暂存按原顺序放回输入框（保留语调附注、**不自动发送**）；写入失败按原顺序恢复回收件箱；若放回后已有草稿，后续听到的话只追加不发送。
- **休息门控下沉到运行时**：休息判定生效时，即使任务条未渲染，内部订阅也会立即停麦、停读，并在 `startListening()` / `speakReply()` 入口拒绝启动；新回复不自动朗读，醒来不补读。`attachCompanion` 改为在 `client.tsx` 通过可选 `ctx.inject` 挂接，未安装《如我所书》或旧版不提供时安静降级。
- **设置与界面**：设置新增 `restHeardPolicy`（默认 `hold`，仅接受 `discard`，其他值归一为 `hold`，沿用 `ru-shi-wo-wen:settings:v1` 键）。设置面板新增「感知路由」区：显示「已连接《如我所书》」/ 休息段窗口与临时醒着说明、当前暂存条数、最近一次路由结果、「休息中听到的话」策略选择和「清空暂存」；主任务条仍按软锁整条隐藏。
- **预览页**：内置模拟 `remote.ruWoSuShu.restState`，新增《如我所书》状态显示、暂存计数与休息段临时醒着演示：「模拟休息软锁」进入休息并停麦停读；「现在叫醒它」只清软锁保留 `resting: true`；「模拟听到一句话」在休息中进收件箱，叫醒后自动放回输入框且不自动发送，保留语调附注与设置。

### 文档

- 更新 `README.md` / `cordis.patch.yml` 到 1.2.0 与 `dsh-ru-wo-su-shu` 0.6.0 联调结论、补全 `PERCEPTION.md`（事件信封、路由规则、收件箱约束、只读状态字段与《所见所得》接入建议）。

### 验证（2026-12-25）

- `npm run typecheck` 通过。
- 核心测试 **70 / 70** 通过（新增第 10 节 11 项：观察信封、路由纯决策、收件箱隔离/上限/放回/恢复、companion 归一化与不保留留言正文、`restState` 挂接/失败 fail-open/迟到响应、轮询清理、休息暂存与醒来放回不自动发送、丢弃策略与手动清空、休息停读并拒绝聆听/朗读、旧宿主 companion 兜底、临时醒着以软锁为准）。
- 界面走查 **16 / 16** 通过（新增：已连接/临时醒着状态、感知路由面板、休息中听到的话进暂存、现在叫醒后放回输入框不自动发送且保留语调与设置）。
- 真实宿主 DSH 0.3.0-rc.4 双插件联调（`dsh-ru-wo-su-shu` 0.6.0 + 本插件 1.2.0，全新临时 DSH_HOME）：**7 passed / 0 failed**；真实 `remote.ruWoSuShu.restState` 调用成功，设置显示「已连接《如我所书》」「当前不在休息段」；休息段任务条与设置面板整条为 `null`、叫醒后恢复且状态对接仍在、两条框不重叠、无页面脚本错误。
- 同轮 `dsh-ru-wo-su-shu` 0.6.0 副本自检：`verify-rest-dock` 51/0、`verify-self-note` 全部通过、`verify-sleep-sync` 全部通过。
- 本轮环境无本地 SenseVoice 模型缓存与假麦克风 WAV，真实识别与真实麦克风停麦相关步骤由联调脚本显式跳过；真实作息表 `resting: true` 的分支由核心/界面测试覆盖，宿主联调用《如我所书》自带休息预览开关触发隐藏/恢复；本轮无 DSH 0.2.2-rc.5 运行时，未重跑该版本。

## 1.1.1（2026-12-24）

### 修复：聆听 / 朗读边界与休息段协作

- **收句期间再次开口的竞态**：VAD 发出 `speech-end` 后立即暂停起音检测，录音收尾 / 解码 / 重采样 / 转写期间不会再启动第二段录音；每段 MediaRecorder 使用独立 `chunks` 数组，避免上一段收尾清空新一段已收数据。
- **停止聆听时显式停掉 MediaRecorder**：不只在收句路径停录音器，录音进行中点「停止聆听」或被休息段隐藏触发停麦时同样停止并释放。
- **停止后的迟到异步收尾**：收句解码 / 重采样期间调用 `stop()` 后，挂起的 `finishRecording` 不会把状态改回 `listening` / `transcribing`，也不会弹出「这段录音处理失败请再说一次」的误导提示。
- **短噪声丢弃后状态复位**：VAD 丢弃过短片段后回到 `listening`，不再卡在「听见你说话了…」。
- **麦克风被系统断开**：先完整停止采集再落错误状态，保持 `麦克风已断开`，不再被 `stop()` 末尾的 `off` 覆盖。
- **休息段不后台出声**：会话被 `conversation.blocks` 软锁（《如我所书》休息段）时，除整条隐藏与停麦外，现在也会立即停止正在进行的朗读；休息期间新到达的回复不自动朗读，醒来后也不补读。
- **语音目录刷新竞态**：`speech` bridge 卸载或并发刷新后，迟到的 `catalog` 响应会被丢弃，不再把 `connected` 写回 `true` / 写回过期目录。

### 测试

- 核心测试 **59 / 59**（新增 6 项：短噪声状态复位、录音中 `stop()` 停掉 MediaRecorder、解码中 `stop()` 不复活状态、解码中再次开口不启动第二段录音、麦克风断开保持错误状态、bridge 卸载后迟到 catalog 不写回状态）。
- 界面走查 **14 / 14**：休息段用例新增「进入休息立即停读」「休息期间新回复不朗读、醒来不补读」断言。
- 真实宿主 0.3.0-rc.4 双插件联合 **7 / 7**（无本地模型缓存 / 音频，真实识别与真实麦克风停麦步骤按脚本显式跳过）；并修复联调脚本首次引导（Onboarding）偶发未选中工作区导致任务条等待超时的问题，连续两轮通过。
- DSH 0.2.2-rc.5 本轮无运行时，未重跑（1.0.2 基线 4/4）。

## 1.1.0（2026-12-24）

### 改名

- 插件名称由《听说》变更为《如是我闻》，包名 `dsh-ting-shuo` → `dsh-ru-shi-wo-wen`，bundle / 槽位 id 与 DOM 测试标识同步更新；设置键迁移到 `ru-shi-wo-wen:settings:v1`，首次读取自动从旧版 `ting-shuo:settings:v1` 迁移已有偏好（含预览页旧键）。

### 新增：听出音调 / 音高变化

- 新增纯 JS 本地音高分析模块 `client/src/pitch.js`：对 16 kHz 单声道录音做去直流 + 归一化自相关（首个强峰 + 抛物线插值）提取 F0；输出中位音高、10/90 分位、音高范围（半音）、首尾走向（音高上扬 / 下降 / 起伏 / 平缓）、尾音方向与 16 点轮廓；静音、直流、噪声返回 `null`，无音高结果不阻塞识别。
- `listener` 在录音收尾（重采样之后）本地分析音高，把 `prosody` 随 `onUtterance` 传给 `runtime`；设置新增「听出音调音高的变化」（默认开）。
- 任务条新增音高徽章行：`音调` 标签 + 16 点 SVG 迷你曲线 + 文字描述（如「音高上扬 · 165→238 Hz · 起伏 7.1 半音」）。
- 设置新增「把语调告诉智能体」（默认开）：送进会话的文字末尾附带 `（语调：…）`，让智能体也能感知音高变化；可在界面单独关闭，关闭「听出音调」时一并隐藏且不附注。

### 新增：说可以逐句自主调节音调

- `chunkForSpeech(text, maxLength, { perSentence: true })`：TTS 按句切分，每个短句单独成一个 `SpeechSynthesisUtterance`（长句仍按逗号 / 长度切分）。
- 新增 `classifySentencePitch` 与 `planSentencePitches`：以设置的「音调」为基准，按句型（疑问 +0.12、感叹 +0.16、省略 −0.08、陈述随篇幅 +0.04 → −0.04）与连续同类型交替微调，再乘以「音调起伏」（0–2，默认 1），夹在 0–2；关闭「逐句自适应音调」或起伏为 0 时全部使用基准音调。
- 设置面板新增「逐句自适应音调」开关与「音调起伏」滑块；试听与回复朗读均走逐句音高规划。

### 文档与预览

- 界面预览重建为 `design/如是我闻-界面预览.html`；右栏「模拟听到一句话」轮换升 / 降 / 平 / 起伏四种模拟语调，可查看音高徽章、语调附注与逐句变调；仍支持模拟《如我所书》休息段隐藏任务条。
- README / cordis.patch.yml 更新新能力说明、设置迁移与已知限制（音高分析为本地启发式估算；不同系统音色对 `pitch` 响应有差异）。

### 验证

- 核心测试 53/53 通过（新增音高分析升/降/平/起伏/静音/噪声、语调描述、逐句音高规划与越界、TTS 逐句 `utterance.pitch`、runtime 语调附注开关、listener 音高回调、设置旧键迁移）。
- 界面走查 14/14 通过（新增音高徽章/轮廓、语调附注、逐句变调、关闭自适应全部复用基准、起伏幅度 1.5、关闭音高分析隐藏且不附注、设置持久化与休息段隐藏回归）。
- DSH 0.3.0-rc.4 真实宿主双插件联合回归（《如我所书》0.4.2 + 1.1.0）：脚本 7 passed / 0 failed，实测加载、设置新选项、试听逐句 `pitch` 1.04 / 1.12、休息段整条隐藏、叫醒恢复且保留音色、无脚本错误；本轮无本地模型缓存与音频，真实 ASR 与「开始聆听 / 自动停麦 / 再次聆听」断言按脚本显式跳过。0.2.2-rc.5 本轮无运行时，未重跑（1.0.2 基线 4/4）。

## 1.0.2（2026-12-24）

### 兼容

- 与《如我所书》（`dsh-ru-wo-su-shu`）0.4.2 的休息段更彻底地让位：会话被 `conversation.blocks` 软锁（休息段）时，《如是我闻》的任务条与设置面板**整条不出现**（`Dock` 直接返回 `null`），不再像 1.0.1 那样保留一条带提示的任务条。
- `runtime` 新增 `subscribeComposerBlock(sessionId, listener)`：订阅 `conversation.blocks.storeFor(sessionId)` 对应的快照 store，并在 `conversation` 服务挂上/卸下时自动重绑并通知；任务条用 `useSyncExternalStore` 实时隐藏/恢复。软锁解除（点「现在叫醒它」）后任务条自动回来，状态回到「待命 / 开始聆听」，设置保持。
- 进入休息段时自动停掉正在进行的聆听（关麦克风），避免任务条隐藏后仍在后台采集。
- `deliverText` 的软锁防御分支保留：极端竞态下（软锁刚加上、停麦尚未完成）听到的话仍只进草稿、不调用 `submit()`。
- 0.2.2-rc.5 无 `conversation.blocks` 服务时自动跳过，任务条行为不变。

### 验证

- 核心测试新增 1 项（共 44 项）：覆盖订阅者收到软锁出现/消失通知、`attachConversation`/`detachConversation` 重绑与退订、取消订阅后不再通知。
- 界面测试新增 1 项（共 12 项）：预览页新增「模拟《如我所书》休息段」开关，验证软锁时任务条与设置面板整条消失、解除后恢复且音色设置保持。
- 0.3.0-rc.4 双插件真实宿主（同时加载 `dsh-ru-wo-su-shu` 0.4.2）：休息预览激活时 `[data-rws-rest-dock]` 出现且 `[data-testid="ru-shi-wo-wen-dock"]`/`.ts-dock`/设置面板均为 `null`；点「现在叫醒它」后如是我闻任务条恢复、状态回到「待命 / 开始聆听」（说明进入休息时已停麦）；页面无脚本错误。
- `verify:host` 在 0.2.2-rc.5 与 0.3.0-rc.4 各 4/4 通过。

## 1.0.1（2026-12-24）

### 兼容

- 与《如我所书》（`dsh-ru-wo-su-shu`）0.4.2 的休息段任务条共存：两者同挂 `conversation.input.dock`（order 50 / 60，id 与样式前缀互不相同），宿主按列纵向排列，实测 1440 宽下各 742px、间距 8px、无重叠。
- 新增可选只读接入宿主 `conversation.blocks`：检测到输入框被其他插件软锁（如休息段的“它在休息”）时，听到的话只放进输入框、不调用 `inputActions.submit()`，并提示「当前会话在休息（…），没有自动发送，已把听到的话放进输入框」；软锁解除（点「现在叫醒它」）后自动发送恢复。0.2.2-rc.5 无该服务时自动跳过。
- 新增 1 项核心回归测试（共 43 项）：覆盖软锁期间不 submit、解锁后恢复发送、已有草稿追加、跨会话隔离与 detach 行为。

## 1.0.0（2026-12-24）

首个版本：DSH 客户端语音插件《如是我闻》，纯本地 / 离线链路，兼容 DSH ≥ 0.2.2-rc.5。

### 新增

- **说（TTS）**：自动朗读智能体新回复（跳过历史消息、按句切分排队、过滤 Markdown/代码块），支持任务条「重读 / 停止」与 0.3+ 每条消息旁的逐条朗读按钮。
- **音色可调**：本地音色下拉、试听、刷新音色、语速（0.5×–2×）、音调（0–2）、音量（0–100%）；默认只列本地音色，「列出云端音色」需手动开启；设置持久化到 `localStorage["ru-shi-wo-wen:settings:v1"]`。
- **听（STT）**：连续聆听 + 能量 VAD 断句（起音阈值 / 静音收句 / 最长一句可调）、电平条与状态机（待命 / 请求麦克风 / 聆听 / 听见说话 / 识别中 / 错误）、16 kHz 单声道 PCM16 WAV 转写；强制 `providerId: sensevoice-local` 走本机 DSH 识别，不经过云端 ASR。
- **闭环反馈**：草稿为空且空闲时自动把听到的话作为用户消息发送；有草稿或正在发送时只接在草稿末尾；朗读中检测到开口自动停读（barge-in）；智能体新回复自动朗读。
- **离线模型**：设置面板展示本地识别模型状态（未准备 / 下载进度 / 校验加载 / 就绪 / 失败 / 不可用），支持一键「准备离线模型」与取消；完成后断网可用；支持通过 DSH SenseVoice 配置的 `modelDirectory` / `vadModelPath` 做完全离线部署。
- **宿主集成**：`conversation.input.dock` 槽位任务条、`conversation.chat.assistant-actions` 槽位朗读按钮、`remote.speech`（`catalog` / `follow` / `prepare` / `cancelPreparation` / `transcribe`）；宿主侧 `lib/index.js` 为空标记，不修改 DSH 配置。
- **预览与验证**：单文件界面预览 `design/如是我闻-界面预览.html`；核心测试 42 项、界面测试 11 项、真实宿主冒烟（0.2.2-rc.5 与 0.3.0-rc.4）与假麦克风真实识别端到端脚本。

### 修复

- 修复 `listener.js` 在停止录音前清空分片导致最后一块音频丢失、`blob.size === 0` 的缺陷。
- 修复调用宿主 `remote.speech.prepare` 只传 1 个实参被客户端校验拒绝（`speech/prepare expected 2 argument(s), got 1`）的问题，显式传第二个参数 `undefined`，并补回归断言。
- 补齐 `OfflineAudioContext` 在测试环境的暴露，修复测试辅助环境缺项。

### 说明

- 0.2.2-rc.5 无 `conversation.chat.assistant-actions` 槽位，不显示逐条朗读按钮。
- 未启用「语音输入」Bundle 时任务条给出明确提示，不报错。