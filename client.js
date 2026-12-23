/**
 * Session panel > Environment > recent agents.
 *
 * Reads the subagent catalogs already maintained by the Session list
 * projections. Each descendant is shown once, ordered by its latest
 * invocation time; completed agents stay in the list, and the rows are
 * clickable for local agents.
 *
 * The plugin also owns the per-subagent definition: the hover card title is
 * an inline text box (Enter confirms the rename, Escape/blur cancels), a
 * pencil opens the definition editor, and a version dropdown switches which
 * stored definition version the editor shows. Confirming the editor saves a
 * new version and asks the host half to create a fresh subagent from that
 * definition to replace the old one.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-recent-agents',
  factory(require) {
    const React = require('react')
    let createPortal = null
    try {
      createPortal = require('react-dom').createPortal
    } catch {
      // The shell may not expose react-dom to dynamic plugins; the dialog
      // then renders in place with a fixed overlay.
    }
    const {
      HoverCard, HoverCardGroup, StateDot,
      IconEditOutlineRegular, IconDatabaseOutlineRegular, IconClockOutlineRegular, Button,
    } = require('@deepseek-ai/dsh-client-ui-primitives/client')
    const h = React.createElement
    const NS = 'session-recent-agents'
    const STORAGE_KEY = 'dsh.session-recent-agents.agents.v2'
    const RECREATE_COMMAND = '/session-recent-agents-recreate '

    const zh = {
      'agent.untitled': '未命名智能体',
      'agent.tooltip': '{name}\n最近一次调用：{time}',
      'agent.lastCalled': '最近一次调用：{time}',
      'section.subagents': '子智能体',
      'detail.countAria': '共 {count} 个子智能体',
      'detail.name': '名称：{name}',
      'detail.from': '来自：{path}',
      'title.editAria': '编辑智能体名称',
      'title.editHint': '回车确认，Esc 或失焦取消',
      'editor.open': '编辑智能体定义',
      'editor.heading': '智能体定义',
      'editor.agent': '智能体：{name}',
      'editor.field': '定义文本',
      'editor.placeholder': '输入这个子智能体的定义文本…',
      'editor.hint': '初始内容来自该子智能体收到的第一条任务消息（已去掉运行时包装）。确认后保留旧版本，并用修改后的定义创建一个同名的新智能体来替换旧智能体。',
      'editor.cancel': '取消',
      'editor.confirm': '确认并重建',
      'editor.saving': '正在创建…',
      'editor.empty': '定义文本不能为空',
      'editor.failed': '创建失败：{message}',
      'editor.unavailable': '命令通道不可用，无法创建新智能体',
      'editor.commandMissing': '重建命令未注册（Host 端插件未重新加载）；请重新加载插件或重启 DSH 后再试',
      'definition.loading': '正在读取任务消息…',
      'definition.unavailable': '任务消息未读取',
      'definition.missing': '未找到该子智能体收到的任务消息',
      'definition.failed': '读取任务消息失败：{message}',
      'export.button': '导出',
      'import.button': '导入',
      'import.failed': '导入失败：{message}',
      'import.invalid': '文件内容不是有效的智能体定义',
      'hide.button': '隐藏',
      'unhide.button': '恢复',
      'hidden.show': '显示已隐藏 {count}',
      'hidden.hide': '收起已隐藏',
      'version.aria': '定义版本',
      'status.running': '运行中',
      'status.attention': '需要处理',
      'status.waiting': '等待中',
      'status.done': '已完成',
      'status.failed': '失败',
      'status.canceled': '已取消',
      'status.inactive': '未运行',
      'detail.tokens.total': '{value} tok',
      'detail.tokens.thousand': '{value}K',
      'detail.tokens.million': '{value}M',
      'detail.duration.seconds': '{seconds}秒',
      'detail.duration.minutes': '{minutes}分{seconds}秒',
      'detail.duration.hours': '{hours}小时{minutes}分',
      'detail.duration.days': '{days}天{hours}小时',
    }
    const en = {
      'agent.untitled': 'Untitled agent',
      'agent.tooltip': '{name}\nLast called: {time}',
      'agent.lastCalled': 'Last called: {time}',
      'section.subagents': 'Subagents',
      'detail.countAria': '{count} subagents',
      'detail.name': 'Name: {name}',
      'detail.from': 'From: {path}',
      'title.editAria': 'Edit agent title',
      'title.editHint': 'Enter confirms; Escape or blur cancels',
      'editor.open': 'Edit agent definition',
      'editor.heading': 'Agent definition',
      'editor.agent': 'Agent: {name}',
      'editor.field': 'Definition text',
      'editor.placeholder': 'Type the definition for this subagent…',
      'editor.hint': 'The initial text comes from the first task message this subagent received (without runtime wrappers). Confirming keeps the previous versions and creates a fresh same-named subagent from the edited definition to replace the old one.',
      'editor.cancel': 'Cancel',
      'editor.confirm': 'Confirm and recreate',
      'editor.saving': 'Creating…',
      'editor.empty': 'The definition cannot be empty',
      'editor.failed': 'Could not create the subagent: {message}',
      'editor.unavailable': 'The command channel is unavailable; cannot create a subagent',
      'editor.commandMissing': 'The recreate command is not registered (the host plugin did not reload). Reload the plugin or restart DSH and retry',
      'definition.loading': 'Reading the task message…',
      'definition.unavailable': 'Task message not loaded',
      'definition.missing': 'No task message was found for this subagent',
      'definition.failed': 'Could not read the task message: {message}',
      'export.button': 'Export',
      'import.button': 'Import',
      'import.failed': 'Import failed: {message}',
      'import.invalid': 'The file does not contain a valid agent definition',
      'hide.button': 'Hide',
      'unhide.button': 'Restore',
      'hidden.show': 'Show hidden {count}',
      'hidden.hide': 'Hide hidden',
      'version.aria': 'Definition version',
      'status.running': 'Running',
      'status.attention': 'Action required',
      'status.waiting': 'Waiting',
      'status.done': 'Done',
      'status.failed': 'Failed',
      'status.canceled': 'Canceled',
      'status.inactive': 'Inactive',
      'detail.tokens.total': '{value} tok',
      'detail.tokens.thousand': '{value}K',
      'detail.tokens.million': '{value}M',
      'detail.duration.seconds': '{seconds}s',
      'detail.duration.minutes': '{minutes}m {seconds}s',
      'detail.duration.hours': '{hours}h {minutes}m',
      'detail.duration.days': '{days}d {hours}h',
    }

    // ---------------------------------------------------------------------
    // Definition storage: browser-local records keyed by child Session id.
    // A record keeps the title override, every definition version, the
    // selected version, and the replacement created from it.
    // ---------------------------------------------------------------------

    function loadStore() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw === null) return { agents: {} }
        const parsed = JSON.parse(raw)
        if (parsed !== null && typeof parsed === 'object' && parsed.agents !== null && typeof parsed.agents === 'object') {
          return parsed
        }
      } catch {
        // Unavailable or corrupt browser storage leaves the definitions unset.
      }
      return { agents: {} }
    }

    function saveStore(store) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
      } catch {
        // A browser that refuses storage keeps the definitions for this page only.
      }
    }

    function ensureRecord(store, agentId) {
      if (store.agents === null || typeof store.agents !== 'object') store.agents = {}
      let record = store.agents[agentId]
      if (record === null || typeof record !== 'object') {
        record = { versions: [] }
        store.agents[agentId] = record
      }
      if (!Array.isArray(record.versions)) record.versions = []
      return record
    }

    /** Stored definition versions only; an unloaded definition has no version yet. */
    function recordVersions(record) {
      return Array.isArray(record?.versions)
        ? record.versions.filter(version =>
          version !== null && typeof version === 'object'
          && typeof version.id === 'string' && typeof version.text === 'string')
        : []
    }

    function currentVersionOf(record) {
      const versions = recordVersions(record)
      const wanted = record?.currentVersion
      return versions.find(version => version.id === wanted) ?? versions[versions.length - 1]
    }

    function nextVersionId(versions) {
      let highest = 0
      for (const version of versions) {
        const match = /^v(\d+)$/.exec(version.id)
        if (match !== null) highest = Math.max(highest, Number(match[1]))
      }
      return `v${highest + 1}`
    }

    function safeFileName(value) {
      const cleaned = String(value).replace(/[\\/:*?"<>|\r\n]+/g, '_').trim().slice(0, 80)
      return cleaned.length > 0 ? cleaned : 'agent'
    }

    /**
     * Parse one exported definition file: this plugin's own format, or a plain
     * `{ title, definition }` object. Returns the usable version set and the
     * text of the selected version, or null for an unrecognized file.
     */
    function parseImportedDefinition(data) {
      if (data === null || typeof data !== 'object' || Array.isArray(data)) return null
      const versions = []
      if (Array.isArray(data.versions)) {
        for (const version of data.versions) {
          if (version === null || typeof version !== 'object') continue
          if (typeof version.id !== 'string' || version.id === '' || typeof version.text !== 'string') continue
          versions.push({
            id: version.id,
            text: version.text,
            ...(typeof version.createdAt === 'number' ? { createdAt: version.createdAt } : {}),
          })
        }
      }
      if (versions.length === 0 && typeof data.definition === 'string') {
        versions.push({ id: 'v1', text: data.definition })
      }
      if (versions.length === 0) return null
      const title = typeof data.title === 'string' ? data.title : ''
      const currentVersion = versions.some(version => version.id === data.currentVersion)
        ? data.currentVersion
        : versions[versions.length - 1].id
      const current = versions.find(version => version.id === currentVersion)
      return { title, versions, currentVersion, currentText: current.text }
    }

    const AGENT_MESSAGE_PREFIX = /^Agent .+? sent a message: /
    const RESULT_DELIVERY_PREFIX = 'Your final answer is delivered automatically if your '

    /**
     * Recover the prompt the parent sent from the child's first durable relay
     * message. The runtime wraps it with the sender prefix and result-delivery
     * guidance; neither belongs to the editable definition.
     */
    function extractTaskDefinition(content) {
      if (!Array.isArray(content)) return ''
      const texts = []
      for (const block of content) {
        if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
          texts.push(block.text)
        }
      }
      if (texts.length === 0) return ''
      if (AGENT_MESSAGE_PREFIX.test(texts[0])) {
        if (/^Agent .+? sent a message: \s*$/.test(texts[0])) texts.shift()
        else texts[0] = texts[0].replace(AGENT_MESSAGE_PREFIX, '')
      }
      if (texts.length > 0 && texts[texts.length - 1].startsWith(RESULT_DELIVERY_PREFIX)) texts.pop()
      return texts.join('\n\n').trim()
    }

    /** Find the first parent-to-child task message in one Session event window. */
    function taskDefinitionFromEntries(entries, parentSessionId) {
      let fallback
      for (const entry of entries) {
        if (entry?.type !== 'event') continue
        const event = entry.event
        if (event?.type !== 'user/message') continue
        const source = event.data?.source
        if (source?.kind !== 'agent-message') continue
        const text = extractTaskDefinition(event.data?.content)
        if (text === '') continue
        if (source.senderSessionId === parentSessionId) return text
        if (fallback === undefined) fallback = text
      }
      return fallback
    }

    let compactFormatter
    /** Compact fixed local date and time for the trailing text. */
    function compactTime(at) {
      try {
        compactFormatter ??= new Intl.DateTimeFormat(undefined, {
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        })
        return compactFormatter.format(new Date(at))
      } catch {
        // Old runtimes without these Intl options still provide toLocaleString.
        return new Date(at).toLocaleString()
      }
    }

    let absoluteFormatter
    /** Full local date and time for the tooltip and accessibility label. */
    function absoluteTime(at) {
      try {
        absoluteFormatter ??= new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' })
        return absoluteFormatter.format(new Date(at))
      } catch {
        // Old runtimes without dateStyle/timeStyle still provide toLocaleString.
        return new Date(at).toLocaleString()
      }
    }

    /**
     * Collect every reachable descendant subagent of one Session.
     * The catalog records membership once; the child's timing projection adds
     * later turns so a continuable agent's latest invocation moves forward.
     * Children replaced through the definition editor stay hidden here; a
     * child hidden by the user is omitted unless the caller asks for it.
     */
    function collectRecentAgents(list, rootId, store, includeHidden = false) {
      const projections = list?.projectionsBySession ?? {}
      const summaries = list?.byId ?? {}
      const records = store?.agents ?? {}
      const rows = []
      const visited = new Set([rootId])

      const visit = (parentSessionId) => {
        const entries = projections[parentSessionId]?.values?.subagentCatalog
        if (!Array.isArray(entries)) return
        for (const entry of entries) {
          if (visited.has(entry.id)) continue
          visited.add(entry.id)
          const record = records[entry.id]
          if (record !== null && typeof record === 'object'
            && typeof record.replacedBy === 'string' && record.replacedBy.length > 0) continue
          if (!includeHidden && record !== null && typeof record === 'object'
            && record.hidden === true) continue
          const summary = summaries[entry.id]
          const timing = entry.mode === 'external' ? undefined : summary?.projectionValues?.subagentTiming
          const createdAt = typeof entry.createdAt === 'number' ? entry.createdAt : 0
          let lastAt = createdAt
          if (typeof timing?.active?.since === 'number') lastAt = Math.max(lastAt, timing.active.since)
          if (typeof timing?.lastTurnEndedAt === 'number') lastAt = Math.max(lastAt, timing.lastTurnEndedAt)

          const name = typeof entry.name === 'string' && entry.name.length > 0 ? entry.name : undefined
          const storedTitle = record !== null && typeof record === 'object'
            && typeof record.title === 'string' && record.title.length > 0 ? record.title : undefined
          const description = storedTitle
            || (typeof entry.label === 'string' && entry.label.length > 0 ? entry.label : summary?.title)
            || undefined
          const text = name && description && name !== description
            ? `${name} · ${description}`
            : name || description || ''
          rows.push({
            id: entry.id,
            parentSessionId,
            mode: entry.mode,
            createdAt,
            lastAt,
            name,
            title: description,
            description,
            text,
            running: entry.mode !== 'external' && (timing?.active !== undefined || summary?.running === true),
            openable: entry.mode !== 'external',
          })

          const requiresMigration = summary?.formatStatus === 'migration-required'
            || projections[entry.id]?.state === 'migration-required'
          if (entry.mode !== 'external' && !requiresMigration) visit(entry.id)
        }
      }
      visit(rootId)
      rows.sort((a, b) => (b.lastAt - a.lastAt) || (b.createdAt - a.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      return rows
    }

    /** 16px agent silhouette with a secondary bot behind it, matching DSH's agent glyph. */
    function AgentIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false',
      },
        h('rect', { x: '2.6', y: '3.35', width: '7.6', height: '5.4', rx: '1.8' }),
        h('path', { d: 'M6.4 3.35V1.85' }),
        h('circle', { cx: '5.05', cy: '6.05', r: '0.65', fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: '7.75', cy: '6.05', r: '0.65', fill: 'currentColor', stroke: 'none' }),
        h('path', { d: 'M2.15 13.85C2.15 11.45 4 10.45 6.4 10.45C8.8 10.45 10.65 11.45 10.65 13.85' }),
        h('path', { d: 'M11.95 4.45H12.15C12.9 4.45 13.4 4.95 13.4 5.7V7.5C13.4 8.25 12.9 8.75 12.15 8.75H11.95' }),
        h('path', { d: 'M11.9 10.95C13.05 11.3 13.8 12.2 13.85 13.85' }),
      )
    }

    const ATTENTION_PATH = [
      'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Z',
      'M8 4.05a.75.75 0 0 1 .75.75v3.6a.75.75 0 0 1-1.5 0V4.8a.75.75 0 0 1 .75-.75Z',
      'M8 10.32a.88.88 0 1 1 0 1.76.88.88 0 0 1 0-1.76Z',
    ].join('')
    const STATUS_COLOR = {
      attention: 'var(--dsw-alias-state-warn-primary)',
      done: 'var(--dsw-alias-state-success-primary)',
      failed: 'var(--dsw-alias-state-error-primary)',
      waiting: 'var(--dsw-alias-label-tertiary)',
      canceled: 'var(--dsw-alias-label-tertiary)',
      inactive: 'var(--dsw-alias-label-tertiary)',
    }
    const ACTIVE_STATUS = new Set(['attention', 'running', 'waiting'])

    /** Same 14px activity glyphs the Session panel uses for the hover details. */
    function statusIconFor(status) {
      if (status === 'running') return h(StateDot, { state: 'ongoing', size: 14 })
      const color = STATUS_COLOR[status] ?? 'var(--dsw-alias-label-tertiary)'
      if (status === 'attention') {
        return h('svg', {
          width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true',
          style: { display: 'block', flex: 'none', color },
        }, h('path', { fillRule: 'evenodd', clipRule: 'evenodd', fill: 'currentColor', d: ATTENTION_PATH }))
      }
      let inner
      if (status === 'waiting') inner = h('path', { d: 'M8 4.75V8.15L10.35 9.55', stroke: 'currentColor', strokeWidth: 1.333, strokeLinecap: 'round', strokeLinejoin: 'round' })
      else if (status === 'done') inner = h('path', { d: 'M5.25 8.15L7.1 10L10.95 6.15', stroke: 'currentColor', strokeWidth: 1.333, strokeLinecap: 'round', strokeLinejoin: 'round' })
      else if (status === 'failed') inner = h('path', { d: 'M5.75 5.75L10.25 10.25M10.25 5.75L5.75 10.25', stroke: 'currentColor', strokeWidth: 1.333, strokeLinecap: 'round' })
      else if (status === 'canceled') inner = h('path', { d: 'M5.4 5.4L10.6 10.6', stroke: 'currentColor', strokeWidth: 1.333, strokeLinecap: 'round' })
      else inner = h('path', { d: 'M5.35 8H10.65', stroke: 'currentColor', strokeWidth: 1.333, strokeLinecap: 'round' })
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true',
        style: { display: 'block', flex: 'none', color },
      },
        h('circle', { cx: 8, cy: 8, r: 6.333, stroke: 'currentColor', strokeWidth: 1.333 }),
        inner,
      )
    }

    function statusLabelOf(status, t) {
      return t(`status.${status}`)
    }

    function formatTokens(tokens, t) {
      const value = Math.max(0, Math.round(tokens))
      const scaled = (next) => next >= 100 ? String(Math.round(next)) : String(Math.round(next * 10) / 10)
      let compact
      if (value < 1_000) compact = String(value)
      else if (value < 1_000_000) compact = t('detail.tokens.thousand', { value: scaled(value / 1_000) })
      else compact = t('detail.tokens.million', { value: scaled(value / 1_000_000) })
      return t('detail.tokens.total', { value: compact })
    }

    function formatDuration(ms, t) {
      const totalSeconds = Math.floor(Math.max(0, ms) / 1_000)
      const seconds = totalSeconds % 60
      const totalMinutes = Math.floor(totalSeconds / 60)
      const minutes = totalMinutes % 60
      const totalHours = Math.floor(totalMinutes / 60)
      const hours = totalHours % 24
      const days = Math.floor(totalHours / 24)
      if (days > 0) return t('detail.duration.days', { days, hours })
      if (totalHours > 0) return t('detail.duration.hours', { hours, minutes })
      if (totalMinutes > 0) return t('detail.duration.minutes', { minutes, seconds })
      return t('detail.duration.seconds', { seconds })
    }

    /**
     * The hover card of one subagent: inline-editable title, the pencil that
     * opens the definition editor, the definition version dropdown beside the
     * agent name, and the same status/lines/facts the panel details showed.
     */
    function AgentCard({
      agent, item, t, store, onRename, onSelectVersion, onOpenEditor, onExport, onLoadDefinition,
      hidden, onToggleHidden,
    }) {
      const rootRef = React.useRef(null)
      // The Session panel closes its overlay on any pointerdown outside the
      // panel element; this card renders in the HoverCard portal, so keep
      // presses inside it from reaching that document listener.
      React.useEffect(() => {
        const element = rootRef.current
        if (element === null || element === undefined) return undefined
        const stop = (event) => { event.stopPropagation() }
        element.addEventListener('pointerdown', stop)
        return () => { element.removeEventListener('pointerdown', stop) }
      }, [])
      const details = item?.details
      const record = store.agents?.[agent.id]
      const baseTitle = (typeof agent.title === 'string' && agent.title.length > 0 ? agent.title : undefined)
        ?? agent.name
        ?? t('agent.untitled')
      const title = typeof record?.title === 'string' && record.title.length > 0 ? record.title : baseTitle
      const [draft, setDraft] = React.useState(title)
      React.useEffect(() => { setDraft(title) }, [title])

      const editable = agent.mode !== 'external'
      const versions = recordVersions(record)
      const current = currentVersionOf(record)
      const [definitionLoading, setDefinitionLoading] = React.useState(false)
      const [definitionError, setDefinitionError] = React.useState(null)
      React.useEffect(() => {
        if (!editable || versions.length > 0) {
          setDefinitionLoading(false)
          return undefined
        }
        let active = true
        setDefinitionLoading(true)
        setDefinitionError(null)
        Promise.resolve(onLoadDefinition(agent)).then((outcome) => {
          if (!active) return
          setDefinitionLoading(false)
          if (outcome === null || typeof outcome !== 'object' || outcome.ok !== true) {
            const error = outcome?.error
            setDefinitionError(error === 'message-not-found'
              ? t('definition.missing')
              : t('definition.failed', { message: error || '' }))
          }
        }).catch((error) => {
          if (!active) return
          setDefinitionLoading(false)
          setDefinitionError(t('definition.failed', { message: error instanceof Error ? error.message : String(error) }))
        })
        return () => { active = false }
      }, [agent.id, editable, versions.length, onLoadDefinition])
      const statusText = details?.statusText ?? (item !== undefined ? statusLabelOf(item.status, t) : t('status.inactive'))
      const nameLine = agent.name === undefined ? undefined : t('detail.name', { name: agent.name })
      const extraLines = (details?.description ?? []).filter(line => line !== nameLine)
      const facts = []
      if (details?.usage?.tokens !== undefined) {
        facts.push({ kind: 'tokens', label: formatTokens(details.usage.tokens, t) })
      }
      if (item !== undefined && !ACTIVE_STATUS.has(item.status) && details?.usage?.durationMs !== undefined) {
        facts.push({ kind: 'duration', label: formatDuration(details.usage.durationMs, t) })
      }

      const titleRow = editable
        ? h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '4px', minWidth: 0 } },
          h('input', {
            type: 'text',
            value: draft,
            'aria-label': t('title.editAria'),
            title: t('title.editHint'),
            placeholder: t('agent.untitled'),
            onChange: (event) => { setDraft(event.target.value) },
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                const next = draft.trim()
                if (next !== '' && next !== title) onRename(agent.id, next)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                setDraft(title)
                event.currentTarget.blur()
              }
            },
            onBlur: () => { setDraft(title) },
            style: {
              flex: 1, minWidth: 0, boxSizing: 'border-box', margin: '-2px -4px', padding: '1px 3px',
              border: '1px solid transparent', borderRadius: '4px', background: 'transparent',
              color: 'var(--dsw-alias-label-primary)', font: 'inherit', fontSize: '14px', lineHeight: '20px',
              textAlign: 'start', outline: 'none',
            },
          }),
          h('button', {
            type: 'button',
            'aria-label': t('editor.open'),
            title: t('editor.open'),
            disabled: versions.length === 0,
            onClick: (event) => { event.stopPropagation(); onOpenEditor(agent.id) },
            style: {
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none',
              width: '22px', height: '22px', padding: 0, border: 0, borderRadius: '4px',
              background: 'transparent', color: 'var(--dsw-alias-label-tertiary)',
              cursor: versions.length === 0 ? 'default' : 'pointer',
              opacity: versions.length === 0 ? 0.4 : 1,
            },
          }, h(IconEditOutlineRegular, { size: 14 })),
        )
        : h('div', { style: { fontSize: '14px', lineHeight: '20px', color: 'var(--dsw-alias-label-primary)', overflowWrap: 'anywhere' } }, title)

      const versionSelect = current === undefined
        ? null
        : h('select', {
          value: current.id,
          'aria-label': t('version.aria'),
          onChange: (event) => { onSelectVersion(agent.id, event.target.value, versions) },
          style: {
            marginInlineStart: 'auto', flex: 'none', font: 'inherit', fontSize: '12px', lineHeight: '16px',
            color: 'var(--dsw-alias-label-secondary)', background: 'transparent',
            border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '4px', padding: '0 2px',
          },
        }, versions.map((version, index) => h('option', { key: version.id, value: version.id }, `v${index + 1}`)))
      const versionControl = editable
        ? versionSelect ?? h('span', {
          style: {
            marginInlineStart: 'auto', flex: 'none', color: 'var(--dsw-alias-label-tertiary)',
            fontSize: '11px', lineHeight: '16px', whiteSpace: 'nowrap',
          },
        }, definitionLoading || definitionError === null ? t('definition.loading') : t('definition.unavailable'))
        : null

      const nameRow = nameLine !== undefined
        ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 } },
          h('span', {
            style: { color: 'var(--dsw-alias-label-secondary)', fontSize: '12px', lineHeight: '16px', overflowWrap: 'anywhere' },
          }, nameLine),
          versionControl,
        )
        : (editable
          ? h('div', { style: { display: 'flex', alignItems: 'center', minWidth: 0 } }, versionControl)
          : null)

      const definitionErrorRow = definitionError === null
        ? null
        : h('div', {
          role: 'alert',
          style: { color: 'var(--dsw-alias-state-error-primary)', fontSize: '12px', lineHeight: '16px', overflowWrap: 'anywhere' },
        }, definitionError)

      const exportRow = editable && current !== undefined
        ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
          h(Button, {
            type: 'button', variant: 'outline', size: 'sm',
            onClick: () => { onExport(agent) },
          }, t('export.button')))
        : null

      return h('div', {
        ref: rootRef,
        style: {
          display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0,
          userSelect: 'text', WebkitUserSelect: 'text',
        },
      },
        titleRow,
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
            color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px', lineHeight: '20px',
          },
        },
          item !== undefined
            ? h('span', {
              style: { display: 'inline-flex', flex: 'none', alignItems: 'center', justifyContent: 'center', width: '14px', height: '14px' },
              'aria-hidden': 'true',
            }, statusIconFor(item.status))
            : null,
          h('span', null, statusText),
        ),
        nameRow,
        definitionErrorRow,
        exportRow,
        ...extraLines.map((line, index) => h('div', {
          key: `line-${index}`,
          style: { color: 'var(--dsw-alias-label-secondary)', fontSize: '12px', lineHeight: '16px', overflowWrap: 'anywhere' },
        }, line)),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 } },
          facts.length > 0
            ? h('div', {
              style: {
                display: 'flex', flexWrap: 'wrap', gap: '0 12px', color: 'var(--dsw-alias-label-tertiary)',
                fontSize: '12px', lineHeight: '20px', fontVariantNumeric: 'tabular-nums',
              },
            }, facts.map(fact => h('span', {
              key: fact.kind,
              style: { display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' },
            },
              h('span', { style: { display: 'inline-flex', flex: 'none' }, 'aria-hidden': 'true' },
                fact.kind === 'tokens' ? h(IconDatabaseOutlineRegular, { size: 14 }) : h(IconClockOutlineRegular, { size: 14 })),
              fact.label)))
            : h('div', { style: { flex: 1 } }),
          editable
            ? h('button', {
              type: 'button',
              'aria-label': hidden ? t('unhide.button') : t('hide.button'),
              onClick: () => { onToggleHidden(agent) },
              style: {
                flex: 'none', minHeight: '22px', padding: '0 8px',
                border: '1px solid var(--dsw-alias-state-error-primary)', borderRadius: '6px',
                background: 'transparent', color: 'var(--dsw-alias-state-error-primary)',
                font: 'var(--dsw-font-xxs-12)', fontWeight: 500, cursor: 'pointer',
              },
            }, hidden ? t('unhide.button') : t('hide.button'))
            : null,
        ),
      )
    }

    /**
     * The definition editor: explicit confirm and cancel buttons, never
     * auto-submitting. Confirming calls `onApply`; a rejection keeps the
     * dialog open with its diagnostic.
     */
    function DefinitionDialog({ agent, t, initialText, onCancel, onApply }) {
      const [text, setText] = React.useState(initialText)
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState(null)
      const textareaRef = React.useRef(null)
      const overlayRef = React.useRef(null)
      React.useEffect(() => { textareaRef.current?.focus?.() }, [])
      // The dialog lives in a document portal; keep its presses from closing
      // the Session panel overlay that hosts the row this dialog came from.
      React.useEffect(() => {
        const element = overlayRef.current
        if (element === null || element === undefined) return undefined
        const stop = (event) => { event.stopPropagation() }
        element.addEventListener('pointerdown', stop)
        return () => { element.removeEventListener('pointerdown', stop) }
      }, [])

      const submit = async () => {
        if (busy) return
        if (text.trim() === '') { setError(t('editor.empty')); return }
        setBusy(true)
        setError(null)
        try {
          const outcome = await onApply(text)
          setBusy(false)
          if (!outcome.ok) setError(t('editor.failed', { message: outcome.error || '' }))
        } catch (failure) {
          setBusy(false)
          setError(t('editor.failed', { message: failure?.message || String(failure) }))
        }
      }

      const overlay = h('div', {
        ref: overlayRef,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('editor.heading'),
        onKeyDown: (event) => {
          if (event.key === 'Escape' && !busy) {
            event.preventDefault()
            event.stopPropagation()
            onCancel()
          }
        },
        style: {
          position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '16px', background: 'rgba(0, 0, 0, 0.35)',
        },
      },
        h('div', {
          style: {
            width: 'min(560px, 100%)', maxHeight: '80vh', display: 'flex', flexDirection: 'column', gap: '10px',
            padding: '16px', borderRadius: '10px', background: 'var(--dsw-alias-bg-layer-1)',
            color: 'var(--dsw-alias-label-primary)', boxShadow: '0 12px 40px rgba(0, 0, 0, 0.35)',
          },
        },
          h('div', { style: { fontSize: '15px', fontWeight: 600 } }, t('editor.heading')),
          h('div', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' } },
            t('editor.agent', { name: agent.title || agent.name || '' })),
          h('textarea', {
            ref: textareaRef,
            value: text,
            onChange: (event) => { setText(event.target.value) },
            'aria-label': t('editor.field'),
            placeholder: t('editor.placeholder'),
            spellCheck: false,
            disabled: busy,
            style: {
              width: '100%', boxSizing: 'border-box', minHeight: '200px', resize: 'vertical',
              padding: '8px', borderRadius: '6px', border: '1px solid var(--dsw-alias-border-l2)',
              background: 'transparent', color: 'inherit', font: 'inherit', fontSize: '13px', lineHeight: '18px',
            },
          }),
          h('div', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' } }, t('editor.hint')),
          error !== null
            ? h('div', { style: { fontSize: '12px', color: 'var(--dsw-alias-state-error-primary)' } }, error)
            : null,
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px' } },
            h(Button, { type: 'button', variant: 'ghost', size: 'sm', disabled: busy, onClick: onCancel }, t('editor.cancel')),
            h(Button, { type: 'button', variant: 'primary', size: 'sm', disabled: busy, onClick: submit },
              busy ? t('editor.saving') : t('editor.confirm')),
          ),
        ),
      )
      return typeof document !== 'undefined' && createPortal !== null
        ? createPortal(overlay, document.body)
        : overlay
    }

    /**
     * The Environment rows contributed by this plugin. They reuse the Session
     * panel's own row structure, so sizing, clipping and hover/focus behaviour
     * stay identical to the built-in working-folder row.
     */
    function RecentAgentsRows({
      sessionId, useSessions, useActivityItems, t, refreshProjections, openSession, dismissOverlay, executeCommand,
      loadDefinition,
    }) {
      const list = useSessions(state => state)
      const [store, setStore] = React.useState(loadStore)
      const storeRef = React.useRef(store)
      storeRef.current = store

      const updateStore = React.useCallback((mutate) => {
        setStore((previous) => {
          let next
          try {
            next = JSON.parse(JSON.stringify(previous))
          } catch {
            next = { agents: {} }
          }
          if (next === null || typeof next !== 'object') next = { agents: {} }
          if (next.agents === null || typeof next.agents !== 'object') next.agents = {}
          mutate(next)
          saveStore(next)
          return next
        })
      }, [])
      const definitionLoads = React.useRef(new Map())
      const loadAgentDefinition = React.useCallback((agent) => {
        if (recordVersions(storeRef.current.agents?.[agent.id]).length > 0) return Promise.resolve({ ok: true })
        const existing = definitionLoads.current.get(agent.id)
        if (existing !== undefined) return existing
        const request = (async () => {
          const result = await loadDefinition(agent.id, agent.parentSessionId)
          if (result === null || typeof result !== 'object' || result.ok !== true || typeof result.text !== 'string') {
            return { ok: false, error: result?.error || 'message-not-found' }
          }
          updateStore((state) => {
            const record = ensureRecord(state, agent.id)
            if (recordVersions(record).length === 0) {
              record.versions = [{
                id: 'v1',
                text: result.text,
                createdAt: typeof agent.createdAt === 'number' ? agent.createdAt : Date.now(),
              }]
              record.currentVersion = 'v1'
            }
          })
          return { ok: true }
        })().catch((error) => ({ ok: false, error: error instanceof Error ? error.message : String(error) }))
        definitionLoads.current.set(agent.id, request)
        void request.finally(() => {
          if (definitionLoads.current.get(agent.id) === request) definitionLoads.current.delete(agent.id)
        })
        return request
      }, [loadDefinition, updateStore])

      const agents = React.useMemo(() => collectRecentAgents(list, sessionId, store), [list, sessionId, store])
      const allAgents = React.useMemo(() => collectRecentAgents(list, sessionId, store, true), [list, sessionId, store])
      const activityItems = useActivityItems(bySession => bySession.get(sessionId)?.get('subagents'))
      const activityById = React.useMemo(
        () => new Map((activityItems ?? []).map(item => [item.id, item])),
        [activityItems],
      )
      const requested = React.useRef(new Set())
      const [editorAgentId, setEditorAgentId] = React.useState(null)
      const importInputRef = React.useRef(null)
      const [importing, setImporting] = React.useState(false)
      const [importError, setImportError] = React.useState(null)
      const [showHidden, setShowHidden] = React.useState(false)
      const listId = `session-recent-agents-${React.useId()}`
      const shownAgents = showHidden ? allAgents : agents
      const hiddenCount = allAgents.length - agents.length

      // The current Session's projections are usually already loaded. Ask for
      // each newly discovered local child once so deeper catalogs can surface.
      React.useEffect(() => {
        const ids = [sessionId, ...agents.filter(agent => agent.openable).map(agent => agent.id)]
        for (const id of ids) {
          if (requested.current.has(id)) continue
          requested.current.add(id)
          refreshProjections(id)
        }
      }, [sessionId, agents, refreshProjections])
      React.useEffect(() => {
        if (editorAgentId !== null && !shownAgents.some(agent => agent.id === editorAgentId)) setEditorAgentId(null)
      }, [shownAgents, editorAgentId])

      const renameAgent = React.useCallback((agentId, title) => {
        updateStore((state) => {
          const record = ensureRecord(state, agentId)
          record.title = title
        })
      }, [updateStore])

      const selectVersion = React.useCallback((agentId, versionId, versions) => {
        updateStore((state) => {
          const record = ensureRecord(state, agentId)
          if (!Array.isArray(record.versions) || record.versions.length === 0) {
            record.versions = versions.map(version => ({ ...version }))
          }
          if (!record.versions.some(version => version.id === versionId)) return
          record.currentVersion = versionId
        })
      }, [updateStore])

      const toggleHidden = React.useCallback((agent) => {
        updateStore((state) => {
          const record = ensureRecord(state, agent.id)
          if (record.hidden === true) delete record.hidden
          else record.hidden = true
        })
      }, [updateStore])

      const runRecreate = React.useCallback(async (parentSessionId, label, prompt) => {
        if (typeof executeCommand !== 'function') return { ok: false, error: t('editor.unavailable') }
        const result = await executeCommand(sessionId, `${RECREATE_COMMAND}${JSON.stringify({
          parentSessionId,
          label,
          prompt,
          provider: 'spawn',
        })}`)
        if (result === null || typeof result !== 'object' || !result.ok) {
          const error = result?.error
          return { ok: false, error: error ? `${error.code}: ${error.message}` : 'unknown error' }
        }
        const value = result.value
        if (value === undefined) return { ok: false, error: t('editor.commandMissing') }
        const outcome = value.result
        if (outcome === undefined || outcome === null || outcome.kind !== 'success') {
          return { ok: false, error: outcome?.text || 'error' }
        }
        let created
        try {
          created = JSON.parse(outcome.text || '{}')
        } catch {
          return { ok: false, error: 'invalid command result' }
        }
        if (typeof created.childId !== 'string' || created.childId === '') {
          return { ok: false, error: 'invalid command result' }
        }
        return { ok: true, childId: created.childId }
      }, [executeCommand, sessionId, t])

      const exportAgent = React.useCallback((agent) => {
        const currentStore = storeRef.current
        const record = currentStore.agents?.[agent.id]
        const versions = recordVersions(record).map(version => ({
          id: version.id,
          text: version.text,
          ...(typeof version.createdAt === 'number' ? { createdAt: version.createdAt } : {}),
        }))
        const current = currentVersionOf(record)
        if (current === undefined) return
        const title = typeof record?.title === 'string' && record.title.length > 0
          ? record.title
          : (agent.title || agent.name || '')
        const payload = {
          format: 'dsh-session-recent-agents/agent-definition',
          version: 1,
          title,
          currentVersion: current.id,
          versions,
        }
        try {
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = `${safeFileName(title || agent.name || 'agent')}.json`
          document.body.appendChild(link)
          link.click()
          link.remove()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch (error) {
          console.warn('session-recent-agents: export failed', error)
        }
      }, [])

      const openImport = React.useCallback(() => {
        setImportError(null)
        const input = importInputRef.current
        if (input !== null && input !== undefined) input.click()
      }, [])

      const importFile = React.useCallback(async (event) => {
        const input = event.target
        const file = input.files && input.files[0]
        if (file === undefined || file === null) return
        setImporting(true)
        try {
          let data
          try {
            data = JSON.parse(await file.text())
          } catch {
            setImportError(t('import.invalid'))
            return
          }
          const definition = parseImportedDefinition(data)
          if (definition === null) {
            setImportError(t('import.invalid'))
            return
          }
          const outcome = await runRecreate(sessionId, definition.title, definition.currentText)
          if (!outcome.ok) {
            setImportError(t('import.failed', { message: outcome.error || '' }))
            return
          }
          updateStore((state) => {
            state.agents[outcome.childId] = {
              ...(definition.title !== '' ? { title: definition.title } : {}),
              versions: definition.versions.map(version => ({ ...version })),
              currentVersion: definition.currentVersion,
              parentSessionId: sessionId,
            }
          })
          setImportError(null)
          refreshProjections(sessionId)
        } catch (error) {
          setImportError(t('import.failed', { message: error instanceof Error ? error.message : String(error) }))
        } finally {
          setImporting(false)
          input.value = ''
        }
      }, [refreshProjections, runRecreate, sessionId, t, updateStore])

      const applyDefinition = React.useCallback(async (agent, text) => {
        const currentStore = storeRef.current
        const record = currentStore.agents?.[agent.id]
        const versions = recordVersions(record)
        const current = currentVersionOf(record)
        const title = typeof record?.title === 'string' && record.title.length > 0
          ? record.title
          : (agent.title || agent.name || '')
        const outcome = await runRecreate(agent.parentSessionId, title, text)
        if (!outcome.ok) return { ok: false, error: outcome.error }
        updateStore((state) => {
          const old = ensureRecord(state, agent.id)
          old.versions = versions.map(version => ({ ...version }))
          old.currentVersion = current?.id
          if (current === undefined || text !== current.text) {
            old.versions.push({ id: nextVersionId(old.versions), text, createdAt: Date.now() })
            old.currentVersion = old.versions[old.versions.length - 1].id
          }
          old.replacedBy = outcome.childId
          state.agents[outcome.childId] = {
            ...(typeof old.title === 'string' && old.title.length > 0 ? { title: old.title } : {}),
            versions: old.versions.map(version => ({ ...version })),
            currentVersion: old.currentVersion,
            parentSessionId: agent.parentSessionId,
          }
        })
        setEditorAgentId(null)
        refreshProjections(agent.parentSessionId)
        return { ok: true }
      }, [refreshProjections, runRecreate, updateStore])

      const divider = h('div', {
        key: 'subagent-divider',
        role: 'separator',
        'aria-orientation': 'horizontal',
        'data-session-panel-subgroup-divider': '',
        style: {
          borderTop: '0.5px solid var(--dsw-alias-border-l2)',
          marginTop: '4px',
        },
      })
      const heading = h('div', {
        key: 'subagent-heading',
        role: 'heading',
        'aria-level': 3,
        'data-session-panel-subgroup': 'subagents',
        style: {
          display: 'flex', alignItems: 'center', gap: '6px',
          minHeight: '24px', padding: '8px 6px 0',
        },
      },
        h('span', {
          style: {
            display: 'flex', flex: 1, alignItems: 'center', gap: '6px', minWidth: 0,
            color: 'var(--dsw-alias-label-secondary)',
            font: 'var(--dsw-font-xxs-12)', fontWeight: 500,
          },
        },
          h('span', { style: { whiteSpace: 'nowrap' } }, t('section.subagents')),
          h('span', {
            'aria-label': t('detail.countAria', { count: shownAgents.length }),
            style: {
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              boxSizing: 'border-box', minWidth: '16px', height: '16px', padding: '0 5px',
              borderRadius: '999px', fontSize: '11px', fontWeight: 500, lineHeight: '16px',
              background: 'var(--dsw-alias-interactive-bg-hover)',
              color: 'var(--dsw-alias-label-secondary)',
            },
          }, h('span', { 'aria-hidden': 'true' }, String(shownAgents.length))),
        ),
        hiddenCount > 0
          ? h('button', {
            type: 'button',
            onClick: () => { setShowHidden(value => !value) },
            style: {
              flex: 'none', minHeight: '22px', padding: '0 6px', border: 0, borderRadius: '4px',
              background: 'transparent', color: 'var(--dsw-alias-label-tertiary)',
              font: 'var(--dsw-font-xxs-12)', cursor: 'pointer', whiteSpace: 'nowrap',
            },
          }, showHidden ? t('hidden.hide') : t('hidden.show', { count: hiddenCount }))
          : null,
        h('button', {
          type: 'button',
          disabled: importing,
          onClick: openImport,
          'aria-label': t('import.button'),
          style: {
            flex: 'none', minHeight: '22px', padding: '0 8px',
            border: '1px solid var(--dsw-alias-border-l3)', borderRadius: '6px',
            background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
            font: 'var(--dsw-font-xxs-12)', fontWeight: 500, cursor: 'pointer',
          },
        }, t('import.button')),
      )
      const rows = h('div', {
        key: 'subagent-list',
        id: listId,
        'data-session-panel-subgroup-list': 'subagents',
        style: {
          maxHeight: 'min(448px, 50vh)',
          overflowX: 'hidden',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
        },
      }, h(HoverCardGroup, null, shownAgents.map((agent) => {
        const at = absoluteTime(agent.lastAt)
        const fixedTime = compactTime(agent.lastAt)
        const label = t('agent.tooltip', { name: agent.text || t('agent.untitled'), time: at })
        const activityItem = activityById.get(agent.id)
        const working = activityItem === undefined ? agent.running : activityItem.status === 'running'
        const bodyContent = [
          h('span', {
            key: 'icon', 'data-row-part': 'icon', 'aria-hidden': 'true',
            'data-session-panel-agent-working': working ? 'true' : undefined,
          }, working ? h(StateDot, { state: 'ongoing', size: 16 }) : h(AgentIcon)),
          h('span', { key: 'content', 'data-row-part': 'content' }, agent.text || t('agent.untitled')),
        ]
        const body = agent.openable
          ? h('button', {
            type: 'button', 'data-row-part': 'body', 'aria-label': label,
            onClick: () => {
              openSession({ parentSessionId: agent.parentSessionId, childSessionId: agent.id, mode: agent.mode })
              dismissOverlay()
            },
          }, bodyContent)
          : h('span', { 'data-row-part': 'body', 'aria-label': label }, bodyContent)
        const rowLine = h('div', {
          'data-session-panel-row': '', 'data-session-panel-recent-agent': agent.id,
        },
          body,
          h('span', { 'data-row-part': 'trailing' },
            h('time', {
              dateTime: new Date(agent.lastAt).toISOString(),
              'aria-label': t('agent.lastCalled', { time: at }),
              style: { whiteSpace: 'nowrap' },
            }, fixedTime),
          ),
        )
        return h(HoverCard, {
          key: agent.id,
          grouped: true,
          side: 'start',
          gap: 16,
          surface: 'theme',
          content: h(AgentCard, {
            agent,
            item: activityItem,
            t,
            store,
            onRename: renameAgent,
            onSelectVersion: selectVersion,
            onOpenEditor: (agentId) => { setEditorAgentId(agentId) },
            onExport: exportAgent,
            onLoadDefinition: loadAgentDefinition,
            hidden: store.agents?.[agent.id]?.hidden === true,
            onToggleHidden: toggleHidden,
          }),
          anchor: rowLine,
        })
      })))

      const editorAgent = editorAgentId === null ? undefined : shownAgents.find(agent => agent.id === editorAgentId)
      const editorText = editorAgent === undefined
        ? ''
        : (currentVersionOf(store.agents?.[editorAgent.id])?.text ?? '')
      const dialog = editorAgent === undefined
        ? null
        : h(DefinitionDialog, {
          key: editorAgent.id,
          agent: editorAgent,
          t,
          initialText: editorText,
          onCancel: () => { setEditorAgentId(null) },
          onApply: (text) => applyDefinition(editorAgent, text),
        })

      return h(React.Fragment, null,
        divider,
        heading,
        importError !== null
          ? h('div', {
            role: 'alert',
            style: {
              padding: '0 6px 4px', fontSize: '12px', lineHeight: '16px',
              color: 'var(--dsw-alias-state-error-primary)',
            },
          }, importError)
          : null,
        rows,
        h('input', {
          key: 'subagent-import-input',
          type: 'file',
          accept: '.json,application/json',
          ref: importInputRef,
          style: { display: 'none' },
          onChange: importFile,
        }),
        dialog,
      )
    }

    /**
     * Shadow the ui-subagent activity's `subagents` section with an empty slot
     * section. projectSections gives a custom section precedence over an
     * activity with the same id, and the panel hides an empty slot section.
     * The activity itself stays registered for the header island and its data
     * remains available to this file's hover details.
     */
    function HiddenSubagentsSection() {
      return null
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'sessionPanelActivities'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-recent-agents: locale')
        const t = ctx.locale.bind(NS)
        let commandsRemote = null
        // Optional: a profile without the commands Remote still shows the list
        // and keeps definitions; only recreating a subagent needs it.
        ctx.inject(['remote', 'remote.commands'], (scope) => {
          commandsRemote = scope.remote.commands
        })
        const face = {
          hooks: { activityItems: ctx.sessionPanelActivities.items },
          refreshProjections: (sessionId) => {
            void ctx.sessions.refreshProjections(sessionId).catch((error) => {
              console.warn('session-recent-agents: projection refresh failed', error)
            })
          },
          openSession: (address) => { ctx.uiWorkspace.openSession(address) },
          loadDefinition: async (childId, parentSessionId) => {
            let reference
            try {
              reference = ctx.sessions.retain(childId, { source: 'session-recent-agents' })
              const binding = await reference.ready
              await binding.session.loadThrough(0)
              const text = taskDefinitionFromEntries(binding.eventSource.getSnapshot().entries, parentSessionId)
              return text === undefined ? { ok: false, error: 'message-not-found' } : { ok: true, text }
            } catch (error) {
              return { ok: false, error: error instanceof Error ? error.message : String(error) }
            } finally {
              reference?.release()
            }
          },
          executeCommand: async (sessionId, line) => {
            if (commandsRemote === null) {
              return { ok: false, error: { code: 'unavailable', message: 'commands unavailable' } }
            }
            try {
              return await commandsRemote.execute(sessionId, line, [])
            } catch (error) {
              return { ok: false, error: { code: 'failed', message: error instanceof Error ? error.message : String(error) } }
            }
          },
        }
        ctx.slots.inject('conversation.session.panel.environment.row', () => ctx.slots.register({
          name: 'conversation.session.panel.environment.row',
          id: 'recent-agents',
          // Directly below the built-in working-folder row, above exec-host and forge rows.
          order: 5,
          locale: NS,
          inject: () => face,
        }, RecentAgentsRows))
        ctx.slots.inject('conversation.session.panel.section', () => ctx.slots.register({
          name: 'conversation.session.panel.section',
          id: 'subagents',
          order: 200,
          label: () => t('section.subagents'),
        }, HiddenSubagentsSection))
      },
    }
  },
})
