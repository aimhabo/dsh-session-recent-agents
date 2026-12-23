/**
 * Host half of session-recent-agents.
 *
 * The client panel cannot create a subagent by itself (the model-facing
 * delegation tools are the only shipped creation surface). It therefore uses
 * an ordinary slash command executed against the current Session: this plugin
 * registers that command and, in its handler, starts a fresh child with the
 * edited definition under the same parent.
 */

export const name = 'session-recent-agents'

/** The slash command name the client panel invokes. */
const COMMAND_NAME = 'session-recent-agents-recreate'

/**
 * Register the control command. The command's raw input is a small JSON
 * object: `{ parentSessionId, label, prompt, provider? }`.
 * @param ctx - host Cordis context.
 */
export function apply(ctx) {
  ctx.inject(['commands'], (scope) => {
    scope.effect(() => scope.commands.register({
      name: COMMAND_NAME,
      description: 'session-recent-agents: recreate a subagent from an edited definition',
      input: { hint: '<json>' },
      // The definition text may be long and is not a user-authored command
      // argument worth retaining in the Session log.
      recordInput: false,
      handler: async ({ rawInput, signal }) => {
        let payload
        try {
          payload = JSON.parse(rawInput)
        } catch {
          return { kind: 'error', text: 'session-recent-agents: invalid command payload' }
        }
        if (payload === null || typeof payload !== 'object') {
          return { kind: 'error', text: 'session-recent-agents: invalid command payload' }
        }
        const parentSessionId = typeof payload.parentSessionId === 'string' ? payload.parentSessionId : ''
        const prompt = typeof payload.prompt === 'string' ? payload.prompt : ''
        if (parentSessionId === '' || prompt.trim() === '') {
          return { kind: 'error', text: 'session-recent-agents: parentSessionId and prompt are required' }
        }
        const agents = scope.get('agents')
        const subagents = scope.get('subagents')
        if (agents === undefined || subagents === undefined) {
          return { kind: 'error', text: 'session-recent-agents: agents or subagents service unavailable' }
        }
        const parent = agents.get(parentSessionId)
        if (parent === undefined) {
          return { kind: 'error', text: 'session-recent-agents: the parent subagent is not resident; open its Session first' }
        }
        const provider = typeof payload.provider === 'string' && payload.provider !== ''
          ? payload.provider
          : 'spawn'
        try {
          const activation = await subagents.startActivation({
            provider,
            parent,
            prompt: [{ type: 'text', text: prompt }],
            ...(typeof payload.label === 'string' && payload.label !== '' ? { label: payload.label } : {}),
            delivery: 'parent',
            signal,
          })
          return {
            kind: 'success',
            text: JSON.stringify({ childId: activation.childId, name: activation.name }),
          }
        } catch (error) {
          return {
            kind: 'error',
            text: `session-recent-agents: ${error instanceof Error ? error.message : String(error)}`,
          }
        }
      },
    }), 'session-recent-agents: recreate command')
  })
}
