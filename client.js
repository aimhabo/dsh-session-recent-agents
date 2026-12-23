/**
 * Session panel > Environment > recent agents.
 *
 * Reads the subagent catalogs already maintained by the Session list
 * projections. Each descendant is shown once, ordered by its latest
 * invocation time; completed agents stay in the list, and the rows are
 * clickable for local agents.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-recent-agents',
  factory(require) {
    const React = require('react')
    const {
      HoverCard, HoverCardGroup, IconChevronDownOutlineRegular, IconChevronRightOutlineRegular, StateDot,
    } = require('@deepseek-ai/dsh-client-ui-primitives/client')
    const h = React.createElement
    const NS = 'session-recent-agents'

    const zh = {
      'agent.untitled': '未命名智能体',
      'agent.tooltip': '{name}\n最近一次调用：{time}',
      'agent.lastCalled': '最近一次调用：{time}',
      'section.subagents': '子智能体',
      'detail.countAria': '共 {count} 个子智能体',
      'detail.name': '名称：{name}',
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
     */
    function collectRecentAgents(list, rootId) {
      const projections = list?.projectionsBySession ?? {}
      const summaries = list?.byId ?? {}
      const rows = []
      const visited = new Set([rootId])

      const visit = (parentSessionId) => {
        const entries = projections[parentSessionId]?.values?.subagentCatalog
        if (!Array.isArray(entries)) return
        for (const entry of entries) {
          if (visited.has(entry.id)) continue
          visited.add(entry.id)
          const summary = summaries[entry.id]
          const timing = entry.mode === 'external' ? undefined : summary?.projectionValues?.subagentTiming
          const createdAt = typeof entry.createdAt === 'number' ? entry.createdAt : 0
          let lastAt = createdAt
          if (typeof timing?.active?.since === 'number') lastAt = Math.max(lastAt, timing.active.since)
          if (typeof timing?.lastTurnEndedAt === 'number') lastAt = Math.max(lastAt, timing.lastTurnEndedAt)

          const name = typeof entry.name === 'string' && entry.name.length > 0 ? entry.name : undefined
          const description = (typeof entry.label === 'string' && entry.label.length > 0 ? entry.label : summary?.title) || undefined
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

    /** Build the same hover summary the removed subagent activity row showed. */
    function hoverDetailsFor(agent, item, t) {
      const details = item?.details
      const title = item === undefined
        ? (agent.description || agent.name || t('agent.untitled'))
        : details?.title === null ? undefined : (details?.title ?? item.text)
      const lines = details?.description
        ?? (agent.name && agent.name !== agent.description ? [t('detail.name', { name: agent.name })] : undefined)
      const facts = []
      if (details?.usage?.tokens !== undefined) {
        facts.push({ kind: 'tokens', label: formatTokens(details.usage.tokens, t) })
      }
      if (item !== undefined && !ACTIVE_STATUS.has(item.status) && details?.usage?.durationMs !== undefined) {
        facts.push({ kind: 'duration', label: formatDuration(details.usage.durationMs, t) })
      }
      const result = { title }
      if (item !== undefined) {
        result.status = { label: details?.statusText ?? statusLabelOf(item.status, t) }
        result.statusIcon = statusIconFor(item.status)
      }
      if (lines !== undefined && lines.length > 0) result.lines = lines
      if (facts.length > 0) result.facts = facts
      return result
    }

    /**
     * The Environment rows contributed by this plugin. They reuse the Session
     * panel's own row structure, so sizing, clipping and hover/focus behaviour
     * stay identical to the built-in working-folder row.
     */
    function RecentAgentsRows({
      sessionId, useSessions, useActivityItems, t, refreshProjections, openSession, dismissOverlay, renderFactorySlot,
    }) {
      const list = useSessions(state => state)
      const agents = React.useMemo(() => collectRecentAgents(list, sessionId), [list, sessionId])
      const activityItems = useActivityItems(bySession => bySession.get(sessionId)?.get('subagents'))
      const activityById = React.useMemo(
        () => new Map((activityItems ?? []).map(item => [item.id, item])),
        [activityItems],
      )
      const requested = React.useRef(new Set())
      const [collapsed, setCollapsed] = React.useState(false)
      const listId = `session-recent-agents-${React.useId()}`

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
      React.useEffect(() => { setCollapsed(false) }, [sessionId])

      if (agents.length === 0) return null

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
          display: 'flex', alignItems: 'center',
          minHeight: '24px', padding: '8px 6px 0',
        },
      },
        h('button', {
          type: 'button',
          'aria-expanded': !collapsed,
          'aria-controls': listId,
          'data-session-panel-subgroup-toggle': 'subagents',
          onClick: () => { setCollapsed(value => !value) },
          style: {
            display: 'flex', flex: 1, alignItems: 'center', gap: '6px',
            minWidth: 0, minHeight: '24px', margin: 0, padding: 0, border: 0,
            background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
            font: 'var(--dsw-font-xxs-12)', fontWeight: 500,
            textAlign: 'start', cursor: 'pointer',
          },
        },
          h(collapsed ? IconChevronRightOutlineRegular : IconChevronDownOutlineRegular, { size: 14 }),
          h('span', { style: { whiteSpace: 'nowrap' } }, t('section.subagents')),
          h('span', {
            'aria-label': t('detail.countAria', { count: agents.length }),
            style: {
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              boxSizing: 'border-box', minWidth: '16px', height: '16px', padding: '0 5px',
              borderRadius: '999px', fontSize: '11px', fontWeight: 500, lineHeight: '16px',
              background: 'var(--dsw-alias-interactive-bg-hover)',
              color: 'var(--dsw-alias-label-secondary)',
            },
          }, h('span', { 'aria-hidden': 'true' }, String(agents.length))),
        ),
      )
      const rows = h('div', {
        key: 'subagent-list',
        id: listId,
        hidden: collapsed,
        'data-session-panel-subgroup-list': 'subagents',
        style: {
          maxHeight: 'min(448px, 50vh)',
          overflowX: 'hidden',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
        },
      }, h(HoverCardGroup, null, agents.map((agent) => {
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
          content: renderFactorySlot(
            'conversation.session.panel.details',
            hoverDetailsFor(agent, activityItem, t),
          ),
          anchor: rowLine,
        })
      })))
      return h(React.Fragment, null, divider, heading, rows)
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
        const face = {
          hooks: { activityItems: ctx.sessionPanelActivities.items },
          refreshProjections: (sessionId) => {
            void ctx.sessions.refreshProjections(sessionId).catch((error) => {
              console.warn('session-recent-agents: projection refresh failed', error)
            })
          },
          openSession: (address) => { ctx.uiWorkspace.openSession(address) },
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
