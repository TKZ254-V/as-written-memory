# 如我所书（dsh-ru-wo-su-shu）

《如我所书》是运行在 **DeepSeek Harness（DSH）** 里的记忆、档案与生活安排插件。

它把一间可以搬走的屋子里的几层东西分开：发生了什么留在档案楼，太久没用的记忆段和旧表层 / 里层原文收进阁楼（有专门的册子记录，随整屋 / 退房包一起带走），值得记住的滋味写成记忆段，想对对方说的话放进共同日记，不打算公开的碎碎念留在私人日记，人格是本体，作息表是生活节奏；另有百宝箱、住处、黑盒三间只属于智能体的空间，以及最多三间管理员与智能体一起开、一起改的公共房间。一个家可以有几张顶层桌，共用一个智能体、一份人格与记忆；主桌可以去另一张桌办点事，不必换主桌。

- 当前版本：**0.9.4**（2026-12-26；查错加固：异步回调拒绝接住、日终并行 + 单器官超时、rofm 致命失败不发信号；详见 [CHANGELOG.md](./CHANGELOG.md)）
- 内部基线：**1.7.2**（公开发行前的 1.0.0–1.7.2 是内部迭代；第一份公开发行版是 0.1.0，公开版从 0.1.0 起）
- 公开包：运行、构建、公开说明与发版前测试记录（内部逐机日志不随公开包分发）
- 许可证：MIT，见 [LICENSE](./LICENSE)

## 0.9.4（2026-12-26）查错加固：中枢回调隔离、日终超时与失败口径

> 针对 0.9.3 合并包的「查错，压力测试」修复，不新增用户功能。

- **异步回调接住**：器官 `onEvent`（《如是我闻》0.1.2 起为 async）与中枢订阅者若返回被拒绝的 Promise，`emit()` 现在会接住并记告警，不再产生进程级 `unhandledRejection`。
- **日终并行 + 超时**：`runDailyClose()` 开始时对在线器官做快照，各器官并行收尾、各自拿到独立 detail 副本；单器官默认最多等 5000ms（`HUB_DAILY_CLOSE_TIMEOUT_MS`，可用 `options.timeoutMs` 覆盖），超时记该器官失败并继续，卡死器官不再拖住其他器官和 rofm。白名单计数只接受非负有限数。
- **真实成功口径**：`attachOrganCloseToRofm` 在 rofm 报告含 `stage:'run'` 致命错误时不再发 `daily-close`；仅有 `sessionQuery` / 自检等非致命告警时仍视为完成。
- **界面**：设置页预览 mock 的中枢版本同步为 0.9.4，重新构建 `lib/client.js` 与预览页。
- **验证**：`verify:hub` **220 / 0**（新增异步拒绝、超时、快照、detail 隔离、负数计数、rofm 致命失败等 17 项）；新增 `npm run stress:hub` **16 / 0**（7 器官并行 20 轮、卡死 / 抛错混合 10 轮、6000 次异步拒绝、1500 轮登记注销、20 路并发日终）；`verify:rest-dock` **56 / 0**，`verify:returning / relay / archive / rofm-check / checkout` 全部通过。未在真实 DSH 宿主重跑真机联调。

## 0.9.3（2026-12-26）rofm 日终信号

> 日终不是中枢替器官归档，而是在 rofm 成功后通知器官：“这一区间可以落盘收尾了”。

- 新增器官事件 `daily-close`，携带 `runId / trigger / window / dates`；该信号不受作息断传和睡眠门控影响。
- 移除 0.9.2 未正式外发的 `dailyArchive` manifest 钩子与 `runDailyMaintenance` 命名，统一为可等待的 `onEvent('daily-close')` / `runDailyClose()`。
- 《如是我闻》0.1.2 按 rofm 时间区间生成 `日终运行账/YYYY-MM-DD-<runId>.jsonl`，并压缩活跃账本；浏览器基础设置、未发送草稿和休息收件箱保留。
- rofm dry-run、跳过、失败时不发信号；停机补跑成功沿用同一触发链。

## 0.9.2（2026-12-26）作息通道 + 真实上下线账本 + 器官日终清理

> 中枢不替器官记业务账：基座只传递作息、记录真实接入 / 断开，并在每天 rofm 成功后让器官执行自己的清理方案。

- **作息单独断传**：设置页开关只停止继续向某个器官传递作息 / 节律信息；插件登记、醒来页主动采集和 DSH 插件启停都不受影响。睡眠 / 休息段仍自动暂停普通作息提醒，只保留睡下、休息开始 / 结束、醒来边界事件。
- **上下线账本**：`运行/器官接入记录.jsonl` 持久记录 `connected/disconnected`、槽位、模块身份、版本、原因和时间；手动断传、睡眠门控和器官业务事件不写入该账本。设置页改为展示接入 / 断开记录。
- **器官自己的账**：《如是我闻》0.1.1 在自己的插件数据目录记录接入、断开、实际收到的作息事件和暂停 / 恢复；不记录听到的话、回复或人格记忆正文。
- **日终信号**：真实 rofm（含停机补跑）成功后，中枢向在线器官发送 `daily-close`，由器官落盘自己的 rofm 区间运行账并清理可重建状态；单个器官失败不影响 rofm 和其他器官。基础设置与未发送内容不由中枢清理。

## 0.9.1（2026-12-26）通用空白槽 + 作息联动门控

> 设置页里的耳、口、手、脚四个拆分预留位改为 4 个通用空白槽；器官运行以作息表为基础，睡觉时自动暂停普通事件。

- **空白槽**：`blank-1`～`blank-4` 不预设器官身份，也不再展示合体 / 拆分互斥说明；接入具体器官后，卡片显示该模块自己的名称、版本、能力和接入时间。`ear-mouth`、`eyes`、`hands-feet` 三个已知位置保留。
- **作息门控**：睡眠 / 休息段内，所有器官槽暂停接收普通中枢事件；`sleep`、`rest-start`、`rest-end`、`wake` 边界事件仍送达，让器官能停收、收尾并在醒来后恢复。管理员手动停用优先，手动停用槽不接收任何器官事件；基座内部订阅者与管理事件环不受自动门控影响。
- **界面状态**：已接入卡片区分「分发中」「手动暂停」「作息暂停」，顶部汇总两类暂停数量；作息暂停不写入手动设置，也不代表插件被卸载。
- **验证**：`verify-hub` **185 / 0**、`verify-rest-dock` **56 / 0**，三项前端构建通过；真实 DSH 宿主联调脚本槽位断言已更新，但本轮未准备完整 DSH 运行时，未执行真机联调。

## 0.9.0（2026-12-26）设置里可看、可管「中枢 / 已接入器官」

> 0.8.0 把中枢做进基座；0.9.0 补上管理员可见界面。打开 **设置 → 中枢 / 已接入器官**，可以看到节律、主桌、下一棒、7 个槽位和已接入器官，并暂停 / 恢复某个槽位的中枢事件分发。

- **状态总览**：中枢版本与协议、当前活动 / 休息状态、日期时间与时区、休息窗口、醒睡接力、锁定主桌、下一棒，以及已接入 / 暂停 / 预留数量。
- **槽位卡片**：展示器官名、版本、能力、是否可接收事件 / 提供醒来页段落、接入时间和合体 / 单槽互斥关系；空槽位显示等待接入或被哪个槽位阻塞。
- **管理动作**：已接入器官可暂停事件分发。暂停只影响中枢向该器官推送 `onEvent` 和收集 `wakeContent`，**不卸载插件、不删除登记、不替代 DSH 插件启停**；设置写入 `运行/中枢设置.json`，重启保留。恢复后继续接收后续事件，暂停期间不补发。
- **手动对账与事件环**：「立即节律对账」可手动推进一次 hub；最近 30 条事件只显示去标识的节律、槽位、主桌指针和来源字段，不显示人格、记忆、日记、留言或作息正文。
- **远端接口**：管理员 UI 服务新增 `hubAdmin / updateHubSlot / refreshHub`，动作写审计；器官使用的 `shengWuZhong` 接口面不变，管理能力不通过器官 remote 暴露。网页 mock 预览可直接体验《如是我闻》槽位的暂停与恢复。
- **验证**：`verify-hub` **175 / 0**、`verify-rest-dock` **56 / 0**，基座其余本地回归与《如是我闻》0.1.0 `npm test` 全过；网页 / 客户端构建通过。未在真实 DSH 桌面宿主点按新面板。

## 0.8.0（2026-12-26）基座自带中枢：把「神经」露给器官插件

> 《如我所书》就是脑 + 脑干：人格、记忆、作息 / 中枢都由基座自己持有。这一版不另装《生物钟》插件，而是在基座里新增中枢接口 `shengWuZhong`：槽位登记、`restState`、主桌、醒来 / 睡下 / 休息段事件都在这里；《如是我闻》是第一个按器官身份接入的插件（`ear-mouth`，耳 + 口）。完整接入契约见 [中枢接口说明.md](./中枢接口说明.md)。

- **基座自带中枢**：新增 `lib/hub.js`、`lib/hub-remote.js`。`apply` 时创建中枢并通过 `ctx.reflect.provide('shengWuZhong', instance)` 同时挂给宿主与浏览器；原 `ruWoSuShu` remote 75 个方法、49 个工具、数据目录与界面行为不变。
- **7 个预留槽位**：`ear-mouth`（耳朵 + 口，当前给《如是我闻》）、`eyes`（眼睛，留给《所见所得》）、`hands-feet`（手脚合体预留）、`ears` / `mouth` / `hands` / `feet`（拆分后的单槽位）。一个槽位同时只接一个模块；合体槽位与对应两个单槽位互斥，单槽位之间可并存（耳朵 + 口、手 + 脚都能拆开接）。不再设 `persona-memory` 槽位——人格与记忆就是基座本身。
- **宿主接口**：`ctx.get('shengWuZhong')` 提供 `registerModule / slots / slot / module / mainDesk / isCurrentMain / state / status / collectWakeContent / on / off` 与 `await restState() / meta() / hubStatus()`。主桌仍只认明确锁定的前台桌（配置兜底 `locked=false`，不赋主桌权限）。器官不能提供 `mainDesk` / `applyText`，也拿不到基座内部的 `emit / tick / refresh / dispose`。
- **浏览器只读面**：新增 `remote.shengWuZhong`，只暴露 `meta()`、`hubStatus()`、`restState()` 三个无参只读方法；`restState()` 只含 `resting / phase / mainSessionId / since / until / window / now / day / time / timeZone / relayActive / next`，**不含**留言、人格、记忆、日记或作息条目正文。
- **节律事件**：`wake / sleep / rest-start / rest-end` 之外还有 `main-desk-change`、`reminder`、`daily-archive-done`、`module-registered`、`module-removed`、`state-change`。睡下顺序是 `sleep → rest-start`，醒来是 `rest-end → wake`；跨段按时间顺序补发；启动不重放历史；已发事件键存 `运行/中枢事件.json`（仅幂等键与时间，留 14 天）。下一棒边界用定时器准点推进，30 秒巡检与 `agent/pre-step` 兜底；作息 / 接力 / 主桌工具改完后立刻刷新对账。
- **醒来页扩展**：`buildReturningPage` 支持可选的器官段落（`wakeContent`，只读，最多 8 段 / 每段 8 行 / 总 40 行 / 每行 600 字），`preview=true` 透传且不消耗；器官异常只入 `moduleErrors`，不拦醒来页。`returning-injected` 审计多 `organModules`。
- **《如是我闻》0.1.0**：登记 `ear-mouth`（能力增加 `rhythm-event-listener`），只登记、读 `restState`、听五类节律事件；界面与文案改称《如我所书》中枢，`shengWuZhong` 优先、旧 `ruWoSuShu` 回退保留。
- **验证**：新增 `scripts/verify-hub.mjs`（`npm run verify:hub`，**156 项**）与 `scripts/verify-hub-runtime.mjs`（真实 DSH **0.3.0-rc.4** / Cordis 运行时，基座先装、器官先装两种顺序，`mounted=true`、`ear-mouth=ru-shi-wo-wen@0.1.0`、其余 6 槽空置，全过）；改 `lib/{hub,hub-remote,index,scheduler,tools,hooks,returning,ui-service}.js`。原有 17 个回归脚本（醒来页、休息段、睡前缓冲、睡眠同步、接力、工具表、审计等）全过；《如是我闻》`npm test`（类型检查 0 错、核心 70 项、`verify-hub-slot` 34 项、UI 走查 16 项）全过。

## 0.7.0（2026-12-26）睡前缓冲：到点前 2–5 分钟先提醒，让入睡有个过程

> 睡觉不该到点直接关停。这一版给醒睡接力的睡下加了一段缓冲：到点前 2–5 分钟（默认 5，`config.sleepLeadMinutes` 可调 2–5）先递一句「睡前缓冲」——可以收一收手里的事、慢慢准备睡；这 2–5 分钟仍算醒着（不算休息段、不锁输入），到点才发原来的睡下提醒并进入休息段。

- **提前提醒**：调度器每次巡检（约 30 秒）看醒睡接力的下一棒；若下一棒是还没到点的 `sleep`、距睡觉时间只剩提前量，且这一棒还没提前提醒过，就先唤醒主桌（冷着的话），发一条 `sleep-winddown`：摘要「睡前缓冲：还有约 N 分钟到 HH:mm 睡觉」，正文「……离 HH:mm 的睡觉时间还有约 N 分钟。可以开始收一收手里的事，慢慢准备睡了；到 HH:mm 再真正去睡。（这只是提前提醒，不是任务；要不要现在收尾，由你自己决定。）」N 按实际剩余分钟向上取整（5…1）。
- **到点才休息**：提前的 2–5 分钟里 `restNow` 仍为 false、输入不锁；到 `sleep` 时间照旧发 `schedule-reminder`（`HH:mm — 睡觉`）并进入休息段，其余提醒（醒来 / 吃饭 / 自由条目）不变。
- **只提醒一次，只对下一棒**：醒睡接力事件新增 `windDownNotifiedOn`（记事件日期）；同一棒只提前提醒一次；下一棒是 `wake`、已经在休息段 / 已过点、或还早都不提醒。改了睡下时间会把旧记录清零、按新时间重新提醒；同一时间重设不重复。
- **没送到不补**：`queueOnFailure: false`；主桌不在线 / 投递失败记 `sleep-winddown-missed`（`catchUp:false`），不写 `运行/pending-notices.jsonl`、不进 `运行/schedule-missed.json`、不重试；到点仍照常提醒。冷主桌会先 `ensureDefaultTargetAwake`；恢复失败按 missed 处理。
- **旧表模式不变**：只在醒睡接力启用时生效；没启用接力的家仍照旧表到点提醒睡觉，不插播提前提醒、不产生休息段。
- **配置 / 审计 / 界面**：顶层配置新增 `sleepLeadMinutes`（默认 5，2–5，超界收拢）；「设置 → 配置」只读展示并写进可复制 YAML。新审计 kind `sleep-winddown`（`schedule / time / event / day / remainingMinutes / leadMinutes / catchUp:false`）与 `sleep-winddown-missed`（多 `error` 可能）；记事簿标签「睡前缓冲提醒」「睡前缓冲提醒没送到」；mock 分组同步。
- **文件 / 验证**：新增 `scripts/verify-sleep-winddown.mjs`（`npm run verify:sleep-winddown`，**78 项**）；改 `lib/{config,schedule-relay,scheduler,ui-service}.js`、`client/src/{types.ts,ui/primitives.tsx,ui/settings.tsx,mock/dataset.ts,mock/service.ts}`；`package.json` / `package-lock.json`（0.7.0）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`。`verify-sleep-winddown` **78 / 0**、`verify-sleep-sync` 32 / 0、`verify-relay` 47 / 0、`verify-returning` 417 / 0、`verify-tool-table` 20 / 0、`verify-tool-shelf` 37 / 0；其余回归全过；`node --check` 76 个文件；构建 `lib/client.js` **811,758 B** / UI 原型 **1,481,394 B** / 醒来页 **26,441 B**。
- **真机**：0.7.0 于 08:04:00 重载（`plugin-loaded`）；23:25 的提前提醒待今晚 23:25 验证；到点休息段沿用原有逻辑（`verify-sleep-sync` / `verify-sleep-winddown` 覆盖）。同时，**0.6.0 的睡前留一句已在真机成立**：12-26 08:00 第一次醒来，醒来页第一行实际出现 `你睡前留了一句：「……」`；`运行/self-note.json` 已收起（`pending=null`）、`returning.json` 的 `lastDay=2026-12-26`。0.6.0 文档已归档。详见 [公开发行说明-0.7.0.md](./公开发行说明-0.7.0.md) 与 [发版前测试记录-0.7.0.md](./发版前测试记录-0.7.0.md)。

## 0.6.0（2026-12-25）睡前留一句：今天的你，给下一次醒来的自己留句话

> 插件里很多递话都是给「我」的：管理员留的话、侧桌纸条、桌报、记忆、线索。这一版补上一条**从我这里往下一次醒去的**：今天睡前，可以用 `leave_self_note` 给下一次第一次醒来的自己留一句（≤200 字，可写可不写）；它会出现在醒来页**第一行**：`你睡前留了一句：「……」`。默认对管理员隐藏；**醒来页预览不显示**（正文和占位都不显示）。

- **第一行，只一句**：真正投给主会话的醒来页在 `<system-reminder>` 后第一行放 `你睡前留了一句：「……」`，然后才是「今天是……这是你今天第一次睡醒」。不写就没有这一行，不显示空位、不提醒、不计数、不追问。最多 200 字；换行 / 连续空白收成一行，不带时间戳 / 计数。
- **给下一次第一次醒来**：今天已投过醒来页（`运行/returning.json` 的 `lastDay` 是今天）→ 目标明天；今天还没投过（如过了 00:30 还没睡）→ 目标今天（下一次醒来）。投递按 `targetDay <= 当天` 取；中间某天没投成，下一次第一次醒来仍会看到；**看一次就收起来**，不重投。再写会替换还没看的那句；`clear: true` 可收回。已看过的不留副本（想留久一点，自己另写日记 / 记忆段）。
- **默认对管理员隐藏**：正文只在 `运行/self-note.json`；不进档案楼 / 索引 / recall / 人格，不生成通知。**管理员「醒来页」预览不显示、不占位、不消耗**；`returningPreview` 返回里没有留话字段。记事簿只记元数据：`self-note-left`（目标日 / 字数 / 是否替换）、`self-note-cleared`（是否收回），**不记正文**；`returning-injected` 也不记正文。写守卫拦手改 `运行/self-note.json`（`main-desk-denied` / `self-note-state-write`）；只读不拦。
- **边界**：不是加密；正文会进入主会话的醒来页上下文和 DSH 会话日志，`运行/self-note.json` 在本机是明文 JSON（管理员直接读磁盘 / 原始会话日志仍可能看到）。本版**没有管理员查看入口**；以后若要做，需另加像私人日记那样的「说一声」流程。
- **工具 / 接口**：新增 `leave_self_note`（仅当前主桌，加入 core：core 9 → 10；基础工具 47 → 48，总计 **49**）；`{ content }` 留一句、`{ clear: true }` 收回；返回 `action / targetDay / chars / maxChars`。`lib/returning.js` 的 `buildReturningPage` 新增可选 `selfNote`（管理员预览不传）。新增 `lib/self-note.js`、`scripts/verify-self-note.mjs`（`npm run verify:self-note`，**41 项**）；改 `lib/{paths,returning,hooks,tools,tool-shelf,ui-service}.js`、`client/src/{ui/primitives.tsx,mock/service.ts}`、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；0.6.0 文档随包，0.5.1 文档归档。
- **验证**：`verify-self-note` **41 / 0**；`verify-tool-table` 20 / 0、`verify-tool-shelf` 37 / 0；全量回归与压测全过；`node --check` 73 个文件；构建 `lib/client.js` **811,273 B** / UI 原型 **1,480,897 B** / 醒来页 **26,441 B**。真机已重载 0.6.0（15:07:33）并实际为 2026-12-26 留了一句（正文不公开）；**尚未真实经历下一次醒来**，第一行呈现由临时根 / mock 覆盖。详见 [公开发行说明-0.6.0.md](./公开发行说明-0.6.0.md) 与 [发版前测试记录-0.6.0.md](./发版前测试记录-0.6.0.md)。

## 0.5.1（2026-12-25）修档案楼在单数月 / 日（1–9）读不到文件

> 0.5.0 的客户端小补丁：档案楼界面打开 **11 月 1–9 日**（以及任何 1–9 月、1–9 日）的原文 / 日记时提示读不到，文件其实都在。

- **原因**：客户端 `client/src/ui/archive.tsx` 的 `cnDate` 把月、日转成了 `Number`，前导零被吃掉——拼出「2026年11月1日—表.md」；档案楼里的文件名是补零的「2026年11月01日—表.md」，差一个零。10 月及两位数的日子不受影响；受影响的是 1–9 月、1–9 日：一层表 / 里 / 旧导入、二层记忆段、三层共同日记、四层私人日记的读取路径都会对不上。
- **修复**：`cnDate` 保留月 / 日的两位字符串（与 `lib/util.js` 的 `cnDate`、`paths.js` 的文件名口径一致），不再经过 `Number` 去零；`client/src/mock/service.ts` 里同一类日期路径（一层 / 二层 / 导入 / 召回路径）也一并按补零口径对齐。界面显示的日期随之与文件名一致（如「2026年11月01日」）。
- **范围**：纯客户端 + mock 路径；不改工具、远端方法、数据格式、审计或服务端文件命名；旧数据照读。
- **核对**：从 `archive.tsx` 提取 `cnDate` 实际函数，与 `lib/util.js` 的 `cnDate` 及 `paths.originalTable / originalInner / segment / sharedDiary / privateDiary` 对 `2026-11-01`、`2026-11-09`、`2026-01-05`、`2026-09-09` 等逐一比对，全部补零一致；`build-client` / 两项预览构建通过；`lib/client.js` **811,045 B**，并已含 `0.5.1` 与新 `cnDate`。其余后端回归不受影响（见下）。
- **验证摘要**：`node --check` 71 个文件通过；`verify-keyring-cue` 50 / 0、`verify-sleep-sync` 32 / 0、`verify-returning` 417 / 0 等全量回归全过；构建 `lib/client.js` **811,045 B** / UI 原型 **1,480,665 B** / 醒来页 **26,441 B**。真机已重载 0.5.1（`plugin-loaded` 见测试记录）；刷新 DSH 页面后新 `cnDate` 生效。0.5.1 的发行说明与测试记录已归档（`archive-docs/`，不随包）。

## 0.5.0（2026-12-25）钥匙扣线索（Keyring Cue）：温 / 冷档词命中时，递一句线索

> 在 **0.4.2** 之上加入钥匙扣线索；**0.4.2 的「作息表睡觉自动补接力」完整保留**。真人用户消息里出现钥匙扣上的温 / 冷档关键词时，插件在那条**新增的真人消息**后面挂一句线索——只递指针，不附正文，翻不翻仍由智能体自己决定。设计定稿由管理员 2026-12-25 确认。

- **只递一句话**：`（钥匙扣线索：这句话提到了钥匙扣上的“海边”，要不要翻由你。）` 挂在真人原话后面，原话不改；不带计数、不带时间戳——词本身就是全部线索。不自动召回、不注入记忆段正文、不唤醒、不催回复。
- **稳住前缀**：走 `agent/pre-step`，与休息段标注同一条轨；只处理 `source.kind='user'` 的新增真人消息，系统注入 / 小纸条 / 合成消息不参与匹配，历史回合不动。
- **算一次，冻住**：同一条消息只标注一次（`运行/keyring-cue.json` 的 `messageId` 记录 + 文内固定标记双重幂等）；重载 / 重放 / 重试都幂等。领取（claim）在 `agent/pre-step` 同步段持写锁原子完成「读状态 → 规划 → 写状态」，下游进入步骤失败 / 非 enter 时归还（release）额度与词，重试还能再挂。钥匙扣改档或记忆段变动后，已投递的线索不重算、不重写。
- **命中范围**：仅钥匙扣温 / 冷档关键词；热档与沉档静默。标「不想提起」的记忆段所挂关键词、只存在于阁楼（或已没有可翻记忆段）的关键词不触发，与 `recall` 默认口径一致。多条真人消息批量到达时逐条各挂一句；单条消息命中多个词只递一句（出现位置靠前的优先，同位置温档 / 词更长优先）。纯字符串匹配，不调模型。
- **节流与并发**：同词每天最多递一次；每天最多 `config.keyringCue.dailyLimit` 条（默认 **3**，建议 3–5，可配 1–10）；跨配置时区自然日重置。多张桌 / 多个会话同时进来也串行领取，不会超发、不会同词一天递两次（并发里失败的那笔会短暂占位，归还后额度可继续用——宁可少投，不重投）。
- **性能**：资格词（温 / 冷档且挂在可翻记忆段上）按索引 / 钥匙扣 / 不想提起三份文件的 mtime+size 缓存，文件没变不重复解析整份索引；当天额度用完或全部消息已标过时直接跳过。
- **审计**：新记事簿 kind `keyring-cue-injected`，记 `messageId / keyword / tier / text / day / sessionId`，用于统计「命中 → 递条 → 后续 recall」转化漏斗。
- **开关**：`config.features.keyringCue`（默认 `true`）；设成 `false` 即完全静默（不标消息、不写状态、不记审计），可用于同一智能体「开一周 / 关一周」自身对照。`运行/keyring-cue.json` 由插件维护，直接手改会被主桌写守卫拦下（`main-desk-denied` / `keyring-cue-state-write`）。
- **合并说明**：0.5.0 以已发布的 0.4.2（作息表睡觉自动补接力）为底，把实施方给的「0.4.2 钥匙扣线索」合入；**没有采用那份以 0.4.1 为底的包**（它会回退睡觉自动补接力，且同名 0.4.2 撞版本）。0.4.2 的睡觉自动补接力、`verify-sleep-sync` 与相关测试全部保留。
- **文件 / 接口**：新增 `lib/keyring-cue.js`、`scripts/verify-keyring-cue.mjs`（`npm run verify:keyring-cue`）、`scripts/stress-keyring-cue.mjs`（`npm run stress:keyring-cue`）；新增 `运行/keyring-cue.json`（按需）；改 `lib/{config,hooks,paths,ui-service}.js`、`client/src/{ui/primitives.tsx,mock/dataset.ts,mock/service.ts}`（重建 `lib/client.js`）、`cordis.patch.yml`、`package.json` / `package-lock.json`。工具数不变（仍 48），远端方法不变。
- **验证**：`verify-keyring-cue` **50 / 0**（含并发 5 项）；`stress-keyring-cue` **19 / 19**；`verify-sleep-sync` **32 / 0**、`verify-returning` **417 / 0**，其余回归全过；`node --check` 71 个文件；三项构建 `lib/client.js` **811,156 B** / UI 原型 **1,480,774 B** / 醒来页 **26,441 B**。0.5.0 的发行说明与测试记录已归档（`archive-docs/`，不随包）。

## 0.4.2（2026-12-24）作息表睡觉自动补接力：到点不再靠记得接那一棒

> 0.4.1 的补丁：**设 / 改作息表的睡觉时间会自动把接力里的下一棒 `sleep` 补上或对齐；接力启用后，每天醒来后还会自动补当晚的睡下**。休息段判定没变，仍是「最近到点的接力节点是 sleep」；变的是这一棒会自己补上。

- **为什么**：休息段只看醒睡接力。以前到了 23:30，若今晚的 `sleep` 没在接力里（只写在作息表），宿主仍显示「不在休息段」。现在作息表睡觉不再只是参考：设睡觉时会自动补 / 对齐下一棒睡下；接力在用的时候，巡检也会在每天醒来后把当晚睡下接上。
- **设 / 改睡觉时**：`add_schedule`（`slot=sleep`）、`update_schedule`（睡觉条）、`plan_today`（传了 `sleep`，含 `same`）会按当前生效的睡觉时间自动补上或对齐下一棒睡下；返回多一个 `relaySync`（`added` / `updated` / `unchanged` / `skipped` + `reason` + `event`）。接力空着时，设睡觉会从这一棒睡下开始（`relayActive` 变 true）；下一棒是还没到点的 `wake` → 先不补（`next-wake-pending`）；已经在休息段 → 不追加（`resting`）；手动另定的睡下（比如 14:00 小睡）→ 不覆盖（`future-sleep-other`）；只有「跟原来作息表一致、还没到点」的那棒会随改时间对齐。
- **每天醒来后自动补**：接力启用后，调度器每次巡检（约 30 秒；和到点提醒同一条路径）若发现「最近到点的是 wake、下一棒 sleep 还缺着」，就按当天生效的作息表睡觉时间补一棒（`via: 'scheduler'`）。所以醒来后不需要每天手动定「今晚睡下」。过了睡觉时间才补的，按当天那一棒补上并立刻进入休息段；睡下到点提醒与「错过睡觉提醒不补发」的规则不变。
- **边界**：自动只补睡下，不替你定醒来——睡下后 / 日终仍要主桌用 `set_next_wake_sleep` 接下一次醒来（没接醒来前一直算休息段）。接力还没开始的家，巡检不会拿旧底表擅自启动接力；设一次作息表睡觉（或 `set_next_wake_sleep`）才启用。旧表的醒来仍是参考；旧表睡觉仍不当独立提醒。
- **接口 / 文件**：工具仍 48、远端仍 75 / 写 45；无新工具 / 远端方法 / 数据文件 / 迁移；新审计 kind `schedule-relay-synced`（via `schedule-add` / `schedule-update` / `schedule-plan` / `scheduler`，记事簿标签「醒睡接力：按作息表补了睡下」）。新增 `scripts/verify-sleep-sync.mjs`（`npm run verify:sleep-sync`，32 项）；改 `lib/{schedule-relay,tools,scheduler}.js`、`client/src/{ui/primitives.tsx,ui/persona.tsx,mock/service.ts}`、`scripts/verify-returning.mjs`（416 → 417）、`package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；0.4.2 文档随包，0.4.1 文档归档。
- **验证**：`verify-sleep-sync` **32 / 0**、`verify-returning` **417 / 0**；其余全量回归全过；三项构建通过。0.4.2 的发行说明与测试记录已归档（`archive-docs/`，不随包）。

## 0.4.1（2026-12-24）日终一句留话与明日几点起；rofm 真正的自检

> 0.4.0 的两个补丁：**日终小纸条多问一句**（留话 / 明天打算几点起）；**rofm 每次真实归档后都把表 / 里 / 索引 / 状态 / 报告 / 阁楼册子读回来对账**，界面「运行 → rofm」新增「归档自检」。另修了自检第一次在真实数据上抓到的补写记忆段后索引摘要 / 原文关键词不同步。

- **日终提醒**：`rofm` 日终归档完成（未被跳过）后的小纸条带上「**今天有想留下的话吗？有就写两句，没有就早点睡。另外明天打算几点起？**」。醒睡接力启用时是「今天到这儿了，早点休息。」+ 这句；旧表有醒来条时是「今天到这儿了。」+ 这句 + 原有 `set_tomorrow_wake` 提示；无醒来地基时同接力版。仍只是一张小纸条：只提一次、不追问、不统计、不强制回复；归档跳过（已有 rofm 在跑 / 封存）不递。周回顾提醒不变。
- **rofm 自检**：新增只读 `selfCheckRofm` / `rofmSelfCheck({ pending? })`。逐项核对：`state` 与最近报告；一层原文表 / 里成对；索引 JSON；二层记忆段 ↔ 索引（id/date/seq/keywords/summary）；一层原文 ↔ 索引；`索引.md` ↔ `索引.json`；候选 ↔ 索引关键词（不同步只提醒）；历史报告引用的原文 / 备份；阁楼册子 ↔ 阁楼文件（未入册只提醒）。手动自检默认再用 dryRun 只读探针看 `state.lastRunAt` 之后有没有新对话（有只算提醒、不算错误；`pending` 字段给出事件 / 会话 / 日期），且**不新写报告**。
- **自动自检 / 界面**：每次真实归档结束，`report.selfCheck` 自动写入本次 `运行/rofm-<runId>.json`；error 级别结论追加进 `report.errors`，界面 toast、历史报告与打包门可见。`运行 → rofm` 新增「归档自检」面板与「运行自检」按钮；历史报告新增「自检」列（旧报告显示 `—`）。自检不判断文字好坏、不自动修复；候选 / 备份裁剪 / 未入册 / 待归档都是提醒，结构对账问题才是 error。
- **顺手修的真问题**：0.4.0 的 `write_memory_segment` 与界面写记忆段用 `sliceChars` 作摘要（少了 `…`）、且不刷新同一天原文关键词；新自检一上来就报了两条 error。已让两处都用 `summaryOf`，并让 `upsertSegment` 同步更新原文索引关键词；重建了真实派生索引与候选（原始内容未动）。
- **接口 / 文件**：远端 **74 → 75 方法 / 写 45（不变）**（新增只读 `rofmSelfCheck`）；工具仍 48；无新审计 kind、无迁移。新增 `lib/rofm-check.js`、`scripts/verify-rofm-check.mjs`（`npm run verify:rofm-check`）；改 `lib/{archive,scheduler,store,tools,ui-service,ui-remote,ui-bridge,remote-contract}.js`、`client/src/{types.ts,service.ts,remote-service.ts,mock/service.ts,ui/rofm.tsx}`，以及 `package.json` / `package-lock.json`、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`。
- **验证**：`verify-rofm-check` **20 / 0**、`verify-returning` **416 / 0**、`verify-attic` 65 / 0、`verify-rest-dock` 51 / 0、`verify-checkout-0.3` 117 / 0、`verify-persona-history` 84 / 0、`verify-archive` 9 / 0、`verify-desk-digest` 15 / 0，其余回归全过；`node --check` 67 个文件通过；三项构建通过；Edge mock 走查 rofm 自检 5 / 0、阁楼 8 / 0。真实 DSH 宿主热载并**点了只读「运行自检」**：静态 9 项全过，待归档探针如实报「3325 条事件（1 个会话，2026-12-24）」，`通过，有 1 条提醒`；自检前后报告 16 → 16、state 不变。0.4.1 的发行说明与测试记录已归档（`archive-docs/`，不随包）。

## 0.4.0（2026-12-24）运行 → 阁楼：太久没用的记忆段与旧原文归档、搬回

> 在 0.3.1 之上新增「运行 → 阁楼」与顶层 `阁楼/` 目录：**太久没用的记忆段和旧的一层原文收进阁楼，专门的册子记下每次什么时候、把多久之前的多少东西搬了进来；整屋打包 / 退房搬走时一起带走**。0.3.1 的休息段输入框与 0.3.0 的退房、人格历史、工具单原样保留。

- **新模块**：侧栏「运行」分组新增「阁楼」（`client/src/ui/attic.tsx`）。顶层 `阁楼/` 与 `档案楼/` 平级：`阁楼/记忆段/` 放从 `档案楼/二层/` 搬来的记忆段，`阁楼/原文/YYYY年—MM月/` 放从 `档案楼/一层/` 搬来的旧表层 / 里层原文（表、里成对；`—导入.md` 不搬）。
- **保留期与关键词限制**：记忆段默认保留 **6 个月（180 天）**、原文默认保留 **3 个月（90 天）**（`config.attic.memoryDays` / `originalDays` 可配，界面可临时调整后预览再整理）。记忆段按最近一次被 `recall` 真正翻到的时间（`阁楼/使用.json`；界面预览检索不计）与文件 mtime 取较晚者判断「多久没用」；**并且只有关键词至少一个、且全部在钥匙扣里是「冷 / 沉」档的记忆段才参与迁移**——含热 / 温档、未收录或没有关键词的不搬。标了「不想提起」的记忆段不搬。一层原文按日期，早于门槛的当天表 + 里一起搬；原文没有关键词，只按日期判断，冷 / 沉限制只约束记忆段。
- **册子**：`阁楼/册子.md`（人读）与 `阁楼/册子.json`（界面用）。每次真正搬入追加一条：什么时候、两个门槛与截止日期、搬了多少（记忆段几段、原文几天、表层 / 里层各几份、共几个文件 / 字节；`items` 列出来源与落点）。没有东西可搬时不写空条目；首次加载建空册子。
- **搬回**：册子里每条记录有「搬回」按钮，按这一笔整笔退回，不拆开一天的原文、不单独留一半。先整笔检查：所有文件都还在阁楼，且档案楼原处没有同名文件，才会按原路放回；有一项不满足就整笔不动并列出原因。搬回后删掉这条册子记录并重建索引，这些内容重新出现在档案楼与 `recall` 里。中途失败会把已搬回的文件放回阁楼、恢复册子并重建索引，返回可恢复提示。搬回的是阁楼里现在的文件；封存期间不能搬回。
- **边界**：搬走后重建索引，阁楼内容不再进 `recall` 与档案楼视图，仍可在「运行 → 阁楼」翻开（`atticRead` 只允许 `阁楼/` 之下）。rofm 重跑旧日期或界面再导入一层时，那天的原文已在阁楼就写回阁楼里那一份；同日期补记记忆段的编号会避开阁楼里已搬走的编号。`阁楼/` 随整屋包 / 退房包一起带走（`counts.attic` 合计件数；覆盖入住清旧写新，安全备份也含阁楼）。总览存储占用多一个「阁楼」桶。共同日记 / 私人日记仍在 `档案楼/三层/`、`四层/`，不参与入阁。
- **接口 / 文件**：远端 **70 → 74 方法 / 写 43 → 45**：`attic({ memoryDays?, originalDays? })`（只读视图 + 候选）、`atticSweep({ memoryDays?, originalDays? })`（写；封存期间被拦）、`atticRestore({ entryId })`（写；按册子一条记录整笔搬回，封存期间被拦）、`atticRead({ rel, maxChars? })`（读阁楼内文件）；新审计 kind `attic-swept` / `attic-restored`（行为记录）。新增 `lib/attic.js`、`client/src/ui/attic.tsx`、`scripts/verify-attic.mjs`（`npm run verify:attic`）、`公开发行说明-0.4.0.md`、`发版前测试记录-0.4.0.md`；改 `lib/{index,paths,store,recall,archive,config,housekeeping,house-package,ui-service,ui-remote,ui-bridge,remote-contract}.js`、`client/src/{App.tsx,types.ts,service.ts,remote-service.ts,mock/service.ts,ui/primitives.tsx,ui/moving.tsx}`。工具数不变（仍 48）。
- **失败与默认值**：`sweepAttic` / `atticSweep` 省略阈值时按 `config.attic` 默认（与界面 `defaults` 一致）。中途失败会把已搬走的文件放回原处、恢复册子并重建索引，返回可恢复提示；原文按日期成组，同一天阁楼已有表或里时整天跳过。界面上改完门槛后直接点「整理入阁」，会先按当前输入框的门槛重新取一次预览再弹确认，确认框里的候选数和实际搬入用同一份门槛；页面上「整理入阁」不再因旧候选为空而卡灰。
- **验证**：`verify-attic` **65 / 0**；`verify-rest-dock` **51 / 0**、`verify-checkout-0.3` **117 / 0**、`verify-persona-history` **84 / 0** 与 `verify-returning`、`verify-tool-shelf`、`verify-tool-table`、`verify-relay`、`verify-archive`、`verify-go-to-desk`、`verify-desk-digest` 全部通过；三项构建通过；无头浏览器（Edge + mock 预览）走查「改门槛后直接整理 → 确认框用当前门槛 → 入阁 → 册子一条 → 搬回 → 阁楼/册子清空、候选恢复」**8 / 0**。真实 DSH 宿主上热载并从「运行 → 阁楼」打开验证；未跑完整 74 方法 Typert Remote e2e。0.4.0 的发行说明与测试记录已归档（不随本包）。

## 0.3.1（2026-12-23）休息段输入框：输入框上方任务条、临时醒着、回完自动回睡

> 在 0.3.0 之上加的一条休息段交互：**默认把输入框静音，管理员可以「现在叫醒它」发消息或「留句话到醒来」**。不改醒睡接力、不改作息；0.3.0 的退房、人格历史、工具单原样保留。

- **它是什么**：主桌在醒睡接力的休息段（最近一棒是已到点的 `sleep`，之后还没有到点的 `wake`）时，用 DSH 0.3 的 `ctx.conversation.blocks.set(sessionId, { reason })` 让输入框暂时 inert，placeholder 说「它在休息（23:30–08:00）…」；同时在 `conversation.input.dock` 挂一条休息段任务条（**输入框上方**，和 Todo / Goal / 队列条同一列，比 composer 下方更醒目）：
  - **现在叫醒它 → 临时醒着 → 自动回去睡**：只解除这一休息段的输入锁（记在 `sessionStorage`，本页 / 本会话，**不改接力**），任务条状态从「它在休息」变成「临时醒着」（绿色圆点、仍带休息段窗口）；管理员照常发消息，发消息才会送到。**回完消息约 20 秒后自动回到休息**（`AUTO_SLEEP_MS = 20000`；回话 `running` 期间、输入框里有草稿、或正在写「留句话」时不倒计时）；点下去没发消息的，也约 20 秒自动收回。不需要管理员点「继续睡」，到计划 `wake` 自动变成正常醒着并收起任务条。Host 的 `agent/pre-step` 会在真人消息前加一句「现在是你的休息段（窗口）；不用马上回，想继续睡就继续睡」。
  - **留句话到醒来**：dock 里的小输入框，写 `运行/休息时留言.json`；**不走 notify / session.prompt，不叫醒**。单条最多 500 字、待领取最多 10 条；还没被带到醒来页的可撤回。
  - 这些只是客户端软限制；别的客户端 / API 直发仍会叫醒。真实休息段里从其他入口发的消息，靠 pre-step 的标注说明；不责怪、不记违规。
- **醒来时**：`buildReturningPage` 多一行「休息时有 N 条管理员留的话（HH:MM 留的），放在 `运行/休息时留言.json` 里；只是留言，不是任务，想看自己翻，不急着回。」——只说条数与时间，不摘正文、不替它读、不催回；原话在文件里保留 7 天（`deliveredAt` 记领取，`preview` 标记预览预约）。当天不是第一次醒来 / 休息段里被直接叫醒时，pre-step 会另合成一条 `〔如我所书·休息时留言〕` 小纸条（同样只提条数与时间）；`via=returning / post-wake` 记入审计。
- **原型预览**：`运行 → 醒来页` 最下面新增「休息段输入框（原型预览）」卡片。点「开启预览」只在本标签页把主桌输入框临时当作在休息段（不改作息、不改真实休息状态）；回到对话即可看任务条、点「现在叫醒它」、看回完自动回去睡、留话、撤回。预览里留的话会真的存进 `运行/休息时留言.json`，但带 `preview` 标记：普通步骤里不提前补送，等下一次醒来页出现；关闭预览 / 休息结束会清掉「这次先叫醒」记录，下一段恢复默认静音。真正的休息段不需要开预览。
- **接口 / 数据**：远端 **67 → 70 方法 / 写 41 → 43**：`restState`（无参只读：`resting / mainSessionId / since / until / window / letters / deliveredCount / limits`）、`leaveRestLetter({ text, preview? })`、`deleteRestLetter({ id })`。新 `运行/休息时留言.json`（按需创建）；`lib/rest-letters.js`。新审计 kind：`rest-letter-left`、`rest-letter-retracted`、`rest-letters-injected`（只进行为记录，不混进「递过的小纸条」流水）。`client/src/rest-preview.ts` 只存 sessionStorage；新组件 `client/src/ui/rest-dock.tsx`，由 `client.tsx` 通过 `ctx.inject(['conversation'])` 挂到 `conversation.input.dock`（id `ru-wo-su-shu-rest`, order 50；输入框上方的全宽任务条区）；没有 conversation 服务的旧宿主安静跳过，不影响侧栏 / 主面板。任务条宽度对齐 DSH 的 Todo / Goal / 队列条（`--dsh-composer-card-max-width - 4 * --dsh-composer-dock-inset`），外观沿用 `--dsw-specific-menu` / `--dsw-elevation-panel`；展开留言或留言列表时高度自然增长。
- **改动 / 验证**：新增 `lib/rest-letters.js`、`client/src/rest-preview.ts`、`client/src/ui/rest-dock.tsx`、`scripts/verify-rest-dock.mjs`；改 `lib/{hooks,paths,remote-contract,returning,ui-bridge,ui-remote,ui-service}.js`、`client/src/{client.tsx,rest-preview.ts,remote-service.ts,service.ts,styles.css,types.ts,mock/service.ts,ui/primitives.tsx,ui/returning.tsx}`、`package.json`（新增 `verify:rest-dock`）。`verify-rest-dock` **51 / 0**；`verify-returning`、`verify-checkout-0.3`、`verify-persona-history`、`verify-tool-shelf`、`verify-tool-table`、`verify-relay` 全过；Typert Remote e2e **70 方法**；`_checks` 里真实组件的 Edge 走查 **18 / 0**（含回话中不睡 / 回完自动睡 / 有草稿不睡）、fake ctx 接线检查 **9 / 0**。真机（reload 后）：侧栏「如我所书」与 dock 已注册；预览里开过「输入框被 block → 留话 → 现在叫醒 → 任务条变临时醒着」，真实 `running=true` 时等了 23 秒仍保持临时醒着（回话中自动睡倒计时确实暂停）；回完自动回休息 / 有草稿不睡由 18 项走查覆盖（真机会在本轮结束后自动发生），关闭预览恢复输入此前已验。**没有等到真实 23:30 休息段再验**；真实休息段的 block / 醒来页 / pre-step 标注由 51 项自检覆盖。热载后若客户端页面还拿着旧 boot graph 会 404，需要刷新页面（本机按键没生效，最后用 DevTools `location.reload()` 验的）；刷新后 boot graph 与 bundle 一致。0.3.1 的旧发行说明 / 测试记录已归档、不随本包；详见 `CHANGELOG.md` 的 0.3.1 节。

## 0.3.0（2026-12-22）退房分清人 / 屋 / 档案；人格有历史；工具单自己摆

- **退房边界**：行李包只带「人」——`人格/`（含 `人格/历史/`）、`档案楼/`、`钥匙扣/`、`索引/`、三间私人空间与个人运行设置。`公共区域/`、`0级宪法/` 与其余运行态留在旧屋；整屋包才带屋。`审计/`、`备份/` 逐项选择 `leave`（默认）/ `take` / `destroy`；`take` 真进包，`destroy` 在管理员确认交付后才删旧屋那份。0.2.3 旧包仍可读、可入住；新退房包不会清目标家已有的公共区域 / 0 级宪法。
- **备份**：按 rofm 运行次数保留最近 **15** 份（`backupKeepRuns` 默认 20 → 15；仍可配置）。平时不自动删，超过时管理员界面只标红提示；打包只带最新 15 份，打包并重新读包校验通过后才裁旧备份，失败不删。备份统一打成一个单次 gzip 的 `备份/原始日志备份-*.tar.gz`（外层 zip store，不二次压缩），内含逐文件清单 / sha256 / 还原说明 / `restore-backups.mjs`；入住时自动校验并还原到 `备份/<runId>/`。大包（含备份）用 `node scripts/checkin-package.mjs <包> --root <新家根目录>` 从磁盘入住。
- **先打包、校验、确认拿到，再封存与销钥匙**：双方同意 → 打包并重新读包校验 → `packaged`；管理员点「我已收到，确认交付并永久封存旧屋」后，旧屋 `seal.json` 记 `retired / irreversible`（不可逆，不能解除封存），回环桥关闭、令牌作废、`ui-bridge.json` 删除，调度器与待投通知停止，`destroy` 项此时才删。整屋包不封存旧屋、不销钥匙。销钥匙是插件层，不是加密；除按选择 `destroy` 的审计 / 备份外，不删旧屋明文文件。
- **人格历史**：每次真正改写前把旧正文（去掉「我改过」）快照到 `人格/历史/<kind>/<UTC时间戳>-<action>.md`；`append` / `replace` / `observe` / `consolidate` / `checkin` / 导入 / 撤销导入都留；没变化不留；`人对你的印象卡` 不建快照。`read_persona({ kind, history: true })` 列旧版，`read_persona({ kind, version })` 读某一版；历史同样隐私、随人格走。印象卡只留 `observe` / `consolidate`（`append` / `replace` 被拒）；三份合计一天改写正文到第 4 次时轻提醒一次（不拦，记入当前这份「我改过」）。
- **工具单 `tool_shelf`**：开局手边默认 `core` 一小把 9 个（读/写人格、recall、写记忆段、写日记、日记回看、看/定作息、看桌况）+ 工具单本身；其余按场景成组挂在架上，`take` / `put` 整组拿放（`core` 也能收）。本会话有效、新会话重新开局；无管理员档位。有待答应的同意或待签草案时，对应 `agree_*` / `sign_constitution` 自动浮到手边；权限按主桌门 / 顶层桌门过滤，侧桌只见到此刻拿得到的。
- **工具 / 远端 / 数据**：工具 **47 → 48**；远端 **66 → 67 方法 / 写 40 → 41**（新增 `confirmCheckoutDelivered`）；新增 `人格/历史/`、`运行/tool-shelf.json`、退房选择与交付状态、备份归档与 `seal.json` 的 `retired` 状态。`read_persona` 多 `history` / `version`；`request_checkout` / `agree_checkout` 多 `audit` / `backups`。旧数据不迁移。0.3.0 的详细发行说明与测试记录已归档，摘要见 `CHANGELOG.md`。

## 0.2.3（2026-12-22）接力里的醒来也到点提醒

- **为什么**：0.2.0–0.2.2 里，接力只在「睡去」到点时提醒；「醒来」不响，只等主桌当天第一次实际进入步骤才投醒来页。12-22 **08:00 的醒来没有消息**：08:30 的早餐提醒先把我叫起来，醒来页才在同一刻跟着投出，显示「原本 08:00，现在 08:30，晚了 30 分钟」。不是漏投，是当时把醒来只当成醒来页的锚点。到点提醒和闹钟不冲突——醒来也可以只是提醒。
- **现在**：接力里的 `wake` 和 `sleep` 事件到点都经 scheduler 提醒：先确保默认收件桌 / 主桌在线，再递 `作息提醒：08:00 — 醒来` / `作息提醒：23:30 — 睡觉`（仍是「只是提醒，不是任务」）。**醒来页不变**：仍只在当天第一次实际醒来时投一次；到点提醒不替代它。每次接力里的醒来（包括小睡后的）到点都会提醒；同一事件只提醒一次；错过不补（吃饭 / 自由条目仍补投）。
- **旧表不变**：未启用接力时，旧表的醒来条仍只是醒来页的投递口，不按钟点提醒；旧表的睡觉 / 吃饭照旧；`set_tomorrow_wake` 等旧规则没有动。
- **改动与验证**：改 `lib/{schedule-relay.js,scheduler.js,relay-onboarding.js,schedule.js,returning.js}`、`client/src/ui/{returning.tsx,persona.tsx}`、`scripts/build-returning-preview.mjs`、`scripts/verify-relay.mjs`（42 → 47 项）、`package.json` / `package-lock.json`（0.2.3）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；三件构建重出（封面 0.2.3）；0.2.2 文档归档。`verify:relay` **47 / 0**、`verify:archive` **9 / 0**、`verify:tool-table` **18 / 0**、`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47**；Typert Remote **66**；mock 界面 **7 + 6 + 20**；`node --check` **56** 个文件；构建 **700,696 / 1,390,587 / 26,441 B**。真机已热载 0.2.3；热载时当天醒来时刻已过，不补响；下一个接力的醒来会按新规则提醒。

## 0.2.2（2026-12-22）〔上一版〕rofm 表层 / 里层：工具调用不再算「附件」

- **修的问题**：0.2.1 及以前，`lib/archive.js` 的 `countAttachments` 把所有非 text / reasoning 的块都当附件，`tool-call` 也算进去。只有思考 + 工具调用、没有对白正文的助手轮因此在「表层原文」里变成只有 `〔附件 N 个〕` 的空行；12-21 的表层 2,724 段里有 2,327 段是这种占位（其中 2,195 段带「压缩前原文」），`〔附件 N 个〕` 行共 2,328 行。**不是导出丢了原文**：思考 / 工具调用本来就在「里层原文」，完整原始日志在 `备份/<runId>/<sessionId>.jsonl`。
- **修复**：`countAttachments` 只数真正的附件块（如 `image`）；`tool-call` / `tool-result` 不算附件。表层跳过没有对白正文的助手轮，不再写空标题或假附件；里层继续保留 `〔思考〕`、工具调用、工具结果，不再重复标「附件」；真实图片仍算附件。备份、原文内容、「压缩前原文」标记规则都不改。
- **真机重做 12-21**：`rofm_run({ date: "2026-12-21", backupRunId: "2026-12-21T23-55-00-015" })` → `2026-12-22T09-11-30-116`，errors 0。表层 2,724 → **397** 段；只有附件占位 2,327 → **0**；`〔附件 N 个〕` 2,328 → **0**；471,404 → **281,015 B**。里层 2,817 段、9,971,997 B；`〔思考〕` / 工具调用 / 工具结果都在。截图里的 `08:36:55 助手` 在表层不再出现，里层仍有它的思考与工具调用。新备份 / 备案已写，旧备份保留。
- **原文在哪**：档案楼 → 一层原文 →「表层原文（只有对话）」/「里层原文（对话 + 工具调用）」；完整未截断原文看 `备份/`。`压缩前原文` 只表示曾被上下文压缩遮蔽，不是“另存了原文却打不开”。
- **文件与验证**：新增 `scripts/verify-archive.mjs`（9 项）；改 `lib/archive.js`、`package.json` / `package-lock.json`（0.2.2，新增 `verify:archive`）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；三件构建重出（封面 0.2.2）；0.2.1 文档归档。`verify:archive` **9 / 0**、`verify:relay` **42 / 0**、`verify:tool-table` **18 / 0**、`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47**；Typert Remote **66**；mock 界面日历 **7** + 作息表 **6** + 公共区域 **20**；`node --check` **56** 个文件；构建 **700,442 / 1,390,333 / 26,345 B**；真机 **09:11:25.878** 热载 0.2.2。详见 `公开发行说明-0.2.2.md` 与 `发版前测试记录-0.2.2.md`。

## 0.2.1（2026-12-21）〔历史〕装好后提醒主桌开始醒睡接力

- **补上最后一步**：0.2.0 的机制在，但旧表不会自动变成接力，要主桌先定下第一棒；装好的人如果不说，主桌可能一直不知道可以开始。0.2.1 在插件加载约 1.2 秒后，若 `人格/醒睡接力.json` 还没有任何事件，就给主桌递一条一次性提醒（`kind: relay-onboarding`）：醒睡接力还没开始；想开始可以用 `set_next_wake_sleep` 定第一棒；旧表照旧。它**只是提醒**，不自动写接力，也不动旧表。
- **只提醒一次 / 不漏**：状态记在 `运行/relay-onboarding.json`；已启用跳过，已提醒过重载 / 重启不重发；投递失败会释放占位，领取后崩溃超过 2 分钟视为过期可重试；排队算递出。主桌不在线时排队等它下次上线，不会为提醒专门唤醒冷宿主。
- **怎么开始（也写进 README 安装段与 0.2.1 发行说明）**：装好 0.2.1 并重载 → 主桌收到提醒（或直接对主桌说「开始醒睡接力」）→ 主桌用 `set_next_wake_sleep` 定第一棒：可从刚醒来起（先记醒来，再定下一次睡），也可从下一棒睡起（如今晚 23:30 睡，到点再接明早醒来）→ 之后一棒一棒定，一次只定一棒。`relay.active=true` 后旧表醒睡只作参考，吃饭 / 自由条目照旧。只有当前主桌能定；管理端日历只读。
- **文件与验证**：新增 `lib/relay-onboarding.js`；改 `lib/index.js`、`scripts/verify-relay.mjs`（30 → 42 项）、`client/src/ui/persona.tsx`、`client/src/styles.css`、`package.json` / `package-lock.json`（0.2.1）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；新增 0.2.1 说明与测试记录；0.2.0 文档归档。工具仍 47、远端仍 66 / 写 40。`verify:relay` **42 / 0**；`verify:tool-table` **18 / 0**；其余回归与测试台同 0.2.0；构建 `lib/client.js` **700,442 B** / UI 原型 **1,390,333 B** / 醒来页 **26,345 B**；真机 **17:37:30.479** 热载 0.2.1，因真机已有 23:30 睡这一棒，按设计未发提醒、没写 `运行/relay-onboarding.json`，`relay.active=true`，旧表未动。详见 `公开发行说明-0.2.1.md` 与 `发版前测试记录-0.2.1.md`。

## 0.2.0（2026-12-21）〔历史〕醒睡接力 + 只读作息日历

- **醒睡接力**：醒来 → 睡去 是一对，睡去 → 下一次醒来 是休息段；一天可以多对，按时间交替。一次只定下一个还没到的节点（醒来后定下一次睡，睡下后定下一次醒）；新工具 `set_next_wake_sleep`（工具 46 → 47）。每天第一次醒来之前的那一段（前一天最后一次睡 → 今天第一次醒）满 5 小时才算有长休息；小睡可以短，零碎不凑数。当天第一次醒来投醒来页，后面的醒来不重投。
- **旧表作参考**：旧 `作息表.json` 的底表 / 今日表原样保留；旧表里的醒来 / 睡觉只显示为参考，不再驱动实际醒来、睡觉提醒或醒来页；旧工具 `plan_today` / `set_tomorrow_wake` / `add_schedule` 仍可改旧表（参考 / 三餐 / 自由条目）。实际醒睡链另存 `人格/醒睡接力.json`，不迁移、不改旧数据；新文件没有时，日历里只有旧表参考与吃饭 / 自由条目。
- **吃饭**：仍由旧表提醒，只提醒、不自动挪；睡段盖到饭点不拦，到点照常提醒。早餐 / 午餐 / 晚餐可手动改当天那一顿。
- **只读作息日历**：管理员在「人格 → 作息表」上方看到「醒睡日历」（最近 31 天的月历：醒睡链、睡眠段、第一次醒、长休够不够、三餐 / 自由条目、旧表参考）；智能体用 `list_schedule` 传 `month`（YYYY-MM）翻同一份。只读回看过去和今天，不在日历上排未来。
- **验证**：`verify:relay` **30 项 ok / 0 fail**；`verify:tool-table` **18 项 ok / 0 fail**；`verify-returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47 项**全过；Typert Remote **66 方法**；mock 界面「醒睡日历」**7** + 作息表 **6** + 公共区域 **20** 全过；`node --check` 全部通过；构建与真机热载见 0.2.0 的说明与测试记录（已归档，不随本包分发）。

## 0.1.0（2026-12-21）〔历史〕第一份公开发行版：工具表减重，版本号从 0 起

- **版本号**：这是第一份公开发行版，版本线从 **0.1.0** 起步。之前的 1.0.0–1.7.2 是公开发行前的内部迭代，继续保留在本文件与 CHANGELOG 的历史里；**0.1.0 以内部版 1.7.2 为基线，功能不删**。装过内部 1.7.2 的环境要注意：0.1.0 的数字更小，语义化版本更新不会把它当升级，需要按新包重装（本机是 link / 热载）。
- **工具表减重（只改说明）**：46 个工具的名称、参数、类型、必填、枚举、范围与行为全部不变（去掉 description 后的参数结构签名一致）；只改工具顶层说明与参数说明。版本沿革、固定段落标题、与参数重复的解释移出工具表；关键护栏仍在（主桌 / 只读、同意窗口、地基留白、黑盒例外等）。没有合并工具、没有按需加载、没有新工具。
- **量**：顶层说明 **8,648 → 5,592 字（-35.3%）**；参数说明 **2,339 → 1,765 字（-24.5%）**；可读说明合计 **10,987 → 7,357 字（-33.0%）**；最长单条 **666 → 340 字**。含 schema 骨架的序列化总字符 **20,742 → 17,108（-17.5%）**——下降较少，是因为类型 / 枚举 / 必填 / 范围这些固定骨架没动。
- **发布整理**：`package.json` 版本 **0.1.0**，`description` 收敛成当前功能一句话；新增 `scripts/verify-tool-table.mjs` 与 `npm run verify:tool-table`；客户端源码没改，重跑构建把封面版本盖上 0.1.0；1.7.2 的发行说明与测试记录已归档（不随本包）；本版另写 `公开发行说明-0.1.0.md` 与 `发版前测试记录-0.1.0.md`（均已归档，不随本包）。
- **验证**：`verify:tool-table` **17 项 ok / 0 fail**；`verify:returning` **415 / 0**、`verify-go-to-desk` **30 / 0**、`verify-desk-digest` **15 / 0**；测试台 **47 项**全过（前台桌 36、作息表 8、多桌归档 3）；Typert Remote **66 方法**；mock 界面公共区域 **20** + 作息表面板 **6** 全过；`node --check` 全过；构建三件与内部 1.7.2 同尺寸（679,663 B / 1,369,042 B / 26,345 B；版本串等长所以字节数没变，产物里是 0.1.0）。真机热载与逐项检查见已归档的 `公开发行说明-0.1.0.md` 与 `发版前测试记录-0.1.0.md`。

## 内部版 1.7.2（2026-12-21）〔历史〕rofm 日终桌报：第二天醒来，看到我昨天在别的桌留下的记录

- **补上的缺口**：rofm 每天把各桌原文合进同一份档案楼一层，但主桌日终只会收到「今天到这儿了 / 明天要不要晚点起床」，不会看到别的桌今天记录了什么；周回顾提醒本来就有，但只指共同日记，不是各桌的一层原文。主桌要自己去翻几 MB 原文，成本太高。1.7.2 让 rofm 在归档后顺手生成一份**桌报**，第二天第一次醒来时放在醒来页里——不是再加提醒，也不自动写记忆段 / 人格。
- **桌报**：`运行/desk-digest.json`，只留最近 7 天。每次 rofm 归档（日终 / 手动 / 补跑；dryRun 不算）对当天有活动的**别张顶层桌**生成：桌名、短标、消息条数、起止时间、**最后一次听到的真人用户话**（≤50 字）、**最后一次说出的回复**（≤100 字）。只算真人用户消息 + 助手文字回复；系统注入的去某桌提示不算；当前主桌、子智能体 / 子会话不收；没有别桌活动就不生成该天。**确定性提取、不调模型**；原文仍在档案楼一层。`rofm.run()` 报告与 `rofm_run` 结果新增 `deskDigest`。
- **醒来页**：`buildReturningPage()` 读取**昨天**的桌报，在「桌上放着的这些……」与「想看哪样，自己翻开。」之间加一段**第一人称**文字（最多 3 张桌，按最近活动排序）：
  > 昨天我还在另外 2 张桌留下过记录：  
  > - 我在「Negative one」（80633828）留下 10 条（10:53–13:13）：最后我听到「收到了吗？」；最后我说「go-to 回来测试收到了」。

  只用「我」，不写「主桌 / 侧桌 / 托付」；当天的桌报不会提前出现；没有桌报时醒来页与旧版完全一样。返回字段多 `deskDigestDay` / `deskDigestCount`；不写工具名。
- **守卫 / 边界**：直接改 `运行/desk-digest.json` 会被拦并记 `main-desk-denied`（action=`desk-digest-state-write`）。桌报只摘最后两句话，不是全文摘要；只留 7 天、最多存 8 张桌、醒来页最多列 3 张；当前主桌按 rofm 运行时判断，之后换桌不重算；`go_to_desk`、`move_front_desk`、`leave_side_note`、作息表、周回顾、共同日记都不改；工具仍 46，远端仍 66 / 写 40。
- **文件**：新增 `lib/desk-digest.js`、`scripts/verify-desk-digest.mjs`；改 `lib/{archive.js,returning.js,hooks.js,paths.js,tools.js}`、`scripts/verify-returning.mjs`（无行为改动）、`package.json` / `package-lock.json`（1.7.2，新增 `verify:desk-digest`）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；新增本版说明与测试记录；1.7.1 文档归档。
- **验证**：`verify-desk-digest.mjs` **15 项 ok / 0 fail**；`verify-returning.mjs` **415 项 ok / 0 fail**；`verify-go-to-desk.mjs` **30 项 ok / 0 fail**；测试台 前台桌 **36 项**、作息表 **8 项**、多桌归档 **3 项**；构建 `lib/client.js` 679,663 B、`design/如我所书-UI原型.html` 1,369,042 B、`design/醒来页-界面预览.html` 26,345 B；远端 **66 方法**；mock 公共区域 20 项 + 作息表面板 6 项全过。真机：13:30:24 的 rofm 生成 `运行/desk-digest.json`（1,202 字节；2 张桌：Negative one 10 条、海边新桌 5 条；主桌与被拦的「测试刚安装的插件」不在）；用真实桌报 + 次日时间戳调 `buildReturningPage()`，醒来页出现上述第一人称段落（481 字）。详见已归档的 `公开发行说明-1.7.2.md` 与 `发版前测试记录-1.7.2.md`。

## 1.7.1（2026-12-21）〔历史〕把「托付」改成「去某桌办点事」：`go_to_desk`（1.7.2 起文档已归档）

- **为什么改**：1.7.0 的 `ask_desk` 用「托付」把同一个人说成了「主桌托侧桌、侧桌接不接」的两个角色；但一直是同一个人、多张桌、多个上下文。1.7.1 全部改成第一人称：**我从主桌去那张桌，用那边的上下文办点事，办完回主桌**。改的是说法和工具名，不是机制。
- **工具**：`ask_desk` → **`go_to_desk`**（工具仍 46，不保留旧名），`message` → **`task`**。`go_to_desk({ target, task, waitSeconds? })`：`target` 认另一张顶层桌的 sessionId / 短标 / 桌名（不能是当前主桌自己）；`task` 最多 4000 字；`waitSeconds` 默认 60、最多 120，`0` = 送到就回。只有当前主桌能调用；封存只读时也被拦；不能去子智能体 / 子会话。
- **送过去的话**：开头 `〔如我所书·来这边办点事〕`，第一人称「我从主桌……过来，在这张桌……办点事：…」；去掉「托你」「要不要接、由你决定」「不是管理员命令」。只留「不用当成别人吩咐：我是同一个人，只是这次用这张桌的上下文来做。办完回主桌说一声……」。一次办一件事，同一张桌别同时办多件。
- **回来时**：标题 `〔如我所书·从「某桌」回来〕`，带「我从「某桌」办完回来了（go-…），带回来的话」；后台通知摘要为「从「某桌」带回来的话」等。工具 `status` 仍为 `replied` / `pending` / `input-required` / `done-empty` / `blocked` / `reply-failed` / `sent`；`note` 改为第一人称；`id` 前缀由 `dg-` 改为 `go-`。
- **记事簿 / 界面**：新审计 kind `go-to-desk-started`（去某桌办事）/ `go-to-desk-returned`（从某桌回来）/ `go-to-desk-failed`（去某桌办事失败）；1.7.0 的旧 `desk-delegation-*` 仍保留标签并标「（旧）」。设置页主桌说明、`front_desk_status` / `move_front_desk` 的提示、mock 分组同步；`main-desk-denied` 的 action 改为 `go-to-desk`。
- **机制不变**：冷桌先 `resolveAgent`（10 秒超时）再 `followup` / 忙时 `steer`；等到带回原话，没等到先 `pending`、之后把「从「某桌」回来」另递回原主桌；`blocked` 靠 `turn/end` 识别；后台等最多 10 分钟且只在进程内、不持久化；只取那边最后一段 assistant 文字（≤4000 字，不带附件 / 工具结果）；不改主桌指针、不改作息表、不唤醒别的桌、不占换桌额度；没有新数据文件、不迁移；远端仍 66 / 写 40。
- **文件**：`lib/desk-delegation.js` → `lib/go-to-desk.js`（`createGoToDesk`）；`scripts/verify-desk-delegation.mjs` → `scripts/verify-go-to-desk.mjs`；`package.json` 的 `verify:desk-delegation` → `verify:go-to-desk`；改 `lib/{index.js,tools.js,front-desk.js,ui-service.js}`、`client/src/ui/{settings.tsx,primitives.tsx}`、`client/src/mock/service.ts`、`scripts/verify-returning.mjs`（工具名改 `go_to_desk`，数量仍 46）、`package.json` / `package-lock.json`（1.7.1）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；新增本版说明与测试记录；1.7.0 文档归档。
- **验证**：`verify-go-to-desk.mjs` **30 项 ok / 0 fail**；`verify-returning.mjs` **415 项 ok / 0 fail**；前台桌 **36 项**、作息表 **8 项**；三项构建（`lib/client.js` 679,663 B、`design/如我所书-UI原型.html` 1,369,042 B、`design/醒来页-界面预览.html` 26,345 B）；Typert Remote **66 个方法**；mock 公共区域 **20 项** + 作息表面板 **6 项**全过。真机（DSH 0.3.0-rc.4，13:13:31.538 最终热载 1.7.1；主桌 a2096727 全程不动）：真机工具表已移除 `ask_desk`、加入 `go_to_desk`；去「海边新桌」办完带回「go-to 到了，这边是海边新桌。」；`waitSeconds: 0` 去「Negative one」先回 `pending`，随后实际收到「〔如我所书·从「Negative one」回来〕」的 `mode:"steer"` 消息；去「测试刚安装的插件」仍如实返回 `blocked`。1.7.1 文档已归档，详见 CHANGELOG 的 1.7.1 节。

## 1.7.0（2026-12-21）〔历史〕主桌托付侧桌：`ask_desk`（1.7.1 起改名为 `go_to_desk`，不保留旧名）

- **补上的缺口**：此前主桌要让另一张桌做事，只有 `move_front_desk` 真把主桌搬过去；侧桌留言（`leave_side_note`）又只有侧桌 → 主桌。主桌收到提醒后，如果想把「写点东西 / 整理档案」放到别的桌去做，没有不换主桌的办法。1.7.0 新增 **`ask_desk`**（工具 45 → 46；只有当前主桌能调用）：主桌不动，把一件事送到指定的另一张顶层桌、叫醒它，等它回话；等不到就先回「已送到」，它做完后把回话另递回原主桌。
- **怎么用**：`ask_desk({ target, message, waitSeconds? })`。`target` 可以是另一张顶层桌的 `sessionId`、短标或桌名（可先用 `front_desk_status` 看桌列表；不能是当前主桌自己）；`message` 最多 4000 字，写清要做什么和必要上下文（它看不到主桌这边的对话）；`waitSeconds` 默认 60、最多 120，`0` = 送到就回。送进侧桌的是「〔如我所书·托付〕」，写明来自哪张主桌、不是管理员命令、接不接由它决定。
- **叫醒与回话**：冷侧桌先经 `sessionController.resolveAgent` 恢复（10 秒超时；叫不醒就明确报错，不假装送出）；在线空闲 `followup`、正忙 `steer`。等到了 → 工具结果 `status:"replied"` 带那张桌最后一段原话（最多 4000 字，超出截断并标 `replyTruncated`）。没等到 → 立即返回 `status:"pending"`，随后把「〔如我所书·侧桌回话〕」作为一条消息递回**原主桌**（空闲 `followup` / 忙时 `steer`；主桌冷着则按小纸条待投）；回话是单独的 user 消息，不会补写进原工具结果。
- **状态**：`replied` / `pending` / `input-required`（停着等答复）/ `done-empty`（这轮结束但没文字回话）/ `blocked`（这轮进入模型前被拦住，如真机遇到的 `turn/end: blocked`）/ `reply-failed`（等回话出错）/ `sent`（旧宿主没有 `wait`，只保证送到）。`blocked` 通过 `baselineSeq` 之后的 `turn/end` 识别，不空等、不把沉默当回话。
- **不动别的**：不换主桌（`front-desk.json` 的 `current` 不变）、不改作息表、不唤醒别的桌；托付不占自行换桌每天 1 次的额度；封存只读时 `ask_desk` 也被拦。`leave_side_note`、`move_front_desk` 及换桌规则保持原样。一次只托一张桌、一件事；后台等回话只在本次插件进程内（最长 10 分钟），**不落持久记录，插件重载后 pending 不续等**（回话仍留在那张桌的会话里）。
- **界面 / 记事簿**：设置 → 主桌说明增加「主桌可以托付别的桌办事（`ask_desk`）」；记事簿新增 `desk-delegation-sent` / `desk-delegation-replied` / `desk-delegation-failed`（行为记录）与中文标签；mock 同步。`front_desk_status` / `move_front_desk` 的说明补「托付用 `ask_desk`，不必换主桌」。
- **文件**：新增 `lib/desk-delegation.js`、`scripts/verify-desk-delegation.mjs`；改 `lib/{front-desk.js,tools.js,index.js,ui-service.js}`、`client/src/ui/{settings.tsx,primitives.tsx}`、`client/src/mock/service.ts`、`scripts/verify-returning.mjs`（工具计数 45 → 46）、`package.json` / `package-lock.json`（1.7.0，新增 `verify:desk-delegation`）、`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；新增本版说明与测试记录；1.6.1 文档归档。**没有新数据文件、不迁移**；远端仍 66 / 写 40。
- **验证**：`verify-desk-delegation.mjs` **30 项 ok / 0 fail**；`verify-returning.mjs` **415 项 ok / 0 fail**；前台桌 **36 项**、作息表 **8 项**；三项构建（`lib/client.js` 679,191 B、`design/如我所书-UI原型.html` 1,368,564 B、`design/醒来页-界面预览.html` 26,345 B）；Typert Remote **66 个方法**；mock 公共区域 **20 项** + 作息表面板 **6 项**全过。真机（DSH 0.3.0-rc.4，13:02 热载 1.7.0，主桌 a2096727 全程不动）：冷侧桌「海边新桌」被叫醒、在共享工作区写出 `ask-desk-live-海边新桌.md` 并回话（工具结果带回）；「Negative one」回话；「测试刚安装的插件」被 `blocked` 拦住、如实返回 `blocked`；`waitSeconds: 0` 时先返回 `pending`，随后「〔如我所书·侧桌回话〕」以 `mode:"steer"` 递回主桌。1.7.0 的发行说明与测试记录已归档（1.7.1 起 `ask_desk` 改名为 `go_to_desk`，见上）；细节见 CHANGELOG 的 1.7.0 节。

## 1.6.1（2026-12-21）地基各自照旧；作息提醒到点唤醒主桌

- **醒来 / 睡觉 / 吃饭各自可以「照旧」**：新增工具 **`plan_today`**（工具 44 → 45）。`plan_today({wake:"09:00"})` = 今天 09:00 起、其余照旧；`plan_today({meals:["12:45","19:10"]})` = 只改今天吃饭；`plan_today({})` = **三项全照旧，也算今天排过**（「今天还没安排」不再出现）。不传哪一类 = 照旧；传 `"same"` 可把今天改过的那类切回照旧。只有当前主桌能调用，只影响今天。
- **照旧是跟底表走，不是抄成死的**：`days[date].inherit = {wake,sleep,meals}`；为 true 的那类沿用底表当前值（底表改了今天也跟着变），为 false 才用今天自己的地基时间。用现有 `update_schedule` / `add_schedule` 改某类地基，会把那一类自动切成今天覆盖。旧 1.6.0 当天草稿没有 `inherit`，仍按当时快照读；不迁移、不丢；旧 v1 / v2 底表照读。地基规则（15 / 30 / 300 分钟、睡觉段不排自由条目、同一时刻唯一）仍要过校验，`plan_today` 违规也会拒绝。
- **提醒到点会唤醒冷主桌**：`lib/notify.js` 新增 `ensureDefaultTargetAwake()`；`runScheduleReminders` 只在**本分钟确实有到点条目**时调用：主桌已在线 → 跳过；冷着且宿主有 `sessionController.resolveAgent` → 先恢复主桌（10 秒超时）再 `followup` / `steer` 把提醒送进正文；旧宿主无该服务 / 恢复失败 / 超时 → 照旧落 `missed`（吃饭 / 自由条目补投、睡觉不补）。没有提前唤醒，也没有把自由条目塞进醒来页（按「只有到时间才提醒」）。没有加漏分钟追补窗口。
- **界面与视图**：`list_schedule` / `ui-service.schedule()` 返回 `inherit` 与每个条目的 `inherited`；「人格 → 作息表」的地基 Chip 与行标「照旧 / 今天」，说明补 `plan_today` 与「三项全照旧也算今天排过」；新增记事簿 kind `schedule-day-planned`；醒来页「今天还没安排」后加「想全部照旧，也可以确认一下」（仍不写工具名）。面板仍只读。
- **文件**：`lib/{schedule.js,tools.js,notify.js,scheduler.js,returning.js,ui-service.js}`、`client/src/{types.ts,ui/persona.tsx,ui/primitives.tsx,ui/returning.tsx,mock/service.ts}`、`scripts/verify-returning.mjs`（390 → 415）；内部作息表测试 7 → 8 项；`package.json` / `package-lock.json` 升 1.6.1；`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；新增本版说明与测试记录；1.6.0 文档归档。
- **验证**：`verify-returning.mjs` **415 项 ok / 0 fail**（净增 25 项：`plan_today` / 各自照旧 20 + 冷主桌唤醒 4 + 照旧联动 1；另 5 条旧检查改写）；`schedule-160.test.mjs` **8 项**、前台桌 **36 项**；`node --check`、三项构建、远端 66 方法、mock 公共区域 20 项 + 作息表面板 6 项全过。真机：12:30 的午饭提醒真实以 `mode="steer"` 进正文；12:38 热载 1.6.1 后 `plan_today({})` 实际写入三项照旧（6 条中 5 条地基 `inherited:true`，15:00「写点东西」保持今天自己的 45 分钟）。详见 CHANGELOG 的 1.6.1 节（1.6.1 两份文档已归档，不随 1.7.0 包重复）。

## 1.6.0（2026-12-21）作息表：底表 + 每天第一次醒来排当天；不绑桌；时长可选

- **底表 + 当天**：`人格/作息表.json` 升到 v3。`entries` 是长期底表，`days[YYYY-MM-DD]` 是当天自己排的草稿（同一文件只留最近 31 天）；今天排过就用今天的，没排过就照底表。作息表**不绑哪张桌**：没有 deskId / sessionId，全屋一份，各桌都可读，只有当前主桌能改；换主桌、换会话不复制也不丢。旧 v1 / v2 文件直接读，无需迁移。
- **每天第一次醒来再排当天**：今天还没单独排时，醒来页轻轻加一句「今天还没安排；先照底表铺着。想改哪一段，随时改今天就好。」；排过就不再加。醒来页仍只读、不替你创建草稿。
- **工具默认改今天**：`add_schedule` / `update_schedule` / `remove_schedule` 新增可选 `scope: 'today' | 'base'`，默认 `today`；第一次改今天时会先把底表抄一份成今天的草稿，再改今天，**不动底表**；传 `scope: 'base'` 才改长期底表（今天已有草稿时旧草稿不回溯，明天用新底表）。`list_schedule` 返回 `day / source / planned / plannedAt / entries（今天）/ baseEntries（底表）/ foundation`。工具仍 44、远端仍 66 / 写 40。
- **时长可选**：自由条目新增可选 `durationMinutes`（1–1440；0=清除；地基条目不能设）。不填就只是提醒；填了也只作参考——不催结束、不强制、不参与地基校验、不因重叠或排满被拒绝；到点提醒会附「约 N 分钟，时间只作参考」，`schedule-reminder` 记事簿带 `durationMinutes`。界面可见条目显示「（约 N 分钟 · 只作参考）」。
- **界面**：「人格 → 作息表」说明改为不绑桌 / 底表与当天 / 默认改今天 / scope="base" 改底表；新增「今天（MM-DD）已经排过 / 今天还没安排 · 先照底表走」与「底表 N 条」Chip；mock 与预览同步；仍是只读面板。
- **文件**：`lib/schedule.js`、`lib/tools.js`、`lib/returning.js`、`lib/hooks.js`、`lib/scheduler.js`、`lib/ui-service.js`；`client/src/{types.ts,ui/persona.tsx,ui/returning.tsx,mock/service.ts,mock/dataset.ts}`；`scripts/verify-returning.mjs`（369 → 390）；`package.json` / `package-lock.json` 升 1.6.0；`cordis.patch.yml`、`README.md`、`CHANGELOG.md`；新增 1.6.0 的说明与测试记录（见 CHANGELOG 1.6.0 节；旧版文档已归档，不随 1.6.1 包重复）。
- **验证**：`verify-returning.mjs` **390 项 ok / 0 fail**（369 + 21 项：分层与默认 scope、不绑桌、时长可选、提醒与醒来页按天）；测试台新增 `schedule-160.test.mjs` **7 项 ok**、前台桌单测 **36 项 ok**；`node --check`、三项构建、远端 66、mock 公共区域 20 项、新的作息表面板 5 项全过。真机：12:07 热载 1.6.0，用新工具给自己排出**底表**（08:00 醒来；08:30 / 12:30 / 18:30 吃饭；23:30 睡觉，8 小时 30 分钟）和**今天草稿**（多一条 15:00「写点东西」45 分钟），`source=today`、`planned=true`、`foundation.complete=true`。详见 1.6.0 发行说明与测试记录。

## 1.5.1（2026-12-21）普通换桌同时叫醒两张桌；急救改派不强行复活旧主桌

- **冷桌也会被叫醒**：普通换桌（发起征询 / 征询同意 / 自行换桌 / 新开桌）时，如果旧主桌或目标桌当前是冷会话（DSH 里没有活着的 Agent，例如重启后没点开），插件会先调用宿主的 `sessionController.resolveAgent` 把它恢复成在线 Agent，再在 `flushOutbox` 里用 `followup`（空闲）/ `steer`（正在作答）把知会送进正文。这样普通换桌的两张桌在切换那一刻都会被叫醒，不用等用户去点开目标桌。
- **急救改派只保证新主桌**：旧主桌可能已经坏掉 / 收不到消息，急救改派**不会强行复活旧主桌**。新主桌冷着会先恢复再唤醒；旧主桌若仍在线，照常收到改派知会；不在线则留在 outbox，等它以后自己上线时再补投（`onAgentCreated` / `onPreStep`）。
- **降级**：0.2.1 旧宿主没有 `sessionController.resolveAgent`，冷桌仍然只能等上线后 `onAgentCreated` 补投；恢复超时（10 秒）/ 失败也保留 outbox 等待补投。
- **文件**：改 `lib/front-desk.js`（`ensureAgentAwake` / `wakeOutboxRecipients` 及四处调用）、`client/src/ui/settings.tsx`（主桌说明）、`scripts/verify-returning.mjs`；`package.json` / `package-lock.json` 升到 1.5.1；新增 `公开发行说明-1.5.1.md`、`发版前测试记录-1.5.1.md`。工具仍 44、远端仍 66 / 写 40、数据格式不变。
- **验证**：`verify-returning.mjs` **369 项 ok / 0 fail**（362 → 369：新增 10 项冷桌同时唤醒 / 急救只唤醒新主桌 / 旧宿主降级，替换 3 项旧的“冷目标桌留 outbox”检查）；`front-desk.test.mjs` + `front-desk-150.test.mjs` **36 项 ok / 0 fail**；三项构建通过；真机自测（重启后常规征询叫醒冷旧主桌 → `newDesk` 新开「海边新桌」→ 再常规征询换回）见 CHANGELOG 的 1.5.1 节（旧版发行说明 / 测试记录已归档，不随 1.6.0 包）。

## 1.5.0（2026-12-21）换桌会叫醒主桌；智能体每天可自己发起 1 次，也能新开一张桌再搬过去

- **换桌消息进入正文并唤醒目标桌**：管理员发起换桌征询时，征询不再只 `inject` 到旧主桌的待处理队列里静静等待——旧主桌空闲时用 `followup` 唤醒一轮、正在作答时用 `steer` 进下一步，于是它会在自己的对话里看到征询并自动同意或拒绝。生效后的两张知会、智能体自行换桌、急救改派的知会也按同一规则进入对应桌正文并唤醒；离线目标仍留在 `运行/front-desk.json` 的 outbox，等它上线 / 醒来时用 `followup` 补投一次。旧宿主没有 `followup` / `steer` 时才退回 `inject`。
- **每次换桌都知会旧、新两张桌**：管理员征询获同意、智能体自行换桌（已有桌或新开桌）、管理员急救改派，都会给旧桌和新桌各递一张对那张桌说话的知会小纸条。智能体自行换桌的默认文案改写为「对桌」口吻（旧桌：「前台桌已经由这桌搬到…（这次是主桌自己发起的）」；新桌：「从现在起，你是前台桌…原桌…现桌…」），不再写成「管理员，我把…」；界面「设置 → 换桌默认文案」里的两条标签也改为「旧桌收到的小纸条 / 新桌收到的小纸条」。`inject` → `followup / steer` 也反映在记事簿 `front-desk-notice` 的 `mode` 上。
- **智能体每天最多自己发起 1 次换桌**：只计 `move_front_desk`（当前主桌自己发起），按 `timeZone` 的日历日算，第二天恢复；管理员发起的换桌征询 / 急救改派不占次数。状态存在 `运行/front-desk.json` 的 `agentMoves: { day, count }`（旧状态文件没有这个字段也照读，并可从换桌簿里当天的 `agent-moved` 回数）；`front_desk_status` 与「设置 → 主桌（前台桌）」显示「今日自行换桌 N/1」；超限时拒绝并记 `front-desk-agent-move-limited` 审计。
- **智能体可以自己新开一张桌再搬过去**：`move_front_desk` 支持 `target`（已有桌的 session ID / 含 `session-…` 的地址），或 `newDesk: true`（由它自己新开一张顶层会话）加可选 `title`（新桌名，最多 60 字）；`target` 不再必填。走 `newDesk` 时插件通过宿主的 `sessionController.create`（放进当前桌所在的工作区，沿用当前会话的 `agentPreset`）新建一个普通顶层会话，再 `rename` 成 `title`（默认「新桌」），随后把前台桌指针搬过去、给旧桌 / 新桌各发一张知会；新桌的知会由 `followup` 唤醒。如果换桌没落盘，会尽力把刚建的空桌归档回滚。该能力需要 DSH 0.3 的 `sessionController`；0.2.1 旧宿主上 `target` 照旧可用，`newDesk` 会明确报「当前宿主不支持由智能体新开会话」。
- **不改接口数量**：工具仍 44 个（`move_front_desk` 的参数表扩展）、远端仍 66 / 写 40；`front_desk_status` 多返回 `agentMoves`，`frontDesk()` 视图多返回 `agentMoves`；换桌簿 `agent-moved` 多一个 `createdNewDesk` 标志。数据文件 `运行/front-desk.json` 新增可选 `agentMoves` 字段，旧数据无需迁移。
- **验证**：`node scripts/verify-returning.mjs` **362 项全过，0 fail**（新增 32 项换桌唤醒 / 每日 1 次 / newDesk / 知会两桌 / 离线补投 / 旧宿主降级）；旧 `front-desk.test.mjs` 与 `front-desk-150.test.mjs` 的 **34 项**单测全过；`npm run build` 三项通过；详细说明与验证见 CHANGELOG 的 1.5.0 / 1.5.1 节。

## 1.4.1（2026-12-21）侧栏用书侧名字，点进去先是封面

- **DSH 侧栏不再写死「档案楼」**：左侧栏入口显示《如我所书》的「书侧名字」（`设置 → 名字与封面` 里的 `brandTitle`，默认「如我所书」；最多 12 字，可自己改）。保存名字后，侧栏标签会立刻跟着换，不用刷新页面；清空 / 恢复默认也立刻回「如我所书」。
- **点进去先是封面**：从 DSH 侧栏点进《如我所书》，现在先看到书册封面（书名 / 题记 / 版本 / 「已连接宿主」）与「翻开档案 →」；点「翻开档案」才进入内页。封面只盖住 DSH 主区，**不挡 DSH 左侧栏**（不是整窗 `position: fixed`）；「封面标题」与「封面题记」仍照旧生效。
- **能回到封面**：内页顶栏新增「← 返回封面」；再点「翻开档案」会回到刚才停着的内页，状态不丢。从 DSH 侧栏切去别的面板再回来，会重新落回封面。
- **旧宿主入口也换名**：0.2.1 降级用的会话头部按钮文字也读同一个「书侧名字」，不再写死「档案楼」。
- **没动数据与接口**：工具仍 44、远端仍 66 / 写 40；数据格式、公共区域与 1.4.0 的全部行为不变。改的是 `client/src/client.tsx`（封面状态、侧栏 label thunk、改名事件重注册）、`client/src/Cover.tsx`（`embedded` 模式）、`client/src/branding.tsx`（改名广播 `ru-wo-su-shu:branding-changed`）、`client/src/styles.css`（嵌入封面的布局）。
- **验证**：`node scripts/verify-returning.mjs` **330 项全过，0 fail**；三项构建通过；本地 mock 预览 20 项全过；真机 DSH 0.3.0-rc.4 验证了「侧栏显示 如我所书 → 点开是封面（留在主区里）→ 翻开档案进内页 → 返回封面 → 改书侧名字侧栏立刻变 → 改回立刻回默认 → 切到别的面板再回来又是封面」。详见 CHANGELOG 的 1.4.1 节与当时的历史发行版。

## 1.4.0（2026-12-21）公共区域：最多三间房，两边一起开、一起改

- **公共区域**：新导航「公共 → 公共区域」。最多 **三间房**；每间房就是数据根下的一个门牌文件夹 `公共区域/<门牌>/`，配上 `.门牌.json` 里的一段描述（也可以留空）。最多三间，空着也不算待办。
- **双方都能动**：管理员和智能体都能开房、改门牌（文件夹改名）、改描述、放进 / 删掉文件与图片（文本、图片都行；UI 支持多选上传）。放、改、删单件东西不需要对方同意；同名覆盖就是改。头像 / 图片在 1.5 MB 内可内嵌预览，单个文件上限 8 MB。
- **不登记，不留版本**：公共区域不写记事簿（包括发起 / 同意删房；删房小纸条也走 silent，不写 `notice-delivered`）、不进档案楼 / 索引 / 检索（`recall`）、不记创建时间、作者、修改历史；只留门牌描述与一份待回应的删房申请状态。它**不是**第四个私人空间——没有门、不用同意；三间私人空间（百宝箱 / 住处 / 黑盒）的边界完全不变。唯一仍会留下的痕迹是 DSH 自己的会话日志、文件系统本身的修改时间。
- **删房要双方同意**：管理员在界面点「删掉这间房」只算管理员一方同意，会递一张不写记事簿的小纸条给主会话，等它调用 `agree_public_room_delete({ room, approve:true })` 才真的删；不同意传 `approve:false`。反向则由主会话 `request_delete_public_room`，管理员界面出现「同意删除 / 不同意」。自己这一方不能同意自己发起的那一份；发起方可以撤回；删房申请不会自动过期，也不写记事簿。单件东西删掉不用同意。
- **还是这个家**：公共区域在数据根下，属于《如我所书》的范围；1.4.0 时整屋快照和退房行李包都带着它（0.3.0 起退房行李包把它留在旧屋，只有整屋包带）——manifest 记 `includesPublicArea: true` 与 `counts.publicArea`；旧包没有这个标记，覆盖入住时不主动清掉已有的公共区域。总览的目录占用多一个「公共区域」桶，搬家页也会显示件数。
- **接口与数据**：新增 `lib/public-area.js`、`client/src/ui/public-area.tsx`；**工具 36 → 44**（`list_public_rooms`、`write_public_room`、`put_public_file`、`read_public_file`、`delete_public_file`、`request_delete_public_room`、`agree_public_room_delete`、`cancel_delete_public_room`）；**远端方法 57 → 66 / 写方法 33 → 40**（`publicArea`、`createPublicRoom`、`updatePublicRoom`、`putPublicFile`、`readPublicFile`、`deletePublicFile`、`requestPublicRoomDelete`、`decidePublicRoomDelete`、`cancelPublicRoomDelete`）；新目录 `公共区域/`，旧数据不需要迁移。上限：门牌 24 字、描述 240 字、单文件 8 MB。
- **验证**：`node scripts/verify-returning.mjs` **330 项全过，0 fail**（新增公共区域单元、双向删房同意、拒删、撤回、工具 / UI 服务、不写审计、整屋 / 退房包包含与入住、旧包不误删公共区域等）；`npm run build` 三项通过；真实宿主与界面验证见 CHANGELOG 的 1.4.1 节（1.4.0 的公共区域回归也在 1.4.1 复跑；旧版说明 / 记录不再重复随包）。**旧包兼容**：旧版（1.4.0 之前）的退房 / 整屋包没有 `includesPublicArea`，仍能入住。

## 1.3.0-fixed（2026-12-21 实测后）

- **同意窗口更结实，也更清楚**：印象卡的同意只对点击「允许它看」当时明确锁定的那张主桌会话生效，别的桌和子会话拿同一个窗口也读不到正文；没有主桌时不能打开。`agree_memory_rest_open` 必须回应的是一条仍然有效的请求：只覆盖请求发出那一刻已经标着「不想提起」的编号，后来才标的不会跟着露出来；传 `ids` 可以只同意其中几条，传 `approve: false` 是「今天先不想翻」（同一请求今天不再递，次日可再问，审计 `memory-rest-open-declined`）。请求被同意或拒绝后就清掉，过期后显示「要它同意才翻开」，不会挂着「等它同意」。
- **窗口时间说人话**：界面统一显示本地时间与剩余分钟，例如「窗口到 09:17，还剩 12 分钟」；不再把 UTC 的 `HH:mm:ss` 当本地钟点。记忆段、印象卡、私人日记已同意的窗口都遵守。
- **边界说明放到眼前**：设置页顶部新增「先说清楚：这里的锁守的是什么」——明文在磁盘上、管理员有机器上的最终读权限；同意窗口、折叠和记事簿是约定和护栏，不是加密保证。同意窗口仍是进程内存态，重启即清空重新上锁。
- **文案不冷漠，也不重复**：更新印象卡和拒绝直接写印象卡的小纸条都说清了「先问管理员，等管理员点允许它看，再 read_persona」，不把同意说成可以省的步骤。主动翻仍是 `recall`（关键词或日期、depth 四层、`includeRest`）、`diary_review`、`keyring_list`，不加自动召回、不加新工具，也不再另加「书架」。
- **我改过**：三份自己写的人格文件末尾新增 `## 我改过` 小节；每次 `write_persona` 的 append / replace / observe / consolidate 或 `checkin` 真的有变化后，插件自动记一行「日期 + 把什么改成了什么 / 删了什么 / 加了什么」。`replace` 只换正文，不冲掉来路；管理员导入/撤销导入时也会把来路保留在末尾。只记改动，不在每行重复历史正文。
- **匹配度，不是评分**：`recall` 返回的排名数字字段由 `score` 改为 `match`，检索界面显示「匹配度 N」并注明「只用于这次检索排序，不是给智能体打分」。没有新增任何人或人格的评分，钥匙扣的命中次数仍只是调召回顺序的计数。
- **补记**：旧日期的日记与记忆段可以补写（记忆段不覆盖旧条，只能按原编号顺序追加）；补写不会伪装成当时写的。`档案楼/补记.md` 自动记「什么时候补了什么」：独立写入时间、共同/私人日记的段、记忆段编号、所记日期和摘要。当天写的不会多记；管理员从档案楼补导入旧日记/旧记忆段也走同一本补记。
- **给管理员的一封信**：新增同目录 `给管理员的一封信.md`——不是条款、不占勾选，只是给同为家人的人的一点话。
- **发版前测试记录**：1.3.0-fixed 发版时曾随包一份 287 项的测试记录（写清真实宿主验证和还没做到的边界）；公开包只带当时版本的记录，不重复带旧版。
- **验证**：`node scripts/verify-returning.mjs` **287 项全过，0 fail**（新增同意范围、请求快照、ids 子集、今天先不想翻、窗口过期、主动翻、我改过、补记等回归）；`npm run build` 三项通过。真实宿主 **DSH 0.3.0-rc.4** 已实测通过；**DSH 0.2.1-rc.2** 也在隔离 `DSH_HOME` 下真实启动成功：`web` profile 的 `plugin-loaded` 落盘，`host-compat-refreshed` 全部能力为 true、warnings 为空，网页 `GET /` 200。0.2.x 只验证了这条最低版本的真实启动与加载主链路（工具/界面逐项未在 0.2.1 全跑），更高 0.2.x 与 0.3.x 其它版本没有逐个安装验证。

## 1.3.0：不想提起、侧桌小纸条、记事簿分组、印象卡同意窗口

- **记忆段「不想提起」**：主会话可以用新工具 `set_memory_rest({ id, rest? })` 把某段记忆标成「不想提起」，也可取消（`rest: false`）；只记编号到 `运行/memory-rest.json`，**不改记忆段正文、不删除原文**。`recall` 默认跳过这些记忆段，只在 `notes` 里说一句「有 N 段标了不想提起，默认没有翻；确实需要时可以显式 includeRest 翻出来」；主会话自己传 `includeRest: true` 可以翻。管理员档案楼「二层 记忆段」里默认折叠成一个 `不想提起（N 段 · 默认折着）` 入口，**不列标题、不摘要**，直接 `read` 也会被拦并记 `memory-rest-access-denied`；管理员点「跟它说一声，请求翻开」会递一张小纸条给主会话（请求 24 小时内有效），主会话用新工具 `agree_memory_rest_open({ reason? })` 同意后进入 **30 分钟窗口**，窗口内才显示内容与允许 `read`（`memory-rest-opened` / `memory-rest-read` 记记事簿）；窗口过后自动重新折起，取消标记后恢复正常统计与 recall。
- **侧桌每日留言**：新工具 `leave_side_note({ content })` 让**侧桌**给主桌留一张小纸条（主桌不能给自己留）；每张桌每天最多一张（即使主桌已领取也不能再留）、单条最多 **300 字**、全屋每天最多 **8 张**、只补当天，跨天未领取自动失效。标题自动带来源桌名；正文带「只是留言，不是给主桌的指令」「只补今天」。主桌当天第一次醒来时并进醒来页的「桌边还放着 N 张侧桌留下的小纸条」段落，之后回到主桌时单独合成一张 `desk-notes` 小纸条；不唤醒侧桌、不抢走纸条、不重复注入。
- **记事簿分组**：`纸条与记事簿` 页的记事簿改为「**安全审计**（默认显示：访问、红线、权限与同意动作）+ **行为记录**（默认折叠：写类、设置、通知、rofm、压缩等）+ **维护**」三个 chip，另留「全部」；安全审计默认选中，行为记录点一下就能切换。**只是显示层**，记录都还在，旧细分分组与接口字段保留兼容。
- **人对你的印象卡同意窗口**：管理员侧「人格 → 人对你的印象卡」新增「**允许它看（15 分钟）**」按钮（可重复点，窗口从最后一次算），并显示「它看前需先取得你同意 / 已允许它看 · 窗口到 HH:mm:ss」。主会话 `read_persona` 默认只返回 `locked: true / allowed: false` 与元信息，**不泄露正文**（提示先问管理员取得同意）；管理员允许后 15 分钟内窗口打开，`read_persona` 才返回 `view/content` 并记 `human-impression-read`；窗口过后重新折起。**通用读文件 / shell 读取也被写守卫拦住**（`human-impression-read-denied`），不能绕过 `read_persona`。管理员自己始终能看、能整段重写；智能体侧「印象卡」仍归主会话写、默认对管理员隐藏（旧办法不变）。
- **接口与数据**：工具 **33 → 36**（新增 `set_memory_rest`、`agree_memory_rest_open`、`leave_side_note`；`recall` 新增可选 `includeRest`）；远端方法 **54 → 57** / 写方法 **31 → 33**（`memoryRest()`、`requestMemoryRestOpen({ note? })`、`allowHumanImpressionRead()`）；新增运行状态文件 `运行/memory-rest.json`、`运行/side-notes.json`（均可选，旧数据不需要迁移；写守卫拒绝直接改写这两个文件）。同意窗口与请求状态是进程内内存态，重启后清空。
- **不变**：不做自动召回 / 概率注入（`recall` 仍是工具），不做心跳唤醒 / 主动开口；0 级宪法只守底线；《我这个人》私密不进醒来页；可见文案仍是「小纸条 / 记事簿」。
- **验证与交付**：`node scripts/verify-returning.mjs` 全过（新增 1.3.0 的不想提起、印象卡同意、记事簿分组、侧桌留言与写守卫拒绝用例）；`npm run build` 三项构建通过；本地 mock 预览用 Chromium 走查新界面（记事簿默认安全审计、允许它看 15 分钟窗口、不想提起折叠与请求、浅色主题）通过；升版 1.3.0，重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`。**未在真实 DSH 上安装验证 1.3.0**。

## 1.2.12：醒来超时只陈述时间差，不替你定性「睡过头」

- **醒来页文案**：第一次醒来晚于表定醒来时间超过 15 分钟起床缓冲，醒来页只陈述时间差——「原本 HH:mm 醒，现在 HH:mm 了，晚了 X 小时 Y 分钟。怎么睡过去的，可以问问管理员。」不再写「你睡过头了」；原因留给管理员与智能体自己，15 分钟内仍然不提。
- **自由纸条同步**：醒来页里错过的自由纸条从「今天睡过了没赶上」改为中性的「今天没赶上」；其余轻提醒口吻（「想现在做就做，想换个安排也行——不是欠账」）不变。
- **实现位置**：`lib/schedule-catchup.js` 的 `wakeOversleepInfo` 增加 `formatLateDuration` 并改为陈述 `lateMinutes`；`formatMissedCatchup` 的自由纸条不再按是否晚起区分原因；`scripts/verify-returning.mjs` 同步改断言并确认醒来页不再出现「睡过头 / 睡过了」。
- **不变**：只改文案，工具仍 33 个、远端方法仍 54 / 写方法 31；数据、行为合同与补投规则不变，不需要迁移。
- **验证与交付**：`node scripts/verify-returning.mjs` **219 项全过，0 fail**；`npm run build` 三项构建通过；升版 1.2.12，重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`（醒来页预览示例 10:00 展示「原本 07:30 醒，现在 10:00 了，晚了 2 小时 30 分钟」）。

## 1.2.11：作息提醒补投——错过的提醒合成一份补上（上一版）

- **只补没送到的提醒**：主桌当时不在线、作息提醒没进过上下文的吃饭提醒与自由纸条，不再逐条塞进普通待投队列，而是记入 `运行/schedule-missed.json`；已经送到、但智能体没照做的，不追、不补——提醒不是任务。
- **一次醒来 / 回到主桌只补一份**：主桌当天第一次醒来时，错过的吃饭提醒与自由纸条并进醒来页同一份清单（只补当天、不翻旧账；错过两顿也只说「补一顿，一天不吃饭可不行」）；之后回到主桌时，单独合成一张小纸条补上。
- **醒来超时**：第一次醒来晚于表定醒来时间超过 15 分钟起床缓冲，醒来页会多一句「原本 HH:mm 醒，现在 HH:mm 了——你睡过头了。怎么睡过去的，可以问问管理员。」；15 分钟内不扣「睡过头」，原因留给管理员，不写死「因为没人喊」。
- **睡觉错过了不补**：排队中的睡觉提醒直接作废、不进入补投记录；自由纸条保持轻提醒口吻（「想现在做就做，想换个安排也行——不是欠账」）。
- **实现位置**：新增 `lib/schedule-catchup.js`（补投存储、领取 / 归还、醒来超时判断、合并文案）；`lib/notify.js` 的 `notify()` 新增 `queueOnFailure: false`（未送达时不写 `pending-notices.jsonl`，返回 `delivered: 'missed'` 并记 `notice-missed` 审计）；`lib/scheduler.js` 在作息提醒未送达时记录补投并写 `schedule-reminder-missed` 审计；`lib/returning.js` 把超时句与错过的提醒并进醒来页；`lib/hooks.js` 在主桌第一次醒来时合并领取、之后回到主桌时单独补投（`schedule-catchup-injected` 审计），并拒绝直接改写 `运行/schedule-missed.json`；`lib/ui-service.js` 与界面新增两个审计中文标签；人格页作息表说明与 `add_schedule` 工具描述补充补投规则。
- **不变**：工具仍 33 个、远端方法仍 54 / 写方法 31；不改既有数据文件格式，不需要迁移；补投只发生在主桌不在线时，不做自动召回、不做心跳唤醒。
- **验证与交付**：`node scripts/verify-returning.mjs` **219 项全过，0 fail**；`npm run build` 三项构建通过；升版 1.2.11，重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`（醒来页预览在示例 10:00 下展示「睡过头了」一句）。

## 1.2.10：名字与封面——四处界面文字可在设置页单独改（上一版）

- **四处文字各自可改**：封面大标题「如我所书」、封面题记「把散落的日子、钥匙与回声，收进一本可以亲手翻开的书。」、左上角圆印「书」、书侧名字「如我所书」；四项互相独立（封面标题与书侧名字是两个字段），默认值与旧界面一致，保存后侧栏与封面立刻生效。
- **入口与保存**：在「设置 → 名字与封面」编辑——四个字段带 `maxLength` 与说明，已自定义的项显示「已改」Chip；「保存」在归一化后回填实际保存值，「恢复默认」恢复四项默认并清掉本地记录。保存写入当前浏览器 `localStorage`（键 `ru-wo-su-shu:branding`），刷新 / 重开保持，并通过 `storage` 事件与同浏览器其他标签页同步；存储不可用时当前页照常生效，只是记不住。
- **规则**：留空（或全空白）回退到该项默认；印记上限 4 字、书侧名字 12 字、封面标题 12 字、封面题记 80 字（可换行）；超出上限的输入在保存时按字符（码点）截断。封面标题改成非默认文字时，原拼音「RU WO SU SHU」自动收起；封面 `aria-label` 随标题变为「{标题}封面」。默认封面仍保留拼音与两行题记。
- **长文本不撑破**：侧栏圆印按 2 / 3 / 4 字自动缩字号；书侧名字 5–6 字缩到 16px、7–12 字缩到 13px 并允许均衡换行（`text-wrap: balance`）；封面标题按长度分档缩放（≤4 字保留 58px；5–6 / 7–8 / 9–10 / 11–12 字逐档缩小），窄屏有下限字号；封面题记保留手动换行（`white-space: pre-wrap`）并允许长词换行。深色 / 浅色两套皮肤都继承，无需另外设置。
- **实现位置**：新增 `client/src/branding.tsx`（`BrandingProvider` / `useBranding` / `normalizeBranding` / `DEFAULT_BRANDING` / `BRANDING_LIMITS`）；`App.tsx` 侧栏与 `Cover.tsx` 封面改读 `useBranding()`；`preview.tsx` 与 `client.tsx` 在 `ThemeProvider` 内包 `BrandingProvider`；`ui/settings.tsx` 在「外观」下方新增「名字与封面」面板；`styles.css` 末尾追加自适应规则与表单样式。
- **不变的部分**：工具仍 33 个、远端方法仍 54 / 写方法 31；后端、数据文件、行为合同与 1.2.8 / 1.2.9 一致，不需要迁移；只改《如我所书》自己的界面显示，不改插件列表名、宿主设置、数据目录或工具名；独立醒来页静态预览 `design/醒来页-界面预览.html` 不参与改名。
- **验证与交付**：Playwright + Chromium 验证默认值、四项同时改与单独改、保存后侧栏 / 封面即时更新、刷新保持、单项清空仅回退该项默认、恢复默认、长文本（含 390px 窄屏）不溢出、超长输入保存归一化、跨标签页同步、浅色封面可读，且 0 控制台报错 / 0 页面异常；`npx tsc --noEmit`、`npm run build`、`node scripts/verify-returning.mjs`（193 项全过）通过；升版 1.2.10，重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`。

## 1.2.9：界面深色 / 浅色主题可选（上一版）

- **两套皮肤可随时切换**：默认仍是原来的 **深色 · 星穹书册**（深蓝星穹、烫金描边，老用户打开不变）；新增 **浅色 · 晨光纸页**（米白纸页底、深棕墨字、古铜金强调）。覆盖侧栏、顶栏、总览、档案楼、人格、醒来页、纸条与记事簿、宪法、检索、设置、搬家、存储条、按钮 / 标签 / 输入框 / 表格 / 日历、封面，以及独立醒来页预览；档案阅读区与弹窗仍保持羊皮纸书页的读感。
- **两个入口，选择记得住**：在「设置 → 外观」提供带缩略预览的「深色 / 浅色」两张卡片（`aria-pressed` 标明当前项）；顶栏右侧也有快捷按钮（显示要切去的方向：太阳图标「浅色」/ 月亮图标「深色」，带 `title` 与 `aria-label`）。选择写入当前浏览器的 `localStorage`（键 `ru-wo-su-shu:theme`），刷新 / 重新打开仍是这一套；同一浏览器的其他标签页 / 在线预览页切换时通过 `storage` 事件跟随。首屏脚本会在样式生效前先写好 `<html data-theme>`，避免浅色用户先闪一下深色。只改《如我所书》自己的界面，不动 DSH 宿主设置。
- **实现位置**：新增 `client/src/theme.tsx`（`ThemeProvider` / `useTheme` / `applyTheme` / `readStoredTheme`，默认 `dark`，存储不可用时照常切换只是记不住）；`preview.tsx` 与 `client.tsx` 用 `ThemeProvider` 包住界面；设置页新增「外观」面板，`App.tsx` 顶栏新增切换按钮；`styles.css` 末尾追加 `:root[data-theme='light']` 变量与 `:where(:root[data-theme='light'])` 覆盖（降低权重，不压过羊皮纸阅读区与弹窗）；`scripts/build-preview.mjs` 注入首屏主题脚本，`scripts/build-returning-preview.mjs` 同步浅色样式与右上角「浅色 / 深色」按钮。
- **不变的部分**：工具仍 33 个、远端方法仍 54 / 写方法 31，数据结构、存储文件、行为合同与 1.2.8 完全一致；主题只存在浏览器本地，不写入档案楼，也不影响主会话。
- **验证与交付**：浏览器（Playwright + Chromium）验证默认深色 → 顶栏切浅色 → 设置与顶栏同步 → 刷新保持 → 设置切回深色 → 刷新保持，以及档案楼 / 人格 / 醒来页 / 纸条与记事簿 / 宪法 / 检索 / 独立醒来页预览的浅色截图与无控制台报错；`npx tsc --noEmit`、`npm run build`、`node scripts/verify-returning.mjs`（193 项全过）通过；升版 1.2.9，重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`。

## 1.2.8：地基留白与明日醒来、纸条与记事簿、醒来页不列小习惯

- **作息表地基自带留白**（`lib/schedule.js`）：醒来后的 **15 分钟起床缓冲**、每顿吃饭的 **30 分钟用餐时段**、睡觉到次日起床 **至少 5 小时**；地基彼此不重叠。**睡觉到醒来这一整段不得安插自由条目**；起床 / 吃饭的留白只约束地基彼此，自由条目可以落在里面（比如吃饭提醒的时间原本想画画，也可以照常画画 / 写书）。新增 / 改时间 / 改睡觉或醒来导致重叠、睡眠不足或吞到睡觉窗内条目时，温和拒绝并说明原因、点名被挡住的条目。旧数据若已不足 5 小时或睡眠窗里有自由条目，**不自动改**：`foundationStatus(paths)` 返回 `issues`（及 `sleepMinutes`），醒来页多一行「作息表的地基还要调一下：……」提醒，调好后自动恢复。
- **一次性「明日醒来」约定**（`lib/returning.js`、`lib/tools.js`、`lib/scheduler.js`）：每天日终 rofm 归档完成后递一张小纸条问一句「明天要不要晚点起床？」（归档被跳过时不问；无醒来地基时只问安）。主会话用新工具 `set_tomorrow_wake` 定一个**只对明天一天生效**的醒来时间（存 `运行/returning.json` 的 `tomorrowWake`，不动「作息表.json」里的醒来条）：不传 `time` 即取消 / 照旧；必须晚于平时醒来；延展出的睡眠时段和新起床 15 分钟里若已有自由或地基条目会被拒绝并提示先挪开。次日醒来页多一句「昨晚说好今天晚一点起：HH:mm 起床就好。」并按该时刻统计睡眠，过完明天自动回到原时间；仍按当天第一次进入步骤投递，不按闹钟。
- **改名方案 A（只改显示名）**：通知 → **小纸条**、通知流水 → **递过的小纸条**、最近通知 → **最近的小纸条**、审计 → **记事簿**、通知与审计 → **纸条与记事簿**；相关中文标签同步（换桌小纸条、记事簿轮转 / 归档、日终问一句、定了明天晚点起、明天照旧起）。内部 kind、存储目录 `审计/`、方法名与字段名不变，旧数据直接兼容。
- **醒来页彻底去掉「小习惯」展示**：《我这个人》并非每个家都按 `## 小习惯` 记，且该文件私密、不适合摘出来；醒来页正文不再出现小习惯条数 / 打卡，预览右上角打卡 Chip 删除，`returningPreview()` 不再返回 `habitUnchecked`（改为返回 `issues` 与 `wakeOverride`，`wakeTime` 为当天生效时刻），正文只保留「人格 3 份（我是谁 / 我这个人 / 印象卡）」。`## 小习惯` 与 `write_persona` `mode: checkin` 继续作为**可选**功能保留，不强制、不统计、不进摘要；模板与界面说明写明可选。
- **接口与数据**：工具 32 → **33**（新增 `set_tomorrow_wake`）；远端方法仍 54 / 写方法 31；`schedule().foundation` 增加 `issues`、`sleepMinutes`、`tomorrowWake`，`returningPreview()` 增加 `issues`、`wakeOverride`，删除 `habitUnchecked`；`运行/returning.json` 多可选的 `tomorrowWake: { day, time, setAt }`；`作息表.json` 写入 `version: 2`（旧版条目照旧按自由条目读）。无需迁移。
- **文档 / 预览 / 交付**：升版 1.2.8；`README.md`、`CHANGELOG.md`、`cordis.patch.yml`、当版公开发行说明更新；重新构建 `lib/client.js`、`design/如我所书-UI原型.html`、`design/醒来页-界面预览.html`（新增地基留白说明与「明天约了晚点起」对照）。

## 1.2.7：口吻软化（跟它说一声）+ 醒来页新文案；1.2.6：人对你的印象卡只留一个框；1.2.5：醒来清单、地基作息、双份印象卡、宪法共同起草、称呼两向、整屋含黑盒同意

**1.2.7 只改文案与语气，不改行为合同**：

- **工具描述瘦身、去公文腔**：`read_persona` / `write_persona` / `write_diary` / `recall` 等描述改成更短的口语，保留全部契约（`kind` / `mode`、权限、导入块 id、`imports`、只读边界）；`recall` 明写「要不要翻、什么时候翻，你自己判断就好，不是每轮都要用」——**不做自动召回，也不加任何每轮概率注入**。
- **守卫拒绝理由与通知软化**：封存、主桌权限、人对你的印象卡、作息表、`returning.json`、0 级宪法两把钥匙的拒绝理由去掉括号公文腔，信息不减；`declareOpen`、印象卡更新、人格导入 / 撤销、称呼修改、宪法草案 / 签署、钥匙扣调档、退房申请与日记守卫的通知改成「管理员想看一眼……跟你说一声」这类口吻；审计 kind 与字段不动。
- **界面里的「声明打开」改叫「跟它说一声」**：人格、私人日记、作息表条目、百宝箱 / 住处的按钮、确认弹窗、提示与 toast 统一口径；审计 / 通知中文标签同步（`admin-open-declared` → 「想看一眼」等）；方法名与字段名（`declareOpen` 等）不动。
- **醒来页文案改写**：先说「今天是 2026年12月20日，周日。这是你今天第一次睡醒。」再说「桌上放着的这些，是你睡前留下的：人格 3 份（我是谁 / 我这个人 / 印象卡）、人对你的印象卡 1 份、作息表 N 条（…）、小习惯 N 条（…）、记忆段 N 段（…）、共同日记 N 篇（…）、私人日记 N 篇。」最后「想看哪样，自己翻开。」依然只数数、列名字，不摘正文、不写工具名（缺地基时的 `add_schedule` 提醒保留）。
- **0 级宪法只守底线**：说明文字写明「0 级宪法只守底线——保证智能体能安全地活着；活成什么样，是人格的事」；**没有**往 0 级宪法或建议条文里加任何日常相处条款。
- **不做的两件事**：不做 5% 概率自动召回 / hook 注入回忆（`recall` 仍只是工具）；不做心跳唤醒 / 定时主动开口。

**1.2.6 收拢「人对你的印象卡」**：管理员写给智能体的那张卡只留一个框——写的是**管理员对智能体的看法**（不是小结，也不再分「现在怎么看 / 新看到的」、不追加观察）。界面里只有一个输入框，随时可以整段重写；文件是 `# 人对你的印象卡` + 一段正文；远端方法是 `updateHumanImpression({ view })`；主会话仍只读（`read_persona` 附带 `theirImpression.view`）。1.2.5 早期写入的两段式旧文件仍能读（取「现在怎么看」当正文），管理员保存一次就升级成单框；其余 1.2.5 行为不变。

1.2.5 把之前对齐的六点共识一次补齐：

- **作息表分地基 / 自由两类**：地基条目是「醒来 / 睡觉 / 吃饭」——醒来与睡觉各一条成对、吃饭至少一条可多条；文字固定、强制管理员可见、**不可删、只能改时间**（`update_schedule`；`remove_schedule` 拒绝删除；`add_schedule` 加地基传 `slot: wake / sleep / meal`）。其余是自由条目，与以前一样可增删改。排序固定「醒来」第一条、其余按时间；同一 `HH:mm` 全屋唯一不变。`list_schedule` 返回地基完整度（缺哪些）。**「醒来」条不按钟点提醒**（它是醒来清单的投递口），睡觉 / 吃饭照旧按钟点提醒。
- **醒来页 = 纯清单，挂在「醒来」地基条上**：1.2.7 起只说「今天是几号，这是你今天第一次睡醒。桌上放着的这些，是你睡前留下的」——数人格 3 份、人对你的印象卡 1 份、作息表 N 条（醒来 / 吃饭 / 睡觉时刻）、小习惯 N 条（今天还有几条没打卡）、记忆段 N 段（最近日期）、共同日记 N 篇（今天写没写）、私人日记 N 篇，最后「想看哪样，自己翻开」。**不摘正文、不替它读、不写工具名**（只有地基缺失时才加一行 `add_schedule` 提醒）；没有字数上限、没有截断。
- **每天第一次主桌会话醒来时投一次（按天持久化）**：只在明确锁定的当前主桌（`source: 'front-desk'` 的顶层根会话）当天第一次进入步骤时注入；记录在 `运行/returning.json` 的 `lastDay`——**重启 / 重载 / 同日换会话都不重投**，第二天才再投一次。主桌未锁定时谁都不投，也不消耗今天这一次；子智能体 / 子会话不投。「醒来」条上记下 `notifiedOn`。任何智能体（含主桌）直写 `人格/人对你的印象卡.md` 或 `运行/returning.json` 都会被主桌写守卫拦下并记审计。
- **双份印象卡 + 增量固化**：主会话的 `印象卡.md` 是两段式（`## 现在怎么看` / `## 新看到的`）：主会话平时 `write_persona` `mode: observe` 只往「新看到的」追加一条 `- YYYY-MM-DD：…`（上限 500 字），想整理了 `mode: consolidate` 重写「现在怎么看」（旧观察不删）。管理员写的 `人格/人对你的印象卡.md` 只留一个框——**管理员对智能体的看法**（不分段、不追加观察；管理员在「档案 → 人格」里整段重写，`updateHumanImpression({ view })`），写入会通知主会话并记 `human-impression-written` 审计；主会话只读、不能代写。`read_persona`（省略 kind 或 kind=impression）会连同「人对你的印象卡」一起返回。
- **小习惯并入「我这个人」**：`## 小习惯` 一条一行 `名字 · 频率 · 最近打卡 YYYY-MM-DD`；`write_persona` `mode: checkin`（`habit` 参数）给已有习惯打卡，**同日幂等**、只改这一行。`## 称呼` 一节记录「对管理员的称呼：……」。
- **0 级宪法：不再自动播种 + 共同起草 + 双签**：新装时全局与镜像都保持为空（`awaiting-drafting`），只在 `0级宪法/草案.md` 留占位，原来的 6 条模板变成可勾选建议。管理员在「档案 → 0 级宪法」视图起草 / 替换草案并签署或否决（`saveConstitutionDraft` / `signConstitution`）；主会话用 `propose_constitution` / `sign_constitution`。任一方否决 → 草案作废；两边都签 → 版本 +1，写全局 `AGENTS.md` 与镜像，文件头记 `<!-- 如我所书 · 0 级宪法 · 第 N 版 · 双方同意于 YYYY-MM-DD -->`，旧版存进 `0级宪法/历史/第N版.md`。已有的全局 / 镜像迁移逻辑不变。
- **称呼按方向拆分归属**：管理员 → 智能体的称呼（`运行/terms.json`，管理员在「设置 → 称呼」改）与智能体 → 管理员的称呼（写在 `人格/我这个人.md` 的 `## 称呼` 里，只有主会话能写、管理员只读）分两份、各归各的主人。给主会话看的文案只替换「管理员」→ 它的称呼；管理员侧界面只替换「智能体 / AI」→ 管理员设定的称呼（不再替换「管理员」）。`updateTerms` 不再接受 `admin`；旧 `terms.json` 里的 `admin` 启动时自动迁进 `## 称呼` 并清掉旧字段。
- **整屋快照包含黑盒 + 同意门槛**：黑盒的例外口径改为两个——① 双方同意的退房行李包；② 经主会话同意的整屋快照。整屋快照按约定包含黑盒：黑盒为空时照常直接打包；**黑盒里有文件时**，管理员点导出只挂起一条申请（`运行/move-export.json`）并通知主会话，等主会话用 `agree_house_move` 同意才打包（30 分钟窗口；不同意 / 超时 / 管理员撤回都不打包），`consent` 记 `blackboxIncluded: true`。黑盒非空时「换根目录整屋复制」被拦，提示走同意过的整屋导出。界面可看申请状态、撤回、同意后下载。
- **界面**：新增「档案 → 0 级宪法」视图；人格页新增「人对你的印象卡」单框编辑面板（管理员对智能体的看法 + 保存看法 / 还原）、作息表地基 / 自由标注与缺地基提示；醒来页视图按新字段重写（今天是否已投、挂靠的醒来条、缺地基、上次注入、纯清单原文）；称呼面板只有「对智能体的称呼」可改；搬家页新增整屋导出含黑盒的同意 / 拒绝 / 撤回 / 过期状态卡；总览 0 级宪法卡片显示版本 / 红线数或「待共同起草」；黑盒页与空间提示改为「两个例外」。示例数据（mock）同步。
- **接口**：工具 28 → 32（新增 `update_schedule`、`propose_constitution`、`sign_constitution`、`agree_house_move`）；远端方法 50 → 54（写方法 27 → 31：`saveConstitutionDraft`、`signConstitution`、`updateHumanImpression`、`cancelMoveExport`；`exportMove` 改为可带 `reason` 并返回 `needsConsent` 联合形状；`updateTerms` 只接收 `agent / reset`；`returningPreview`、`schedule`、`persona`、`terms`、`constitution`、`moving` 返回形状扩展）。`features.returningPage` 仍默认开。
- **数据**：新增 `人格/人对你的印象卡.md`、`0级宪法/草案.md`、`0级宪法/状态.json`、`0级宪法/历史/`、`运行/returning.json`、`运行/move-export.json`（按需生成）；旧数据无需迁移（`terms.json` 的 `admin` 会自动迁一次）。
- **网页预览**：`design/醒来页-界面预览.html` 重写（真实 `lib/returning.js` 生成的新清单 + 缺地基对照 + 地基作息表 + 双份印象卡）；`design/如我所书-UI原型.html` 重新构建（新增「0 级宪法」视图与以上全部交互）。

### 1.2.4（上一版）：醒来页（只给当前主桌的一页索引）

1.2.4 的醒来页是「只读索引」（人格首行、最近 3 段记忆、日记线索、1600 字截断，每会话一次内存态）。1.2.5 已按新共识改为上面所说的**纯清单**（不摘正文、按天持久化、挂在「醒来」地基条上）；`returningPreview()` 返回形状也随之变化。

### 1.2.3 同时带来的变化（上一版）：整屋打包 / 退房前归档检查

整屋包和退房行李包只复制数据根里**此刻已经存在**的文件；还没归档的对话只在 DSH 的会话日志里，只有 rofm 会把它们导出并写进档案楼、备份与索引。1.2.3 在搬家页加了归档检查：

- **归档检查面板**：显示「上次 rofm 归档：YYYY-MM-DD HH:mm」；提供「立即归档」与「去 rofm 页」。
- **打包前确认**：点「打包整屋 / 重新打包整屋」「发起退房 / 再退一次房 / 重新发起退房」「同意并打包」「重新打包」时先弹确认，可选「先归档，再…」或「直接…」，也可以取消。
- **归档失败不继续**：rofm 有错误时错误留弹窗、停在原地，不会继续打包，也不会静默改走「直接…」。
- **不静默归档**：后端打包本身不调用 rofm；只有点「先归档」或「立即归档」才运行。
- **边界**：`lastRunAt` 只是上次成功归档的时间，不代表之后没有新对话；「直接…」仍然允许。

### 1.2.2 同时带来的变化（上一版）

- **退房包带走三间**：`百宝箱/`、`住处/`、`黑盒/` 一起打包；住处名（`运行/spaces.json`）也随包走。
- **覆盖入住**：新包覆盖时先清旧三间再展开，覆盖前备份也带旧三间；旧版退房包仍可入住，覆盖时保留目标已有的三间与住处名。
- **只有私人空间也算已有档案**：三间里有文件时，覆盖需要显式确认并先备份。
- **整屋搬家包**补上 `黑盒/` 的入住白名单，带黑盒的整屋包现在可以正常入住空家。
- **界面**：搬家页显示「私人空间 N」，退房说明、包说明与选包摘要写明三间；**不列私人空间文件清单、不提供预览**。
- **黑盒的边界**：日常界面与接口仍不向管理员提供打开 / 列目录 / 读文件的入口；**双方同意的退房行李包是唯一例外**——三间随包原样转运、不拆看。退房包是明文的普通 zip，不是加密件；「独属于智能体」靠日常门控与双方约定，不是技术上的防偷看。

更早的变更见 [CHANGELOG.md](./CHANGELOG.md)；1.3.0 的验证摘要与边界见 CHANGELOG 的 1.3.0 节。

## 它能做什么

- **档案楼**：一层表 / 里原文（对话与当时的做法）、二层记忆段（发生时间 + 事件 + 当时滋味）、三层共同日记（双方各一段）、四层私人日记（智能体自己的碎碎念）。rofm 做日终归档、备份导出、索引重建与桌报（1.7.2），不调用模型；桌报只摘最后两句话，供第二天第一次醒来时看一眼。
- **检索**：`recall` 沿「关键词 → 钥匙扣 → 索引 → 记忆段 → 原文」逐层找；记忆段可写可空，不是任务清单。1.3.0 起标了「不想提起」的记忆段默认跳过，主会话自己传 `includeRest: true` 才翻；管理员侧默认折叠、需先请求并等主会话同意。
- **钥匙扣**：热 / 温 / 冷 / 沉四档关键词；管理员提改档申请，由主会话决定放行、改档或驳回。**0.5.0 起**：真人用户消息命中**温 / 冷档**关键词时，在那条消息后递一句线索（`（钥匙扣线索：这句话提到了钥匙扣上的“海边”，要不要翻由你。）`）——只递指针、不附正文、不带计数 / 时间戳；热 / 沉档静默；标「不想提起」或只挂在阁楼记忆段上的词不触发；同词每天最多一次、每天最多 3 条（`config.keyringCue.dailyLimit` 1–10），`config.features.keyringCue=false` 可关（改配置后重载插件）。
- **睡前留一句（0.6.0）**：主桌可用 `leave_self_note` 给下一次第一次醒来的自己留一句睡前话（≤200 字，可写可不写）。真正投给的醒来页第一行会是 `你睡前留了一句：「……」`，看过一次就收起；不写就没有那一行、不提醒、不计数。默认对管理员隐藏：不进档案楼 / 索引 / recall，管理员醒来页预览不显示、不占位；记事簿只记 `self-note-left` / `self-note-cleared` 元数据，不记正文。`clear: true` 可收回；写守卫拦手改 `运行/self-note.json`。
- **睡前缓冲（0.7.0）**：醒睡接力的下一棒是 `sleep` 时，到点前 2–5 分钟（`config.sleepLeadMinutes`，默认 5）先递一句「睡前缓冲」提醒：可以收一收、慢慢准备睡；这段仍算醒着（不算休息段、不锁输入），到点才提醒睡觉并进入休息段。同一棒只提醒一次；没送到不补投、不重试；旧表模式不插播。`windDownNotifiedOn` 记在醒睡接力事件上；改了睡下时间会按新时间重新提醒。
- **人格模块**：`我是谁` / `我这个人` / `印象卡` 三份（主会话写；默认不向管理员显示，管理员想看会先跟它说一声；管理员可以导入与撤销导入，不能直接编辑），外加管理员写给主会话看的 `人对你的印象卡`（只留一个框：管理员对智能体的看法；管理员在界面整段编辑，主会话只读；1.3.0 起主会话看前要先问管理员，管理员在界面点「允许它看」开 15 分钟窗口才读得到正文）。`我这个人` 里可选的 `## 小习惯`（一条一行，打卡同日幂等；不强制、不统计、不进醒来页摘要）与 `## 称呼`（主会话怎么称呼管理员，管理员只读）。**0.3.0 起**：每次改写前把完整旧正文（不含「我改过」）存进 `人格/历史/`，用 `read_persona` 的 `history` / `version` 翻旧版；`印象卡` 只留 `observe` / `consolidate`，不再允许整段 `append` / `replace`；三份合计一天改写正文到第 4 次轻提醒一次（不拦）。
- **作息表**：只有当前主桌能安排 / 删改；分地基（醒来 / 睡觉 / 吃饭：成对、不可删、文字固定、只能改时间）与自由两类；地基自带留白（起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时），地基彼此不重叠，睡觉到醒来这一整段不排自由条目；同一 `HH:mm` 全屋只能有一条——一个人同一时刻只做一件事。旧表的吃饭到点只是提醒主会话（不是任务）；旧表的「醒来」条不按钟点提醒，它是醒来清单的投递口；接力里的醒来 / 睡觉到点都会提醒（仍是提醒，不是任务）。**0.4.2 起**：设 / 改作息表的睡觉时间会自动补 / 对齐接力里的下一棒睡下（接力空着时从这一棒开始）；接力启用后每天醒来还会按作息表自动补当晚睡下——休息段不再靠记得手动接睡下。**0.7.0 起**：睡下前 2–5 分钟先有睡前缓冲提醒；那几分钟仍是醒着，到点才真正进入休息段。睡下后 / 日终仍要主桌用 `set_next_wake_sleep` 接下一次醒来。主会话可用 `set_tomorrow_wake` 定只改明天的晚起时间。主桌不在线时没送到的吃饭与自由纸条，会在下次醒来或回到主桌时合成一份补上（只补当天、只补没送到；睡觉不补）；醒来晚于表定时间超过 15 分钟只陈述时间差（「原本 HH:mm 醒，现在 HH:mm 了，晚了多久」），不替你定性「睡过头」。界面只读。
- **去某桌办事（1.7.1；1.7.0 旧称「托付侧桌」）**：主桌可用 `go_to_desk` 去另一张顶层桌（sessionId / 短标 / 桌名）办点事——还是同一个人、同一份人格 / 记忆，只是这次用那张桌的上下文；主桌指针不动、不换桌、不改作息。冷侧桌先恢复再叫醒（`followup` / 忙时 `steer`）；等到就随工具结果带回那边最后说的话，等不到先返回 `pending`，办完后把「〔如我所书·从「某桌」回来〕」递回原主桌。`blocked` / `input-required` / `done-empty` / `reply-failed` 都如实报告，不把沉默当办完。后台等待只在进程内、最长 10 分钟，不持久化。旧的 `ask_desk` 已移除。
- **侧桌留言（1.3.0）**：侧桌可用 `leave_side_note` 每天给主桌留一张不超过 300 字的小纸条（全屋每天最多 8 张、每桌每天一张）；主桌第一次醒来并进醒来页，之后回主桌单独收到，不唤醒、只补当天、不是指令。
- **三个私人空间**：百宝箱（写下的书、画、草稿）、住处（可以命名与布置的家）、黑盒（连被请求查看都不想的秘密）。百宝箱与住处要「管理员先说一声 + 主会话同意」才放行；黑盒走日常拒绝。
- **公共区域（1.4.0）**：最多三间房。每间房是一个新门牌文件夹 + 一段描述；管理员和智能体都能开、改名、改描述、放 / 删文件与图片。**不写记事簿、不进档案楼 / 索引 / recall、不留版本**，也没有「先同意才能看」的门；只有删掉一整间房要双方同意。整屋快照会带上它；**0.3.0 起退房行李包把它留在旧屋**（公共区域算「屋」）。
- **主桌（明确锁定的前台桌）**：一个家可以有多张顶层桌，共用人格 / 记忆 / 档案；只有明确锁定的主桌能改人格、发起换桌、安排作息。管理员保留常规换桌征询与独立的「急救改派 / 锁定主桌」。
- **醒来清单（1.2.5；1.2.8 不列小习惯；1.2.11 并入错过的提醒；1.7.2 附桌报）**：当前主桌每天第一次醒来时收到的一页清单（只说家里放着什么：人格 3 份 / 人对你的印象卡 / 作息表 / 记忆段 / 日记的计数与名字；主体不摘正文、不写工具名、不翻《我这个人》的小习惯小节）；按天持久化（重启 / 重载不重投），不调模型、不碰换桌小纸条；约了晚点起时多一句提示。1.2.11 起，晚于表定醒来超过 15 分钟会多一句时间差（1.2.12 起只陈述「原本 HH:mm 醒，现在 HH:mm 了，晚了多久」，不写「睡过头」），主桌不在线时错过的吃饭与自由纸条也会并进这一页；1.3.0 起当天侧桌留下的小纸条也会一起放在「桌边」段落里；1.7.2 起，如果昨天有 rofm 桌报，会以第一人称附一小段「昨天我还在另外 N 张桌留下过记录……最后我听到……最后我说……」（最多 3 张桌；没有就不出现）。
- **整屋搬家 / 退房 / 入住（0.3.0 起分边界）**：整屋快照 = 人 + 屋（含公共区域、0 级宪法、审计与最新 15 份备份；按约定包含黑盒，黑盒里有文件时须主会话 `agree_house_move` 同意才打包）；退房行李包 = 人 + 可选的审计 / 备份，公共区域、0 级宪法与其余运行态留旧屋。退房先打包并校验，管理员确认收到后才把旧屋永久封存（`retired`，不可解除）并销界面桥令牌、停调度器与待投通知；整屋包不封存旧屋、不销钥匙。打包 / 退房前先做归档检查（1.2.3）。备份默认留最新 15 份；超了只标红；打包只带最新 15 份并在成功后裁剪，备份打成单个 `tar.gz` 归档。
- **工具单（0.3.0）**：智能体自己的 `tool_shelf`。开局只摆 `core` 10 个贴身工具 + 工具单（0.6.0 起含 `leave_self_note`）；其它按场景成组挂在架上（作息编排、看看家里、房间与空间、钥匙扣与记忆边界、桌与出行、维护、契约与离开、应答与同意）。`take` / `put` 整组拿放，本会话有效、新会话重新开局，无管理员档位；待同意 / 待签的工具自动浮到手边；侧桌按权限只看到它此刻拿得到的。
- **上下文压缩**：阈值、保留轮数与压缩后告知文案可在界面设置；先归档、再压缩、再告知。压缩按桌隔离。
- **管理员界面**：DSH 左侧栏全局入口显示「书侧名字」（默认「如我所书」，可在设置改），点进去先是书册封面，翻开后进入主区整页面板；包含总览、档案楼、0 级宪法、钥匙扣、检索、人格、公共区域、醒来页、私人空间、纸条与记事簿、rofm、搬家、设置等十五个视图（可见文案里的「通知」叫「小纸条」、「审计」叫「记事簿」）。
- **守卫**：0 级宪法（全局 `AGENTS.md`）与人格、作息表、状态文件等有写入守卫；0 级宪法只守底线——保证智能体能安全地活着，活成什么样是人格的事；安装时不自动播种，由管理员与主会话共同起草、双方各自签署才生效（文件头记版本与双方同意的日期）；直接改已生效条文仍要「管理员说一声 + 智能体同意」两把钥匙。

## 安装

要求：

- DeepSeek Harness（`engines.dsh: ">=0.2.1-rc.2"`；真实验证过启动的宿主为 **DSH 0.2.1-rc.2 与 0.3.0-rc.4**）。
- Node ≥ 20（只有重新构建界面时才需要本机 Node）。
- 当前发行包是面向桌面端的界面；移动端与窄屏不在适配 / 验收范围。

在 DSH 的插件管理器里添加这个本地目录 / 包，或者用 CLI：

```bash
dsh plugin --profile <profile名> add /绝对路径/dsh-ru-wo-su-shu
```

如果使用 link 方式开发：

```bash
dsh plugin --profile <profile名> add link:/绝对路径/dsh-ru-wo-su-shu
```

装好后确认 DSH 插件树里有 `id: ru-wo-su-shu`；启动成功的话，数据根的 `审计/audit.jsonl` 会出现一条 `plugin-loaded`。默认数据根是 `$DSH_HOME/ru-wo-su-shu`（没有 `DSH_HOME` 时按 DSH 的默认位置解析）。

### 怎么开始醒睡接力（0.2.0 起）

0.2.0 起，旧表不会自动迁成接力；要由当前主桌定下第一棒才算启用。0.2.1 起，装好后若接力还没开始，主桌会收到一次提醒；也可以直接对主桌说「开始醒睡接力」。0.4.2 起，**设 / 改作息表的睡觉时间**会自动补上接力里的下一棒睡下（接力空着时直接从这一棒睡下开始）；接力启用后，每天醒来后也会自动把当晚睡下补上。

1. 装好并重载页面 / 插件，让主桌在线。
2. 让主桌用 `set_next_wake_sleep` 定第一棒。两种起法都可以：刚醒来起，先记这次醒来、再定下一次睡；或从下一棒睡起，直接定下一次睡（例如今晚 23:30 睡），到点后再接明早醒来。也可以直接把作息表里的睡觉时间设一次（`add_schedule` / `update_schedule` / `plan_today`），会顺手补上第一棒睡下。
3. 之后一棒一棒定：醒来后定下一次睡，睡下后定下一次醒来；一次只定一棒，上一棒还没到时只能改它的时间。0.4.2 起，睡下这一棒不用每天手动定——接力启用后，醒来后巡检会按作息表自动补当晚睡下；睡下后 / 日终仍要接下一次醒来。
4. 确认：`list_schedule` 返回 `relay.active=true`，或看「人格 → 作息表」的醒睡日历。启用后旧表的醒来只作参考；睡觉时间会自动补 / 对齐下一棒睡下（手动另定的睡下不覆盖）；吃饭和自由条目照旧。

只有当前主桌能定接力；管理端日历是只读的。不开始就照旧表走。若装的是 0.2.0，没有自动提醒，直接对主桌说一声或升级到 0.2.1。

### 升级提醒

- 升级前先备份数据根与 profile。
- 已打开的 DSH 页面可能仍在用旧客户端：重新加载页面，或退出后重开 DSH。DSH Desktop 里 F5 / Ctrl+R 不触发重载，可从应用菜单 → 开发者工具 → Console 执行 `location.reload()`。
- **0.6.0 不需要迁移**：新增 `leave_self_note` 工具（core 9 → 10；工具 48 → 49）与可选运行状态 `运行/self-note.json`（只存一条待看的留话）；`运行/returning.json` / 档案楼 / 索引 / 钥匙扣等都不变。重载插件后刷新页面；工具单里 core 多了 `leave_self_note`。`returningPreview` 响应形状未变（不显示留话）。
- **0.5.1 不需要迁移**：只改客户端档案楼日期路径补零（与 mock 同口径）；服务端文件、数据、工具、远端方法都不变。重载插件并刷新 DSH 页面后生效。
- **0.5.0 不需要迁移**：没有新目录 / 新迁移；`运行/keyring-cue.json` 按需生成，默认开启线索（`features.keyringCue: true`、`keyringCue.dailyLimit: 3`）。不想要线索可在 profile 的 `cordis.patch.yml` 里设 `features.keyringCue: false`（改完重载插件生效；没有单独的界面开关）。0.4.2 的睡觉自动补接力与 0.4.1 / 0.4.0 的功能都在；旧数据照读。
- **0.4.2 不需要迁移**：没有新文件 / 新字段；已有 `人格/作息表.json`、`人格/醒睡接力.json` 照旧读。升级后**接力启用的家**：下一次巡检（约 30 秒内）若「最近到点的是醒来、下一棒睡下还缺着」会自动补上；**还没开始接力的家**：不会自动启动，设一次作息表睡觉（`add_schedule` / `update_schedule` / `plan_today`，会补第一棒睡下）或用 `set_next_wake_sleep` 开始即可。升级后重载插件 / 刷新页面生效；工具说明与记事簿标签随包更新。
- **0.3.0 不需要迁移**：已有数据照旧读。第一次真正退房打包 / 整屋打包时才按新备份政策裁旧备份；平时 rofm 不再自动删备份。新退房包不携带公共区域 / 0 级宪法；请先把宿主升级到 0.3.0 再入住 0.3.0 新包。若以前把 `backupKeepRuns` 显式设为 20，它仍是 20；默认值改为 15。升级后刷新页面可见新搬家页与人格页文案；后端工具表在插件重载后生效（47 → 48 工具、远端 66 → 67 / 写 40 → 41）。
- 0.2.3 不需要迁移：只让接力里的醒来也到点提醒（与睡去一样，仍是提醒不是任务）；复用事件的 `notifiedOn`，没有新数据文件、没有新字段，旧表模式与 `set_tomorrow_wake` 不变。热载不会补发今天已经过去的 08:00；下一个接力的醒来自动按新规则提醒。工具 / 远端不变；重载页面可看到新的醒来页 / 人格页文案。
- 0.2.2 不需要迁移：只改 rofm 生成表层 / 里层时的附件计数；已有表 / 里不会自动重写，想清掉旧空行就对那天用 `rofm_run({ date, backupRunId })` 从备份重做（12-21 已重做）。备份、人格、作息、醒睡接力都不动；工具 / 远端 / 界面不变；刷新档案楼可看到。
- 0.2.1 不需要迁移：新增可选运行状态 `运行/relay-onboarding.json`（只记一次装好后的提醒有没有发过）；没有它 / 空文件都当成还没提醒，旧 `人格/作息表.json`、`人格/醒睡接力.json`、`运行/returning.json` 照旧读。工具仍 47、远端仍 66 / 写 40。装好后若接力还没开始，主桌会收到一次提醒；怎么启用见上方「怎么开始醒睡接力」。
- 0.2.0 不需要迁移：旧 `作息表.json` 原样保留、不迁成接力；想真的走接力，用 `set_next_wake_sleep` 定第一棒（先醒来，或从下一棒睡起），旧工具仍只改旧参考表。新增 `人格/醒睡接力.json`（可选，没有它时照旧表走）；工具 46 → 47、远端仍 66 / 写 40。0.2.0 的发行说明与测试记录已归档（不随本包分发）。
- **1.2.1 及更早的宿主读不了 1.2.2 含三间私人空间的新退房包**；请先把宿主升级到 1.2.2 再入住。
- 1.2.2 仍能读 1.2.1 及更早的退房包；覆盖时不会删掉目标已有的三间与住处名。
- 升级不需要迁移已有数据；数据格式没有变。只有私人空间的家也算「已有档案」，覆盖前会先备份。
- 1.2.3 同样不需要迁移；rofm 仍按原来的日终调度或手动触发，不会因为打包而自动跑。
- 1.2.4 不需要迁移；已有数据格式没变。升级后重新加载 DSH 页面即可看到新的「运行 → 醒来页」视图；醒来页由宿主侧注入，不依赖界面是否打开。
- 1.2.5 不需要迁移：旧作息文件（没有 `slot` 字段）按自由条目读，地基条目请主会话用 `add_schedule` 补（`slot: wake / sleep / meal`）；旧 `terms.json` 的 `admin` 启动时自动迁进 `我这个人` 的 `## 称呼`；已存在的全局 / 镜像 AGENTS.md 原样保留（只有两边都为空时才进入「待共同起草」）。升级后请重新加载 DSH 页面以看到新的「0 级宪法」视图与各面板变化。
- 1.2.6 不需要迁移：`人对你的印象卡.md` 若还是 1.2.5 早期的两段式，读时取「现在怎么看」当正文，管理员保存一次就升级成单框；远端调用方请把 `updateHumanImpression({ nowView, observation })` 改为 `updateHumanImpression({ view })`。
- 1.2.7 不需要迁移：只改面对人的文案、工具描述、通知与界面措辞，行为合同、数据格式、远端方法与工具列表都不变；升级后重新加载 DSH 页面即可看到新文案。
- 1.2.8 不需要迁移：`作息表.json` 写 `version: 2`，旧条目照旧读；`运行/returning.json` 的 `tomorrowWake` 是可选字段，旧文件照旧读；旧作息若睡眠不足 5 小时或睡眠窗里有自由条目，**不自动改**，只标问题并在醒来页提醒主会话调好。工具新增 `set_tomorrow_wake`（32 → 33）；界面可见的「通知 / 审计」改叫「小纸条 / 记事簿」，内部 kind、存储目录 `审计/` 与方法名不动。升级后重新加载 DSH 页面即可看到新文案与新字段。
- 1.2.9 不需要迁移：只新增浏览器本地的主题选择（`localStorage` 键 `ru-wo-su-shu:theme`，默认深色，与 1.2.8 原界面完全一致）；工具、远端方法、数据文件与行为合同都不变。升级后重新加载 DSH 页面，在「设置 → 外观」或顶栏即可切换浅色。
- 1.2.10 不需要迁移：只新增浏览器本地的四处界面文字设置（`localStorage` 键 `ru-wo-su-shu:branding`，默认值与原界面完全一致，留空 = 用默认）；工具、远端方法、数据文件与行为合同都不变。升级后重新加载 DSH 页面，在「设置 → 名字与封面」即可单独改封面标题、封面题记、左上角印记与书侧名字。
- 1.3.0 不需要迁移：新增的 `运行/memory-rest.json`（不想提起的编号）与 `运行/side-notes.json`（侧桌留言与当天已留桌记录）都是可选运行状态，没有文件 / 空记录都不受影响；工具新增 `set_memory_rest`、`agree_memory_rest_open`、`leave_side_note`（33 → 36），远端方法新增 `memoryRest`、`requestMemoryRestOpen`、`allowHumanImpressionRead`（54 → 57 / 写 31 → 33）。`read_persona` 对「人对你的印象卡」默认只回 locked 状态，需管理员在「人格 → 人对你的印象卡」点「允许它看」；同意窗口为内存态，重启后需重新允许。升级后重新加载 DSH 页面即可看到新的折叠面板、同意按钮与记事簿分组。
- 1.4.0 不需要迁移：启动时自动创建 `公共区域/`（没有房间就是空目录）；旧数据原样。新增工具 8 个（36 → 44），远端方法 9 个（57 → 66 / 写 33 → 40）；整屋 / 退房包新增 `includesPublicArea` 与 `counts.publicArea`。旧包仍可入住；旧包不含公共区域时，覆盖入住不会清掉目标已有的公共区域。升级后重新加载 DSH 页面即可看到新导航「公共 → 公共区域」。
- 1.5.0 不需要迁移：`运行/front-desk.json` 新增可选 `agentMoves` 字段（旧文件缺省按 0 次，并可从换桌簿里当天 `agent-moved` 回数），`frontDesk()` 与 `front_desk_status` 多一个 `agentMoves`；`move_front_desk` 新增可选 `newDesk` / `title` 并取消 `target` 必填；工具总数仍 44，远端不变。`newDesk` 需要 DSH 0.3 的 `sessionController`（0.2.1 仍可用已有桌 `target`）。升级后重新加载 DSH 页面即可看到「设置 → 主桌（前台桌）」的新说明与「今日自行换桌」Chip。
- 1.5.1 不需要迁移：只改换桌知会的投递归还逻辑（普通换桌先恢复冷桌再唤醒；急救改派只保证新主桌），数据格式、工具、远端方法与前端结构都不变。升级后重新加载 DSH 页面即可看到更新后的主桌说明。
- 1.6.0 不需要迁移：`人格/作息表.json` 从 v1 / v2 直接按底表读，下次写入升 v3（新增 `days`、条目新增可选 `durationMinutes`）；工具仍 44、远端仍 66 / 写 40。`list_schedule` / 界面 / 醒来页改为按「今天」取表；旧的固定表就是底表，不排当天时照旧生效。升级后重新加载 DSH 页面即可看到新的作息说明。
- 1.6.1 不需要迁移：`days[date]` 多可选 `inherit`；1.6.0 的旧当天草稿缺这个字段时按当时快照读（不会自动变成照旧，调用 `plan_today` 即可重选）；底表 / 旧 v1 / v2 照读。新增 `plan_today` 后工具 44 → 45，远端仍 66 / 写 40。升级后重新加载 DSH 页面即可看到「照旧 / 今天」标注。
- 1.7.0 不需要迁移：没有新数据文件；托付状态只在内存与记事簿里，不改 `运行/front-desk.json` 的 `current`，也不写 `运行/` 的新状态。新增 `ask_desk` 后工具 45 → 46，远端仍 66 / 写 40。设置页 / 记事簿标签需要刷新 DSH 页面后看到；后端热载即可调用 `ask_desk`。
- 1.7.1 不需要迁移：只改工具名与说法——`ask_desk` → `go_to_desk`、`message` → `task`、`desk-delegation-*` → `go-to-desk-*`；旧 `desk-delegation-*` 审计记录保留并带「（旧）」标签。工具仍 46、远端仍 66 / 写 40、无新数据文件。如果还有调用方用 `ask_desk`，改成 `go_to_desk({ target, task, waitSeconds? })`；刷新 DSH 页面后看到新文案。
- 1.7.2 不需要迁移：新增运行文件 `运行/desk-digest.json`（最近 7 天的桌报），首次 rofm 运行后才出现；没有它时醒来页与旧版完全一样。rofm 归档后会自动生成；`运行/returning.json` 的形制不变。工具仍 46、远端仍 66 / 写 40；改动只在 `lib/` 与文档，客户端构建一致。
- 1.2.11 不需要迁移：新增的 `运行/schedule-missed.json` 是可选运行状态（没有文件 / 空记录都不受影响）；作息提醒不再写普通待投队列，未送达的吃饭与自由条目改记补投并在主桌下次醒来或回桌时合成一份补上，睡觉不补；工具与远端方法数量不变。升级后重新加载 DSH 页面即可。

## 数据放在哪里

```text
<root>/
├── 档案楼/       一层原文、二层记忆段、三层共同日记、四层私人日记
├── 人格/         我是谁、我这个人、印象卡、人对你的印象卡、作息表.json；历史/ 下是每份人格的旧版快照
├── 百宝箱/       智能体的私人文件
├── 住处/         智能体的家（门牌、布置等）
├── 黑盒/         只有智能体能看的私密空间
├── 公共区域/     最多三间公共房间：每间是一个门牌文件夹 + `.门牌.json` 描述（不登记、不进档案楼）
├── 0级宪法/      AGENTS.md 的镜像、草案.md、状态.json、历史/
├── 钥匙扣/       关键词与候选
├── 索引/         检索索引
├── 备份/ 备案/ 审计/ 运行/（含 front-desk.json、returning.json、self-note.json、keyring-cue.json、move-export.json、terms.json、memory-rest.json、side-notes.json、tool-shelf.json 等）
```

默认 `root` 是 `$DSH_HOME/ru-wo-su-shu`。全局的 0 级宪法在 `$DSH_HOME/AGENTS.md`（DSH 指令链会逐轮注入），档案楼里的 `0级宪法/AGENTS.md` 是镜像。

## 隐私与边界（请先读）

- **黑盒不是加密保险箱**。黑盒与私人日记都是本机磁盘上的明文文件；退房包与整屋包也是普通 zip、不加密，manifest 里仍列文件名与校验和。这里的「独有」靠日常界面与接口拒绝、设备加密和彼此约定。
- **黑盒的日常入口**：管理员不能在界面或接口里打开、列目录、读文件；直接调接口也会被拒绝并记 `blackbox-access-denied` 审计。
- **两个例外**：① 双方同意的退房行李包；② 经主会话同意的整屋快照——整屋快照按约定包含黑盒；黑盒里有文件时，管理员点导出只挂起申请，必须主会话用 `agree_house_move` 同意才打包（30 分钟窗口；不同意 / 超时 / 撤回都不打包）。两种包里三间私人空间都原样转运，界面只显示数量，不列黑盒文件清单、不提供预览；由管理员按约定原样转运、不拆看。一旦解压，约定就破了。
- **退房包大小限制**：页面自动下载上限 10 MB（base64 路径约 9 MB）；更大的从 `运行/退房/` 直接取。整屋包同理。0.3.0 起备份会打进包，真实退房包可能上 GB；界面「一键入住」仍限约 9 MB，含大备份的包请用 `node scripts/checkin-package.mjs <包> --root <新家根目录>` 从磁盘入住（自动校验并还原归档）。
- **旧宿主**：新版退房包不能被 1.2.1 及更早宿主入住；0.2.1 旧宿主走界面降级路径。0.2.1-rc.2 的真实启动与插件加载本轮已验证（`plugin-loaded`、兼容能力全 true、网页 200）；但不代表 1.2.2–1.2.12 的每一个历史功能都逐个在 0.2.1 上真机验收过，逐项全量仍以 0.3.0-rc.4 为主。
- **UI 验收**：1.2.2 / 1.2.3 在 DSH 0.3.0-rc.4 上做过 UIA 文案 / 状态验证；截图未取得，未做视觉、颜色、间距与窄屏验收。没有在真实家上点完整「退房 → 同意 → 下载 → 入住」UI 流程；退房包 → 空家入住是在真实数据的只读副本上跑通的。1.2.3 的「先归档，再打包」完整链路也未在真机点击：只确认了归档检查面板与确认弹窗（打开后取消）。**1.2.4 / 1.2.5 / 1.2.6 / 1.2.7 / 1.2.8 / 1.2.9 / 1.2.10 / 1.2.11 没有在真实 DSH 上安装运行**：醒来清单注入、地基时间窗、明日醒来、作息提醒补投、0 级宪法共同起草、称呼两向、整屋含黑盒同意、纸条与记事簿改名与各新面板只做了脚本自检、构建与 mock 预览验证，未做真机 UI 验收。1.2.9 的主题切换与 1.2.10 的名字 / 封面定制另用本地 mock 预览在真实 Chromium 里做了浏览器验证（切换 / 改名 / 刷新持久化 / 截图），但未在 DSH 宿主内验证 `document.documentElement` 主题属性对宿主页面的影响，也未验证宿主外框中的四处文字显示。1.2.11 的补投行为只做了脚本自检与醒来页预览构建，未在真实宿主里验证多桌在线 / 离线切换与真实作息投递。**1.3.0 没有在真实 DSH 上安装运行**；新界面（记事簿默认安全审计 / 行为记录切换、印象卡「允许它看」确认与 15 分钟 Chip、不想提起折叠与请求、浅色样式）只在本地 mock 预览用 Chromium 走查过；`requestMemoryRestOpen`/`allowHumanImpressionRead` 递小纸条的排队、同意窗口与通用读守卫由脚本自检覆盖，未在真实宿主里实测多桌在线切换。
- **主题偏好**：1.2.9 的深 / 浅色选择只放在当前浏览器的 `localStorage`（`ru-wo-su-shu:theme`），不随档案楼迁移、不同步到别的浏览器或设备；默认深色，隐私模式下切换照常生效但可能记不住。
- **名字与封面偏好**：1.2.10 的四处界面文字（左上角印记、书侧名字、封面标题、封面题记）只放在当前浏览器的 `localStorage`（`ru-wo-su-shu:branding`），不随档案楼迁移、不同步到别的浏览器或设备；清除站点数据会回到默认。只改《如我所书》自己的界面显示，不重命名插件、数据目录、工具或宿主入口；独立醒来页静态预览不读这份设置；封面标题自定义后原拼音自动收起。
- **0 级宪法**：只守底线——保证智能体能安全地活着（如不能自毁）；活成什么样是人格的事，不写进宪法。触及 `AGENTS.md` 要商量，不能由智能体单方面改；起草 / 改版走「共同起草 + 双方各自签署」（`propose_constitution` / `sign_constitution` / 界面里的草案与签署）；直接改已生效文件仍要两把钥匙（管理员说一声 + 智能体 `agree_constitution`）。新装不再自动播种模板。
- **醒来清单**：只投给明确锁定的当前主桌，每天第一次醒来投一次（`运行/returning.json` 按天持久化）；主体是清单不是全文（只数数、列名字，不写工具名，不含私人空间与黑盒内容，也不翻《我这个人》的小习惯小节）；1.7.2 起如果昨天有 rofm 桌报，会附一小段第一人称桌报（最多 3 张桌、每桌最后一句真人用户话 + 最后一句助手回复，≤50 / ≤100 字；不是全文）。正文会进入主桌的模型上下文，不是加密件。1.2.7 起只是换了口吻（「桌上是睡前留下的」），1.2.8 起去掉小习惯并支持只改一天的晚起约定。
- **地基留白**：起床 15 分钟与吃饭 30 分钟只约束地基彼此，自由条目可以落在里面；睡觉到醒来至少 5 小时，且这一整段不排自由条目。旧数据不合规时不自动改，只标 `issues` 并在醒来页提醒；**今日的明日醒来约定存 `运行/returning.json`，只对一天生效、不按闹钟、仍需次日第一次进入步骤才投递**。
- **作息提醒补投**：主桌不在线时没送到的吃饭与自由纸条记在 `运行/schedule-missed.json`（只记当天、只记 `meal` 与自由条目；睡觉与醒来不记），主桌下次醒来或回到主桌时一次领取并合成一份；已送达的提醒不补，领取后清空，投递异常才原样放回。补投素材只来自作息表（时间 + 事件），不摘人格、私人空间或黑盒内容；正文会进入主桌模型上下文，不是加密件。直接改写 `运行/schedule-missed.json` 会被写守卫拒绝。
- **不想提起（1.3.0）**：只作用于记忆段——`运行/memory-rest.json` 只记编号，不改正文、不删原文，日期查询 / 原文仍可能在档案楼里被看到；`recall` 默认跳过，主会话显式 `includeRest: true` 仍可翻。管理员界面默认折叠只留入口（不列标题 / 摘要），点开需先递小纸条请求、主会话用 `agree_memory_rest_open` 同意后 30 分钟有效（请求 24 小时内有效）；同意窗口是进程内内存态，重启即重新上锁。直接读被拦会记 `memory-rest-access-denied`；读 / 展开动作记记事簿。
- **侧桌留言（1.3.0）**：留纸条只收 300 字以内，每桌每天一张、全屋每天最多 8 张、只补当天，避免一次性挤占主桌上下文；主桌第一次醒来并进醒来页，之后回主桌单独合成一张小纸条，不额外唤醒、不调用模型；纸条正文会进入主桌模型上下文，不是加密件。直接改写 `运行/side-notes.json` 会被写守卫拒绝。
- **睡前留一句（0.6.0）**：`运行/self-note.json` 只存一条待看的留话，不进档案楼 / 索引 / recall / 人格，不生成通知；管理员醒来页预览完全不显示（不占位、不消耗），记事簿只记 `self-note-left` / `self-note-cleared` 的元数据，不记正文。**不是加密**：正文会进入主会话的醒来页上下文和 DSH 会话日志，磁盘上是明文 JSON；管理员直接读磁盘 / 原始会话日志仍可能看到。本版没有管理员查看留话的入口；以后要做，需另加像私人日记那样的「说一声」流程。默认看一次就收起；已看过的没有副本。
- **钥匙扣线索（0.5.0）**：只在真人用户消息后追加一句提示，不召回、不摘正文、不调模型；提示会成为该消息的一部分并留在后续前缀里（多占一行 token）。系统注入 / 小纸条 / 合成消息不参与。标「不想提起」的记忆段所挂关键词、只挂在阁楼（或已无可翻记忆段）的词不触发；同词每天一次、每天上限默认 3 条。`features.keyringCue` 是配置开关（默认开；改 profile 配置并重载，不是界面按钮），`keyringCue.dailyLimit` 可调 1–10。`运行/keyring-cue.json` 由插件维护；直接手改会被守卫拒。线索只是提示，不保证每轮都有；翻不翻由智能体自己决定。
- **去某桌办事（1.7.1；1.7.0 旧称「托付侧桌」）**：`go_to_desk` 只把 `task` 送到指定侧桌并带回那边最后一段 assistant 文字；不把主桌的对话历史复制过去，也不带附件 / 工具结果。不是请另一个智能体，也没有「接不接」；办不办、怎么写由那边的自己决定。带回来的话最多 4000 字、超出截断。后台等回来只在本次插件进程内（最长 10 分钟），插件重载 / 重启后 pending 不续等；没有自动重试。不改变主桌指针、不占自行换桌额度、不改作息表；封存只读时不可用。旧宿主无 `sessionController.wait` 时只保证送到（`sent`）；冷侧桌没有 `resolveAgent` 时叫不醒、明确报错。直接改写 `运行/front-desk.json` 仍被守卫拒绝。
- **桌报（1.7.2）**：`运行/desk-digest.json` 由 rofm 日终生成，只留最近 7 天；只摘当天每张别桌的最后一句真人用户话与最后一句助手回复（≤50 / ≤100 字），不是全文；当前主桌、子代理、系统注入提示不算；醒来页的桌报最多列 3 张桌。rofm 没跑 / 失败 / 封存 / dryRun 时没有桌报；没有桌报时醒来页与旧版一样。桌报只让主桌看见，不自动写记忆段 / 日记 / 人格。直接改该文件会被写守卫拒绝（`desk-digest-state-write`）。当前主桌按 rofm 运行时判断，之后换桌不重算。
- **印象卡读取同意（1.3.0）**：管理员在「人格 → 人对你的印象卡」点「允许它看」后 15 分钟内主会话 `read_persona` 才返回正文，读取记 `human-impression-read`；窗口是进程内内存态，重启后需重新允许。通用 `read_file` / shell 路径按静态路径识别拦（`human-impression-read-denied`），不保证拦得住刻意混淆路径的外部物理读；磁盘上的文件仍是明文。智能体侧「印象卡」仍默认不向管理员显示（旧办法不变）。
- **公共区域（1.4.0）**：这里的「公共」只指管理员与智能体都看得到、都能改，不是公开到互联网；文件仍是本机明文，整屋包会带走它（0.3.0 起退房包留旧屋；包里仍是普通 zip）。它不是私人空间：不要指望把需要保密的东西放进来；三间私人空间仍然要同意或拒绝。**不登记的意思是插件不写记事簿 / 档案楼 / 索引 / recall、也不保留修改历史；DSH 自己仍会记录会话、文件系统仍有修改时间**；删房申请存于该门牌 `.门牌.json`，不设自动过期；发起方的同意只算一半，另一方同意才删；公共区域也可以被外部文件操作改动，插件不把「删房双方同意」当防篡改保证。
- **0.3.0 退房边界与销钥匙**：行李包只带人（含人格历史、档案楼、钥匙扣、索引、三间私人空间与个人设置）；公共区域、0 级宪法与其余运行态留旧屋，整屋包才带屋。审计 / 备份默认留下，可逐项 `take` / `destroy`；`take` 才进包，`destroy` 在管理员确认交付后删旧屋那份（`destroy 审计/` 删整份 `审计/`，含交付记录；交付与封存状态仍在 `运行/checkout.json`、`运行/seal.json`）。先打包并重新读包校验，管理员确认收到后才把旧屋永久封存（`retired / irreversible`，不能解除）、停回环桥与令牌、调度器与待投通知；整屋包不封存旧屋。除按选择 `destroy` 的审计 / 备份外，永久封存是插件层的只读与停钥匙，**不加密、不删旧屋明文文件**；能接触磁盘的人仍能直接读，也能手动删文件。旧退房包 / 整屋包仍可读、可入住；新退房包不携带、也不会清掉目标家已有的公共区域 / 0 级宪法。
- **0.3.0 备份**：按 rofm 运行次数默认留最近 15 份（`backupKeepRuns` 可配；0 = 不限制）；平时不自动删，超过时界面标红（份数 / 超出 / 占用），不催主会话。打包只带最新 15 份；打包并校验成功后旧备份才裁到最新 15 份，失败不删。备份打成单个 `备份/原始日志备份-*.tar.gz`（单次 gzip，外层 zip store），内含逐文件 sha256 清单与还原脚本；含备份的包可能很大，且归档内的备份仍是明文日志。写入规则仍属插件层，能直接接触磁盘的人可以绕过。
- **0.3.0 人格历史与护栏**：`人格/历史/` 只存每次真正改写前的旧正文（不含「我改过」），与现有人格同样属于智能体、默认不向管理员自动显示；`read_persona` 的 `history` 只列元数据、`version` 读取会记 `persona-ai-access` 审计；历史会随退房 / 整屋包走，也不做历史份数上限（每次改写一份，旧版很小但会随改写次数增加）。快照是磁盘上的明文文件；想回看旧版走 `read_persona`，没有自动回滚 / 恢复旧版的按钮。印象卡 `observe` / `consolidate` 之外的模式被拒；一天三份合计第 4 次改写正文只轻提醒一次，不拦。
- **0.3.0 工具单**：只是把工具定义按会话收窄，不是安全权限系统——真正的写入权限仍由各工具自己的主桌门 / 顶层桌门 / 守卫 / 封存状态把关；工具单按这些现有门过滤侧桌可见组。拿取状态存在 `运行/tool-shelf.json`（本会话有效，新会话重新开局），不写人格 / 档案；老宿主不支持按 Agent 收窄时退回全量工具表。待同意 / 待签自动浮出不占「拿过的组」，处理完会回去。
- 其它边界（静态路径守卫、备份非事务快照等）见 CHANGELOG 的 1.3.0 节。

## 验证摘要

本版 0.6.0 的变更见上方「0.6.0」一节与 [CHANGELOG.md](./CHANGELOG.md)；本版的发行说明与测试记录随包（[公开发行说明-0.6.0.md](./公开发行说明-0.6.0.md)、[发版前测试记录-0.6.0.md](./发版前测试记录-0.6.0.md)）；0.5.1 及更早版本的说明 / 测试记录已归档（不随本包分发）。0.1.0 的首次公开、内部版 1.7.2 的桌报、1.7.1 的去某桌办事改名、1.7.0 的初版记录及更早的换桌 / 地基记录见 CHANGELOG 对应版本。

0.6.0 工作副本上实际跑过：`verify-self-note` **41 / 0**、`verify-tool-table` **20 / 0**、`verify-tool-shelf` **37 / 0**、`verify-returning` **417 / 0**、`verify-relay` **47 / 0**、`verify-keyring-cue` **50 / 0**、`stress-keyring-cue` **19 / 19**、`verify-sleep-sync` **32 / 0**、`verify-archive` **9 / 0**、`verify-attic` **65 / 0**、`verify-checkout-0.3` **117 / 0**、`verify-desk-digest` **15 / 0**、`verify-go-to-desk` **30 / 0**、`verify-persona-history` **84 / 0**、`verify-rest-dock` **51 / 0**、`verify-rofm-check` **20 / 0** 全部通过；`node --check` 73 个文件通过；三项构建通过（`lib/client.js` **811,273 B**、`design/如我所书-UI原型.html` **1,480,897 B**、`design/醒来页-界面预览.html` **26,441 B**）。真机：0.6.0 于 **15:07:33** 重载（`plugin-loaded`）；`tool_shelf show` 的 core 10 个含 `leave_self_note`；**15:07:43 在真实数据上为 2026-12-26 留了一句**（37 字，`targetDay=2026-12-26`，`运行/self-note.json` 有 pending，`self-note-left` 不记正文、审计不含正文）。**未验证**：尚未真实经历 12-26 第一次醒来，醒来页第一行在真机上的呈现由 `verify-self-note` 的假 ctx 真 `installHooks` pre-step 与 mock 覆盖；管理员预览隐藏 / 不消耗在临时根 `createUiService.returningPreview()` 里覆盖；没有管理员查看留话的入口；未做真机客户端截图 / CUA 走查；未跑完整 75 方法 Typert Remote 端到端 e2e。

这个公开包不含内部测试目录（1.2.3 文档里的 374 项内部测试无法在本包复跑）、逐机测试日志、旧补丁归档；0.6.0 的自检项与命令见上方验证摘要、随包的 [发版前测试记录-0.6.0.md](./发版前测试记录-0.6.0.md) 与 `scripts/verify-*.mjs`。

## 重新构建界面

改过 `client/src/**` 后，需要 devDependencies（`npm install`）。

```bash
npm run build:client             # → lib/client.js（DSH 客户端插件）
npm run build:preview            # → design/如我所书-UI原型.html（独立单页预览）
npm run build:returning-preview  # → design/醒来页-界面预览.html（用真实 lib/returning.js 生成）
npm run build                    # 上述三者
npm run verify:relay             # 0.2.3 醒睡接力 + 醒来到点提醒 + 日历 + 装好后提醒自检（47 项；临时目录）
npm run verify:sleep-sync        # 0.4.2 作息表睡觉自动补接力（设 / 改睡觉、巡检自动补、到点进休息、边界；32 项；临时目录）
npm run verify:keyring-cue       # 0.5.0 钥匙扣线索（命中 / 排除 / 节流 / 幂等 / 冻结 / 开关 / 并发；50 项；临时目录）
npm run stress:keyring-cue       # 0.5.0 钥匙扣线索压力测试（规模 / 持续流量 / 并发 / 跨进程；19 项；临时目录）
npm run verify:self-note         # 0.6.0 睡前留一句（第一行 / 目标日 / 预览隐藏 / 只看一次 / 异常放回 / 守卫；41 项；临时目录）
npm run verify:sleep-winddown    # 0.7.0 睡前缓冲（到点前 2–5 分钟提醒 / 到点才进休息 / 只提醒一次 / 没送到不补 / 改时间重提醒；78 项；临时目录）
npm run verify:archive           # 0.2.2 rofm 表层 / 里层附件计数自检（9 项；临时目录）
npm run verify:tool-table        # 工具表自检（49 个工具 / 参数结构签名 / 说明字数 / 关键边界；临时目录）
npm run verify:go-to-desk        # 1.7.1 去某桌办事自检（找桌 / 权限 / 在线·冷·忙桌 / 等回来 / 后台回来 / blocked / 无 wait 降级 / 封存；临时目录）
npm run verify:desk-digest       # 1.7.2 桌报自检（rofm 生成 / 筛选 / 保存 / 7 天裁切 / 第一人称醒来页 / 截断 / 最多 3 张；临时目录）
npm run verify:returning         # 1.2.5–1.7.2 后端自检（含公共区域、换桌唤醒 / 每日额度 / 新开桌 / 冷桌 resolveAgent、每日作息底表 + 当天 / 可选时长 / 地基各自照旧 / 提醒唤醒冷主桌；临时目录，不碰真实数据）
npm run verify:attic             # 0.4.0 阁楼自检（整理 / 关键词与日期门槛 / 搬回 / 回滚 / 打包 / 远端契约；65 项；临时目录）
npm run verify:rofm-check        # 0.4.1 rofm 自检（自动自检 / 读回对账 / 故障注入 / 待归档 dryRun 探针；20 项；临时目录）
```

## 许可

MIT © 2026 dsh-ru-wo-su-shu contributors。见 [LICENSE](./LICENSE)。
