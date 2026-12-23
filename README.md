# dsh-session-recent-agents

DeepSeek Harness（DSH）插件：在会话面板的「环境」列表里，常显本会话调用过的子智能体。

仓库：<https://github.com/aimhabo/dsh-session-recent-agents>

## 功能

- 在「环境」的工作目录行下方，以横线分隔并显示「子智能体」分组标题和数量徽标。
- 按每个子智能体最近一次调用/活动时间倒序排列，最近的排在最上面。
- 递归读取 `subagentCatalog`：直接子代理、更深层子代理和外部代理都会列出；按 Session id 去重。
- 已结束的子智能体会保留；右侧显示固定的本地日期时间文本（例如 `2026/12/23 00:30`），不用相对计时器。
- 子智能体运行中时，行首图标切换为与面板一致的旋转进度指示器；工作完成后恢复为智能体图标。
- 点击「子智能体」标题可折叠或展开分组，标题和总数仍显示；展开状态通过 `aria-expanded` 暴露。
- 列表最高 `min(448px, 50vh)`：超过 16 行（每行 28px）或超过窗口高度一半时自动出现纵向滚动条，支持拖动滚动条和鼠标滚轮；标题保持在滚动区域外。
- 悬停子智能体行时显示与原「子智能体」活动栏相同的详情卡：完整标题、状态与继续模式、名称、token 用量和运行时长。
- 点击本地子智能体行可打开对应子会话；外部代理没有本地会话，因此只读显示。
- 原先独立的「子智能体」活动栏被隐藏，避免与这些行重复；`ui-subagent` 插件仍保持启用，活动数据用于详情卡，头部 island 不受影响。

## 时间数据

不新增会话事件。最近一次调用时间取以下值的最大值：

1. `subagentCatalog` 条目的 `createdAt`（智能体创建/首次调用）；
2. 子会话摘要里 `subagentTiming.active.since`（正在运行时的本次调用开始时间）；
3. `subagentTiming.lastTurnEndedAt`（最近一次已结束轮次的结束时间，作为空闲智能体最近调用的近似值）。

界面显示该时间戳的固定本地日期时间文本，不使用相对计时器。

## 安装

适用于安装了内置 `ui-session-panel` 与 `ui-subagent` 的 DSH Web/Desktop 组合；本插件在 DSH Desktop `0.3.0-rc.4` 上开发并验证。

- **GitHub 源**：在 DSH 插件管理器中使用 `github:aimhabo/dsh-session-recent-agents` 安装并启用。
- **npm 包名**：`dsh-session-recent-agents`（发布后可用）。
- **本地开发**：将本目录以 `link:` 方式加入 profile（例如 `link:E:/DeepSeekHarness/deepseek-harness/plugins/dsh-session-recent-agents`）。修改 `client.js` 后，运行中的 profile 会通过客户端 HMR 拉取新 revision。

安装后不需要新建会话；打开任意已有会话的「显示会话面板」，展开「环境」即可。

## 实现

- [client.js](client.js)：浏览器半部。通过 `conversation.session.panel.environment.row` 注册行，并复用会话面板的 `conversation.session.panel.details` 工厂与 `ui-primitives` 的 `HoverCard`。
- 分组：`sessionPanelActivities.items` 提供原先的子智能体活动详情；行列表和排序由本插件自己的投影读取给出。
- 去重：用同 id（`subagents`）的空自定义 section 槽位覆盖 `ui-subagent` 的活动 section。`projectSections` 的规则是自定义 section 优先，空 section 由面板自身 CSS 隐藏。
- [index.js](index.js)：无行为的 Host 半部，供 Loader 组合插件实例。
- [cordis.patch.yml](cordis.patch.yml)：bundle 的插入条目。
- [package.json](package.json)：`dsh.bundle` 与 `dsh.client` 声明。

## 已知边界

- 依赖会话面板加载当前会话的 `subagentCatalog` 投影；插件会对当前会话及发现的本地子代理调用一次 `refreshProjections`，更深的层级要等上一层投影返回后才会出现。
- 最近调用时间基于现有投影：空闲时显示最近结束轮次的时间，而不是每次模型工具调用的精确开始时间。
- 外部代理只读；没有本地 Session 可打开。
- 仅提供中文与英文文案；其他语言回退到英文。

## License

[MIT](LICENSE)
