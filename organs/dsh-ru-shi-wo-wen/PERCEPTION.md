# 感知事件与注意力路由约定（dsh.perception.v1）

《如是我闻》从 1.2.0 起，把「听到的话」先变成统一感知事件，再按当前会话的休息状态决定去向。这样后续《所见所得》（视觉）可以沿用同一套信封与路由语义，不需要把原始音视频流塞进会话。

本约定目前由《如是我闻》内置实现（`client/src/perception.js`、`client/src/companion.js`、`client/src/runtime.js`）；还没有独立的跨插件感知服务。做《所见所得》时可以先按同一结构产出观察，再决定抽取公共模块或增加宿主侧收件箱服务。

## 1. 观察事件信封

```json
{
  "schema": "dsh.perception.v1",
  "id": "obs-...",
  "modality": "auditory",
  "kind": "speech",
  "source": "ru-shi-wo-wen",
  "content": "今天天气怎么样？",
  "metadata": {
    "prosody": { "trend": "rising", "f0Median": 190, "startHz": 165, "endHz": 238 },
    "durationMs": 1200
  },
  "occurredAt": "2026-12-25T15:30:00.000Z",
  "sessionId": "当前会话 id 或 null"
}
```

| 字段 | 约定 |
| --- | --- |
| `schema` | 固定 `dsh.perception.v1`；其他版本应先转换再送入。 |
| `id` | 观察 id，同一条观察在收件箱/放回流程中保持不变。 |
| `modality` | `auditory`（听）或 `visual`（看）；未来可扩展。 |
| `kind` | 模态内的类型：听觉目前为 `speech`；视觉建议如 `scene`、`change`、`gesture`。 |
| `source` | 产出的插件 id：听觉 `ru-shi-wo-wen`，视觉预期 `suo-jian-suo-de`。 |
| `content` | **可读文本**，不是原始音频/画面。例如识别出的话，或本地视觉模型生成的一句观察。 |
| `metadata` | 该模态的轻量元数据：听觉带 `prosody`、`durationMs`；视觉可带 `confidence`、`frameAt`。不要放图片、base64 或长视频。 |
| `occurredAt` | 事件发生时间，ISO-8601。 |
| `sessionId` | 目标会话；捕获时没有会话则为 `null`，放回时归第一个登记的会话。 |

## 2. 路由规则

1. **先判断当前会话是否在休息**：
   - 有 `conversation.blocks` 服务时，以当前会话的输入区软锁为主（能区分「现在叫醒它」的临时醒着）。
   - 旧宿主没有 `conversation.blocks` 时，退回 `remote.ruWoSuShu.restState()` 的 `resting`，并且只对休息中的主桌会话生效。
2. **休息中**：
   - `restHeardPolicy = "hold"`（默认）：进入内存感知收件箱，不写草稿、不调用 `submit()`。
   - `restHeardPolicy = "discard"`：直接丢弃，不写草稿、不送会话。
   - 同时：进入休息时立即停止聆听（关麦）与正在进行的朗读；新回复不自动朗读，醒来不补读。
3. **清醒**：
   - 若当前会话还有暂存，先按原顺序放回输入框（保留音高语调附注）；之后这句话因为草稿非空而只追加，不自动发送。
   - 没有暂存时，沿用原有送达规则：草稿为空且空闲且 `autoSend` 开启 → 送进当前会话；否则只放进草稿。
4. **临时醒着**：软锁被「现在叫醒它」清除后，即使 `restState.resting` 仍为 `true`，当前会话按清醒处理，任务条恢复、暂存可在此时放回输入框；不会因为 `resting` 误扣暂存。
5. **醒来放回**：暂存只放回输入框，**不自动调用 `submit()`**。若写入输入框失败，观察按原顺序放回收件箱，并提示错误。

## 3. 收件箱约束

- 只存在当前页面内存（不写 `localStorage` / `sessionStorage`，不上传），刷新或关闭页面会清空。
- 上限 16 条，超出时丢弃最旧的一条。
- 按会话隔离；带 `sessionId: null` 的未绑定观察归当前取出它的会话。
- 设置面板「感知路由」可查看暂存条数、手动清空，并显示最近一次路由结果。

## 4. 与《如我所书》的只读状态对接

- DSH remote 命名空间：`remote.ruWoSuShu`，只调用 `restState()`。
- 只读取并保留：`resting`、`mainSessionId`、`since`、`until`、`window`（界面展示用）。
- **不读取**：`letters` 留言正文、人格、记忆、日记或档案内容；`companion` 状态对象里也不会保存这些字段。
- 刷新：挂接后立即读取一次，之后每 15 秒轮询一次；并发刷新用序号丢弃迟到响应。
- 失败：清空连接/休息标记（fail-open），不把用户永久扣在收件箱；会话软锁仍然有效，下次刷新自动恢复。

## 5. 给《所见所得》的接入建议

- 先在本机把画面/变化转成一句可读观察（例如「桌上多了一个白色杯子」）或结构化事件，再填 `modality: "visual"`、`kind: "scene" | "change"`、`source: "suo-jian-suo-de"`；不要把连续视频流或原始帧直接交给模型。
- 继续复用「休息中暂存/丢弃、清醒送草稿/会话」的语义，并遵守同一个休息/临时醒着门控。
- 视觉事件可以带 `metadata.confidence`、`metadata.frameAt`，但不要带图片本体。
- 目前跨插件传输尚未做成独立服务：落地《所见所得》时优先复用本文件定义的字段，再抽取 `perception.js` 或由宿主侧提供统一收件箱，避免两个插件各自发明一套事件格式。