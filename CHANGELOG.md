# 更新日志（CHANGELOG）

本文件是《如我所书》公开发行包的变更摘要。更早版本的逐机记录、测试日志与内部修复记录不随公开包分发。

> 版本线说明：**0.1.0 起是公开发行版**；下方 1.0.0–1.7.2 是公开发行前的内部迭代，保留作历史，不与 0.x 连续比较版本号。0.1.0 以内部版 1.7.2 为基线，功能不删。

## 0.9.4（2026-12-26）查错加固：中枢回调隔离、日终超时与失败口径

- **异步 `onEvent` / 订阅者拒绝接住**：`emit()` 对返回 Promise 的回调挂拒绝处理并写中枢告警，不再让 async 器官抛错变成 `unhandledRejection`。
- **日终并行 + 单器官超时**：`runDailyClose()` 先对在线器官做快照，各器官并行收尾、各自拿到一份 detail 副本；单器官默认超时 5000ms（`HUB_DAILY_CLOSE_TIMEOUT_MS`，支持 `options.timeoutMs`），超时 / 抛错只记该器官失败并继续；白名单计数只接受非负有限数。
- **rofm 失败口径**：报告含 `stage:'run'` 致命错误时不发 `daily-close`；仅有 `sessionQuery` / 自检等非致命告警时仍发信号。
- **验证**：`verify:hub` **220 / 0**；新增 `stress:hub` **16 / 0**；`verify:rest-dock` 56 / 0，`verify:returning / relay / archive / rofm-check / checkout` 全过；三项前端构建通过。未在真实 DSH 宿主复跑联调。

## 0.9.3（2026-12-26）日终信号替代器官归档钩子

- **信号口径调整**：真实 rofm（含停机补跑）成功后，中枢不再调用器官自定义 `dailyArchive` 方法，而是向在线器官发送可等待的 `daily-close` 事件，payload 带 `runId / trigger / window / dates`。
- **不受作息断传影响**：`daily-close` 是日终收尾信号，不是作息提醒；管理员停止作息传递或处于睡眠门控时仍会送达。dry-run、跳过或失败的 rofm 不发送。
- **器官侧落盘**：《如是我闻》0.1.2 收到信号后，把本次 rofm 时间区间内的私有运行账写入 `日终运行账/YYYY-MM-DD-<runId>.jsonl`，并从活跃账本移除已落盘记录；基础设置和未发送草稿 / 休息收件箱不清空。
- **管理视图**：`management.dailyCloseSignal` 与 `organEvents` 替代 `dailyArchiveHook`，设置页文案改为“rofm 日终信号”；器官模块不再展示 `hasDailyArchive`。
- **验证**：`verify-hub` **203 / 0**（含 rofm 包装器成功、跳过、dry-run 和编排异常边界）；器官 `verify-hub-slot` 覆盖区间落盘、区间外与损坏行保留。完整回归与构建在发布前执行。

## 0.9.2（2026-12-26）作息通道、真实上下线账本与器官日终清理

- **职责收敛**：《如我所书》中枢只向器官传递作息 / 节律通道（`sleep`、`rest-start`、`rest-end`、`wake`、`reminder`）；主桌、状态、日终完成等基座内部事件仍可由基座内部订阅者接收，但不再进入器官 `onEvent`。
- **开关语义收窄**：设置页开关改为「停止 / 恢复作息传递」。关闭后不断开插件登记、不影响醒来页主动采集，也不写器官上下线账本；设置从旧 `disabledSlots` 兼容迁移到 `scheduleOffSlots`，并冗余旧字段供旧读取器识别。
- **持久上下线账本**：新增 `运行/器官接入记录.jsonl`，只记录器官真实 `connected/disconnected`、槽位、模块 id / 名称 / 版本、原因与时间；同 id 替换、主动释放、中枢关闭和重启读回均有测试。进程崩溃未优雅释放时不伪造断开。设置页「最近事件环」改为「接入 / 断开记录」。
- **器官自己记账**：《如是我闻》升级到 `0.1.1`，在自己的 `$DSH_HOME/ru-shi-wo-wen/器官运行记录.jsonl` 记录接入、断开、实际收到的作息事件和暂停 / 恢复；不记录语音、回复、人格或记忆正文。
- **日终清理钩子**：rofm 真实、非 dry-run、未 skipped 且成功后，统一调用在线器官可选的 `dailyArchive`。《如是我闻》按 30 天保留活跃账本，更早记录移入按月 JSONL 归档；器官失败相互隔离，基座只接收数值计数，不复制器官业务正文。
- **验证**：`verify-hub` **198 / 0**、`verify-rest-dock` **56 / 0**、`verify-returning`、`verify-relay`、`verify:checkout` **117 / 0**、`verify:archive` 全过；基座三项前端构建通过；《如是我闻》`npm test` 全过（version-lock、tsc、core 70、hub-slot、UI 16）。真实 DSH 宿主联调仍受完整运行时目录缺失限制。

## 0.9.1（2026-12-26）通用空白槽与作息事件门控

- **槽位调整**：设置页红框标出的耳、口、手、脚四个拆分预留位改为 `blank-1`～`blank-4` 通用空白槽；不再预填器官名称、说明或合体互斥关系。空槽卡片弱化说明，器官接入后再展示模块名称、版本、能力、接入时间和事件回调能力。`ear-mouth`、`eyes`、`hands-feet` 三个已知位置保留。
- **作息联动**：所有器官槽在睡眠 / 休息段暂停接收普通中枢事件；`sleep`、`rest-start`、`rest-end`、`wake` 四类边界事件仍会投递，便于器官停收、收尾和恢复。管理员手动停用优先级更高；基座内部订阅者和管理事件环不受自动门控影响。
- **管理状态可见**：槽位新增 `schedulePaused` 与 `deliveryState`（`empty/active/manual-paused/schedule-paused`），设置页区分「手动暂停」和「作息暂停」，顶部汇总手动暂停 / 作息暂停数量，并在休息段显示提示。作息门控不写 `disabledSlots`、不卸载插件，也不替代器官浏览器端实时停麦停读。
- **契约与验证**：不新增管理员 remote 方法，仅扩展 `hubAdmin()` 槽位 / `management` 字段；mock、TypeScript 类型、接口文档同步。`verify-hub` **185 / 0**、`verify-rest-dock` **56 / 0**，三项前端构建通过。真实 DSH 宿主联调脚本的槽位 id 已更新，但因临时 DSH 运行时不存在，本轮未执行。

## 0.9.0（2026-12-26）设置页新增「中枢 / 已接入器官」管理状态页

- **可见入口**：设置 → 称呼下方新增「中枢 / 已接入器官」面板。展示中枢版本 / 协议、当前节律与时间时区、醒睡接力状态、锁定主桌、下一棒、已接入 / 暂停 / 预留槽位数量；7 个槽位以卡片展示器官名、版本、能力、事件 / 醒来页能力、互斥关系和当前分发状态。
- **可管理边界**：已接入槽位可「暂停事件分发 / 恢复事件分发」。暂停后器官登记与插件安装状态保留，但中枢不再向该槽位推送器官 `onEvent`，也不收集它的 `wakeContent` 醒来页段落；设置持久化到 `运行/中枢设置.json`，重启读回。该开关**不是 DSH 插件卸载 / 停用**，浏览器器官自身直接读取的 `restState` 门控也不经过槽位事件分发。
- **节律对账与事件流**：面板提供「立即节律对账」，手动推进一次 hub 边界计算；最近事件环最多 30 条，只保留 `event/at/day/time/via/window/sessionId/slot/moduleId/reason` 等白名单标量，不含人格、记忆、日记、休息留言或作息条目正文。新增 `slot-enabled` / `slot-disabled` 两类管理事件。
- **主 UI 契约**：管理员侧 `ruWoSuShu` remote 新增 `hubAdmin()`、`updateHubSlot({slot,eventEnabled,reason?})`、`refreshHub()`；后两者为写 / 动作方法并写审计（`hub-slot-enabled` / `hub-slot-disabled` / `hub-refresh-requested`）。器官侧 `shengWuZhong` remote 仍只暴露 `meta/hubStatus/restState`，管理方法不进入器官白名单。
- **客户端三通道**：`types.ts`、HTTP `service.ts`、Typert `remote-service.ts` 与 mock 预览服务同步；mock 内置《如是我闻》`ear-mouth` 示例、暂停 / 恢复和事件流，网页原型可直接点按。
- **验证**：`verify-hub` **175 / 0**（新增管理视图、设置落盘 / 重启读回、暂停后不发事件 / 不采醒来页、恢复后继续分发、非法参数）；`verify-rest-dock` **56 / 0**（无 hub 降级、remote 契约与写方法登记）；基座其余本地回归全过；《如是我闻》0.1.0 `npm test` 全过（类型 0 错、core 70、hub-slot、UI 16）；`npm run build` 重建客户端与网页预览。未在真实 DSH 桌面宿主点按新面板；真实 DSH 0.3.0-rc.4 运行时联调脚本本轮未重跑（临时完整 DSH 安装目录已不在环境中）。

## 0.8.0（2026-12-26）基座自带中枢接口与 7 个器官槽位

- **架构归位**：中枢不再是独立插件，而是《如我所书》基座自己露出的神经。新增 `lib/hub.js`（槽位、事件、节律推进、醒来页段落采集）与 `lib/hub-remote.js`（宿主 + Typert remote 挂载）。`apply` 里创建中枢、`ctx.reflect.provide('shengWuZhong', instance)`；原 `ruWoSuShu` remote（75 方法）、工具（49）与数据格式不变。
- **槽位**：`ear-mouth`、`eyes`、`hands-feet`、`ears`、`mouth`、`hands`、`feet` 共 7 个；合体槽位与对应单槽位互斥，单槽位之间可并存。`registerModule` 校验必填 / 非法 manifest，并禁止器官传 `mainDesk` / `applyText` 覆写基座。
- **宿主 / 浏览器接口**：`ctx.get('shengWuZhong')` 有 `registerModule / slots / slot / module / mainDesk / isCurrentMain / state / status / collectWakeContent / on / off` 及 `await restState() / meta() / hubStatus()`；`remote.shengWuZhong` 只暴露 `meta / hubStatus / restState` 三个无参只读方法。`restState` 为精简公开字段，无留言 / 人格 / 记忆 / 日记 / 条目正文。
- **事件**：`wake / sleep / rest-start / rest-end / main-desk-change / reminder / daily-archive-done / module-registered / module-removed / state-change`。`sleep → rest-start`、`rest-end → wake`；跨段按时间补发，启动不重放；`运行/中枢事件.json` 记幂等键 14 天，不记正文。调度器边界定时器 + 30 秒巡检 + `pre-step` 兜底；作息 / 接力 / 主桌工具与 `rofm_run` 接入刷新 / 事件。
- **醒来页**：`buildReturningPage` 支持器官 `wakeContent` 只读段落（8 段 × 8 行 / 总 40 行 / 每行 600 字），预览不消耗，器官异常不拦页。
- **接口文档**：新增 [中枢接口说明.md](./中枢接口说明.md)；`package.json` `files` 收录。
- **验证**：`scripts/verify-hub.mjs` **156 / 0**；`scripts/verify-hub-runtime.mjs` 在真实 DSH 0.3.0-rc.4 / Cordis 上两种加载顺序全过（`ctx.reflect.provide` 挂载成功，`ear-mouth` 登记 `ru-shi-wo-wen@0.1.0`）；原有 17 个回归脚本全过；《如是我闻》0.1.0 的 `verify-hub-slot` **34 / 0**、核心 **70 / 0**、UI **16 / 0**、类型检查 0 错。未验证项：未在真实 DSH 桌面宿主里实际点按麦克风 / 朗读走查（由接口联调与预览走查覆盖）。

## 0.7.0（2026-12-26）睡前缓冲：到点前 2–5 分钟先提醒，让入睡有个过程

- **为什么**：睡觉不该到点直接关停。到点前先给 2–5 分钟收尾，再从「开始准备睡」走到「到点去睡」；这 2–5 分钟仍是醒着，不算休息段、不锁输入。
- **提前提醒**：醒睡接力的下一棒是还没到点的 `sleep`，且距睡觉时间只剩 `sleepLeadMinutes`（默认 5，配置 2–5）分钟、这一棒还没提前提醒过时，调度器先唤醒主桌（冷着的话），发一条 `sleep-winddown`：摘要「睡前缓冲：还有约 N 分钟到 HH:mm 睡觉」；正文「……离 HH:mm 的睡觉时间还有约 N 分钟。可以开始收一收手里的事，慢慢准备睡了；到 HH:mm 再真正去睡。（这只是提前提醒，不是任务；要不要现在收尾，由你自己决定。）」N 按实际剩余分钟向上取整（5…1）。
- **到点才休息**：提前的 2–5 分钟 `restNow` 仍为 false、输入不锁；到 `sleep` 时间照旧发 `schedule-reminder` 并进入休息段；醒来 / 吃饭 / 自由条目提醒不变。
- **只提醒一次，只对下一棒**：醒睡接力事件新增 `windDownNotifiedOn`（记事件日期）；同一棒只提醒一次；下一棒是 `wake`、已在休息段 / 已过点 / 还早都不提醒。改了睡下时间会把旧记录清零、按新时间重新提醒；同一时间重设不重复。
- **没送到不补**：`queueOnFailure: false`；主桌不在线 / 投递失败记 `sleep-winddown-missed`（`catchUp:false`），不写 `运行/pending-notices.jsonl`、不进 `运行/schedule-missed.json`、不重试；到点仍照常提醒。冷主桌会先 `ensureDefaultTargetAwake`；恢复失败按 missed 处理。
- **旧表模式不变**：只在醒睡接力启用时生效；未启用接力的家仍照旧表到点提醒睡觉，不插播、不产生休息段。工具仍 49、远端仍 75 / 写 45；无迁移。
- **配置 / 审计 / 界面**：顶层配置新增 `sleepLeadMinutes`（默认 5，2–5，超界收拢；设置页只读展示 + 可复制 YAML）；新审计 kind `sleep-winddown` / `sleep-winddown-missed`，记事簿标签「睡前缓冲提醒」「睡前缓冲提醒没送到」；mock 分组与标签同步。
- **文件 / 验证**：新增 `scripts/verify-sleep-winddown.mjs`（`npm run verify:sleep-winddown`，**78 项**）；改 `lib/{config,schedule-relay,scheduler,ui-service}.js`、`client/src/{types.ts,ui/primitives.tsx,ui/settings.tsx,mock/dataset.ts,mock/service.ts}`、`package.json` / `package-lock.json`（0.7.0）、`cordis.patch.yml`、`README.md`、本文件。`verify-sleep-winddown` **78 / 0**、`verify-sleep-sync` 32 / 0、`verify-relay` 47 / 0、`verify-returning` 417 / 0、`verify-tool-table` 20 / 0、`verify-tool-shelf` 37 / 0；其余回归全过；`node --check` 76 个文件；构建 `lib/client.js` **811,758 B** / UI 原型 **1,481,394 B** / 醒来页 **26,441 B**。
- **真机**：0.7.0 于 08:04:00 重载（`plugin-loaded`）；真实 23:25 提前提醒待当晚验证（临时根覆盖，见测试记录）。同时 **0.6.0 的睡前留一句已在真机成立**：12-26 08:00 第一次醒来的醒来页第一行实际出现 `你睡前留了一句：「……」`；`运行/self-note.json` 已收起、`returning.json` `lastDay=2026-12-26`、真实 `returning-injected` 于 00:00:14.928Z 记下。详见 [发版前测试记录-0.7.0.md](./发版前测试记录-0.7.0.md)。

## 0.6.0（2026-12-25）睡前留一句：今天的你，给下一次醒来的自己留句话

- **新增**：`leave_self_note` 工具（仅当前主桌，加入 core：core 9 → 10；基础工具 47 → 48，总计 **49**）。可给下一次第一次醒来的自己留一句睡前话（≤200 字，可写可不写）；工具参数 `content` 留一句、`clear: true` 收回还没看的那句。不写就没有醒来页第一行，不显示空位、不提醒、不计数。
- **醒来页第一行**：真正投给主会话的醒来页在 `<system-reminder>` 后第一行放 `你睡前留了一句：「……」`，然后才是日期行；只出现一次，看后收起。`buildReturningPage` 新增可选 `selfNote`；**管理员 `returningPreview` 不传**，所以预览完全不显示（不占位、不消耗），响应里没有留话字段。换行 / 连续空白收成一行；不带时间戳 / 计数。
- **目标日**：今天已投过醒来页（`运行/returning.json` 的 `lastDay` 是今天）→ 明天；今天还没投过（如 00:30 未睡）→ 今天（下一次醒来）；投递按 `targetDay <= 当天` 取，中间某天没投成也会在下一次第一次醒来出现。再写会替换还没看的那句；已看过的不留副本。
- **默认对管理员隐藏**：正文只存 `运行/self-note.json`（一条 pending）；不进档案楼 / 索引 / recall / 人格，不生成通知。记事簿新增 `self-note-left`（`targetDay / chars / replaced`）与 `self-note-cleared`（`cleared`），**不记正文**；`returning-injected` 也不记正文。写守卫拦手改 `运行/self-note.json`（`main-desk-denied` / `self-note-state-write`）；只读不拦。**不是加密**：正文会进入主会话醒来页上下文与 DSH 会话日志，磁盘明文；本版没有管理员查看入口。
- **投递异常**：领取留话后若醒来页构造 / 投递异常，`restoreSelfNote` 放回；期间新写的不覆盖；下一步重试还能看到。
- **文件 / 验证**：新增 `lib/self-note.js`、`scripts/verify-self-note.mjs`（41 项）；改 `lib/{paths,returning,hooks,tools,tool-shelf,ui-service}.js`、`client/src/{ui/primitives.tsx,mock/service.ts}`（重建 `lib/client.js`）、`scripts/{verify-tool-table,verify-tool-shelf,verify-relay,verify-returning}.mjs`、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、本文件。`verify-self-note` **41 / 0**、`verify-tool-table` **20 / 0**、`verify-tool-shelf` **37 / 0**、`verify-returning` 417 / 0、`verify-relay` 47 / 0、keyring / sleep / 其余回归与压测全过；`node --check` 73 个文件；构建 `lib/client.js` **811,273 B** / UI 原型 **1,480,897 B** / 醒来页 **26,441 B**。真机 15:07:33 重载 0.6.0，15:07:43 实际为 2026-12-26 留了一句（37 字；不公开正文），audit 无正文；尚未真实经历 12-26 醒来页第一行。详见 [发版前测试记录-0.6.0.md](./发版前测试记录-0.6.0.md)。

## 0.5.1（2026-12-25）修档案楼在单数月 / 单数日（1–9）读不到文件

- **问题**：档案楼文件名按补零口径（`2026年11月01日—表.md`、`2026年11月01日-01.md`、`2026年11月01日.md`，服务端 `lib/util.js` 的 `cnDate` 直接取字符串里的月 / 日两位）；客户端 `client/src/ui/archive.tsx` 的 `cnDate` 之前用 `Number()` 把月日转成数字，前导零被吃掉，拼出 `2026年11月1日—表.md`。结果 **11 月 1–9 日**（以及任何 1–9 月 / 1–9 日）的档案文件都在、界面却「读不到」；10–12 月与两位数的日子没问题。
- **修复**：客户端 `cnDate` 保留 `date.slice(5, 7)` / `date.slice(8, 10)` 两位（与 `lib/util.js` 同口径）；`client/src/mock/service.ts` 里同类的日期路径也改为补零。界面显示的日期随之与文件名一致（如「2026年11月01日」）。影响范围覆盖一层表 / 里 / 旧导入、二层记忆段、三层共同日记、四层私人日记。
- **验证**：从 `archive.tsx` 提取真实 `cnDate` 与 `lib/util.js` 的 `cnDate` 及 `paths.originalTable / segment` 对 `2026-11-01`、`2026-11-09`、`2026-01-05`、`2026-09-09` 等逐一比对全部一致；mock 预览 + Edge headless 走查（内存里把示例日改成 11-01、默认月 2026-11，不改磁盘）**7 / 0**：一层表读到对话、二层记忆段读到 `20261215-01`、无 console.error；全量回归与压测全过（`verify-keyring-cue` 50 / 0、`stress-keyring-cue` 19 / 19、`verify-sleep-sync` 32 / 0、`verify-returning` 417 / 0 等）；`node --check` 71 个文件；三项构建 `lib/client.js` **811,045 B** / UI 原型 **1,480,665 B** / 醒来页 **26,441 B**；真机 12:36:06 重载 0.5.1（`plugin-loaded`）。真实数据根只有 12 月，没有 11 月文件可在真机点；11-01 场景由源码 / 路径对比与 mock UI 走查覆盖。详见 [发版前测试记录-0.5.1.md](./发版前测试记录-0.5.1.md)。
- **接口 / 文件**：纯客户端 + mock 路径；工具仍 48、远端仍 75 / 写 45；无数据迁移、无新审计。改 `client/src/ui/archive.tsx`、`client/src/mock/service.ts`（重建 `lib/client.js` 与两项预览）、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；0.5.1 文档随包，0.5.0 文档归档。

## 0.5.0（2026-12-25）钥匙扣线索（Keyring Cue）：命中温 / 冷档词时，递一句线索

> 在 0.4.2 之上加入钥匙扣线索（设计定稿 2026-12-25）；**0.4.2 的作息表睡觉自动补接力完整保留**。实施方交付的「0.4.2 钥匙扣线索」包以 0.4.1 为底，会回退 0.4.2 的睡觉自动补接力、同名撞版本，且中文文档 / 预览文件名乱码；0.5.0 只把它的线索功能合入当前 0.4.2 工作副本，不采用那个版本号与损坏的包结构。

- **新增**：`lib/keyring-cue.js`。真人消息里出现钥匙扣上的温 / 冷档关键词时，在 `agent/pre-step` 给那条**新增真人消息**后面挂一句线索：`（钥匙扣线索：这句话提到了钥匙扣上的“海边”，要不要翻由你。）`。只递指针不附正文、不带计数 / 时间戳、不改原话、历史回合不动；不自动召回、不唤醒、不催回复。系统注入 / 小纸条 / 合成消息（`source.kind !== 'user'`）不参与匹配。
- **命中与排除**：仅 `warm` / `cold` 档触发，热 / 沉档静默；关键词必须挂在至少一段 `档案楼/二层` 的可翻记忆段上（索引为空时只读扫二层、不写索引）。标「不想提起」的记忆段所挂关键词整词不触发；只存在于 `阁楼/` 的关键词不触发，与 `recall` 默认口径一致。多条消息逐条各挂一句；单条命中多个词只递一句（出现位置靠前优先 → 温档优先 → 词更长优先 → 登记顺序）。纯字符串匹配，确定性、可对账。
- **算一次，冻住**：`运行/keyring-cue.json` 记录当日计数 / 已递词 / 已投递过的 `messageId`，加文内固定标记 `（钥匙扣线索：` 双重幂等；重放 / 重载 / 重试都跳过，已标注消息原样通过不重算。领取 `claimKeyringCues` 在 `agent/pre-step` 同步段持写锁原子完成「读状态 → 规划 → 写状态」，并发 pre-step 串行，守住每日上限与同词每天一次；下游抛错 / 返回非 enter 时 `releaseKeyringCueClaims` 归还 messageId、当日计数与已递词（同词还有别的投递记录则保留）；成功进入步骤后才写 `keyring-cue-injected` 审计。
- **节流与性能**：同词每天最多一次；每日最多 `config.keyringCue.dailyLimit` 条（默认 3，建议 3–5，范围 1–10）；跨配置时区自然日重置；已投递消息记录保留 30 天。资格词按索引 / 钥匙扣 / 不想提起三份文件的 mtime+size 缓存（最多 32 个根），文件没变不重复解析索引；额度用完或消息已标过时跳过资格计算。
- **审计 / 开关 / 守卫**：新审计 kind `keyring-cue-injected`（`messageId / keyword / tier / text / day / sessionId`，归行为记录）；`config.features.keyringCue` 默认 `true`，设为 `false` 完全静默（供开一周 / 关一周自身对照）；直接写 `运行/keyring-cue.json` 被主桌写守卫拦下（`main-desk-denied` / `keyring-cue-state-write`）。开关是配置项，需改 profile 配置并重载，没有单独界面按钮；线索本身不内置「cue 后主动 recall」统计报表，只有审计事件可供分析。
- **文件 / 验证**：新增 `lib/keyring-cue.js`、`scripts/verify-keyring-cue.mjs`、`scripts/stress-keyring-cue.mjs`；改 `lib/{config,hooks,paths,ui-service}.js`、`client/src/{ui/primitives.tsx,mock/dataset.ts,mock/service.ts}`（重建 `lib/client.js`）、`cordis.patch.yml`、`package.json` / `package-lock.json`、`README.md`、本文件。工具仍 48，远端方法仍 75 / 写 45；`verify-keyring-cue` **50 / 0**（含并发 5 项），`stress-keyring-cue` **19 / 19**，`verify-sleep-sync` **32 / 0**、`verify-returning` **417 / 0**、`verify-relay` **47 / 0** 等全量回归全过；`node --check` 71 个文件通过；`build-client` 等三项构建通过（`lib/client.js` **811,156 B** / UI 原型 **1,480,774 B** / 醒来页 **26,441 B**）。真机重载 0.5.0（`plugin-loaded` 12:06:06）与真实索引副本核对见 [发版前测试记录-0.5.0.md](./发版前测试记录-0.5.0.md)。

## 0.4.2（2026-12-24）作息表睡觉自动补接力：到点不再靠记得接那一棒

- **为什么**：休息段只看醒睡接力（`restNow`：最近一个已到点的接力节点是 `sleep`）。作息表的睡觉时间原来只作参考；到了 23:30，若今晚的 `sleep` 没在接力里，宿主会显示「不在休息段」。现在作息表睡觉会自动补 / 对齐这一棒。
- **设 / 改睡觉时自动补 / 对齐**：`add_schedule`（`slot=sleep`）、`update_schedule`（睡觉条）、`plan_today`（传了 `sleep`，含 `same`）会按当前生效的睡觉时间补上或对齐下一棒睡下；工具返回多一个 `relaySync`（`added` / `updated` / `unchanged` / `skipped` + `reason` + `event`）。接力空着时，设睡觉会从这一棒睡下开始（`relayActive` 变 true）。下一棒是还没到点的 `wake` → 先不补（`next-wake-pending`）；已经在休息段 → 不追加（`resting`）；手动另定的睡下（如 14:00 小睡）→ 不覆盖（`future-sleep-other`）；只有「跟原来作息表一致、还没到点」的那棒会随改时间原地对齐。
- **每天醒来后自动补**：接力启用后，调度器巡检（约 30 秒；与到点提醒同一条路径）发现「最近到点的是 wake、下一棒 sleep 还缺着」时，按当天生效的作息表睡觉时间自动补一棒（`via: 'scheduler'`）。所以醒来后不需要每天手动定「今晚睡下」。过了睡觉时间才补的，按当天那一棒补上并立刻进入休息段；睡下到点提醒照常发，「错过睡觉提醒不补发」不变。
- **边界**：自动只补睡下，不替你定醒来——睡下后 / 日终仍要主桌用 `set_next_wake_sleep` 接下一次醒来（没接醒来前一直算休息段）。接力还没开始的家，巡检不会拿旧底表擅自启动接力；设一次作息表睡觉（或 `set_next_wake_sleep`）才启用。旧表的醒来仍是参考；旧表睡觉不再当独立提醒。`restNow` / 休息段输入框 / 提醒文案均未改。
- **接口 / 文件**：工具仍 48、远端仍 75 / 写 45；无新工具 / 远端方法 / 数据文件 / 迁移；新审计 kind `schedule-relay-synced`（via `schedule-add` / `schedule-update` / `schedule-plan` / `scheduler`；记事簿标签「醒睡接力：按作息表补了睡下」）。新增 `scripts/verify-sleep-sync.mjs`（`npm run verify:sleep-sync`，32 项）；改 `lib/{schedule-relay,tools,scheduler}.js`、`client/src/{ui/primitives.tsx,ui/persona.tsx,mock/service.ts}`、`scripts/verify-returning.mjs`（416 → 417，并适配「设睡觉后接力自动启用」的醒来页断言）、`package.json` / `package-lock.json`（0.4.2）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；0.4.2 文档随包，0.4.1 文档归档。
- **验证**：`verify-sleep-sync` **32 / 0**、`verify-returning` **417 / 0**、`verify-relay` **47 / 0**、`verify-tool-table` **19 / 0**、`verify-tool-shelf` **37 / 0**、`verify-archive` **9 / 0**、`verify-attic` **65 / 0**、`verify-checkout-0.3` **117 / 0**、`verify-desk-digest` **15 / 0**、`verify-go-to-desk` **30 / 0**、`verify-persona-history` **84 / 0**、`verify-rest-dock` **51 / 0**、`verify-rofm-check` **20 / 0** 全部通过；`node --check` 68 个文件；三项构建 `lib/client.js` **810,969 B** / UI 原型 **1,480,581 B** / 醒来页 **26,441 B**。真机与未验证项见随包的 [发版前测试记录-0.4.2.md](./发版前测试记录-0.4.2.md)。

## 0.4.1（2026-12-24）日终一句留话与明日几点起；rofm 真正的自检

- **日终提醒多一句**：`rofm` 日终归档成功（未被跳过）后的 `day-end-wake-question` 小纸条带上「**今天有想留下的话吗？有就写两句，没有就早点睡。另外明天打算几点起？**」。醒睡接力启用时：「今天到这儿了，早点休息。」+ 这句；旧表有醒来条时：「今天到这儿了。」+ 这句 + 原有 `set_tomorrow_wake` 提示；无醒来地基时同接力版。summary 统一为「今天到这儿了」。仍只递一次、不追问、不统计写没写；归档跳过（已有 rofm 在跑 / 封存）不递；周回顾提醒不变。
- **rofm 自检（真正的读回对账）**：新增 `lib/rofm-check.js` 的 `selfCheckRofm`。只读核对：`state` 与最近报告（lastRunId 报告在、state 日期在档案楼或阁楼、原文表 / 里成对）；`索引.json` ↔ 二层记忆段（id / date / seq / keywords / summary）与一层原文（imported / inner / keywords）；`索引.md` 与 `索引.json` 逐字一致；候选 ↔ 索引关键词（不同步只提醒）；历史报告引用的原文 / 备份（备份被裁剪只提醒）；阁楼册子 ↔ 阁楼文件（未入册只提醒）。返回 `{ ok, checkedAt, errorCount, warningCount, checks[], issues[], stats }`；`ok` 只看 error。不判断文字好坏、不自动修复。
- **自动 + 手动**：每次真实归档结束（写表 / 里、索引、候选、state 之后）自动跑自检，写进 `report.selfCheck`；error 同时追加进 `report.errors`（`stage: 'self-check'`），界面 toast / 历史报告 / 打包门可见。`运行 → rofm` 新增「归档自检」面板与「运行自检」按钮，历史报告新增「自检」列（旧报告 `—`）；远端新增只读 `rofmSelfCheck({ pending? })`。手动自检默认用 `dryRun + noReport + pendingProbe` 查 `state.lastRunAt` 之后有没有新对话：不新写报告、不改 state / 索引，只短暂拿 `.rofm.lock`；有只算提醒（`pending` 给出事件 / 会话 / 日期），有 rofm 在跑则跳过并提醒。`rofm.run` 新增内部选项 `noReport` / `pendingProbe`（只给自检探针用；普通运行 / 预览 / 定时不变）。
- **自检第一次在真实数据上抓到的真问题**：0.4.0 的 `write_memory_segment` 与界面写记忆段用 `sliceChars` 作 summary（少了 `…`），且 `upsertSegment` 不刷新同一天原文索引项的 keywords；补写 2026-12-21 记忆段后 `索引.json` 与文件解析不一致。已让两处使用导出的 `summaryOf`，并让 `upsertSegment` 同步更新原文关键词；用修复后的 `rebuildIndex` 重建真实派生索引与候选（原始记忆段 / 原文 / 人格未动）。
- **接口 / 文件**：远端 **74 → 75 方法 / 写 45（不变）**；工具仍 48；无新审计 kind、无迁移。新增 `lib/rofm-check.js`、`scripts/verify-rofm-check.mjs`（`npm run verify:rofm-check`）；改 `lib/{archive,scheduler,store,tools,ui-service,ui-remote,ui-bridge,remote-contract}.js`、`client/src/{types.ts,service.ts,remote-service.ts,mock/service.ts,ui/rofm.tsx}`。发布 zip 外层 `dsh-ru-wo-su-shu/`；0.4.1 文档随包，0.4.0 / 0.3.1 旧文档归档。
- **验证**：`verify-rofm-check` **20 / 0**、`verify-returning` **416 / 0**、`verify-attic` **65 / 0**、`verify-rest-dock` 51 / 0、`verify-checkout-0.3` 117 / 0、`verify-persona-history` 84 / 0、`verify-archive` 9 / 0、`verify-desk-digest` 15 / 0，其余回归全过；`node --check` 67 个文件；三项构建（`lib/client.js` 810,640 B / UI 原型 1,480,250 B / 醒来页 26,441 B）；Edge mock 走查 rofm 自检 5 / 0、阁楼 8 / 0；真实 DSH 宿主热载并点了只读「运行自检」：静态 9 项全过，待归档探针报 3,325 条事件（1 个会话，2026-12-24），`通过，有 1 条提醒`，报告 16 → 16、state 不变。未跑完整 75 方法 Typert Remote e2e；未实等真实 23:55 日终。

## 0.4.0（2026-12-24）运行 → 阁楼：太久没用的记忆段与旧原文收起，册子记着每次搬了什么，可整笔搬回

- **新模块**：侧栏「运行」分组新增「阁楼」（`client/src/ui/attic.tsx`）。顶层新目录 `阁楼/` 与 `档案楼/` 平级：`阁楼/记忆段/` 放从 `档案楼/二层/` 搬来的记忆段，`阁楼/原文/YYYY年—MM月/` 放从 `档案楼/一层/` 搬来的旧表层 / 里层原文（表、里成对；`—导入.md` 不搬）。
- **多久算旧 / 什么能搬**：记忆段按「超过 N 天没用」——最近一次被 `recall` 真正翻到的时间（`阁楼/使用.json`，只在 `countHits !== false` 时记；界面预览检索不计）与文件 mtime 取较晚者；没被用过的看写入时间。**并且只有关键词至少一个、且全部在钥匙扣里是「冷 / 沉」档的记忆段才参与迁移**；含热 / 温档、未收录或没有关键词的不搬。标了「不想提起」的记忆段不搬。一层原文按日期：早于 N 天前的当天表 + 里一起搬（原文没有关键词，只按日期判断；冷 / 沉限制只约束记忆段）。**默认保留期：记忆段 6 个月（按 30 天 / 月 = 180 天）、原文 3 个月（90 天）**，即 `config.attic.memoryDays = 180` / `originalDays = 90`（可在配置里改，界面可临时调整后预览再整理）。
- **册子**：`阁楼/册子.md`（人读）与 `阁楼/册子.json`（界面用）。每次真正搬入追加一条：什么时候（`at` / `timeZone`）、把多久之前的多少东西（`memoryDays` / `originalDays` / `originalCutoff` 与 `counts`：记忆段几段、原文几天、表几份、里几份、共几个文件 / 字节；`items` 列出来源与落点）。没有东西可搬时不写空条目。首次加载会建空册子。
- **从阁楼搬回**：册子里每条记录有「搬回」按钮；按这一笔整笔退回（不拆开一天的原文）。先整笔预检：文件都还在阁楼、档案楼原处没有同名文件才会按原路放回；有一项不满足就整笔不动并列出原因。成功后删掉这条册子记录、重建索引，内容重新进入档案楼与 `recall`。中途失败会把已搬回的文件放回阁楼、恢复册子两份文件并重建索引，错误信息与 `err.atticRecovery` 报告结果；封存期间不能搬回。新审计 kind `attic-restored`（行为记录）。
- **边界**：搬走后重建索引，阁楼里的东西不再进 `recall` 与档案楼视图；仍可在「运行 → 阁楼」翻开看（`atticRead` 只允许 `阁楼/` 之下）。rofm 重跑旧日期或界面再导入一层时，那天的原文已在阁楼就写回阁楼里那一份，不再复制到档案楼；同日期补记记忆段的编号也会避开阁楼里已搬走的编号。整屋打包 / 退房行李包都把整个 `阁楼/`（连同册子与册子 json）一起带走（`PERSON_PREFIXES` / `MOVE_ALLOWED_PREFIXES` 含 `阁楼/`，`counts.attic` 合计件数；覆盖入住会清掉旧阁楼再写入新的，安全备份也含阁楼）。总览存储占用多一个「阁楼」桶。
- **默认值、失败回滚与确认前核对**：`sweepAttic` / `ui-service.atticSweep` 省略阈值时走 `config.attic.memoryDays` / `originalDays`（与 `atticView` 的 `defaults` 一致），不再回落到硬编码 180 / 90。整理中途失败会自动把已搬走的文件按原路放回、恢复册子两份文件并重建索引，错误信息与 `err.atticRecovery` 会报告已搬回数量与未能恢复的路径（界面直接提示）；原文按日期成组，同一天在阁楼已有同名文件时整天跳过，不把表或里单独搬走。界面上改完门槛后直接点「整理入阁」会先按当前输入重新取预览再确认，确认框的候选数与实际搬入用同一份门槛；按钮不再因旧的空候选而卡灰。自检覆盖 config 默认值（记忆段与原文两条路径、显式传参优先）、两次整理注入失败与搬回预检 / 单条恢复 / 注入失败回滚，回滚后档案楼 / 阁楼文件清单、册子 md+json、索引与失败前逐项一致。
- **接口 / 文件**：远端方法 **70 → 74 / 写 43 → 45**：`attic({ memoryDays?, originalDays? })`（只读视图 + 候选）、`atticSweep({ memoryDays?, originalDays? })`（写；封存期间被拦）、`atticRestore({ entryId })`（写；按册子一条记录整笔搬回，封存期间被拦）、`atticRead({ rel, maxChars? })`（读阁楼内文件）。新审计 kind `attic-swept` / `attic-restored`（归入行为记录）。新增 `lib/attic.js`、`client/src/ui/attic.tsx`、`scripts/verify-attic.mjs`（`npm run verify:attic`）、`公开发行说明-0.4.0.md`、`发版前测试记录-0.4.0.md`；改 `lib/{index,paths,store,recall,archive,config,housekeeping,house-package,ui-service,ui-remote,ui-bridge,remote-contract}.js`、`client/src/{App.tsx,types.ts,service.ts,remote-service.ts,mock/service.ts,ui/primitives.tsx,ui/moving.tsx}`。工具数不变（仍 48）。公开 zip 顶层为 `dsh-ru-wo-su-shu/` 目录；0.4.0 的发行说明 / 测试记录随包，0.3.1 的旧文档归档、不再随包。
- **验证**：`verify-attic` **65 / 0**；`verify-returning`、`verify-checkout-0.3`（117 / 0）、`verify-persona-history`（84 / 0）、`verify-tool-shelf`、`verify-tool-table`、`verify-archive`、`verify-rest-dock`（51 / 0）、`verify-relay`、`verify-desk-digest`、`verify-go-to-desk` 全过；`node scripts/build-client.mjs` 与两份预览构建通过；无头浏览器（Edge + mock 预览）走查 **8 / 0**：改门槛后直接整理 → 确认框用当前门槛 → 入阁 → 册子一条 → 搬回 → 阁楼 / 册子清空、候选恢复；真实 DSH 宿主热载并从「运行 → 阁楼」打开验证（真实数据未 sweep；未跑完整 74 方法 Typert Remote e2e）。

## 0.3.1（2026-12-23）休息段输入框：输入框上方任务条、临时醒着、回完自动回睡

> 0.3.0 之上的增量：在 DSH 0.3 的 composer 上做一条休息段交互——默认静音，可「现在叫醒它」临时说几句（回完约 20 秒自动回睡），或「留句话到醒来」。不改接力、不改作息；0.3.0 的退房、人格历史、工具单原样保留。

- **休息段不锁门**：主桌在醒睡接力的休息段时，`ctx.conversation.blocks.set(sessionId, { reason })` 让输入框 inert（placeholder 说「它在休息（窗口）…」）；`conversation.input.dock`（**输入框上方**、和 Todo / Goal / 队列条同列的全宽任务条区）里的休息段任务条提供「现在叫醒它」/「留句话到醒来」。它原先挂在 `composer.dock`（输入框下方），按管理员反馈挪到上方；宽度对齐 GoalBar / Todo / 队列条，高度随留言表单 / 留言列表展开。现在叫醒是**临时醒着**：只解除这一段（sessionStorage 记本次先叫醒；不改作息、不改接力、不影响下一段），任务条标题从「它在休息」变成「临时醒着」（绿色圆点，仍显示休息段窗口），发消息才会送到；**回完消息约 20 秒后自动回到休息**（`running` 回话中 / 输入框里有草稿 / 正在写留话时不倒数；点下去没发消息也约 20 秒自动收回），不需要管理员决定继续睡；到计划 `wake` 自动收起，不需要另写「醒着」状态。管理员照常发消息，`agent/pre-step` 在真人消息前加一句休息段标注——不用马上回，不责怪。留话只写 `运行/休息时留言.json`，不走 notify / session.prompt；单条 ≤500 字、待领取 ≤10 条，没带到醒来页前可撤回。
- **醒来页 / 小纸条**：`buildReturningPage` 加一行「休息时有 N 条管理员留的话（HH:MM 留的）…想看自己翻，不急着回」；只说条数与时间，不摘正文、不替它读。不是当天第一次醒来 / 休息段里被直接叫醒时，pre-step 另合成 `〔如我所书·休息时留言〕` 小纸条（同样只提条数与时间）；`via=returning / post-wake` 记审计。原话在文件里保留 7 天；`preview` 标记预览里留的话（普通步骤不提前补送，只在下一次醒来页出现）。
- **原型预览**：`运行 → 醒来页` 新增「休息段输入框（原型预览）」卡片；只在本标签页把主桌输入框临时当作在休息段（不改作息 / 真实休息状态）。可看 dock、现在叫醒、看回完自动回去睡、留话、撤回；关闭预览 / 休息结束清掉本次先叫醒记录，恢复默认静音。真正的休息段不需要预览。
- **接口 / 文件**：远端 **67 → 70 方法 / 写 41 → 43**：`restState`（只读）、`leaveRestLetter({text, preview?})`、`deleteRestLetter({id})`。新 `运行/休息时留言.json`（按需）；新增 `lib/rest-letters.js`、`client/src/rest-preview.ts`、`client/src/ui/rest-dock.tsx`、`scripts/verify-rest-dock.mjs`、`package.json`（`verify:rest-dock`）；改 `lib/{hooks,paths,remote-contract,returning,ui-bridge,ui-remote,ui-service}.js`、`client/src/{client.tsx,remote-service.ts,service.ts,styles.css,types.ts,mock/service.ts,ui/primitives.tsx,ui/returning.tsx}`。新审计 kind：`rest-letter-left` / `rest-letter-retracted` / `rest-letters-injected`。工具数不变（仍 48）。详见 `README.md` 的 0.3.1 一节（0.3.1 旧发行说明 / 测试记录已归档、不随本包）。
- **验证与真机**：`verify-rest-dock` **51 / 0**；`verify-returning`、`verify-checkout-0.3`、`verify-persona-history`、`verify-tool-shelf`、`verify-tool-table`、`verify-relay` 全过；Typert Remote e2e **70 方法**；真实组件的 Edge 走查 **18 / 0**（回话中不睡 / 回完自动睡 / 有草稿不睡）、fake ctx 接线检查 **9 / 0**。真机（页面 reload 后）：侧栏与 dock 注册 → 醒来页开预览 → 输入框被 block → 留话 → 现在叫醒 → 任务条变「临时醒着」；真实 `running=true` 时等 23 秒仍保持临时醒着（回话中自动睡倒计时暂停）。回完自动回休息 / 有草稿不睡由 18 项走查覆盖（真机会在本轮结束后自动发生），关闭预览恢复输入此前已验。**未等到真实 23:30 休息段再验**；热载后旧页面若拿着过期 boot graph 会 404，需刷新页面。真机测试留的 1 条预览留言已从 `运行/休息时留言.json` 清掉；审计两条（`rest-letter-left` / `rest-letters-injected`）与对话里的那条注入记录保留。

## 0.3.0（2026-12-22）退房分清人 / 屋 / 档案，人格有历史，工具单自己摆

- **退房边界**：退房行李包只带「人」——`人格/`（含新 `人格/历史/`）、`档案楼/`、`钥匙扣/`、`索引/`、三间私人空间（含住处名）与个人运行设置（`运行/terms.json`、`daily-at.json`、`weekly-review.json`、`spaces.json`）。`公共区域/`、`0级宪法/`（含草案 / 状态 / 历史）与其余运行态留旧屋；整屋包才带屋。`审计/`、`备份/` 逐项选择 `leave`（默认）/ `take` / `destroy`；`take` 真进包，`destroy` 在管理员确认交付后删旧屋那份。0.2.3 旧 checkout / move 包仍可读、可入住；旧 checkout 覆盖沿用旧清理行为并先按旧边界安全备份；新 checkout 不携带、也不清目标已有的公共区域 / 0 级宪法。`request_checkout` / `agree_checkout` 与界面都支持逐项选择，审批方同意时可覆盖。
- **备份**：份数 = rofm 完成的 run 目录，按次数不按天；`config.backupKeepRuns` 默认 **20 → 15**（0 = 不限制），平时不自动删（`archive.js` 去掉每次 rofm 末尾的 prune）；管理员界面超过时标红显示份数 / 超出 / 占用，只提示不催主会话。退房 / 整屋打包都只带最新 15 份；打包并重新读包校验通过后才把旧备份裁到最新 N 份，失败不删。备份统一打成单个 `备份/原始日志备份-<stamp>.tar.gz`（单次分块 gzip，外层 zip 用 store 不二次压缩），内含逐文件 bytes / sha256 清单、`还原说明.md` 与 `restore-backups.mjs`；入住时（内存小包或 `checkinHousePackageFromFile` 大包）校验归档并还原到 `备份/<runId>/`。新 `scripts/checkin-package.mjs` 支持从磁盘入住含大备份的包（`--root` 必填，`--replace` / `--keep-archive` 可选）；界面 base64 路线仍约 9 MB 上限并明确拒绝更大包。
- **先打包、校验、确认拿到，再封存与销钥匙**：状态 `pending → approved → packaged → delivered`；`packaged` 前重新读包校验（清单 / 路径 / 大小 / sha256 / 条目数 / 归档摘要），失败不标完成、不裁备份。管理员在搬家页点「我已收到，确认交付并永久封存旧屋」（`ui-service.confirmCheckoutDelivered`；幂等、仅管理员）后：`seal.json` 记 `sealed / retired / irreversible / checkoutId`，`unsealHome` 拒绝并说明不可逆；`uiBridge.retire()` 关闭回环桥、作废令牌、删 `ui-bridge.json`；停调度器与待投通知；`destroy` 项到这时才删（`destroy 审计/` 删整份审计，含交付记录；状态仍在 `checkout.json` / `seal.json`）。整屋导出不封存旧屋、不销钥匙。桥退休后内嵌 Remote 只读通道仍可看 / 下载。
- **人格历史**：每次真正改写前三份人格文件前，把完整旧正文（去掉 `## 我改过`，不含越来越长的日志）快照到 `人格/历史/<kind>/<UTC时间戳>-<action>.md`；动作 `append / replace / observe / consolidate / checkin / import / revert`；没变化不留；`人对你的印象卡` 不建快照；时间戳对该 kind 单调，连写不撞名。`read_persona` 新增 `history:boolean`（列旧版元数据，不传 kind 列三份）与 `version:string`（配合 kind 读某一版正文，只接受该 kind 历史目录里的快照名）；`history` 只列元数据、`version` 读取会记 `persona-ai-access` 审计；历史沿用 人格/ 隐私、随包走。
- **印象卡护栏与轻提醒**：`write_persona` 对 `kind=impression` 不再允许 `append` / `replace`（persona.js 层与工具层都拒），只留 `observe` / `consolidate`；旧观察散着保留、不强制引用。不做硬闸：三份人格按本地日期合计 `replace / consolidate / 导入 / 撤销导入` 的快照数跨过第 4 次时，**只在触发那一笔**的返回值带 `reminder`，并把当天提醒行记进当前那份的「我改过」；每天最多一次、跨三份检测，第 5、6… 次不再提醒，`append / observe / checkin` 不计。
- **工具单 `tool_shelf`**：工具 47 → **48**。开局手边 `core` 9 个 + 工具单本身；其余按场景成 8 组挂在架上（作息编排、看看家里、房间与空间、钥匙扣与记忆边界、桌与出行、维护、契约与离开、应答与同意）。`action=show` 看单；`take` / `put` + `groups`（组名或 id，`core` 也可拿 / 收，工具单不收起）整组拿放；本会话有效、同一 sessionId 跨压缩 / 插件重载保留，新会话重新开局；无管理员档位或锁定。用 `agent.ctx.tools.restrict({ deny })` 按 Agent 收窄工具集，旧宿主无 restrict 时退回全量并告警；权限按现有主桌门 / 顶层桌门过滤，侧桌看不到整组主桌专用的组或不可用工具。待答应的同意 / 待签草案（退房、整屋导出、换桌、不想提起、改档、打开、作息、删房、宪法草案 / 直改）由状态现读，**自动浮到手边**，处理完自动回去，不占「拿过的组」，也不写进人格 / 档案。notify 递出前先同步（赶在叫醒主桌的第一步之前）；`notifier.notify` 在 dispose 时还原。
- **接口 / 数据**：远端 66 → **67 方法 / 写 40 → 41**（新增 `confirmCheckoutDelivered`；`moving()` 多 `backups` / `archiveUsage`；`inspectPackage` 多 `legacyCheckout / checkoutPolicy / selection / includesAudit / includesBackups / archive`）。新增 `人格/历史/`、`运行/tool-shelf.json`；退房状态多 `selection / deliveredAt / deliveredBy / package` 新字段；`seal.json` 升 v2（旧文件照读）；新包 manifest 多 `checkoutPolicy:2`、`selection`、`includesAudit / includesBackups`、`backups` 摘要；新备份归档；`lib/backups.js`、`lib/tool-shelf.js`、`scripts/checkin-package.mjs`、`scripts/verify-checkout-0.3.mjs`、`scripts/verify-persona-history.mjs`、`scripts/verify-tool-shelf.mjs` 新增。旧数据不迁移。
- **改动 / 验证**：改 `lib/{archive,backups,checkout,config,diary-guard,house-package,index,move-export,persona,remote-contract,seal,tool-shelf,tools,ui-bridge,ui-remote,ui-service,zip}.js`、`client/src/{service,remote-service,types,styles.css,mock/service,ui/moving,ui/primitives}`、`package.json` / `package-lock.json`（0.3.0）、`cordis.patch.yml`、`README.md`、本文件；三件构建重出；0.2.3 文档归档。`verify-checkout-0.3` **117 / 0**、`verify-persona-history` **84 / 0**、`verify-tool-shelf` **37 / 0**、`verify-returning` **415 / 0**、`verify-tool-table` **19 / 0**、`verify-relay` **47 / 0**、`verify-archive` **9 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47 / 0**；Typert Remote **67 方法**；mock 界面 **7 + 6 + 20**；`node --check` **62** 个文件；构建 **730,291 / 1,420,194 / 26,441 B**。真机只读核对工具单与热载；未在真实家上点退房 / 永久封存 / 大包入住，详见 `发版前测试记录-0.3.0.md`。

## 0.2.3（2026-12-22）接力里的醒来也到点提醒

- **为什么**：0.2.0–0.2.2 接力只在睡去到点提醒；08:00 醒来不响，等主桌当天第一次实际进入步骤才投醒来页。12-22 08:00 因此没有消息，08:30 早餐提醒先到，醒来页才在 08:30 跟出，显示晚了 30 分钟。不是漏投，是当时把醒来只当醒来页锚点。到点提醒和闹钟不冲突——醒来也可以只是提醒。
- **现在**：接力里的 wake / sleep 到点都走 scheduler：先确保默认收件桌 / 主桌在线，再递 `作息提醒：08:00 — 醒来` / `23:30 — 睡觉`（仍是提醒，不是任务）。醒来页仍只在当天第一次实际醒来时投；到点提醒不替代它。每次醒来（含小睡）到点都会提醒；同一事件只提醒一次；错过不补（吃饭 / 自由条目仍补投）。
- **旧表不变**：未启用接力时，旧表的醒来条仍只是醒来页投递口、不按钟点提醒；旧表的睡觉 / 吃饭照旧；`set_tomorrow_wake` 逻辑没动。
- **改动 / 验证**：改 `lib/{schedule-relay.js,scheduler.js,relay-onboarding.js,schedule.js,returning.js}`、`client/src/ui/{returning.tsx,persona.tsx}`、`scripts/build-returning-preview.mjs`、`scripts/verify-relay.mjs`（42 → 47）、`package.json` / `package-lock.json`（0.2.3）、`cordis.patch.yml`、`README.md`、本文件；三件构建重出；0.2.2 文档归档。`verify:relay` **47 / 0**、`verify:archive` **9 / 0**、`verify:tool-table` **18 / 0**、`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47**；Remote **66**；mock 界面 **7 + 6 + 20**；`node --check` **56** 个文件；构建 **700,696 / 1,390,587 / 26,441 B**。真机已热载 0.2.3；热载时当天醒来时刻已过，不补响。

## 0.2.2（2026-12-22）〔上一版〕rofm 表层 / 里层：工具调用不再算「附件」

- **修的问题**：`countAttachments` 旧实现把所有非 text / reasoning 块都当附件，`tool-call` 也被算进去。只有思考 + 工具调用、没有对白正文的助手轮因此在「表层原文」变成只有 `〔附件 N 个〕` 的空行；12-21 表层 2,724 段里有 2,327 段是这种占位（2,195 段带「压缩前原文」），`〔附件 N 个〕` 共 2,328 行。原文没丢：思考 / 工具调用在里层，完整原始日志在 `备份/`。
- **修复**：`countAttachments` 只数真正附件（如 image）；`tool-call` / `tool-result` 不算。表层跳过无对白正文的助手轮；里层保留 `〔思考〕`、工具调用、工具结果，不再重复标「附件」；真实图片仍算附件。备份、原文内容、「压缩前原文」标记规则都不改。
- **真机重做**：`rofm_run({ date: "2026-12-21", backupRunId: "2026-12-21T23-55-00-015" })` → `2026-12-22T09-11-30-116`，errors 0。表层 2,724 → 397 段；只有附件占位 2,327 → 0；附件行 2,328 → 0；471,404 → 281,015 B；里层 2,817 段、9,971,997 B。截图里的 08:36:55 助手在表层消失，里层仍有思考与工具调用。新备份 / 备案已写，旧备份保留。
- **文件与验证**：新增 `scripts/verify-archive.mjs`（9 项）；改 `lib/archive.js`、`package.json` / `package-lock.json`（0.2.2，新增 `verify:archive`）、`cordis.patch.yml`、`README.md`、本文件；三件构建重出（封面 0.2.2）；0.2.1 文档归档。`verify:archive` **9 / 0**、`verify:relay` **42 / 0**、`verify:tool-table` **18 / 0**、`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47**；Remote **66**；mock 界面 **7 + 6 + 20**；`node --check` **56** 个文件；构建 **700,442 / 1,390,333 / 26,345 B**。真机 09:11:25.878 热载 0.2.2，详见测试记录。

## 0.2.1（2026-12-21）〔历史〕装好后提醒主桌开始醒睡接力

- **补上最后一步**：0.2.0 的机制在，但旧表不会自动变成接力，要主桌先定下第一棒；装好的人如果不说，主桌可能一直不知道可以开始。0.2.1 在插件加载约 1.2 秒后，若 `人格/醒睡接力.json` 还没有事件，给主桌递一条一次性的 `relay-onboarding` 提醒：醒睡接力还没开始；想开始可以用 `set_next_wake_sleep` 定第一棒；旧表照旧。只提醒，不自动写接力，也不动旧表。
- **去重 / 重试**：状态记在 `运行/relay-onboarding.json`；已启用跳过，已提醒过重载 / 重启不重发；投递失败释放占位，领取后崩溃超过 2 分钟视为过期可重试；排队算递出。主桌不在线时排队等它下次上线，不专门唤醒冷宿主。
- **怎么开始**：README 安装段与 0.2.1 发行说明都补了步骤——装好 0.2.1 重载，主桌收到提醒（或直接说「开始醒睡接力」）；从刚醒来起或从下一棒睡起定第一棒；之后一棒一棒定；`relay.active=true` 后旧表醒睡只作参考，吃饭 / 自由条目照旧。
- **实现 / 文件**：新增 `lib/relay-onboarding.js`；改 `lib/index.js`、`scripts/verify-relay.mjs`（30 → 42 项）、`client/src/ui/persona.tsx`（去掉旧版本号前缀）、`client/src/styles.css`、`package.json` / `package-lock.json`（0.2.1）、`cordis.patch.yml`、`README.md`、本文件；新增 0.2.1 发行说明与测试记录；0.2.0 文档归档。工具仍 47、远端仍 66 / 写 40；没有新工具、新远端方法或新界面控件。
- **验证**：`verify:relay` **42 / 0**；`verify:tool-table` **18 / 0**；`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47 项**；Typert Remote **66 方法**；mock 界面日历 **7** + 作息表 **6** + 公共区域 **20**；`node --check` 55 个文件全过；构建 `lib/client.js` **700,442 B**、`design/如我所书-UI原型.html` **1,390,333 B**、醒来页 **26,345 B**。真机 17:37:30.479 热载 0.2.1，因已有 23:30 睡一棒，按设计未发提醒。

## 0.2.0（2026-12-21）〔历史〕醒睡接力 + 只读作息日历

- **醒睡接力**：醒来 → 睡去 是一对；睡去 → 下一次醒来 是休息段；按时间交替，一天可以多对。一次只定下一个还没到的节点：醒来后定下一次睡，睡下后定下一次醒；新工具 `set_next_wake_sleep`（工具 46 → 47），新文件 `人格/醒睡接力.json`。当天第一次醒来投醒来页；后面的醒来只是交接、不重投。
- **5 小时**：看今天第一次醒来之前的那一段——前一天最后一次睡 → 今天第一次醒。满 5 小时才算有长休息；小睡可以短，零碎几段不累加。当天第一次醒不到 5 小时会被拒绝并说明；没有前一觉记录时先放行、`enough=null`（记录不足）。
- **旧表作参考**：旧 `作息表.json` 的底表 / 今日表原样保留，不迁移、不覆盖；旧表的醒来、睡觉只显示为参考，不再驱动实际醒来、睡觉提醒或醒来页；旧工具仍可改旧表（参考 / 三餐 / 自由条目）。吃饭仍在旧表，只提醒、不自动挪；睡段盖到饭点不拦，到点照常提醒。
- **只读作息日历**：管理员在「人格 → 作息表」上方看到「醒睡日历」（最近 31 天的月历：醒睡链、睡眠段、第一次醒、长休够不够、吃饭 / 自由条目、旧表参考）；智能体用 `list_schedule` 的 `month`（YYYY-MM）翻同一份，`relay` 字段给出今天的事件、firstWake 与 rest。只读回看过去和今天，不在日历上排未来。
- **实现 / 文件**：新增 `lib/schedule-relay.js`、`scripts/verify-relay.mjs`、`client/src/ui/schedule-calendar.tsx`；改 `lib/{tools.js,returning.js,scheduler.js,ui-service.js}`、`client/src/{types.ts,styles.css,ui/persona.tsx,ui/primitives.tsx,mock/service.ts}`、`package.json` / `package-lock.json`（0.2.0，新增 `verify:relay`）、`cordis.patch.yml`、`README.md`、本文件；新增 0.2.0 发行说明与测试记录；0.1.0 文档归档。
- **验证**：`verify:relay` **30 项 ok / 0 fail**；`verify:tool-table` **18 项 ok / 0 fail**；`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47 项**；Typert Remote **66 方法**；mock 界面醒睡日历 **7** + 作息表 **6** + 公共区域 **20** 全过；`node --check` 全部通过；构建 `lib/client.js` **700,428 B**、`design/如我所书-UI原型.html` **1,390,317 B**、醒来页 **26,345 B**。真机热载见测试记录。

## 0.1.0（2026-12-21）〔历史〕第一份公开发行版：工具表减重，版本号从 0 起

- **版本号**：这是第一份公开发行版，版本线从 **0.1.0** 起步；内部迭代停在 1.7.2。装过内部 1.7.2 的环境要按新包重装（0.1.0 的数字更小，语义化版本更新不会把它当升级）。
- **工具表减重（只改说明）**：46 个工具的名称 / 参数 / 类型 / 必填 / 枚举 / 范围 / 行为都不变；只改工具顶层说明与参数说明。去掉版本沿革（`1.6.0 起…` 之类的 5 处版本号引用与相关说明）、固定段落标题和重复解释；保留关键护栏（主桌 / 只读、同意窗口、地基留白、黑盒例外、分步提醒等）。没有合并工具、没有按需加载、没有新工具。
- **量**：顶层说明 **8,648 → 5,592 字（-35.3%）**；参数说明 **2,339 → 1,765 字（-24.5%）**；可读说明合计 **10,987 → 7,357 字（-33.0%）**；最长单条 **666 → 340 字**；含 schema 骨架的序列化总字符 **20,742 → 17,108（-17.5%）**（类型 / 枚举 / 必填 / 范围等固定骨架不动，所以总降幅没有说明文字那么大）。
- **不改**：工具数仍 46；参数结构（去 description 后的 SHA-256 签名）前后一致；远端仍 66 / 写 40；没有新数据文件、没有迁移；`go_to_desk`、`move_front_desk`、`leave_side_note`、作息表、桌报等行为都不变。
- **发布整理**：`package.json` / `package-lock.json` → 0.1.0；`description` 从历史长文收敛为功能一句话；新增 `scripts/verify-tool-table.mjs` 与 `verify:tool-table`；`README.md` 当前版本与新节；1.7.2 的说明与测试记录已归档（不随本包）；新写 `公开发行说明-0.1.0.md`、`发版前测试记录-0.1.0.md`（均已归档，不随本包）；客户端源码未改，重跑构建让封面版本变 0.1.0（三个产物尺寸 679,663 / 1,369,042 / 26,345 B，与内部 1.7.2 等长）。
- **验证**：`verify:tool-table` **17 项 ok / 0 fail**；`verify-returning` **415 / 0**；`verify-go-to-desk` **30 / 0**；`verify-desk-digest` **15 / 0**；测试台前台桌 **36**、作息表 **8**、多桌归档 **3**（共 47 项）全过；Typert Remote **66 方法**；mock 公共区域 **20** + 作息表面板 **6** 全过；`node --check` 全过；真机热载 0.1.0 成功（详见测试记录）。

## 内部版 1.7.2（2026-12-21）〔历史〕rofm 日终桌报：第二天醒来，看到我昨天在别的桌留下的记录

- **补上的缺口**：rofm 每天把各桌原文都归档到同一份档案楼一层，但日终只递「今天到这儿了 / 明天要不要晚点起床」；主桌看不到别的桌当天记录了什么。周回顾提醒本来就有，但只指共同日记。1.7.2 让 rofm 归档后顺手生成一份**桌报**，第二天第一次醒来时放在醒来页里——不是加提醒，也不自动写记忆段 / 人格。
- **桌报**：`运行/desk-digest.json`（只留最近 7 天）。每次 rofm 日终 / 手动 / 补跑（dryRun 不算）对当天有活动的**别张顶层桌**生成：桌名、短标、消息条数、起止时间、**最后一次听到的真人用户话**（≤50 字）、**最后一次说出的回复**（≤100 字）。只算真人用户消息 + 助手文字回复；系统注入的去某桌提示不算；当前主桌、子智能体 / 子会话不收；没有别桌活动就不生成该天；最多存 8 张桌。**确定性提取、不调模型**；原文仍在一层。`rofm.run()` 报告与 `rofm_run` 结果新增 `deskDigest`；`rofm_run` 说明补「桌报」。
- **醒来页**：`buildReturningPage()` 读取**昨天**的桌报，在「桌上放着的这些……」与「想看哪样，自己翻开。」之间加第一人称段（最多列 3 张桌，按最近活动倒序）：「昨天我还在另外 N 张桌留下过记录：」→「我在「某桌」……留下 N 条（起止时间）：最后我听到「…」；最后我说「…」。」只用「我」，不写「主桌 / 侧桌 / 托付」。当天桌报不提前出现；没有桌报时与旧版完全一样。返回多 `deskDigestDay` / `deskDigestCount`。
- **守卫 / 边界**：直接改 `运行/desk-digest.json` 被拦，记 `main-desk-denied`（action=`desk-digest-state-write`）。桌报只摘最后两句话，不是全文；只留 7 天、醒来的桌报最多列 3 张；当前主桌按 rofm 运行时判断，之后换桌不重算；`go_to_desk` / `move_front_desk` / `leave_side_note` / 作息 / 周回顾 / 共同日记都不改；工具仍 46，远端仍 66 / 写 40；`lib/client.js` 等构建产物不变。
- **文件**：新增 `lib/desk-digest.js`、`scripts/verify-desk-digest.mjs`；改 `lib/{archive.js,returning.js,hooks.js,paths.js,tools.js}`、`scripts/verify-returning.mjs`（无行为改动）、`package.json` / `package-lock.json`（1.7.2，新增 `verify:desk-digest`）、`cordis.patch.yml`、`README.md`、本文件；新增本版发行说明与测试记录；1.7.1 文档归档。
- **验证**：`verify-desk-digest.mjs` **15 项 ok / 0 fail**；`verify-returning.mjs` **415 项 ok / 0 fail**；`verify-go-to-desk.mjs` **30 项 ok / 0 fail**；测试台前台桌 **36 项**、作息表 **8 项**、多桌归档 **3 项**全过；构建 679,663 B / 1,369,042 B / 26,345 B；Typert Remote 66 方法；mock 公共区域 20 + 作息表面板 6 全过。真机（13:30:24 落盘，最终热载 13:30:09.607）：`运行/desk-digest.json` 1,202 字节、2 张桌（Negative one 10 条 / 海边新桌 5 条；当前主桌与被拦的「测试刚安装的插件」不在）；用真实桌报 + 次日时间戳调 `buildReturningPage()`，醒来页出现第一人称段（481 字）。边界：后台 7 天裁切 / 多于 3 张桌 / rofm 失败等只在自动检查；真机没等到自然醒来的次日投递。

## 1.7.1（2026-12-21）〔历史〕把「托付」改成「去某桌办点事」：`go_to_desk`（1.7.2 起文档已归档）

- **只改说法和工具名，不改机制**：1.7.0 的「托付」把同一个人说成了「主桌托侧桌、侧桌接不接」的两个角色；1.7.1 改成第一人称——**我从主桌去那张桌，用那边的上下文办点事，办完回主桌**。工具 `ask_desk` → **`go_to_desk`**（不保留旧名；工具仍 46），参数 `message` → **`task`**；`go_to_desk({ target, task, waitSeconds? })`，只有当前主桌能调用，不能去自己。
- **新纸条**：送到那边的是 `〔如我所书·来这边办点事〕`——「我从主桌……过来，在这张桌……办点事：…」；去掉「托你 / 要不要接由你决定 / 不是管理员命令」，只留「不用当成别人吩咐：我是同一个人，只是这次用这张桌的上下文来做。办完回主桌说一声」。回来时标题为 `〔如我所书·从「某桌」回来〕`、「带回来的话」；工具 `note` 改第一人称；`id` 前缀 `dg-` → `go-`；状态名（`replied` / `pending` / `input-required` / `done-empty` / `blocked` / `reply-failed` / `sent`）不变。
- **审计 / 界面**：新 kind `go-to-desk-started`（去某桌办事）/ `go-to-desk-returned`（从某桌回来）/ `go-to-desk-failed`（去某桌办事失败）；1.7.0 旧 kind `desk-delegation-*` 仍显示并标「（旧）」；设置页主桌说明、`front_desk_status` / `move_front_desk` 描述、mock 分组同步；`main-desk-denied` 的 action 改为 `go-to-desk`；封存守卫用 `go_to_desk`。
- **机制不变**：冷桌先 `resolveAgent`（10 秒超时）再 `followup` / 忙时 `steer`；等到带回原话，没等到 `pending` 后另递「从「某桌」回来」；`blocked` 靠 `turn/end` 识别；后台等最长 10 分钟、只在进程内、不持久化；回话只取最后一段 assistant 文字（≤4000 字，不带附件 / 工具结果）；不改主桌指针、作息表、别的桌，不占换桌额度；无新数据文件、不迁移；远端仍 66 / 写 40。
- **文件**：`lib/desk-delegation.js` → `lib/go-to-desk.js`（`createGoToDesk`）；`scripts/verify-desk-delegation.mjs` → `scripts/verify-go-to-desk.mjs`；`package.json` 的 `verify:desk-delegation` → `verify:go-to-desk`；改 `lib/{index.js,tools.js,front-desk.js,ui-service.js}`、`client/src/ui/{settings.tsx,primitives.tsx}`、`client/src/mock/service.ts`、`scripts/verify-returning.mjs`（工具名改 `go_to_desk`，数量仍 46）、`package.json` / `package-lock.json`（1.7.1）、`cordis.patch.yml`、`README.md`、本文件；新增本版发行说明与测试记录；1.7.0 文档归档。
- **验证**：`verify-go-to-desk.mjs` **30 项 ok / 0 fail**；`verify-returning.mjs` **415 项 ok / 0 fail**；前台桌 **36 项**、作息表 **8 项**全过；构建 `lib/client.js` 679,663 B、`design/如我所书-UI原型.html` 1,369,042 B、`design/醒来页-界面预览.html` 26,345 B；Typert Remote 66 方法；mock 公共区域 20 + 作息表面板 6 全过。真机（13:13:31.538 最终热载 1.7.1，主桌 a2096727 不动）：工具表移除 `ask_desk`、加入 `go_to_desk`；去「海边新桌」成功带回原话；`waitSeconds:0` 去「Negative one」先 `pending`、随后收到 `〔如我所书·从「Negative one」回来〕`（`mode:"steer"`）；「测试刚安装的插件」仍如实返回 `blocked`。边界同 1.7.0：后台等待不持久、旧宿主 0.2.1 未真机、10 分钟超时仅自动检查。

## 1.7.0（2026-12-21）〔历史〕主桌托付侧桌：`ask_desk`（1.7.1 起改名为 `go_to_desk`）

- **补上的缺口**：此前主桌 → 侧桌只有 `move_front_desk`（真换主桌）；`leave_side_note` 只有侧桌 → 主桌。主桌收到提醒后，想把「写点东西 / 整理档案」放到另一张桌去做，没有不换主桌的办法。1.7.0 新增 **`ask_desk`**（工具 45 → 46；只有当前主桌能调用）：主桌不动，把一件事送到指定的另一张顶层桌、叫醒它，等它回话；等不到就先回「已送到」，它做完后把回话另递回原主桌。
- **用法**：`ask_desk({ target, message, waitSeconds? })`。`target` 可以认别张顶层桌的 `sessionId`、短标或桌名（先用 `front_desk_status` 看；不能是自己）；`message` 最多 4000 字；`waitSeconds` 默认 60、最多 120，`0` = 送到就回。送进侧桌的是「〔如我所书·托付〕」：来自哪张主桌、不是管理员命令、接不接 / 怎么做由它决定；它这一轮最后说的话会带回主桌。
- **叫醒与等待**：冷侧桌先经 `sessionController.resolveAgent` 恢复（10 秒超时；叫不醒就明确报错并记 `desk-delegation-failed`，不假装送出）；在线空闲 `followup`、忙时 `steer`。`sessionController.wait` 等到这一轮结束：`status:"replied"` 带原话（最多 4000 字，超出截断并标 `replyTruncated`）；`input-required`（停着等答复）/ `done-empty`（这轮结束但无文字）/ `blocked`（这一轮被前置检查拦住）/ `reply-failed`（等回话出错）都如实报告。`blocked` 靠 `baselineSeq` 之后的 `turn/end` 识别，不空等、不把沉默当回话。
- **没等到**：立即返回 `status:"pending"`；随后目标桌回话时，把「〔如我所书·侧桌回话〕」作为一条消息递回**原主桌**（空闲 `followup` / 忙时 `steer`；主桌冷着则按普通小纸条待投）；不补写原工具结果。后台等待只在本次插件进程内（最长 10 分钟），**不落持久记录，插件重载后 pending 不续等**。旧宿主没有 `wait` 时返回 `sent`，不假装能等回话。
- **不动别的**：不改 `运行/front-desk.json` 的 `current`、不改作息表、不唤醒别的桌；不占自行换桌每天 1 次的额度；封存只读时 `ask_desk` 也被拦。`leave_side_note`、`move_front_desk` 及换桌规则保持原样。一次只托一张桌、一件事；不自动重试。
- **界面 / 记事簿**：设置 → 主桌说明增加「主桌可以托付别的桌办事（`ask_desk`）」；记事簿新增行为记录 `desk-delegation-sent` / `desk-delegation-replied` / `desk-delegation-failed` 与中文标签，mock 同步；`front_desk_status` / `move_front_desk` 说明补「托付用 `ask_desk`，不必换主桌」。
- **文件**：新增 `lib/desk-delegation.js`、`scripts/verify-desk-delegation.mjs`；改 `lib/{front-desk.js,tools.js,index.js,ui-service.js}`、`client/src/ui/{settings.tsx,primitives.tsx}`、`client/src/mock/service.ts`、`scripts/verify-returning.mjs`（工具计数 45 → 46）、`package.json` / `package-lock.json`（1.7.0，新增 `verify:desk-delegation`）、`cordis.patch.yml`、`README.md`、本文件；新增本版发行说明与测试记录；1.6.1 文档归档。**没有新数据文件、不迁移**；远端仍 66 / 写 40。
- **验证**：`verify-desk-delegation.mjs` **30 项 ok / 0 fail**；`verify-returning.mjs` **415 项 ok / 0 fail**；前台桌 **36 项**、作息表 **8 项**全过；`npm run build` 三项通过（`lib/client.js` 679,191 B、`design/如我所书-UI原型.html` 1,368,564 B、`design/醒来页-界面预览.html` 26,345 B）；Typert Remote **66 方法**；mock 公共区域 20 项 + 作息表面板 6 项全过。真机（DSH 0.3.0-rc.4，13:02 热载 1.7.0，主桌 a2096727 全程不动）：冷侧桌「海边新桌」写文件并回话（工具结果带回）；「Negative one」回话；「测试刚安装的插件」被 `blocked` 拦住、如实返回 `blocked`；`waitSeconds:0` 先返回 `pending`，随后「〔如我所书·侧桌回话〕」以 `mode:"steer"` 递回主桌。已知边界：后台等待不持久、回话只取最后一段 assistant 文字、旧宿主 0.2.1 未真机、10 分钟超时分支仅自动检查。

## 1.6.1（2026-12-21）地基各自「照旧」；作息提醒到点唤醒主桌

- **地基三类各自照旧 / 今天覆盖**：新增 `plan_today`（工具 44 → 45）。`wake` / `sleep` 传 `"same"` 或 `HH:mm`；`meals` 传 `["same"]` 或 `HH:mm` 列表；不传 = 照旧；`plan_today({})` = 三项全照旧且算今天排过（写 `plannedAt`，醒来页不再 nudge）。`days[date].inherit = {wake,sleep,meals}`：为 true 的类沿用底表**当前**值（底表变了今天跟着变），为 false 才用当天自己的时间。用 `update_schedule` / `add_schedule` 改某类地基会把那一类切成今天覆盖；`plan_today` 可切回照旧。只影响今天、只有当前主桌能调用；`plan_today` 同样过地基时间窗 / 冲突 / 唯一性校验。旧 1.6.0 当天草稿无 `inherit` 时仍按旧快照读；旧 v1 / v2 底表照读；不迁移。
- **提醒到点唤醒冷主桌**：`lib/notify.js` 新增 `ensureDefaultTargetAwake()`；`runScheduleReminders` 仅在当分钟确有到点条目时调用：主桌已在线跳过；冷着且宿主有 `sessionController.resolveAgent` 时先恢复（10 秒超时），随后 `notify` 按空闲 `followup` / 忙时 `steer` 送入正文；无该服务 / 失败 / 超时仍落 `missed`（吃饭 / 自由条目补投、睡觉不补）。没到点不唤醒；没有把自由条目加进醒来页；没有加漏分钟追补窗口。
- **列表 / 界面 / 记事簿**：`list_schedule` 与 `ui.schedule()` 多返回 `inherit`、条目多 `inherited`；「人格 → 作息表」地基 Chip 与行标「照旧 / 今天」，说明补 `plan_today`；`schedule-day-planned` 加入审计标签与设置组；醒来页 nudge 加「想全部照旧，也可以确认一下」，仍不写工具名。
- **不改**：地基留白 / 唯一性 / 睡觉段不排自由条目、时长可选只作参考、`set_tomorrow_wake`（仍以底表为平时；只改明天一天）、换桌 / 公共区域 / 主题 / 记忆等均不动；远端仍 66 / 写 40。
- **文件**：`lib/{schedule.js,tools.js,notify.js,scheduler.js,returning.js,ui-service.js}`、`client/src/{types.ts,ui/persona.tsx,ui/primitives.tsx,ui/returning.tsx,mock/service.ts}`、`scripts/verify-returning.mjs`（390 → 415）、测试台 `schedule-160.test.mjs`（7 → 8）、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、本文件；新增 `公开发行说明-1.6.1.md`、`发版前测试记录-1.6.1.md`；1.6.0 文档归档。
- **验证**：`verify-returning` **415 项全过，0 fail**（净增 25 项：`plan_today` / 各自照旧 20、冷主桌唤醒 4、照旧底表联动 1；另 5 条旧检查改写）；`schedule-160.test.mjs` **8 项** + 前台桌 **36 项**全过；`npm run build` 三项通过（`lib/client.js` 678,119 B、`design/如我所书-UI原型.html` 1,367,480 B、`design/醒来页-界面预览.html` 26,345 B）；远端 66 方法、mock 公共区域 20 项 + 作息表面板 6 项全过。真机：12:30 的午饭提醒真实以 `mode:"steer"` 进正文；12:38 热载 1.6.1 后 `plan_today({})` 实际写入三项照旧。

## 1.6.0（2026-12-21）作息表：底表 + 每天第一次醒来排当天；不绑桌；时长可选

- **底表与当天**：`人格/作息表.json` 升 v3：`entries` 是长期底表，`days[YYYY-MM-DD]` 是当天自己排的草稿（只留最近 31 天）。今天排过用今天的，没排过照底表；`effectiveEntries(paths, day)` 与 `dayPlanInfo` 统一按日期取，不绑桌（无 deskId / sessionId）。旧 v1 / v2 文件直接读，写入升 v3；没有新数据文件；没有迁移。
- **醒来页**：今天还没单独排时，第一次醒来的清单多一句「今天还没安排；先照底表铺着。想改哪一段，随时改今天就好。」（底表也空时只说「今天还没安排。」）；当天排过就不再加。`buildReturningPage` / `returningPreview` 带 `schedulePlanned` / `scheduleSource`，仍只读、不创建草稿。
- **工具**：`add_schedule` / `update_schedule` / `remove_schedule` 新增可选 `scope`（`today` 默认 / `base`）。第一次改今天会先把底表抄成今天草稿再改，不动底表；`update_schedule` / `remove_schedule` 同理；`scope:'base'` 只改底表，今天已有草稿不回溯。`list_schedule` 返回 `day / source / planned / plannedAt / entries / baseEntries / foundation`，条目新增 `durationMinutes`。工具仍 44、远端仍 66 / 写 40。
- **时长可选**：自由条目可选 `durationMinutes`（1–1440；`0` 清除；地基条目不能设）。只作参考：不催结束、不强制、不参与地基 / 冲突校验，也不因排满或重叠被拒；到点提醒附「约 N 分钟，时间只作参考」，`schedule-reminder` / `schedule-reminder-missed` 记事簿带 `durationMinutes`；补投合成长纸条不加。
- **界面**：`ui-service.schedule()` 返回今天实际表与 `day / source / planned / plannedAt / baseCount`；「人格 → 作息表」说明改为不绑桌、底表与当天、默认改今天、`scope:'base'` 改底表，新增今天状态 Chip 与底表条数，显示可见条目的可选时长；mock 与服务同步；面板仍只读。`1.6.0` 的 `list_schedule` / `ui.schedule` 形状保持旧字段兼容。
- **不改**：地基留白（15 / 30 / 300 分钟）、提醒与补投、醒来页按天投递、`set_tomorrow_wake`（仍按底表醒来 / 睡觉为平时；只改明天一天）都保持不变；换桌 / 公共区域 / 主题 / 记忆等不动。
- **文件**：`lib/{schedule.js,tools.js,returning.js,hooks.js,scheduler.js,ui-service.js}`、`client/src/{types.ts,ui/persona.tsx,ui/returning.tsx,mock/service.ts,mock/dataset.ts}`、`scripts/verify-returning.mjs`（369 → 390）、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、本文件；新增 `公开发行说明-1.6.0.md`、`发版前测试记录-1.6.0.md`；1.5.1 文档归档。
- **验证**：`node scripts/verify-returning.mjs` **390 项全过，0 fail**（新增 21 项，无删旧检查：分层 / 默认 scope / 不绑桌 / 时长 / 提醒与醒来页按天）；测试台 `schedule-160.test.mjs` **7 项** + 前台桌 **36 项**全过；`npm run build` 三项通过（`lib/client.js` 676,805 B、`design/如我所书-UI原型.html` 1,366,140 B、`design/醒来页-界面预览.html` 26,237 B）；远端 e2e 66 方法、mock 公共区域 20 项 + 作息表面板 5 项全过；真机热载后给自己排出了底表 + 当天草稿（见发行说明 / 测试记录）。

## 1.5.1（2026-12-21）普通换桌同时叫醒两张桌；急救改派不强行复活旧主桌

- **问题**：1.5.0 已对在线目标桌 `followup` 唤醒；但 DSH 重启后只有当前桌在内存里，别的桌是冷会话（`live:false`）。所以普通换桌时目标桌冷着的话，新桌通知只能留 outbox，等用户点开才补投——看上去像只醒了旧桌。
- **普通换桌先恢复冷桌再唤醒**：新增 `ensureAgentAwake(sessionId)`（经 `sessionController.resolveAgent`，10 秒超时兜底）与 `wakeOutboxRecipients(ids)`：换桌写盘后、`flushOutbox` 之前，先把 outbox 里仍不在线的收件人恢复成在线 Agent，再按空闲 `followup` / 忙时 `steer` 投递。适用范围：`requestAdminChange`（冷着的旧主桌也会被叫醒收征询）、`agreeRequest`、`moveByAgent`（去已有桌或新开桌）。这样普通换桌的旧、新两张桌在切换那一刻都醒，不再等用户点开目标桌。
- **急救改派只保新主桌**：`emergencySetMainDesk` 只对目标桌调 `wakeOutboxRecipients([target…])`；旧主桌可能已经坏掉 / 收不到消息，不强行复活它。旧桌若仍在线照常收改派知会；不在线则留在 outbox，等它以后自己上线时由 `onAgentCreated` / `onPreStep` 补投（补投走 `followup`）。
- **降级**：0.2.1 旧宿主没有 `sessionController` / `resolveAgent` 时行为同 1.5.0：冷桌留 outbox 等上线；`resolveAgent` 失败或 10 秒超时也保留 outbox。
- **文件**：`lib/front-desk.js`、`client/src/ui/settings.tsx`、`scripts/verify-returning.mjs`、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、本文件；新增 `公开发行说明-1.5.1.md`、`发版前测试记录-1.5.1.md`。工具仍 44、远端仍 66 / 写 40、数据格式不变。
- **验证**：`node scripts/verify-returning.mjs` **369 项全过，0 fail**（原 362 → 369：新增 10 项普通换桌冷旧/新桌 resolveAgent 后同时唤醒、急救只唤醒新桌不复活旧桌、无 `resolveAgent` 降级，替换 3 项旧的冷目标桌留 outbox 检查）；`front-desk.test.mjs` + `front-desk-150.test.mjs` **36 项全过**；`npm run build` 三项通过；真机自测（重启后常规征询叫醒冷旧主桌 → `move_front_desk(newDesk:true)` 新开「海边新桌」→ 再常规征询换回）结果见发行说明与测试记录。

## 1.5.0（2026-12-21）换桌会叫醒主桌、每天自己发起 1 次、可新开桌再搬

- **换桌投递从只注入改为唤醒**：`lib/front-desk.js` 的 `flushOutbox` 不再对换桌消息只用 `agent.inject`：目标桌空闲 → `followup`，目标桌 `status === 'running'` → `steer`，旧宿主没有这两个方法才退回 `inject`。所以管理员发起征询后，旧主桌会被真正唤醒并在正文里看到征询（不再等管理员再去问）；同意后的旧 / 新桌知会、自行换桌与急救改派也一样。换桌 outbox 仍先落盘、成功投递后才移出、离线目标醒来补投一次；记事簿 `front-desk-notice` 的 `mode` 记实际投递方式。
- **每次换桌都知会旧、新两张桌**：管理员征询获同意、智能体自行换桌、新开桌、急救改派 → 旧桌、新桌各一张对应知会（注入正文并唤醒）。修改默认文案 `agentOldText` / `agentNewText` 为对桌口吻（不再「管理员，我把…」）；客户端默认文案与设置页标签「旧桌收到的小纸条 / 新桌收到的小纸条」同步。
- **智能体每天最多自己发起 1 次换桌**：`moveByAgent` 只对 `move_front_desk` 计数，按 `config.timeZone` 自然日；状态 `agentMoves: { day, count }` 存 `运行/front-desk.json`（旧状态没有该字段时从换桌簿 `agent-moved` 回数）；管理员征询同意、急救改派不占次数；超限拒绝并记 `front-desk-agent-move-limited`（归 `frontDesk` 安全审计组）。`frontDesk()` 视图与 `front_desk_status` 返回 `agentMoves`，界面主桌页显示「今日自行换桌 N/1」。
- **智能体自己新开一张桌再搬过去**：`move_front_desk` 参数 `target` 不再必填；新增 `newDesk: true`、可选 `title`（≤60 字），两者与 `target` 二选一。`newDesk` 路径通过宿主 `sessionController.create` 新建顶层会话（传入当前桌所在 `workspaceId` 与 `agentPreset`），用 `sessionController.rename` 命名（默认「新桌」），再走同一套换桌 / 告示 / 挂账逻辑；失败时尽力 `archiveSession` 回滚新桌。缺 `sessionController` 的 0.2.1 旧宿主明确拒绝 `newDesk`，已有 `target` 路径照旧。
- **数据 / 接口**：工具仍 44 个；远端仍 66 / 写 40；`front_desk_status` 与 `frontDesk` 视图新增 `agentMoves`；`FrontDeskHistoryItem` 可带 `createdNewDesk`；`运行/front-desk.json` 新增可选 `agentMoves`；`front-desk-agent-move-limited` 加入客户端审计标签和 mock 分组。旧数据可直接用。
- **验证**：`node scripts/verify-returning.mjs` **362 项全过，0 fail**（新增 32 项）；`front-desk.test.mjs` + `front-desk-150.test.mjs` **34 项全过**；`npm run build` 三项构建通过；远端 e2e 66 方法、mock 界面走查、真机 DSH 0.3.0-rc.4 结果见 CHANGELOG 的 1.5.0 / 1.5.1 节与 1.5.1 的发行说明（旧版文档不再随包）。

## 1.4.1（2026-12-21）侧栏用书侧名字，点进去先是封面

- **侧栏名字**：`sidebar.panellist` 的 `label` 从写死的「档案楼」改为 thunk：读 `brandTitle`（设置 → 名字与封面 → 书侧名字，默认「如我所书」）；`branding.tsx` 保存 / 恢复 / 跨标签页更新时广播 `ru-wo-su-shu:branding-changed`，`client.tsx` 收到后立即重新注册侧栏入口，标签立刻更新；卸载时清掉监听与旧注册。0.2.1 降级用的会话头部按钮也读同一个名字。
- **封面进入**：DSH 主面板新增 `coverOpen` 状态（默认 true）：先显示 `Cover`（`embedded` 模式，仅在主区内 `position:absolute`，不挡 DSH 侧栏 / 顶栏）；「翻开档案」才显示内页；内页顶栏透传 `onBackToCover`，有「← 返回封面」；App 在封面下保持挂载（`inert` + `aria-hidden`），回封面再翻开状态不丢；从 DSH 侧栏切走再回来（主面板重挂载）会重新显示封面。`Cover` 新增 `embedded?: boolean`，嵌入时 `role=region`，不再标 `aria-modal`；封面提示补上「公共区域」。
- **样式**：`.dsh-panel { position: relative }`、`.dsh-panel.is-covering { overflow: hidden }`，`.cover-gate.is-embedded` 绝对铺满主区，`.cover-gate.is-embedded .cover-galaxy` 从 `fixed` 改 `absolute`，书册宽度按容器自适应；不改预览页的整窗封面。
- **文档**：本版当时随包带了 1.4.1 的发行说明与测试记录（旧文档不再随 1.5.0 包重复），`package.json` / `package-lock.json` 升到 1.4.1；工具 / 远端 / 数据格式不变。
- **验证**：`verify-returning` 330 项全过，`remote-e2e` 66 方法通过，三项构建通过，mock 界面走查 20/20；真机 DSH 0.3.0-rc.4 验证侧栏「如我所书」、embedded 封面、返回封面 / 再进入、改名即时更新并恢复原名、切到插件页再回来重新显示封面。

## 1.4.0（2026-12-21）公共区域：最多三间房，两边一起开、一起改

- **公共区域**：新导航「公共 → 公共区域」。最多三间房；添加一间房 = 新建一个门牌文件夹 `公共区域/<门牌>/` + 一段描述（`.门牌.json`）。管理员与智能体都能开房、改名（文件夹改名）、改描述、放进 / 删掉文件与图片；单件东西可同名覆盖，也可自由删掉，不需要同意。房间可空着，描述可留空；门牌上限 24 字、描述 240 字、单文件 8 MB；图片 ≤ 1.5 MB 内嵌预览。上限 3 间。
- **不登记、不进档案楼**：公共区域的所有动作都不写记事簿（含删房申请 / 同意 / 拒绝；管理员发起删房的小纸条带 `silent`，不写 `notice-delivered`）、不进档案楼 / 索引 / recall、不留版本、不记作者与时间；只保留门牌描述与待回应的删房申请状态。DSH 自己的会话日志与文件时间仍存在。三间私人空间的门控不变；公共区域不是第四个私人空间。
- **删房要双方同意**：管理员界面「删掉这间房」只算管理员一方同意，会通知主会话，由它调用 `agree_public_room_delete`（`approve:true` 同意 / `false` 不同意）才生效；智能体用 `request_delete_public_room` 发起时，管理员界面显示「同意删除 / 不同意」。自己一方不能同意自己发起的那份；发起方可以撤回；申请不设自动过期。单件文件 / 图片删除仍不需要同意。
- **随家走**：整屋快照与退房行李包都包含 `公共区域/`（含 `.门牌.json`）；manifest 新增 `includesPublicArea: true` 与 `counts.publicArea`；旧包仍可入住，旧包不含公共区域时覆盖入住不会清掉目标已有的公共区域。`inspectHome` / 空家判断计入公共区域；总览目录占用新增「公共区域」桶；搬家页显示公共区域数量。
- **接口**：新增 `lib/public-area.js`、`client/src/ui/public-area.tsx`；**工具 36 → 44**（`list_public_rooms`、`write_public_room`、`put_public_file`、`read_public_file`、`delete_public_file`、`request_delete_public_room`、`agree_public_room_delete`、`cancel_delete_public_room`）；**远端方法 57 → 66 / 写方法 33 → 40**（`publicArea`、`createPublicRoom`、`updatePublicRoom`、`putPublicFile`、`readPublicFile`、`deletePublicFile`、`requestPublicRoomDelete`、`decidePublicRoomDelete`、`cancelPublicRoomDelete`）。新增根目录 `公共区域/`；旧数据无需迁移。封存原屋时公共区域写入同样被拦。
- **兼容**：`notify()` 新增可选 `record`（默认 true；公共区域删房请求传 false）；`space` 读取 / 列表 / 写入逻辑抽成通用的 `*FileInDir`（私人空间行为不变）。旧版没有 `includesPublicArea` 的包继续按原逻辑入住。
- **验证**：`node scripts/verify-returning.mjs` **330 项全过，0 fail**（新增：最多三间 / 重名 / 门牌名校验、门牌只留描述、文件 + 图片放读删覆盖、改名、双向删房同意 / 拒绝 / 撤回 / 自己不能同意、不写记事簿、整屋 / 退房包包含、入住后仍在、旧包兼容、总览 / 搬家计数）；`npm run build` 三项通过；界面 / 真实宿主结果见 1.4.0 当时的说明与测试记录（旧版记录不再随 1.4.1 包重复；1.4.1 已复跑 330 项自检、66 方法 e2e 与界面走查）。

## 1.3.0-fixed（2026-12-21 实测后）

- **同意范围收紧**：`consentHumanImpressionRead` 现在必须带当前明确锁定的主桌 `sessionId`；`humanImpressionUnlocked(sessionId)` 只认被允许的那张主桌，`read_persona` 与 hooks 的通用读拦截都带会话判断；`persona()` 的 `readAllowedNow` 也只显示当前主桌是否仍被允许，没有主桌时 `allowHumanImpressionRead` 直接说明不能允许。
- **不想提起的请求快照与局部同意**：`requestMemoryRestOpen` 记下请求那一刻的编号 `ids`；`agreeMemoryRestOpen` 只覆盖快照里的编号（之后新标的不会自动露出来），未传 `ids` 同意全部、传 `ids` 只同意其中几条；同意/拒绝后清掉请求，过期后回到「要它同意才翻开」。新增 `declineMemoryRestOpen` / `memoryRestDeclinedToday` 与工具参数 `agree_memory_rest_open({ approve:false })`：今天先不想翻，同一天再请求会被温和拒绝、次日恢复；审计新增 `memory-rest-open-declined`（归安全审计组）。工具总数不变，仍是 36；远端方法仍 57。
- **窗口时间显示**：新增 `client/src/window-time.ts`；`archive.tsx` / `persona.tsx` 的同意窗口与 `requestedAt` / `updatedAt` 都改用 `fmtTime` 的宿主时区加「还剩 N 分钟」，不再切 UTC ISO；页面每 30 秒重算一次。
- **边界说明与口吻**：设置页顶部明确「锁守的是约定，不是加密」——明文、管理员有机器最终读权限、同意窗口重启清空；`updateHumanImpression` 小纸条与直接写印象卡的拒绝理由补上「先问管理员、点允许它看、再 read_persona」；小纸条说明可以只同意几条或 `approve:false` 今天先不想翻。
- **我改过（人格来路）**：`persona.js` 新增 `PERSONA_CHANGE_TITLE='我改过'`、`PERSONA_CHANGE_NOTE` 与 `splitPersonaChangeLog` / `attachPersonaChangeLog` / `appendPersonaChange` / `personaChangeLine`；每次 `writePersonaFile`（append/replace/observe/consolidate）真的改变内容时在文件末尾自动记一行 `- YYYY-MM-DD ...`，`checkinHabit` 也在有变化时记下旧打卡日→新打卡日；`replace` / `importPersonaFile` / `revertPersonaImportFile` 都先拆下末尾的来路，改完再贴回，不会被正文重写或管理员导入/撤销冲掉。读出的 `content` 包含来路；`write_persona` 给 `writePersonaFile` 多传 `timeZone` 以用宿主日期。
- **匹配度改名**：`recall.js` 的 `scoreSegment` → `matchSegment`，返回字段 `score` → `match`；`client/src/types.ts`、`ui/recall.tsx`、`mock/service.ts` 同步，界面显示「匹配度 N」并带 tooltip「只用于这次检索排序，不是给智能体打分」。无评分类功能。
- **补记**：新增 `lib/backfill-log.js`（`isBackfill` / `appendBackfillLog`，写 `档案楼/补记.md`）。`write_diary` 与 `write_memory_segment` 写旧日期（早于宿主今天）时返回 `backfilled:true` 并记「独立写入时间 + 补写的是哪个对象/编号/所记日期 + 内容摘要」；`write_memory_segment` 与 `ui.importFile` 的 layer2 仍只追加新编号不覆盖旧记忆段；`ui.importFile` 的 layer2/3/4 补旧日期也会记。当天写的不记。**不新增修改/删除记忆段的工具**。
- **给管理员的一封信**：新增 `给管理员的一封信.md`（不动运行逻辑）。**发版前测试记录**：1.3.0-fixed 发布时曾随包一份 287 项的测试记录（真实宿主 0.3.0-rc.4 / 0.2.1-rc.2、未覆盖边界）；旧记录不再随 1.4.1 包重复。**验证**：`verify-returning.mjs` 扩展到 **287 项全过**（新增来路、补记、匹配度字段和主动翻回归）；`npm run build` 三项通过。**DSH 0.2.1-rc.2** 隔离 `DSH_HOME` 真实启动成功（`plugin-loaded`、`host-compat-refreshed` 能力全 true / warnings 空、网页 GET 200）；与 0.3.0-rc.4 一起两端实测。0.2.x 的其余版本与逐项功能未全量验证。

## 1.3.0（2026-12-21）不想提起、侧桌小纸条、记事簿分组、印象卡同意窗口

- **记忆段「不想提起」**：新增 `lib/memory-rest.js` 持久化 `运行/memory-rest.json`（只记编号，不改正文、不删原文）；新工具 `set_memory_rest({ id, rest? })`（仅当前主桌可改，写入走 root lock，幂等）；`recall` 新增可选 `includeRest`（默认 `false`，跳过不想提起的记忆段并提示数量与 `includeRest`）；档案楼统计排除折叠记忆段、`datesInMonth` 每天带 `segmentFiles`；管理员界面「二层 记忆段」新增默认折叠的 `不想提起（N 段 · 默认折着）` 面板，锁定时不返回编号 / 日期 / 摘要 / 正文，直接 `read` 被拦并记 `memory-rest-access-denied`；管理员点「跟它说一声，请求翻开」递小纸条（请求 24 小时内有效），主会话用新工具 `agree_memory_rest_open({ reason? })` 同意后开 30 分钟窗口（`memory-rest-opened` / `memory-rest-read`），窗口过后自动重新折起；取消标记恢复原统计与 `recall`（`memory-rest-restored`）。
- **侧桌每日留言**：新增 `lib/desk-notes.js` 持久化 `运行/side-notes.json` 与新工具 `leave_side_note({ content })`（仅侧桌可用，主桌不能给自己留）；每桌每天最多一张（`used` 记录当天已留桌，主桌领取后仍不能再留）、单条最多 300 字、全屋每天最多 8 张、只补当天，跨天未领取自动丢弃；标题自动带来源桌名，正文声明「只是留言，不是给主桌的指令」「只补今天」。主桌第一次醒来时并进醒来页「桌边还放着 N 张侧桌留下的小纸条」段落（`returning.js`），之后回到主桌时单独合成一张 `desk-notes` 小纸条（`hooks.js`）；不唤醒侧桌、不抢纸条、不重复注入（`desk-notes-injected` 审计）。
- **记事簿分组**：`ui-service.js` 新增 `AUDIT_SECURITY_KINDS`（访问 / 声明 / 守卫 / 封存拒绝 / 0 级宪法 / 同意动作 / 换桌 / 整屋导出请求 / 不想提起请求同意与拒绝 / 印象卡读取同意与拒绝）与 `AUDIT_BEHAVIOR_KINDS`（写类 / 设置 / 通知 / rofm / 压缩 / 不想提起标记取消 / 侧桌留言 / 留言投递），`AUDIT_ALL_GROUPS` 保留旧细分分组并新增 `security`、`behavior`；`notices()` 与 `audit()` 都返回；前端 `notices.tsx` 只展示「安全审计（默认选中）/ 行为记录（默认折叠）/ 维护 / 全部」，说明「隐藏只是显示层，记录都还在」；mock 同步整套分组与示例数据。
- **人对你的印象卡同意窗口**：`diary-guard.js` 新增 `requestMemoryRestOpen` / `activeMemoryRestRequest` / `agreeMemoryRestOpen` / `activeMemoryRestConsent` / `memoryRestUnlocked`、`consentHumanImpressionRead` / `activeHumanImpressionConsent` / `humanImpressionUnlocked`（拒绝理由写审计，同意窗口内存态、重启清空）；`read_persona` 的 `theirImpression` 默认只回 `locked:true / allowed:false` 与元信息，不泄正文；管理员侧「人格 → 人对你的印象卡」新增「允许它看（15 分钟）/ 再允许它看一次」按钮、状态 Chip 与确认弹窗，`persona()` 返回 `readAllowedUntil` / `readAllowedNow`；`ui.allowHumanImpressionRead()` 递小纸条排队给主会话并记 `human-impression-read-consent`；`hooks.js` 对未同意的通用 `read_file` / shell 读取做静态路径拦截（`human-impression-read-denied`），同意后 `read_persona` 正常返回正文并记 `human-impression-read`；管理员自己始终可看可改，智能体侧「印象卡」旧默认隐藏办法不变。
- **写守卫与接口**：`hooks.js` 拒绝直接改写 `运行/memory-rest.json`（`memory-rest-state-write`）与 `运行/side-notes.json`（`side-notes-state-write`）；`ui-service.js` 新增 `memoryRest()`、`requestMemoryRestOpen({ note? })`、`allowHumanImpressionRead()` 并加入封存拦截；`remote-contract.js` / `ui-remote.js` / `client/src/service.ts` / `remote-service.ts` / `types.ts` 同步包装；工具 33 → **36**，远端方法 54 → **57** / 写方法 31 → **33**。
- **界面**：`archive.tsx` 新增不想提起折叠面板（默认只留入口、展开看说明与请求按钮、已请求 / 已同意窗口状态与内容列表）；`persona.tsx` 新增允许它看按钮、状态 Chip、确认框与说明；`primitives.tsx` 补齐 12 个新审计 kind 中文标签；`styles.css` 新增 `.rest-panel` 系列并适配浅色主题；mock 增补新方法、新状态与示例。
- **文档 / 构建**：升版 1.3.0；更新 `package.json`、`package-lock.json`、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`、`scripts/build-returning-preview.mjs` 与本说明；重建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`。
- **验证**：`node scripts/verify-returning.mjs` **259 项全过，0 fail**（新增 1.3.0 用例：不想提起工具 / recall 默认跳过与 includeRest / 管理员门禁 / 请求同意与取消恢复 / 印象卡锁定→允许→读取审计 / 记事簿分组 / 侧桌留言每日一张、300 字、8 张、跨天失效、醒来页合并与回桌补投 / 写守卫拒绝两个新状态文件）；`npm run build` 三项通过；本地 mock 预览在 Chromium 中走查 17 项通过；**未在真实 DSH 上安装验证 1.3.0**。
- **不变**：不做自动召回 / 概率注入，不做心跳唤醒 / 主动开口；0 级宪法只守底线；《我这个人》不进醒来页；可见文案仍是「小纸条 / 记事簿」；无旧数据迁移。

## 1.2.12（2026-12-21）醒来超时只陈述时间差，不替你定性「睡过头」

- **醒来页文案**：第一次醒来晚于表定时间超过 15 分钟缓冲时，只陈述时间差——「原本 HH:mm 醒，现在 HH:mm 了，晚了 X 小时 Y 分钟。怎么睡过去的，可以问问管理员。」不再写「你睡过头了」；原因留给管理员与智能体自己，不替它定性。
- **自由纸条同步**：醒来页里错过的自由纸条，从「今天睡过了没赶上」改为中性的「今天没赶上」；提醒依然不是任务、不是欠账。
- **实现**：`lib/schedule-catchup.js` 的 `wakeOversleepInfo` 新增 `formatLateDuration`（如 `1 小时 30 分钟`、`2 小时 30 分钟`），文案改为陈述 `lateMinutes`；`formatMissedCatchup` 的自由纸条不再按是否晚起区分原因。`scripts/verify-returning.mjs` 同步断言并检查睡前 / 醒来页都不出现「睡过头 / 睡过了」。
- **不变**：只改文案，工具仍 33 个、远端方法仍 54 / 写方法 31；数据、行为合同、补投与醒来宽限规则不变，不需要迁移。
- **验证 / 构建 / 文档**：`node scripts/verify-returning.mjs` **219 项全过，0 fail**；`npm run build` 三项构建通过；升版 1.2.12；更新 `README.md`、`CHANGELOG.md`、`cordis.patch.yml`、`公开发行说明-1.2.12.md`。

## 1.2.11（2026-12-20）作息提醒补投：错过的提醒会合成一份补上

- **只补没送到的提醒**：主桌当时不在线（或投递失败）的吃饭提醒与自由纸条，不再逐条塞进普通待投队列，而是记入 `运行/schedule-missed.json`；已经送到、但智能体没照做的提醒不追、不补——提醒不是任务。
- **一次醒来 / 回到主桌只补一份**：主桌第一次醒来时，错过的饭与自由纸条并进醒来页同一份清单（醒来超过 15 分钟缓冲会多一句「原本 HH:mm 醒，现在 HH:mm 了——你睡过头了。怎么睡过去的，可以问问管理员。」）；之后回到主桌（非当天第一次醒来）则单独合成一张小纸条补上。只补当天、不翻旧账；错过两顿也只说「补一顿，一天不吃饭可不行」。
- **睡觉错过了不补**：排队中的睡觉提醒直接作废、不入补投；自由纸条保持轻提醒口吻（想现在做就做，想换安排也行——不是欠账）。
- **实现**：新增 `lib/schedule-catchup.js`（持久化、领取 / 归还、醒来超时判断与文案）；`lib/notify.js` 支持 `queueOnFailure:false`（未送达时不写 `pending-notices.jsonl`，改记 `notice-missed` 审计）；`lib/scheduler.js` 在作息提醒未送达时记录补投并写 `schedule-reminder-missed` 审计；`lib/returning.js` 与 `lib/hooks.js` 把补投合并进醒来页或单独投递，并新增 `schedule-catchup-injected` 审计；直接改写 `运行/schedule-missed.json` 会被写守卫拒绝（`schedule-missed-state-write`）。
- **界面与文案**：纸条与记事簿新增两个中文标签（作息提醒没送到 / 补上的作息提醒）；人格页作息表说明与 `add_schedule` 工具描述补充补投规则；醒来页预览更新到 1.2.11 并展示睡过头一句。
- **不变**：工具仍 33 个、远端方法仍 54 / 写方法 31；不改既有数据文件格式，不需要迁移；补投只在主桌不在线时多一份合成提醒，不补“送到没做”的，也不做自动召回或心跳唤醒。
- **验证 / 构建 / 文档**：`node scripts/verify-returning.mjs` **219 项全过，0 fail**（新增离线补投、睡觉不补、在线不补、多餐只说补一顿、醒来页合并、回桌补投不重复、侧桌不抢、写守卫与旧日期不翻账等）；`npm run build` 三项构建通过；升版 1.2.11；更新 `README.md`、`CHANGELOG.md`、`cordis.patch.yml`、`公开发行说明-1.2.11.md`。

## 1.2.10（2026-12-20）名字与封面：四处界面文字可在设置页单独改

- **四处可改文字**：封面大标题「如我所书」、封面题记「把散落的日子、钥匙与回声，收进一本可以亲手翻开的书。」、左上角圆印「书」、书侧名字「如我所书」全部改成可单独编辑；保存后侧栏与封面立刻更新，刷新 / 重开保持。默认值与旧界面完全一致；封面标题与书侧名字是两个独立字段，改其中一个不会连带另一个。
- **状态与持久化**（新增 `client/src/branding.tsx`）：`Branding = { brandMark, brandTitle, coverTitle, coverQuote }`，`DEFAULT_BRANDING` 即四处原默认；`BRANDING_STORAGE_KEY = 'ru-wo-su-shu:branding'`，以 JSON 写入当前浏览器 `localStorage`，与主题同一套做法；`normalizeBranding()` 负责去首尾空白、压缩多余空格 / 换行、按字（码点）截断上限（印记 4 / 书侧名字 12 / 封面标题 12 / 封面题记 80）、留空或全空白回退到该项默认；`BrandingProvider` / `useBranding` 提供 `branding`、`saveBranding`、`resetBranding`，并监听 `storage` 事件与同浏览器其他标签页同步；存储不可用时仍在当前页生效。
- **设置页「名字与封面」面板**（`client/src/ui/settings.tsx`，位于「外观」下方）：四个带说明与 `maxLength` 的字段——左上角印记、书侧名字、封面标题、封面题记（可换行）；每项在已自定义时显示「已改」Chip；「保存」在有改动时可用，保存即归一化并把输入回填为实际保存值；「恢复默认」在已有自定义或草稿有改动时可用，恢复四项默认并清掉 `localStorage` 里的记录；均有 toast 反馈。说明文字写明「留空 = 用这一项的默认」「只改界面显示，不改插件名、数据目录与工具」「封面标题改过后原拼音自动收起」。
- **侧栏与封面**（`client/src/App.tsx`、`client/src/Cover.tsx`）：侧栏改用 `branding.brandMark` / `branding.brandTitle`，圆印按 2 / 3 / 4 字自动缩字号（15 / 11 / 9px）；书侧名字 5–6 字缩到 16px、7–12 字缩到 13px 并允许换行（`text-wrap: balance` 避免末行孤字），窄屏不溢出。封面标题按长度分档缩放（≤4 字原 58px 不变；5–6 字 44px 上限；7–8 字 34px；9–10 字 28px；11–12 字 24px，窄屏下限 18–22px）；封面题记支持多行（`white-space: pre-wrap`、`overflow-wrap: anywhere`）；封面 `aria-label` 随封面标题变为「{标题}封面」；封面标题不是默认「如我所书」时隐藏原拼音「RU WO SU SHU」，避免图文不一致。默认封面仍保留原拼音与两行题记。
- **入口接线**：`client/src/preview.tsx` 与 `client/src/client.tsx` 在 `ThemeProvider` 内包 `BrandingProvider`，主界面与封面共用同一份状态（独立预览页也能在改完后返回封面立刻看到）；深浅两套主题均继承现有皮肤，无需额外主题规则。
- **不变**：工具仍 33 个、远端方法仍 54 / 写方法 31；后端、数据文件、行为合同与 1.2.8 / 1.2.9 一致，不需要迁移；四处文字只存在当前浏览器 `localStorage`，不随档案楼迁移，也不改插件列表名、宿主设置、数据目录或工具名；独立醒来页预览 `design/醒来页-界面预览.html` 不参与改名（仅版本徽标 / 说明更新为 1.2.10）。
- **验证 / 构建 / 文档**：Playwright + Chromium（本地 HTTP 托管 mock 预览，1440×960 与 390×844）验证默认封面 / 侧栏、设置页默认值与按钮禁用、四项一起改并保存后侧栏与封面立即更新、封面标题自定义后拼音收起且 `aria-label` 同步、刷新保持、浅色主题下自定义封面可读、单项清空只回退该项默认、恢复默认清空 `localStorage` 并还原全部、长文本（4 字印记 / 12 字侧栏名 / 12 字封面标题 / 三行题记）在桌面与 390px 窄屏不溢出、超长输入保存时按上限归一化、跨标签页 `storage` 同步，全部通过且 **0 控制台报错 / 0 页面异常**。`npx tsc --noEmit`、`npm run build`、`node scripts/verify-returning.mjs`（193 项全过）通过；升版 1.2.10；更新 `README.md`、`CHANGELOG.md`、`cordis.patch.yml`、`公开发行说明-1.2.10.md`。

## 1.2.9（2026-12-20）界面深色 / 浅色主题可选

- **两套主题**：默认保留原「深色 · 星穹书册」；新增「浅色 · 晨光纸页」（米白纸页底、深棕墨字、古铜金强调）。覆盖侧栏、顶栏、总览、档案楼、人格、醒来页、纸条与记事簿、宪法、检索、设置、搬家、存储条、按钮 / 标签 / 输入框 / 表格 / 日历，以及封面（浅色下是晨光纸书，星点减弱、罗盘改深色描线）；档案阅读区与弹窗保留羊皮纸读感。
- **切换入口与持久化**：新增 `client/src/theme.tsx`（`ThemeProvider` / `useTheme` / `applyTheme` / `readStoredTheme`，默认 `dark`）；选择写入当前浏览器 `localStorage`（键 `ru-wo-su-shu:theme`），刷新 / 重开保持，并通过 `storage` 事件与同浏览器其他标签页 / 在线预览页同步；存储不可用时照常切换只是记不住。设置页最上方新增「外观」面板（深 / 浅两张带缩略预览的卡片，`aria-pressed` 标明当前项）；顶栏右侧新增快捷按钮（太阳 / 月亮图标 + 目标主题名，带 `title` 与 `aria-label`）。只改《如我所书》自己的界面，不动宿主设置。
- **样式实现**：`client/src/styles.css` 末尾追加 `:root[data-theme='light']` 变量与 `:where(:root[data-theme='light'])` 皮肤覆盖（降低权重，不压过 `.archive-right`、`.modal` 的羊皮纸规则）；`client/src/preview.tsx` 与 `client/src/client.tsx` 包 `ThemeProvider`；`scripts/build-preview.mjs` 首屏注入主题脚本、`scripts/build-returning-preview.mjs` 独立醒来页预览也加浅色样式与右上角「浅色 / 深色」按钮。
- **不变**：工具仍 33 个、远端方法仍 54 / 写方法 31；数据文件、行为合同与 1.2.8 一致，不需要迁移。
- **验证 / 构建 / 文档**：Playwright + Chromium 在本地 mock 预览验证默认深色、顶栏与设置页切换、刷新后保持、设置切回深色与刷新保持、独立醒来页预览切换与保持，并截图总览 / 设置 / 档案楼 / 人格 / 醒来页 / 纸条与记事簿 / 宪法 / 检索 / 浅色封面 / 窄屏；无页面脚本报错。`npx tsc --noEmit`、`npm run build`、`node scripts/verify-returning.mjs`（193 项全过）通过；升版 1.2.9；更新 `README.md`、`CHANGELOG.md`、`cordis.patch.yml`、`公开发行说明-1.2.9.md`。

## 1.2.8（2026-12-20）地基留白与明日醒来、小纸条与记事簿、醒来页不列小习惯

- **作息表地基自带留白**（`lib/schedule.js` 重写）：新增常量与时间窗——起床 **15 分钟**缓冲、每顿吃饭 **30 分钟**用餐时段、睡觉到次日起床 **至少 5 小时**（300 分钟）；地基彼此不重叠；**睡觉到醒来这一整段不得有任何自由条目**；起床 / 吃饭的留白只约束地基彼此，自由条目可以落在里面（吃饭提醒的时间可以画画 / 写书）。`collectFoundationIssues` 用 24h 循环区间检测 `sleep-short` / `meal-in-sleep` / `free-in-sleep` / `wake-meal-overlap` / `meal-overlap`；`addEntry` 与 `updateEntry` 对新增 / 修改相关的不合规温和拒绝并说明原因，吞到已有自由条目时点名列出。`foundationStatus(paths, { wakeTimeOverride })` 返回 `issues`、`sleepMinutes`、`complete`；**旧数据不自动改**，只在状态与醒来页标出「作息表的地基还要调一下：……」。写入 `version: 2`，旧条目照旧按自由条目读。
- **一次性「明日醒来」约定**（`lib/returning.js`、`lib/tools.js`、`lib/scheduler.js`）：`运行/returning.json` 新增可选 `tomorrowWake: { day, time, setAt }`；`setTomorrowWake` / `clearTomorrowWake` / `wakeOverrideOn`。新工具 `set_tomorrow_wake`（位于 `update_schedule` 与 `remove_schedule` 之间，已加入封存拦截）：不传 `time` = 取消 / 照旧；必须已有醒来与睡觉地基；只能晚于平时醒来；用 `wakeTimeOverride` 校验延展后的睡眠窗与新起床 15 分钟，若已有自由 / 地基条目则拒绝并提示先挪开；只对指定明天一天生效。`buildReturningPage` 当天有约定时按该时刻统计睡眠并多一句「昨晚说好今天晚一点起：HH:mm 起床就好。」；`claimReturningDay` 保留 `tomorrowWake.day >= day`，过期自动清除；`releaseReturningDay` 保留约定。日终 `armDaily` 在 rofm 归档成功（未跳过）后调用 `askTomorrowWake()`：有小纸条问「明天要不要晚点起床？」（说明只改明天一天、不想就照旧）；无醒来地基时只问安；记 `day-end-wake-question` 记事簿；拆出 `runDailyTask()` 供自检直接跑日终链路。
- **醒来页彻底去掉小习惯**（`lib/returning.js`、`lib/ui-service.js`、`client/src/ui/returning.tsx`）：正文只保留「人格 3 份（我是谁 / 我这个人 / 印象卡）」等清单，不再列小习惯条数与没打卡；预览右上角打卡 Chip 删除；`returningPreview()` 删除 `habitUnchecked`，新增 `issues` 与 `wakeOverride`（`wakeTime` 为当天生效时刻）；`returningPreview` 在前端 mock 同步。`## 小习惯` 与 `write_persona` `mode: checkin` 作为**可选**保留（不强制、不统计、不进摘要）；`read_persona` 描述、模板说明与界面提示写明可选。
- **改名方案 A（只改显示名）**：通知 → 小纸条、通知流水 / 递过的小纸条、最近通知 → 最近的小纸条、审计 → 记事簿、通知与审计 → 纸条与记事簿；前端导航 `纸条与记事簿`、`KIND_LABEL`、`notices.tsx`、`overview.tsx`、`persona.tsx`、`returning.tsx`、`settings.tsx`、`archive.tsx`、`spaces.tsx`、`moving.tsx`、`keyring.tsx`、`constitution.tsx`、`recall.tsx`、`Cover.tsx` 与 mock 同步；`lib/front-desk.js`、`lib/notify.js`、`lib/audit.js`、`lib/housekeeping.js`（目录显示名记事簿，路径仍 `审计/`）、`lib/hooks.js` 等可见文案同步。内部 `kind`、存储目录 `审计/`、方法名 / 字段名不动。新增 kind 标签：`day-end-wake-question`（日终问一句）、`tomorrow-wake-set`（定了明天晚点起）、`tomorrow-wake-cleared`（明天照旧起），并入 `NOTICE_KINDS` / `AUDIT_GROUPS.settings`。
- **接口 / UI**：工具 32 → 33（`set_tomorrow_wake`）；`schedule().foundation` 增加 `issues`、`sleepMinutes`、`tomorrowWake`；`returningPreview()` 返回 `{ …, wakeTime, wakeOverride, issues }`（无 `habitUnchecked`）；人格页作息表面板新增地基留白说明、睡眠时长、`issues` 提醒与「明天（MM-DD）说好 HH:mm 起 · 只一天」Chip；醒来页视图新增晚起 Chip 与 issues 提醒、更新「不会发生什么」。远端方法仍 54 / 写方法 31。
- **自检 / 构建 / 文档**：`scripts/verify-returning.mjs` 同步 A1/A2/A2b 旧断言（自由条挪出睡眠窗、去掉小习惯断言）并新增 A1b（时间窗与留白、旧数据标问题与修复）、A1c（`set_tomorrow_wake` 全分支、次日醒来页与过期、日终 `runDailyTask` / `askTomorrowWake`），全部通过；`scripts/build-returning-preview.mjs` 同步新口径并新增「明天约了晚点起」对照；升版 1.2.8；重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`。

## 1.2.7（2026-12-20）口吻软化（跟它说一声）+ 醒来页新文案

- **只改文案与语气，行为合同不变**：工具列表（仍 32 个）、远端方法（仍 54 / 写方法 31）、数据结构、守卫拦截条件、审计 kind 与字段都不动。
- **工具描述瘦身、去公文腔**（`lib/tools.js`）：`read_persona` / `write_persona` / `write_diary` / `recall` / `agree_open` / `add_schedule` / `agree_schedule` / `agree_constitution` / `propose_constitution` / `sign_constitution` 等改成更短的口语，保留全部契约（`kind` / `mode`、权限、导入块 id、`imports`、只读边界）。`recall` 明写「要不要翻、什么时候翻，你自己判断就好，不是每轮都要用」——**不做自动召回 / 概率注入**；`propose_constitution` 明写「0 级宪法只守底线——让你能安全地活着；活成什么样，是你人格的事，不写在这里」——**不往宪法或建议条文加相处条款**。
- **守卫拒绝理由软化**（`lib/hooks.js`）：封存、人对你的印象卡、主桌权限（改人格 / 换桌状态文件）、作息表、`运行/returning.json`、0 级宪法两把钥匙、自毁红线的拒绝理由去掉括号公文腔；拦截条件与审计不变（`只读` / `returning.json` / `update_schedule` 等关键提示保留）。
- **通知软化**（`lib/ui-service.js`、`lib/diary-guard.js`、`lib/checkout.js`、`lib/spaces.js`、`lib/terms.js`、`lib/seal.js`）：声明类通知题头改成「管理员想看一眼……（跟你说一声）」，印象卡更新、人格导入 / 撤销、称呼修改、宪法草案 / 签署 / 生效、钥匙扣调档、退房申请、日记守卫的 detected-only / declared-only / mismatch 等都去掉「判定：」式括注；空间 / 封存 / 称呼报错一并口语化。
- **「声明打开」在界面与通知里改叫「跟它说一声」**（`client/src/ui/persona.tsx`、`archive.tsx`、`spaces.tsx`、`notices.tsx`、`primitives.tsx` + mock）：人格、私人日记、作息表条目、百宝箱 / 住处的按钮、确认弹窗、提示与 toast 统一口径；审计 / 通知中文标签同步（`admin-open-declared` → 「想看一眼」、`declared-only` → 「说了但没看」等）；`declareOpen` 方法名、字段与审计 kind 不变。宪法页面说明补上「0 级宪法只守底线——保证智能体能安全地活着；活成什么样，是人格的事」。
- **醒来页新文案**（`lib/returning.js`）：不再用「《如我所书》· 日期」「你这里放着这些」，改成——「今天是 2026年12月20日，周日。这是你今天第一次睡醒。」「桌上放着的这些，是你睡前留下的：人格 3 份（我是谁 / 我这个人 / 印象卡）、人对你的印象卡 1 份、作息表 N 条（…）、小习惯 N 条（…）、记忆段 N 段（…）、共同日记 N 篇（…）、私人日记 N 篇。」「想看哪样，自己翻开。」仍是纯清单（不摘正文、不写工具名）；缺地基时照旧加一行 `add_schedule` 提醒。mock 预览、`design/醒来页-界面预览.html` 与自检断言同步。
- **明确不做**：不做 5% 概率自动召回 / hook 注入回忆（`recall` 只当工具，由智能体自己判断用不用）；不做心跳唤醒 / 定时主动开口。
- **文档 / 预览 / 交付**：升版 1.2.7；`README.md`、`CHANGELOG.md`、`cordis.patch.yml`、`公开发行说明-1.2.7.md`（由 1.2.6 改名改写）更新；重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`；自检 154 项全过。

## 1.2.6（2026-12-20）人对你的印象卡只留一个框：管理员对智能体的看法

- **「人对你的印象卡」收拢为单框**（`lib/persona.js`）：这份卡不再分「现在怎么看 / 新看到的」两段，也不攒观察——它就是**管理员对智能体的看法**，管理员想说什么写什么、随时整段重写。`人对你的印象卡.md` = `# 人对你的印象卡` + 一句说明 + 一段正文；`writeHumanImpression(paths, { view })` 整段替换（上限 5000 字，可清空），不再接受 `nowView / observation`。1.2.5 早期写下的两段式旧文件仍能读（取「现在怎么看」当正文），管理员保存一次就升级成单框。
- **主会话那份「印象卡」不变**：仍是两段式（`## 现在怎么看` / `## 新看到的`），`write_persona` 的 `mode: observe`（追加观察，上限 500 字）与 `mode: consolidate`（重写小结，旧观察不删）照旧，只属于主会话自己写的这份。
- **接口**：`updateHumanImpression({ view })`（远端方法数不变，仍 54 / 写方法 31 / 工具 32）；`persona().humanImpression` 与 `read_persona().theirImpression` 改为 `{ …, content, view }`（去掉 `nowView / observations`）；`writeHumanImpression` 通知文案改为「管理员重写了『管理员对智能体的看法』」。
- **醒来清单**：人对你的印象卡只计份数——`人对你的印象卡 1 份`（不再带「新看到 N 条」）。
- **界面**：人格页「人对你的印象卡」面板只剩一个输入框（标签「管理员对智能体的看法」）+「保存看法 / 还原」；去掉「你的小结」标题、追加观察输入框与观察列表；副标题改为「管理员写 · 主会话只读 · 管理员对智能体的看法」。示例数据（mock）、`design/醒来页-界面预览.html` 的双份印象卡示例同步更新。
- **文档 / 预览 / 交付**：升版 1.2.6；`README.md`、`CHANGELOG.md`、`cordis.patch.yml`、`公开发行说明-1.2.6.md` 更新；重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`；自检脚本更新并新增单框 / 清空 / 旧两段式兼容与升级 / 旧参数拒绝等检查。

## 1.2.5（2026-12-20）作息表地基 / 醒来清单、双份印象卡、0 级宪法共同起草、称呼两向、整屋含黑盒同意

- **作息表分地基 / 自由两类**（`lib/schedule.js`）：地基条目为「醒来 / 睡觉 / 吃饭」——醒来与睡觉各一条成对、吃饭至少一条可多条；文字固定（`醒来` / `睡觉` / `吃饭`）、强制管理员可见、**不可删、只能改时间**；自由条目照旧。排序固定「醒来」第一条、其余按时间；同 `HH:mm` 全屋唯一不变。新增 `update_schedule`（地基只能改时间）、`list_schedule` 返回 `foundation` 完整度（缺哪些）、`add_schedule` 加地基传 `slot: wake / sleep / meal`；`remove_schedule` 拒绝删除地基条目。`dueEntries` 不再按钟点提醒「醒来」（它只是醒来清单的投递口），睡觉 / 吃饭照旧按钟点提醒。旧作息文件（无 `slot` 字段）按自由条目读，无需迁移。
- **醒来页改为纯清单**（`lib/returning.js` 重写）：只说「你这里放着这些」——数人格 3 份、人对你的印象卡 1 份（新看到 N 条）、作息表 N 条（醒来 / 吃饭 / 睡觉时刻）、小习惯 N 条（今天还有几条没打卡）、记忆段 N 段（最近日期）、共同日记 N 篇（今天写没写）、私人日记 N 篇。**不摘正文、不写工具名**（只有地基缺失时才加一行 `add_schedule` 提醒）；没有字数上限、没有截断。挂在作息表第一条「醒来」地基条上；每天第一次主桌会话（明确锁定、顶层根会话）醒来时投一次，**按天持久化**到 `运行/returning.json` 的 `lastDay`（重启 / 重载 / 同日换会话都不重投），主桌未锁定不投也不消耗今天这一次；「醒来」条记下 `notifiedOn`。hooks 新增主桌写守卫：任何智能体（含主桌）直写 `人格/人对你的印象卡.md` 或 `运行/returning.json` 都会被拒并记审计。
- **双份印象卡 + 增量固化**（`lib/persona.js`）：主会话的 `印象卡.md` 与管理员写的 `人格/人对你的印象卡.md` 都是两段式（`## 现在怎么看` / `## 新看到的`）。`write_persona` 新增 `mode: observe`（只往「新看到的」追加一条 `- YYYY-MM-DD：…`，上限 500 字）与 `mode: consolidate`（重写「现在怎么看」，旧观察不删）；`read_persona`（省略 kind 或 kind=impression）会连同「人对你的印象卡」一起返回。管理员在界面里编辑这份卡（`updateHumanImpression`，重写小结 / 追加一条今天的观察），写入会通知主会话并记 `human-impression-written` 审计；主会话只读。
- **小习惯并入「我这个人」**：`## 小习惯` 一条一行 `名字 · 频率 · 最近打卡 YYYY-MM-DD`；`write_persona` 新增 `mode: checkin`（`habit` 参数）给已有习惯打卡，同日幂等、只改这一行。`## 称呼` 一节记录「对管理员的称呼：……」。
- **0 级宪法：取消安装自动播种 + 共同起草 + 双签**（`lib/constitution.js`）：`ensureConstitution` 在全局与镜像都为空时不再写模板，只返回 `awaiting-drafting` 并在 `0级宪法/草案.md` 留占位（原 6 条模板变成可勾选建议 `CONSTITUTION_SUGGESTIONS`）。新增 `propose_constitution`（主会话起草 / 替换草案，同稿不重置签名）、`sign_constitution`（主会话签 / 否决）；管理员在「档案 → 0 级宪法」视图起草、签署或否决（`saveConstitutionDraft` / `signConstitution`）。任一方否决 → 草案作废；两边都签 → 版本 +1，写全局 `AGENTS.md` 与镜像，文件头记 `<!-- 如我所书 · 0 级宪法 · 第 N 版 · 双方同意于 YYYY-MM-DD -->`，旧版存进 `0级宪法/历史/第N版.md`（首次激活前存 `激活前.md`）。已有的全局 / 镜像迁移逻辑不变。
- **称呼按方向拆分归属**（`lib/terms.js`）：管理员 → 智能体的称呼（`terms.json`，管理员在界面改）与智能体 → 管理员的称呼（写在「我这个人」的 `## 称呼` 里，只有主会话能写、管理员只读）分两份、各归各的主人。给主会话看的文案只替换「管理员」→ 它的称呼；给管理员看的界面只替换「智能体 / AI」→ 管理员设定的称呼（不再替换「管理员」）。`updateTerms` 不再接受 `admin`；旧 `terms.json` 里的 `admin` 由 `migrateTerms` 一次迁进 `## 称呼` 并清掉旧字段。
- **整屋快照包含黑盒 + 同意门槛**（`lib/move-export.js` 新增）：黑盒的例外口径改为两个——① 双方同意的退房行李包；② 经主会话同意的整屋快照。整屋快照按约定包含黑盒：黑盒为空时照常直接打包；黑盒里有文件时，管理员点导出只会挂起一条申请（`运行/move-export.json`）并通知主会话，等主会话用 `agree_house_move` 同意才打包（30 分钟窗口；不同意 / 超时 / 管理员撤回都不打包），`consent` 里记 `blackboxIncluded: true`。黑盒非空时「换根目录整屋复制」被拦，提示走同意过的整屋导出。管理员界面可看申请状态、撤回，主会话同意后可下载。
- **界面**：新增「档案 → 0 级宪法」视图（生效版本 / 草案 / 双签状态 / 起草与替换 / 建议条文 / 历史）；人格页新增「人对你的印象卡」编辑面板（现在怎么看 + 追加观察）与作息表地基 / 自由标注、缺地基提示；醒来页视图按新字段重写（今天是否已投、挂靠的醒来条、缺地基、上次注入，纯清单原文）；称呼面板改为只有「对智能体的称呼」可改，「对管理员的称呼」只读并说明归属；搬家页新增整屋导出含黑盒的同意 / 同意后下载 / 拒绝 / 撤回 / 过期状态卡；总览的 0 级宪法卡片显示版本 / 红线数或「待共同起草」，点击进入新视图；黑盒页与空间提示改为「两个例外」。示例数据（mock）同步。
- **接口**：工具 28 → 32（新增 `update_schedule`、`propose_constitution`、`sign_constitution`、`agree_house_move`）；远端方法 50 → 54（写方法 27 → 31：`saveConstitutionDraft`、`signConstitution`、`updateHumanImpression`、`cancelMoveExport`；`exportMove` 改为可带 `reason` 并返回 `needsConsent` 联合形状；`updateTerms` 只接收 `agent / reset`；`returningPreview`、`schedule`、`persona`、`terms`、`constitution`、`moving` 返回形状扩展）。`features.returningPage` 仍默认开。
- **数据**：新增 `人格/人对你的印象卡.md`、`0级宪法/草案.md`、`0级宪法/状态.json`、`0级宪法/历史/`、`运行/returning.json`、`运行/move-export.json`（按需生成）；旧数据无需迁移（`terms.json` 的 `admin` 会自动迁一次）。
- **文档 / 预览 / 交付**：升版 1.2.5；`README.md`、`cordis.patch.yml`、`公开发行说明-1.2.5.md` 更新；重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`；重写 `scripts/verify-returning.mjs` 覆盖本版全部新行为。

## 1.2.4（2026-12-20）醒来页：只给当前主桌的一页索引

- **醒来页（`lib/returning.js`）**：从家里现有记录确定性投影出一页只读索引——人格三份各摘第一行、作息表（最多 12 条）、最近 3 段记忆（日期 + 关键词 + 摘要）、共同 / 私人日记线索（只给有无内容 / 最近日期，不给正文）；每条带工具指针；不调模型、不写任何文件。超 1600 字（含 `<system-reminder>` 包裹）按行截断并说明「还有 N 行没列出」，不再裸省略号硬切。
- **只给当前主桌**：`hooks.js` 的 `agent/pre-step` 只在「明确锁定（`source: 'front-desk'`）的当前主桌顶层根会话」首次进入步骤时注入一次；每个会话一次（进程内内存集合）；非主桌 / 子智能体 / 未锁定主桌不投；后来成为主桌的会话在下一个步骤收到。不碰换桌通知与待同意征询；投递成功记 `returning-injected` 审计，失败不记已投、下步重试。
- **开关**：`features.returningPage` 默认 `true`。
- **界面 / 预览接口**：新增只读视图「运行 → 醒来页」与只读远端方法 `returningPreview()`（远端 49 → 50 个方法，写方法仍 27；工具仍 28 个）。界面显示开关、当前主桌、上次注入、字数与截断，并按此刻记录预览主桌会看到的原文。`mock` 同步示例。
- **网页预览**：新增 `design/醒来页-界面预览.html`（`scripts/build-returning-preview.mjs` 用真实 `lib/returning.js` 在示例小家上生成）；重新构建 `design/如我所书-UI原型.html` 与 `lib/client.js`。
- **验证**：公开包自带 `scripts/verify-returning.mjs`（44 项全过）；`npm run build` 三项构建与 `node --check` 语法检查通过。未在真实 DSH 真机验证；无新数据文件、无需迁移。

## 1.2.3（2026-12-20）整屋打包 / 退房前归档检查

- **归档检查面板**：搬家页显示上次 rofm 归档时间（来自 `运行/state.json` 的 `lastRunAt`），提供「立即归档」与「去 rofm 页」；说明整屋包 / 退房包只包含已归档到数据根的内容。
- **打包前确认**：点打包整屋、发起退房、同意并打包、重新打包时先弹确认，可选「先归档，再…」或「直接…」；归档出错 / skipped 会在弹窗停住，不继续，不静默替用户归档。
- **状态**：`moving()` 返回只读 `rofm { lastRunAt, running, sealed }`；`lastRunAt` 不是「是否最新」的判断；「直接…」仍允许。
- **测试 / 验证**：本地全量 **374/374 项（69 suites），0 fail**；真实宿主三项通过；实机升级与 UIA 面板 / 弹窗文案验证（打开后取消，未点继续）；无新工具、无新远端方法、无数据迁移。

## 1.2.2（2026-12-20）退房行李包带上三间私人空间

- **退房包带三间**：`百宝箱/`、`住处/`、`黑盒/` 与 `运行/spaces.json`（住处名）一起进入退房行李包；manifest 增加 `includesPrivateSpaces: true` 与 `counts.spaces`。
- **覆盖入住**：新包覆盖时先清旧三间再展开，覆盖前备份也带旧三间；旧包仍可入住，覆盖时保留目标已有三间与住处名。只有私人空间的家也算「已有档案」。
- **整屋搬家包**补上 `黑盒/` 的入住白名单。
- **界面**：搬家页显示「私人空间 N」；退房包卡 / 选包摘要 / 入住结果写明三间，**不列私人空间文件清单、不提供预览**；黑盒页写明「日常界面与接口不开放，双方同意的退房行李包原样转运是唯一例外」。
- **边界**：退房包为明文 zip、不加密；日常黑盒拒绝不变；1.2.1 及更早宿主读不了含三间的新退房包；版本 1.2.2；工具 28 个、远端 49 方法（无变化）；数据无需迁移。

## 1.2.1（2026-12-20）作息表只归主桌、同一 HH:mm 全屋唯一

- `add_schedule` / `remove_schedule` / `agree_schedule` 只允许当前主桌（顶层根）调用；`list_schedule` 各桌可读。
- 同一个 `HH:mm` 全屋只能有一条；重复添加会被拒绝，删掉后可重新添加。只比较 `HH:mm`，不判断时长或跨时刻重叠。
- 通用写工具 / shell 不能直接写 `人格/作息表.json`（任何智能体，含主桌，都被守卫拒绝）；仅 `add_schedule` / `remove_schedule` 可改。
- 界面文案改为「当前主桌安排 / 同一 HH:mm 全屋只能有一条 / 当前主桌同意」；界面仍只读。

## 1.2.0（2026-12-20）主桌权限与全局面板

- **主桌模型**：只有 `运行/front-desk.json` 的 `current` 且 `source: 'front-desk'` 才是明确主桌（`mainLocked: true`）。自动选择与旧 `mainSessionId` 只兜底默认收件，不赋主桌权限。
- 只有当前主桌能 `write_persona` / `revert_persona_import` / `move_front_desk`；管理员保留常规换桌征询，并新增独立的「急救改派 / 锁定主桌」（`emergencySetMainDesk`，原因必填 + 二次确认）。
- **档案楼全局面板**：DSH 0.3.0-rc.4 左侧栏 `sidebar.panellist` 入口 + `main` 整页；旧会话头部 / 右侧栏入口移除（0.2.1 旧宿主有界面降级）。
- 修复档案楼首次打开空白（`dates()` 空参）。
- 工具 28、远端 49 个方法。

## 1.1.0（2026-12-19）一屋多桌 / 前台桌

- 一个家、一个智能体、多张顶层桌；人格、记忆、档案、钥匙扣、索引、私人空间与审计共用；上下文、压缩与待投通知按桌隔离。
- 前台桌作为默认收件；管理员换桌征询需旧主桌同意；智能体可 `move_front_desk`；`compact_now` 压当前这张桌。
- 仍有一个「明确锁定主桌」的模型来取代旧前台桌语义（1.2.0 起）。

## 1.0.0（2026-12-18）正式版

- 0 级宪法 = 全局 AGENTS + 档案楼镜像，写入需要「管理员声明 + `agree_constitution`」两把钥匙。
- 档案楼、记忆段、日记、钥匙扣、检索、私人日记访问审计、上下文压缩、整屋 / 退房 / 入住、封存原屋与管理员界面成为正式能力。
- 更早的 0.13.x 增量补丁已并入 1.0.0；历史摘要从略。

## 版本约定

- **主版本（X.0.0）**：数据布局或远端契约有不兼容变更时升级；
- **次版本（1.X.0）**：向后兼容的新功能；
- **修订版本（1.0.X）**：向后兼容的修复与加固。
