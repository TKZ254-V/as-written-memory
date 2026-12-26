# 如是我闻（dsh-ru-shi-wo-wen）· DSH 客户端语音插件

给 DeepSeek Harness（DSH）里的智能体装上耳朵和嘴：《如是我闻》（原《听说》）能**听你说话（并听出音调 / 音高的变化）**、把你说的送进当前会话，也能**把它的回复按句调节音高后读给你听**。整条听、说链路都在本机完成，准备好离线模型后断网照常可用。

- 当前版本：**0.1.4**（2026-12-26；查错加固：跨日累计日终次数、压缩后门控保持、损坏行原样保留、重复信号幂等、中枢热重载重新登记、状态读取缓存与失败态界面；详见 [CHANGELOG.md](./CHANGELOG.md)）

- 兼容 **DSH ≥ 0.2.2-rc.5**（含 0.2.2-rc.x / 0.3.x；已在 0.2.2-rc.5 与 0.3.0-rc.4 真实宿主上验证）
- 纯本地链路：**听**走 DSH 官方「语音输入」Bundle 的本地 SenseVoice（`sensevoice-local`），**说**走操作系统 / 浏览器的本地语音合成（`speechSynthesis`），不新增任何联网请求
- 音色、语速、基准音调、音量可调；可试听；默认只列本地音色
- **听得出音调**：在本地从录音里分析基频（F0）、音高范围、升降 / 起伏 / 尾音，任务条展示音高曲线与描述，并可把语调描述附在消息里告诉智能体
- **说得有起伏**：默认逐句自适应音调（疑问句更高、感叹句更亮、陈述句随篇幅轻微下降），可调「音调起伏」或关闭
- **作为器官接入《如我所书》中枢**：宿主侧把自己登记到 `ear-mouth`（耳朵 + 口）槽位并监听 `wake / sleep / rest-start / rest-end / reminder` 作息通道（中枢没装或旧版基座时安静独立运行）；客户端优先读 `remote.shengWuZhong.restState()`，回退旧 `remote.ruWoSuShu.restState()`（**不读**人格 / 记忆 / 留言正文；中枢与槽位契约见《如我所书》的 [中枢接口说明.md](../dsh-ru-wo-su-shu/中枢接口说明.md)）；休息段里任务条与设置面板整条隐藏，立即停麦停读；休息中听到的话按策略暂存（醒来后放回输入框，不自动发送）或丢弃
- **器官自己的账与日终收尾**：宿主在 `$DSH_HOME/ru-shi-wo-wen/器官运行记录.jsonl` 记录真实接入 / 断开、收到的作息事件和暂停 / 恢复；不记录语音或回复正文。rofm 成功后收到中枢 `daily-close` 信号，按本次 rofm 时间区间写入 `日终运行账/` 并压缩活跃账本；基础设置、未发送草稿和休息收件箱保留。设置面板可通过 `remote.ruShiWoWen.organStatus()` 查看去正文后的最近落盘计数。
- **为《所见所得》预留感知信封**：听觉观察统一为 `dsh.perception.v1` 文本事件（含语调元数据），注意力路由与收件箱结构按模态无关设计，见 [PERCEPTION.md](./PERCEPTION.md)
- 语音能力只在浏览器端运行；宿主侧只做 `ear-mouth` 登记、作息通道订阅、器官私有运行账与日终归档，不修改 DSH 配置与任何 `@deepseek-ai/*` 运行时依赖

界面预览：打开 `design/如是我闻-界面预览.html`（单文件、无外部请求；真实渲染插件任务条，语音识别与《如我所书》状态接口为模拟，朗读使用你的浏览器真实系统音色）。截图见 `design/预览截图.png`。

---

## 0.1.4（2026-12-26）查错加固：账本完整性、热重载重登记与状态读取

- **跨日累计与门控保持**：`daily-closed` 标记持久化 `dailyCloseCount` 与 `gate`（旧版无字段标记按 1 次计数）；次日 rofm 窗口把旧标记一起归档后，设置页「日终落盘 N 次」不再恒为 1，休息中收尾后的作息门控也不会被压缩回退成“可接收”。
- **零丢行**：合法 JSON 但不是账本行的内容不再被静默丢弃；重写活跃账本 / 归档时损坏行按原文保留；日终归档与活跃账本都改成临时文件 + rename 原子写入。
- **重复信号幂等**：同一 `runId` 无新记录重复投递时不再重复累计次数或重复追加标记；同 `runId` 区间内后续有新记录时合并进原归档，不覆盖已有日终账。
- **中枢热重载**：`attach()` 记住已登记的 hub 实例，并在有 `ctx.inject` 时总是挂监听；基座换实例后先记 `hub-disconnected (reason: hub-reloaded)` 再重新登记（无 inject 的旧宿主登记后放慢到 1s 轮询校验）。
- **状态读取**：`organStatus` 读取按文件 `ino + size + mtimeNs` 缓存汇总并实时套用当前登记态；50k 行账本冷读约 0.26s，缓存命中约 0.008ms。
- **失败态界面**：`organStatusOf` 抽到 `client/src/organ.js`，`attached=true && error` 时优先显示「器官运行状态暂时读取失败」与自动重试提示（不再被“正在读取…”吞掉）；预览页新增「模拟器官状态读取失败」开关；runtime 轮询在上一次请求在途时不叠加请求，旧响应不覆盖新状态。
- **remote 挂载**：`installOrganRemote` 先走 `ctx.get('reflect')`，读不到再回退直接属性（Cordis 4.2 直接读未 inject 服务属性抛错时仍可挂载）。
- **验证**：`npm test` 全过：version-lock 0.1.4、typecheck 0 错误、`verify-core` **72 passed**、`verify-hub-slot` **87 / 0**、`verify-ui` **17 passed**；新增 `npm run stress:organ` **20 / 0**（50k 行账本读取 / 轮询缓存 / 归档零丢行、连续 30 天日终、200 次重复信号风暴）；已重建 `lib/client.js` 与预览页。未在真实 DSH 宿主复跑联调。

## 0.1.3（2026-12-26）器官状态界面

- 任务条「设置」→「感知路由」显示器官账本在线状态、作息门控、活跃记录数、累计日终次数和最近一次 rofm 区间落盘 / 保留计数。
- 浏览器只通过 `remote.ruShiWoWen.organStatus()` 读取汇总字段；日终仍由 DSH 宿主中的 `daily-close` 处理执行，不提供浏览器手动清理。

## 0.1.2（2026-12-26）跟随 rofm 日终信号

- 中枢真实 rofm（含停机补跑）成功后发送 `daily-close`；本插件按 `window.start/end` 把区间内私有运行账落到 `日终运行账/YYYY-MM-DD-<runId>.jsonl`，并压缩活跃账本。
- 日终收尾不删除浏览器基础设置、输入框草稿或休息收件箱；不保存语音和回复正文。

---

## 0.1.0（2026-12-26）器官身份接入《如我所书》自带中枢

- **中枢归基座**：不再需要独立安装《生物钟》——基座《如我所书》0.8.0 自己提供 `shengWuZhong` 服务与 remote 命名空间；本插件是它接上的第一个器官。
- **登记**：宿主 `lib/index.js` 先取 `ctx.get('shengWuZhong')`，中枢晚加载时用 `ctx.inject(['shengWuZhong'], …)`（无 inject 的旧宿主退回 150ms 短轮询）；登记 `{ slot:'ear-mouth', id:'ru-shi-wo-wen', name:'如是我闻', version:'0.1.0', capabilities:['listen','speak','rest-state-reader','rhythm-event-listener'], onEvent }`。只监听 `wake / sleep / rest-start / rest-end / main-desk-change` 五类节律事件并记事件名与时间，**不落盘、不读人格 / 记忆 / 作息 / 留言**；`mainDesk` / `applyText` 不提交，主桌仍归基座。
- **读状态**：客户端继续优先 `remote.shengWuZhong.restState()`（精简字段：`resting / mainSessionId / since / until / window`），旧版基座无该命名空间时回退 `remote.ruWoSuShu.restState()`；读取失败 fail-open，会话软锁照旧生效。
- **界面与文案**：状态标题、设置面板、预览页统一改说「《如我所书》中枢」（不再出现独立《生物钟》）；任务条与休息门控行为不变。重建 `lib/client.js` 与 `design/如是我闻-界面预览.html`、截图。
- **验证**：新增 `scripts/verify-hub-slot.mjs`（34 项，纳入 `npm test`）；核心 70 项、UI 16 项、类型检查全过。

---

## 能做什么

| 能力 | 说明 |
| --- | --- |
| 说 · 自动朗读 | 智能体每产生一条新的最终回复，自动按句朗读（跳过代码块、链接与 Markdown 标记，长回复按句切分排队）。首次打开或切换会话不会朗读历史消息。 |
| 说 · 音色可调 | 任务条「设置」→ 音色下拉选择本地音色、试听、刷新音色；语速 0.5×–2×、基准音调 0–2、音量 0–100% 可调；设置保存在浏览器 `localStorage`。默认**只列本地音色**；勾选「列出云端音色」才会显示非本地音色（默认关闭）。 |
| 说 · 逐句自适应音高 | 朗读时按句切分（每个短句一个 `SpeechSynthesisUtterance`），为每句话单独设置 `pitch`：疑问句 +0.12、感叹句 +0.16、省略句 −0.08，陈述句随篇幅从 +0.04 轻微下降到 −0.04，连续同类型句子交替微调；乘以「音调起伏」（0–2，默认 1）后叠加到基准音调并夹在 0–2。可关闭「逐句自适应音调」，关闭后所有句子使用基准音调。 |
| 听 · 听出音调音高 | 录音收尾时在本地对 16 kHz 单声道 PCM 做自相关 F0 分析（纯 JS，无网络）：输出中位音高、10/90 分位音高范围（半音）、首尾走向（音高上扬 / 下降 / 起伏 / 平缓）、尾音方向与 16 点轮廓；任务条显示「音调」徽章、迷你曲线与文字（如「音高上扬 · 165→238 Hz · 起伏 7.1 半音」）。默认开启，可在设置里关闭。 |
| 听 · 把语调告诉智能体 | 开启「把语调告诉智能体」（默认开）时，送进会话的话会在末尾附带 `（语调：音高上扬，165→238 Hz，起伏 7.1 个半音）`，让智能体也能感知你说话时的音高变化；可在设置里单独关闭。 |
| 听 · 连续聆听 | 点「开始聆听」开麦，能量 VAD 自动断句（起音阈值、静音收句、最长一句可调），16 kHz 单声道 WAV 交给宿主转写。状态实时显示（待命 / 请求麦克风 / 正在聆听 / 听见你说话了 / 正在识别 / 出错），带电平条。 |
| 听 · 闭环反馈 | 识别结果默认自动送进当前会话：草稿为空且空闲时作为用户消息发送；**已有草稿或正在发送时只接在草稿末尾，不自动发送**。智能体回复后自动朗读，形成「听 → 进会话 → 回复 → 读」闭环。 |
| 反馈 · 打断 | 朗读中检测到用户开口（默认开启，barge-in），立即停止朗读并转为听你说。 |
| 感知 · 与《如我所书》对接 | 可选读取 `remote.ruWoSuShu.restState()`（挂接后立即读取、之后每 15 秒刷新，只保留 `resting / mainSessionId / since / until / window`）。设置面板「感知路由」显示「已连接 / 未连接《如我所书》」及休息段状态；未安装、旧版不提供或读取失败时安静降级，`conversation.blocks` 仍生效。 |
| 感知 · 听觉收件箱与路由 | 进入休息段时立即停麦、停读、隐藏任务条；休息中听到的话按设置「暂存到感知收件箱（默认）」或「直接丢弃」，绝不写草稿或自动发送。暂存只在当前页面内存（上限 16 条，刷新清空）；点「现在叫醒它」或真正醒来后按原顺序放回输入框（保留语调附注、**不自动发送**）。任务条已存在时仍以软锁区分「临时醒着」，不会因 `resting` 误扣暂存。 |
| 本地模型准备 | 设置面板显示本地识别模型状态；未准备时可一键「准备离线模型」（一次性下载约 230–240 MB），显示进度、可取消；就绪后显示「本地识别就绪 ✓ 可离线识别」。 |
| 逐条朗读（0.3+） | 0.3.x 有 `conversation.chat.assistant-actions` 槽位时，每条智能体消息旁额外出现朗读 / 停止按钮。0.2.2-rc.5 没有该槽位，不显示按钮（仍可用任务条「重读」）。 |
| 隐私 | 语音识别请求显式携带 `providerId: sensevoice-local`，只发往本机 DSH 宿主；插件本身不请求外网、不收集遥测。 |

## 前置条件

1. **DSH 0.2.2-rc.5 及以上**，使用 Web UI（`dsh web` / `dsh --profile web`），浏览器为 Chrome / Edge 等支持 `MediaRecorder`、Web Audio、`speechSynthesis` 的现代浏览器。麦克风需要安全上下文（`http://127.0.0.1` / `localhost` 或 HTTPS）。
2. **启用 DSH 自带的「语音输入」Bundle**（`@deepseek-ai/dsh-experimental-voice-input-bundle`，默认关闭）。插件依赖它提供的 `remote.speech` 与本地 `sensevoice-local` Provider：
   - 0.2.2-rc.5 自带 `sensevoice-local`；
   - 0.3.x 自带 `sensevoice-local`（默认 `auto` 顺序里含 `deepseek-asr`、`sensevoice-local`）。
   - 未启用时插件仍可加载，任务条会提示「未启用语音输入 Bundle」，配置好 Bundle 后刷新页面即可。
3. **本机听的声音**：音频输出与系统语音合成音色。Windows / macOS 自带本地中文音色；Linux 需系统安装语音合成引擎与中文语音包（如 speech-dispatcher + espeak-ng 及相关中文音色包），否则设置里会显示「当前没有可用的本地音色」。
4. **离线模型**：首次使用本地识别需要准备一次模型（下载由 DSH 宿主负责并缓存）；之后断网可用。完全离线环境可预先放置模型（见下文）。

## 安装

包目录：`dsh-ru-shi-wo-wen/`（构建产物 `lib/client.js`、`lib/index.js` 已随包提供，安装无需自己构建）。

### 方式 A：加入 DSH profile（本机验证过的手动方式）

DSH 的 profile 位于 `$DSH_HOME/profiles/<name>/`（默认 `~/.dsh/profiles/web/`）。以 `web` 为例：

1. 把本目录放到任意绝对路径（例如 `/opt/dsh-plugins/dsh-ru-shi-wo-wen`）。
2. 编辑 `$DSH_HOME/profiles/web/package.json`：
   - `dependencies` 增加 `"dsh-ru-shi-wo-wen": "link:/opt/dsh-plugins/dsh-ru-shi-wo-wen"`（或 `"file:..."`，也可用 `dsh plugin --profile web add /opt/dsh-plugins/dsh-ru-shi-wo-wen` 安装依赖）；
   - `dsh.profile.bundles` 数组增加 `"dsh-ru-shi-wo-wen"` 和 `"@deepseek-ai/dsh-experimental-voice-input-bundle"`。
3. 在 profile 的 `node_modules` 里建立链接（或用包管理器安装）：
   `ln -s /opt/dsh-plugins/dsh-ru-shi-wo-wen $DSH_HOME/profiles/web/node_modules/dsh-ru-shi-wo-wen`
4. 重启 DSH Web（`dsh --profile web`），刷新页面。

> 也可以在 DSH 的插件管理界面确认 `dsh-ru-shi-wo-wen` 已启用、并启用「语音输入」Bundle。`dsh --profile web --dump-config` 的配置树里能看到 `- id: ru-shi-wo-wen / name: dsh-ru-shi-wo-wen` 即表示 Bundle 补丁已被采纳。

### 方式 B：使用打包好的 zip

解压 `dsh-ru-wo-suite-0.9.4-organ-0.1.4.zip` 后把 `plugins/dsh-ru-shi-wo-wen` 放到固定目录（或使用单独的 `dsh-ru-shi-wo-wen-0.1.4.zip`，zip 内即插件根目录），按方式 A 第 2–4 步操作即可（不需要 `node_modules`）。

### 启用后检查

打开 DSH Web，新建会话后输入框上方应出现任务条：

`● 待命｜本地 ▁▁▁ 智能体回复会自动朗读　[开始聆听] [朗读：开] [重读] [设置]`

点「设置」：
- 「听 · 本地语音识别」应显示「本地模型尚未准备」或「本地识别就绪」（而不是「未启用语音输入 Bundle」/「没有本地识别器」）；
- 「说 · 朗读音色」应列出你系统里的本地音色（无头 Linux 会如实提示无可用本地音色）；
- 「感知路由」应显示「已连接《如我所书》」（若同时加载了 `dsh-ru-wo-su-shu` 0.6.0+ 且提供 `remote.ruWoSuShu`）或「未连接到《如我所书》」（仅《如是我闻》独立运行）；休息中策略默认「暂存，醒来后放回输入框（不自动发送）」。

## 离线模型：准备与完全离线部署

- **准备一次，之后离线**：任务条「设置」→ 点「准备离线模型（约 239 MB，一次下载）」，面板会依次显示「正在准备本地模型…」→「正在下载离线模型 N%」（带进度条，可取消）→「正在准备本地模型…（校验并加载）」→「本地识别就绪 ✓ 可离线识别」。
- 模型缓存在 DSH 主目录：`$DSH_HOME/speech-to-text/sensevoice/`（实测文件：`models/sensevoice-onnx/model.int8.onnx`、`models/sensevoice-onnx/tokens.txt`、`models/silero/silero_vad.onnx`）。已完成的文件校验后可复用，取消或失败不会丢失已下完并校验通过的文件。
- **完全离线（空气隔离）环境**：DSH 的 SenseVoice Provider 支持用现成目录/文件路径跳过下载——在 profile 的 `cordis.patch.yml` 里为 `speech-to-text-sensevoice` 配置 `modelDirectory`（包含 `model.int8.onnx` 与 `tokens.txt` 的绝对目录）与 `vadModelPath`（Silero VAD ONNX 绝对路径），`precision` 默认 `int8`。放置好后首次打开即「本地识别就绪」，无需联网。
- 识别时只调用宿主 `remote.speech.transcribe({ audioBase64, providerId: 'sensevoice-local', language })`；即使 0.3.x 的默认 Provider 顺序里含云端 `deepseek-asr`，本插件也始终显式指定本地 `sensevoice-local`。

## 使用说明

1. **听你说话**：点任务条「开始聆听」（首次浏览器会询问麦克风权限）。对着麦克风说话，任务条电平条与文字会显示「听见你说话了…」→「正在聆听… 听到：“…”」。识别完成后，任务条会在下方显示音高变化（如「音调　音高上扬 · 165→238 Hz · 起伏 7.1 半音」与迷你曲线），并把语调描述附在送进会话的文字后面（可关闭）。
   - 草稿为空且会话空闲 → 听到的话作为用户消息自动发送，提示「已把听到的话送出：…」；
   - 已有草稿（或正在发送）→ 只把听到的话接在草稿末尾，不自动发送；
   - 「停止聆听」随时关闭麦克风。
2. **让它说话**：保持「朗读：开」。每当智能体产生新回复会自动朗读；点「重读」重新朗读最近一条回复；「朗读：开/关」可切换自动朗读；朗读中再点一次可停止（同一按钮会变为「停止」）。0.3+ 还可在任意一条智能体消息旁点朗读按钮。
3. **调音色**：设置 →「说 · 朗读音色」：音色下拉（默认仅本地音色）→ 可先「试听」；拖动语速 / 音调 / 音量即时生效；「刷新音色」在系统新增语音包后重新枚举；「列出云端音色」默认关闭（勾选后可选非本地音色，需联网，按需自选）。
4. **调逐句音高**：设置 →「逐句自适应音调」默认开启，上方「音调」是所有句子的基准音高，「音调起伏」控制每句偏移的幅度（0 = 全部同一音高，1 = 自然，2 = 更夸张）。试听或朗读回复时，问句、感叹句、陈述句会得到不同的 `pitch`；不同系统音色对 `pitch` 的响应略有差异。
5. **调听感**：设置 → 识别语言（自动 / 中 / 英 / 粤 / 日 / 韩，按 Provider 支持列表过滤）、「听到的话自动发送」、「说话时打断朗读」、「听出音调音高的变化」、「把语调告诉智能体」、起音阈值（-70 ~ -25 dB）、静音收句（0.3 ~ 2.5 s）、最长一句（受宿主 `maxDurationSeconds` 限制，当前上限 15 s）。
6. **休息段协同**：设置 →「感知路由」查看《如我所书》对接状态；「休息中听到的话」可选「暂存，醒来后放回输入框（不自动发送）」（默认）或「直接丢弃」。进入休息段时本插件会立刻停麦、停读并整条隐藏；若极端竞态下仍有识别结果到达，按所选策略处理（暂存或丢弃），不会送进会话。醒来后暂存按原顺序放回草稿，并提示条数；可随时「清空暂存」。
7. **恢复默认**：设置面板底部「恢复默认」。
8. **设置键**：`localStorage["ru-shi-wo-wen:settings:v1"]`；首次读取会自动从旧版《听说》的 `ting-shuo:settings:v1` 迁移已有偏好；预览页使用 `ru-shi-wo-wen-preview:settings:v1`。旧包 `dsh-ting-shuo` 升级到本包时请移除旧插件条目，避免两个包同时加载。

## 与《如我所书》协同（休息段与感知路由）

已与 **dsh-ru-wo-su-shu 0.6.0** 在同一个 DSH 0.3.0-rc.4 宿主中同时加载实测（全新临时 DSH_HOME，真实 `remote.ruWoSuShu.restState` 调用成功）：

- **槽位不冲突**：两个插件都挂在 `conversation.input.dock`，但注册 id 不同（《如我所书》休息条 `ru-wo-su-shu-rest`、order 50；本插件 `ru-shi-wo-wen-dock`、order 60），样式类前缀分别为 `rws-` 与 `ts-`。不在休息段时按 order 纵向排列，不重叠、不挤压输入框。
- **只读作息状态**：通过 `ctx.inject(['remote', 'remote.ruWoSuShu'])` 拿到《如我所书》的公开 remote 命名空间，只调用 `restState()`，只保留 `resting / mainSessionId / since / until / window` 这几个休息段字段；**不读取** `letters` 留言正文、人格、记忆或日记。设置面板「感知路由」显示「已连接《如我所书》」及当前状态；读取失败时清空休息标记（fail-open）并在下次轮询重试，不会把用户永久扣在收件箱。
- **休息段里《如是我闻》整条不出现**：
  - 有 `conversation.blocks` 服务时（DSH 0.3+），仍以当前会话的输入区软锁为主：只要软锁存在，任务条与设置面板完全不渲染，进入休息立即停麦、停读；新回复不自动朗读，醒来也不补读。
  - 旧宿主没有 `conversation.blocks` 时，退回 `restState`：休息中的主桌会话同样隐藏并停麦停读；非主桌会话不受影响。
- **临时醒着不被误判**：点「现在叫醒它」后软锁被清，即使 `restState.resting` 仍为 `true`，当前会话也按清醒处理，任务条恢复、可正常聆听和朗读；不会因为 `resting` 把暂存误扣或误判在休息。
- **休息中听到的话**：正常路径下已停麦；若仍有一句识别结果在休息/醒来边界到达，默认进入内存感知收件箱（`restHeardPolicy: "hold"`，上限 16 条，不落盘），或按设置直接丢弃。醒来/叫醒后按原顺序放回输入框（保留语调附注、**不自动发送**）；写入失败会按原顺序放回收件箱。设置面板可查看暂存条数、最近路由并手动清空。
- **统一感知事件**：听觉观察为 `dsh.perception.v1` 文本事件（含 `modality/kind/source/content/metadata.prosody/occurredAt/sessionId`），路由和收件箱按模态无关设计，后续《所见所得》可复用；字段、路由规则与接入建议见 [PERCEPTION.md](./PERCEPTION.md)。
- **独立运行**：未安装《如我所书》时，`remote.ruWoSuShu` 不会出现；本插件仍正常加载，设置显示「未连接到《如我所书》」，所有听说能力照常工作。其他插件只要通过 `conversation.blocks` 软锁输入框，也会按同一规则隐藏让位。

## 兼容性说明

| DSH 版本 | 状态 | 说明 |
| --- | --- | --- |
| 0.2.2-rc.5 | ✅ 历史真实宿主验证（1.2.0 未重跑） | 1.0.2 基线在 0.2.2-rc.5 验证过任务条、`remote.speech` 本地 Provider、试听、准备离线模型与假麦克风真实识别闭环；无 `conversation.blocks`、无逐条朗读按钮槽位。1.2.0 新增的《如我所书》对接与暂存路由均为可选增强，无该服务时自动降级或用 `restState` 兜底；本轮环境无 0.2.2 运行时，未重跑。 |
| 0.3.0-rc.4 | ✅ 真实宿主验证（1.2.0） | 同宿主加载 `dsh-ru-wo-su-shu` 0.6.0 实测：任务条、本地识别连接、试听逐句音高、设置新选项正常；设置面板显示「已连接《如我所书》」；休息段激活时《如是我闻》任务条与设置面板整条为 `null`；点「现在叫醒它」后任务条恢复、音色保留、两条框不重叠、状态对接仍在；全程无页面脚本错误。`assistant-actions` 槽位代码路径已注册（DOM 走查未逐条点击）。 |
| >0.3.0-rc.4 | ⚠️ 未逐版本验证 | 仅使用 0.2.2-rc.5 与 0.3.0-rc.4 共有的公开面（`conversation.input.dock` 槽位、会话 props、`remote.speech`），未验证的更新版本若改动这些接口可能需要适配。 |

插件使用的宿主公开面：
- 槽位：`conversation.input.dock`（任务条）、`conversation.chat.assistant-actions`（0.3+ 逐条朗读按钮，0.2.2 无此槽位时自动不注册）。
- 会话 props：`sessionId`、`useConversation`（读取 `ChatSnapshot.order` 与 `nodes` 中 `turn-tail` 节点的 `data.closing.finalNode.messageId` / `blocks`，回退 `assistant-step`）、`useInput`（草稿与发送阶段）、`inputActions.setDraft/submit`。
- 会话软锁（可选）：`ctx.inject(['conversation'])` → `conversation.blocks.storeFor(sessionId)`，只读快照并把快照变化通知 UI；旧宿主没有该服务时自动跳过。
- 远程服务：`ctx.inject(['remote', 'remote.speech'], …)`，调用 `catalog()`、`follow(signal)`（经 `remote.$stream`）、`prepare(providerId, undefined)`、`cancelPreparation(providerId)`、`transcribe(request, signal)`。注意 `prepare` 在宿主生成客户端里严格校验 2 个实参，本插件已显式传第二个参数 `undefined`。
- 可选跨插件状态：`ctx.inject(['remote', 'remote.ruWoSuShu'], …)` → 只调用《如我所书》公开的 `restState()`（无参只读）；未安装该插件或旧版不提供时不会触发。
- 不依赖 `remote.readAloud`（0.2.2 无此接口，0.3 为云端 TTS，不符合离线要求）。

## 隐私与不联网说明

- 插件代码（`lib/client.js`）不包含任何 `fetch` / `XMLHttpRequest` / 外部 URL 请求；预览页也无外部请求（已在无头浏览器中校验请求列表仅 `file:`）。
- 麦克风录音在本页转成 16 kHz 单声道 WAV，仅经当前页面的 DSH 宿主 `speech/prepare`、`speech/catalog`、`speech/transcribe` 接口转写；`providerId` 固定为本地 `sensevoice-local`，不上传云端识别服务。
- 朗读使用浏览器 / 操作系统内置语音合成，不联网（除非用户自己勾选「列出云端音色」并选择云端音色）。
- 偏好只存本浏览器 `localStorage`；不写 DSH 会话之外的任何持久数据。
- 与《如我所书》的对接只调用本机 DSH remote 的 `restState()`，只保留休息段字段（`resting / mainSessionId / since / until / window`）；不读取 `letters` 留言正文、人格、记忆或日记，也不发往外网。
- 休息中的听觉暂存只在当前页面内存（不写 `localStorage` / `sessionStorage`，不上传），刷新或关闭页面即清空。

## 已知限制

- **真实硬件麦克风与真实系统音色未在本沙箱实测**：本环境无桌面音频设备；真实宿主验证中用 Chromium 假麦克风设备注入 ffmpeg 合成的英文语音（`--use-file-for-fake-audio-capture`）跑通了真实 SenseVoice 本地识别与「听到→送进会话」闭环，用注入的假本地音色验证了试听调用链路；桌面浏览器上的真实麦克风、回声/噪声阈值与各系统音色听感需在目标机器上实测微调（起音阈值、静音收句均可调）。
- **智能体回复本身的生成**仍走 DSH 的模型通道（是否离线取决于你配置的模型）；本插件只负责「听」和「说」的接入层。
- 0.2.2-rc.5 没有 `conversation.chat.assistant-actions` 槽位，因此无逐条朗读按钮。
- **音高分析是本地启发式估算**：在干净的单人语音上较准；噪声大、多人同时说话、耳语或演唱时可能偏差或判为无音高（返回空，不影响识别）；只用于语调和音高走向的感知，不用于精确测音高/歌唱评分。
- **逐句音高依赖系统语音合成器**：不同浏览器 / 操作系统的本地音色对 `SpeechSynthesisUtterance.pitch` 的响应强度不同，部分音色变化可能不明显；长句按逗号拆成多段时同一句内的片段共享该句音高。
- 0.2.2-rc.5 与 0.3.0-rc.4 的真实宿主验证是在沙箱中用假麦克风与注入的假本地音色完成的；真实硬件麦克风上的音高分析效果和真实系统音色听感需在目标机器上实测微调。
- **感知暂存只在当前页面内存**：刷新 / 关闭页面会清空，也不支持关页后后台聆听；真正的常驻听觉 / 视觉需要宿主进程或桌面壳支持，目前仍定位为页面内插件。
- **真实宿主联调未触发实际作息表的休息时刻**：0.3.0-rc.4 联调实测了 `remote.ruWoSuShu.restState` 连接与正常返回、以及用《如我所书》自带的休息预览开关验证隐藏/恢复；`resting: true` 下的暂存、丢弃、临时醒着与 fail-open 由核心测试覆盖。
- **没有独立跨插件感知服务**：《所见所得》接入时需复用 [PERCEPTION.md](./PERCEPTION.md) 的事件约定，再抽取公共模块或新增宿主侧收件箱；当前收件箱与路由仍内嵌在《如是我闻》中。
- 连续聆听为单句模式：识别完一句自动继续听；不保存录音文件，不记录历史音频。
- 浏览器要求安全上下文（`127.0.0.1`/`localhost`/HTTPS）才能开麦；无麦克风权限或 HTTP 非本机地址会进入错误提示并停止。

## 开发与验证

```bash
cd dsh-ru-shi-wo-wen
npm install                 # 仅开发依赖：esbuild / typescript / react / puppeteer-core
npm run build:client        # 构建 lib/client.js（esbuild，自动注册 window.__ModuleLoader__）
npm run build:preview       # 构建 design/如是我闻-界面预览.html
npm run typecheck           # tsc --noEmit
npm run verify:core         # 70 项 Node 核心逻辑测试（settings/迁移、文本分句、音高分析、WAV、VAD、逐句音高 TTS、STT bridge、listener/runtime、session、感知路由与《如我所书》状态对接）
npm run verify:ui           # 16 项无头 Chromium 界面走查（预览页真实 Dock，含音高徽章、语调附注、逐句变调、休息段隐藏、感知收件箱与状态对接）
```

真实宿主验证（任选宿主，启动日志会给出带 token 的 URL）：

```bash
# 在临时 DSH_HOME 下建一个引用本插件 + 语音输入 Bundle 的 profile，启动 dsh web --no-open --port 0
DSH_WEB_URL='http://127.0.0.1:<port>/?token=...' node scripts/verify-host.mjs   # 4 项宿主冒烟
# 可选：已准备本地模型后，用假麦克风注入 WAV 做真实识别端到端（命令见 scripts/verify-asr-e2e.mjs 文件头）
```

本次 1.2.0 的实测结果（2026-12-25）：
- `typecheck` 通过；`verify:core` **70/70** 通过（新增 11 项：感知信封 v1、注意力路由纯决策、收件箱隔离/上限/放回、companion 状态收敛与不读取留言正文、`restState` 挂接/轮询/失败 fail-open/迟到响应、休息暂存+带语调醒来放回、丢弃策略与清空、软锁出现立即停读并拒绝聆听/朗读、临时醒着以软锁为准、旧宿主 companion 兜底、读取失败 fail-open）。
- `verify:ui` **16/16** 通过（新增 2 项：已连接《如我所书》+ 休息段临时醒着状态显示与结束休息段；休息中「模拟听到一句话」只进收件箱、点「现在叫醒它」后放回输入框且不自动发送，含语调附注与最近路由显示）。
- DSH 0.3.0-rc.4 真实宿主双插件联合回归（`dsh-ru-wo-su-shu` **0.6.0** + `dsh-ru-shi-wo-wen` **1.2.0**，全新临时 DSH_HOME）：脚本 **7 passed / 0 failed**。实测通过：设置面板显示「已连接《如我所书》」（真实 `remote.ruWoSuShu.restState` 调用成功，返回「当前不在休息段」）；试听两句 `pitch` 分别为 **1.04 / 1.12**；《如我所书》休息段激活时 `[data-testid="ru-shi-wo-wen-dock"]`、`.ts-dock`、设置面板均为 `null`；点「现在叫醒它」后任务条恢复、`#ts-voice` 保留 `host-local-2`、状态对接仍在，休息条与如是我闻条间距 8 px、无重叠；全程无页面脚本错误。
- 同轮运行《如我所书》0.6.0 副本自带关键自检：`verify-rest-dock` 51 项通过、`verify-self-note` 全部通过、`verify-sleep-sync` 全部通过，确认互操作所依赖的 `restState` 契约与休息条逻辑完整。
- 本轮环境没有本地 SenseVoice 模型缓存与假麦克风 WAV，联合脚本中「真实识别」以及「开始聆听 / 进入休息自动停麦 / 叫醒后再次聆听」相关断言按脚本显式跳过（脚本将其计为通过，报告中已单独标明）；**1.2.0 本轮未重跑真实语音识别与真实麦克风停麦**。
- 本轮没有 DSH 0.2.2-rc.5 运行时，未在该版本重跑；1.2.0 新增能力全部通过可选注入/降级接入，不改变 1.1.1 已验证的 0.2.2 公开面用法。
- 真实宿主联调使用《如我所书》自带的 `ru-wo-su-shu:rest-preview` 预览开关触发休息条；真实作息表 `resting: true` 下的路由分支由核心测试覆盖。

## 目录结构

```
dsh-ru-shi-wo-wen/
├─ package.json            # 名称 dsh-ru-shi-wo-wen、dsh.bundle / dsh.client 清单、engines.dsh
├─ cordis.patch.yml        # Bundle 补丁：insert id: ru-shi-wo-wen name: dsh-ru-shi-wo-wen
├─ lib/
│  ├─ index.js             # 宿主侧空标记（不加载任何 @deepseek-ai/*）
│  └─ client.js            # 构建产物：浏览器端插件（UI + 听 + 说 + 会话闭环）
├─ client/src/
│  ├─ client.tsx           # apply(ctx)：注入样式、注册 dock 与 assistant-actions、连接 remote.speech
│  ├─ ui/Dock.tsx          # 任务条（含音高徽章/曲线）+ 设置面板（听/说/音高/模型准备/试听）
│  ├─ ui/ReadAloudAction.tsx
│  ├─ runtime.js           # store + 动作编排（送草稿→submit、handleHeard 产出观察→注意力路由、休息门控、状态桥轮询、自动朗读、试听、准备模型）
│  ├─ perception.js        # 统一感知事件 v1、内存收件箱、注意力路由纯决策（供后续《所见所得》复用）
│  ├─ companion.js         # 《如我所书》restState 只读状态桥与字段收敛
│  ├─ listener.js          # 麦克风采集、电平、VAD 断句、MediaRecorder→WAV→转写
│  ├─ pitch.js             # 本地 F0 音高分析（听）、语调描述与轮廓折线
│  ├─ vad.js / wav.js / speech-text.js / tts.js / stt.js / session.js / settings.js / store.js
│  ├─ styles.css
│  └─ mock/preview.tsx|preview.css   # 预览页（模拟会话、speech remote 与《如我所书》restState，真实渲染 Dock）
├─ scripts/                # 构建与验证脚本（build-client / build-preview / verify-*）
├─ design/                 # 如是我闻-界面预览.html、预览截图.png、共存截图
├─ README.md / CHANGELOG.md / PERCEPTION.md / LICENSE
```

## License

MIT