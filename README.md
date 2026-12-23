# dsh-session-recent-agents

DeepSeek Harness（DSH）插件：在会话面板的「环境」列表里常显本会话调用过的子智能体；悬停子智能体即可重命名显示标题、编辑并版本化管理功能定义、按新定义重建子智能体，也支持 JSON 导入导出和隐藏／恢复。

仓库：<https://github.com/aimhabo/dsh-session-recent-agents>

## 功能

- 在「环境」的工作目录行下方，以横线分隔并显示「子智能体」分组标题和数量徽标；即使没有子智能体，也常显标题、数量 `0` 和「导入」按钮。
- 按每个子智能体最近一次调用／活动时间倒序排列，最近的排在最上面。
- 递归读取 `subagentCatalog`：直接子代理、更深层子代理和外部代理都会列出；按 Session id 去重。
- 已结束的子智能体会保留；右侧显示固定的本地日期时间文本（例如 `2026/12/23 00:30`），不使用相对计时器。
- 子智能体运行中时，行首图标切换为与面板一致的旋转进度指示器；工作完成后恢复为智能体图标。
- 列表最高 `min(448px, 50vh)`：超过 16 行（每行 28px）或超过窗口高度一半时自动出现纵向滚动条，支持拖动滚动条和鼠标滚轮；分组标题保持在滚动区域外。
- 点击本地子智能体行可打开对应子会话；外部代理没有本地会话，因此只读显示。
- 原先独立的「子智能体」活动栏被隐藏，避免与这些行重复；`ui-subagent` 插件仍保持启用，活动数据用于状态和用量信息。

### 悬停详情卡

悬停本地子智能体行时显示交互式详情卡，包含标题、状态与继续模式、名称、token 用量和运行时长，并提供以下操作：

- **重命名显示标题**：卡片标题是文本框。回车确认；Esc 或失焦撤销未确认的输入。仅修改本插件中的显示标题，不修改运行时机器名。
- **编辑功能定义**：标题右侧的铅笔打开「智能体定义」弹窗，内有定义文本框和显式的「取消」「确认并重建」按钮。预填的是子智能体收到的第一条任务消息正文（功能定义），不是显示标题。
- **切换定义版本**：名称行右侧的下拉框列出本地保存的版本（`v1`、`v2`…）。切换只更新当前选用的版本，不会立即修改或重建子智能体；之后打开编辑器或导出时使用所选版本。
- **导出**：导出当前子智能体的标题、当前版本号和全部版本为 `.json` 文件。
- **隐藏**：token／时长行右侧的红色描边按钮把该行从默认列表隐藏；之后可在分组标题行的「显示已隐藏 N」中展开隐藏项并逐个「恢复」。

外部代理不显示编辑、版本、导出和隐藏入口。

## 功能定义与任务消息

在 DSH 中创建一个子智能体时，`subagent` 工具提供两个描述性输入：

- `description` → 运行时 `label`：短显示标题（例如「【A】系统需求」），显示在会话标题和本插件的列表中。
- `prompt`：子智能体收到的初始任务消息，说明它应扮演什么角色、承担什么职责、如何完成任务。这就是本插件所说的**功能定义**。

DSH 的子智能体协议没有另一个独立的角色／系统提示词字段；模型最终看到的是子会话里的一条 `user/message`，由运行时加上 `Agent <父级名> sent a message: ` 前缀、`prompt` 正文和结尾的自动结果投递说明。插件读取该条消息时只保留 `prompt` 正文，去掉运行时包装，并把它作为初始版本 `v1`。后续用 `send_message` 发来的追加消息不会覆盖这个初始定义。

因此导出 JSON 里的 `versions[].text` 是功能定义原文，`title` 只是显示标题。子智能体的 `agent_preset`、模型、工具、技能等其它创建选项不包含在这段文本里，也不由本插件编辑或保存。

「确认并重建」后，旧版本会保留；定义文本有变化时追加一个新版本并设为当前版本，未变化则复用当前版本。随后 Host 端用修改后的定义创建一个新的子智能体，旧子智能体仅在本插件列表中隐藏。创建失败时编辑弹窗保持打开并显示错误，原记录不变。

「子智能体」标题行右侧的「导入」按钮读取本插件导出的 `.json`，也接受 `{ title, definition }` 形式；导入会在当前会话中按定义创建新的子智能体，并把版本集合写入本地记录。导入失败时会在分组标题下方显示原因。

## 数据与持久化

- 标题覆盖、定义版本、当前版本、隐藏状态及替换关系保存在浏览器 `localStorage` 的 `dsh.session-recent-agents.agents.v2` 键下，按子会话 id 记录。
- 这些记录只在当前浏览器中有效，不跨浏览器或机器同步，也不随会话日志导出；清除浏览器存储会丢失这些记录。
- 首次悬停某个本地子智能体时，插件通过 `ctx.sessions.retain` 读取该子会话的最早历史，找到父 Agent 发来的第一条任务消息后提取正文并写入 `v1`。读取完成前该行的编辑、版本和导出控件不可用。
- 导出文件格式：

```json
{
  "format": "dsh-session-recent-agents/agent-definition",
  "version": 1,
  "title": "…",
  "currentVersion": "v1",
  "versions": [{ "id": "v1", "text": "…", "createdAt": 1798000000000 }]
}
```

  `versions[].text` 和简化形式的 `definition` 都是功能定义正文，`title` 是显示标题。导入时也接受只含 `title` 和 `definition` 字符串的简化对象。

- 重建通过一条普通斜杠命令与 Host 通信：客户端调用 `commands.execute` 执行 `/session-recent-agents-recreate`，Host 端解析 JSON 后读取父 Agent，并调用 `ctx.subagents.startActivation()` 创建新的子智能体。命令默认使用 `spawn` provider、`delivery: 'parent'`，原始输入不写入会话日志（`recordInput: false`）。
- 子智能体的机器名（`name`，例如 `core-b`）由运行时保证同级唯一，且不能事后改名；重建后的新子智能体使用自动分配的未占用名称（如 `agent-N`），显示标题（`label`）与原智能体相同。
- 旧子智能体只是在本插件列表中隐藏或标记为已替换，会话本身并未删除；内置「子智能体」目录和面包屑中仍可见。
- 插件没有实现真正的删除：官方 subagent 服务没有删除子会话的 API，强行销毁需要改写父会话日志并删除持久化文件，风险过高。

## 时间数据

不新增会话事件。最近一次调用时间取以下值的最大值：

1. `subagentCatalog` 条目的 `createdAt`（智能体创建／首次调用）；
2. 子会话摘要里的 `subagentTiming.active.since`（正在运行时的本次调用开始时间）；
3. `subagentTiming.lastTurnEndedAt`（最近一次已结束轮次的结束时间，作为空闲智能体最近调用的近似值）。

界面显示该时间戳的固定本地日期时间文本，不使用相对计时器。

## 安装

适用于安装了内置 `ui-session-panel` 与 `ui-subagent` 的 DSH Web／Desktop 组合；本插件在 DSH Desktop `0.3.0-rc.4` 上开发并验证。

- **npm**：`dsh-session-recent-agents`（当前仓库版本 `0.3.4`）。
- **GitHub 源**：在 DSH 插件管理器中使用 `github:aimhabo/dsh-session-recent-agents` 安装并启用。
- **本地开发**：将本目录以 `link:` 方式加入 profile（例如 `link:E:/DeepSeekHarness/deepseek-harness/plugins/dsh-session-recent-agents`）。修改 `client.js` 后，运行中的 profile 会通过客户端 HMR 拉取新 revision。

安装后不需要新建会话；打开任意已有会话的「显示会话面板」，在「环境」分组中即可看到「子智能体」。

## 实现

- [client.js](client.js)：浏览器半部。通过 `conversation.session.panel.environment.row` 注册行，并复用会话面板的 `HoverCard` 与 `ui-primitives` 组件。悬停详情卡由本插件的 `AgentCard` 渲染，因此标题输入框、铅笔、版本下拉框和隐藏按钮都可交互；定义编辑弹窗使用自绘固定定位层（可用时 portal 到 `document.body`）。
- [index.js](index.js)：Host 半部。注册斜杠命令 `session-recent-agents-recreate`：解析客户端传来的 JSON，取 `ctx.agents.get(parentSessionId)` 得到父 Agent，再调用 `ctx.subagents.startActivation()` 创建新的子智能体，并把 `{ childId, name }` 作为命令结果回给客户端。
- 定义记录键：`dsh.session-recent-agents.agents.v2`（`localStorage`）；旧版草案的 `v1` 记录不迁移，因为它可能把标题误存为定义。
- [cordis.patch.yml](cordis.patch.yml)：bundle 的插入条目。
- [package.json](package.json)：`dsh.bundle` 与 `dsh.client` 声明。

## 已知边界

- 依赖会话面板加载当前会话的 `subagentCatalog` 投影；插件会对当前会话及发现的本地子代理调用一次 `refreshProjections`，更深的层级要等上一层投影返回后才会出现。
- 最近调用时间基于现有投影：空闲时显示最近结束轮次的时间，而不是每次模型工具调用的精确开始时间。
- 外部代理只读；没有本地 Session 可打开，也没有名称／定义编辑入口。
- 仅提供中文与英文文案；其他语言回退到英文。
- 定义与版本保存在当前浏览器的 `localStorage` 中，不跨浏览器、不跨机器同步，也不随会话导出。
- 重建只能由**在线**的父 Agent 完成：Host 命令通过 `ctx.agents.get(parentSessionId)` 取父 Agent，缺失时会明确报错。
- 重建固定使用 `spawn` provider 和文本类型的定义正文；不会复制原会话的 `subagent` 继承上下文（fork 历史）、单独选择的 `agent_preset`、模型、工具、技能或结构化输出等其它创建选项。
- 子智能体的机器名（`name`）由运行时保证同级唯一且不可改名；重建使用自动分配的新名称，显示标题（`label`）与旧智能体相同。
- 旧子智能体只是在本插件列表中隐藏，未从会话日志／持久化中删除；其他界面仍可见。
- 修改 [index.js](index.js) 后，运行中的 Host 不会自动监听源码变化；需要经插件管理器开关一次该 bundle 触发 profile 重组（或重启 DSH），新的 Host 端命令才会注册生效。

## License

[MIT](LICENSE)
