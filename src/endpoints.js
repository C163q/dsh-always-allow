/** Grant scope always comes from the live Host call. */
import { callKey, grantFor } from './escalation.js'
import { proposeRule } from './prefix.js'

const refused = message => ({ ok: false, code: 'unknown-call', message })

export async function dispatch(deps, endpoint, body) {
  if (endpoint !== 'propose' && endpoint !== 'save') return { ok: false, code: 'bad-endpoint' }
  if (typeof body?.sessionId !== 'string' || typeof body.callId !== 'string') return refused('approval identity is required')
  const key = callKey(body.sessionId, body.callId)
  const entry = deps.pending.get(key)
  const current = () => entry?.active && !entry.saved && !entry.signal?.aborted
    && deps.pending.get(key) === entry && entry.isCurrent()
  if (!current() || entry.saving) return refused('that approval is no longer pending')
  const proposal = proposeRule(entry.command)
  if (!proposal.ok) return proposal
  if (endpoint === 'propose') {
    return { ...proposal, approvalToken: entry.token, hostAccess: true, tool: entry.tool, commandLine: entry.command }
  }
  if (body.approvalToken !== entry.token) return refused('approval token does not match')
  if (body.allowHost !== true) return refused('explicit host-access consent is required')
  if (proposal.executablePath && body.allowExecutablePath !== true) {
    return { ok: false, code: 'path-risk', message: 'acknowledge the executable-path risk warning before saving' }
  }
  entry.saving = true
  try {
    const id = await deps.issue(grantFor(entry.cwd, entry.tool, proposal), () => {
      if (deps.requestSignal?.aborted) throw new Error('request authorization expired')
      if (!current()) throw new Error('that approval is no longer pending or its command changed')
    })
    entry.saved = true
    return { ok: true, value: { id, label: proposal.label } }
  } finally {
    entry.saving = false
  }
}
