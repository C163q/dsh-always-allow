/** Only explicitly authorized local danger-full-access requests may be answered. */
import { isAbsolute, resolve } from 'node:path'
import { proposeRule } from './prefix.js'

export function callKey(sessionId, callId) {
  return JSON.stringify([sessionId, callId])
}

/** Recheck the same call, dispatch phase, target and reason on every use. */
export function eligibleCall(req, calls) {
  const header = req.agent?.session?.header
  const record = calls.get(callKey(header?.id, req.callId))
  const exec = record?.exec
  const args = exec?.arguments
  if (!record?.alive || !record.dispatching || record.gate !== 'allow'
    || !exec || exec.agent !== req.agent || exec.name !== req.toolName || exec.callId !== req.callId
    || req.signal?.aborted || exec.signal?.aborted || exec.host !== undefined || exec.environment !== undefined
    || typeof header?.cwd !== 'string' || !isAbsolute(header.cwd)
    || args?.sandbox_permissions !== 'danger-full-access' || typeof args.command !== 'string'
    || typeof args.justification !== 'string' || !args.justification.trim()
    || req.reason !== `escalate sandbox to danger-full-access: ${args.justification}`) return undefined
  return record
}

export function grantFor(cwd, tool, proposal) {
  return { workspace: resolve(cwd), tool, prefix: [proposal.command, ...proposal.args], permission: 'danger-full-access' }
}

export function createEscalationListener(deps) {
  return (req, next) => {
    try {
      const record = eligibleCall(req, deps.calls)
      if (record && deps.enabled()) {
        const { exec } = record
        const proposal = proposeRule(exec.arguments.command)
        if (proposal.ok && deps.verifyGrant(grantFor(exec.agent.session.header.cwd, exec.name, proposal)) === true) {
          return 'allowed-once'
        }
      }
    } catch {
      // Missing or invalid authority leaves the human approval path intact.
    }
    return next()
  }
}
