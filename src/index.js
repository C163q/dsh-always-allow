/** Live shell-call tracking, sandbox approvals and authenticated Host grants. */
import { randomUUID } from 'node:crypto'
import { resolveConfig } from './config.js'
import { commandOf } from './prefix.js'
import { dispatch } from './endpoints.js'
import { callKey, createEscalationListener, eligibleCall } from './escalation.js'
import { createGrantStore } from './grants.js'

export const name = 'dsh-always-allow'
export const CHANNEL = '/always-allow'
export const inject = ['webServer']

/** Reject agentless calls rather than assigning them to the host process workspace. */
export function cwdOf(agent) {
  const cwd = agent?.session?.header?.cwd
  return typeof cwd === 'string' && cwd !== '' ? cwd : undefined
}

async function readJson(req, maxBytes) {
  const chunks = []; let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) throw new Error('request body too large')
    chunks.push(chunk)
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (body === null || Array.isArray(body) || typeof body !== 'object') throw new Error('expected a JSON object')
  return body
}

/** Install global listeners on the plugin context so scoped tool and approval dispatch reaches them. */
export function apply(ctx, config) {
  const resolved = resolveConfig(config)
  const calls = new Map()
  const records = new WeakMap()
  const liveByKey = new Map()
  const pending = new Map()
  const grants = createGrantStore()
  const enabled = () => resolveConfig(config).autoApproveEscalation
  const keyOf = exec => callKey(exec.agent?.session?.header?.id, exec.callId)
  const exclude = (key, record) => {
    if (calls.get(key) === record) calls.delete(key)
    const entry = pending.get(key)
    if (entry?.record === record) { entry.active = false; pending.delete(key) }
  }
  const remove = (key, record) => {
    if (record === undefined || !record.alive) return
    record.alive = false
    exclude(key,record)
    records.delete(record.exec)
    record.exec.signal?.removeEventListener('abort', record.onAbort)
    const group = liveByKey.get(key)
    group?.delete(record)
    if (group?.size === 0) liveByKey.delete(key)
  }
  ctx.on('tools/pre-execute', async (exec, next) => {
    const key = keyOf(exec)
    if (typeof exec.agent?.session?.header?.id !== 'string' || cwdOf(exec.agent) === undefined
      || typeof exec.callId !== 'string' || commandOf(exec.name,exec.arguments,resolved.toolNames) === undefined) return next()
    const group = liveByKey.get(key) ?? new Set()
    const record = {
      exec, gate: undefined, dispatching: false, alive: true,
      onAbort: () => remove(key, record),
    }
    if (group.size > 0) {
      // The approval API carries no execution token. Do not guess which duplicate asked.
      for (const previous of group) exclude(key,previous)
    } else {
      calls.set(key,record)
    }
    group.add(record)
    liveByKey.set(key,group)
    records.set(exec,record)
    exec.signal?.addEventListener('abort',record.onAbort,{once:true})
    if (exec.signal?.aborted) remove(key,record)
    while (calls.size > resolved.maxTracked) { const oldest = calls.keys().next().value; exclude(oldest,calls.get(oldest)) }
    try {
      const decision = await next()
      record.gate = decision.kind
      // A manually approved ask may still dispatch. Keep its id occupied until completion.
      if (decision.kind === 'ask') exclude(key, record)
      else if (decision.kind !== 'allow') remove(key, record)
      return decision
    } catch (error) { remove(key,record); throw error }
  }, {prepend:true})
  ctx.on('tools/execute', async (exec,next) => {
    const key = keyOf(exec)
    const record = records.get(exec)
    if (record === undefined) return next()
    record.dispatching = true
    try { return await next() } finally { remove(key,record) }
  }, {prepend:true})
  ctx.on('tools/post-execute', (exec,_result,next) => {
    const key = keyOf(exec); const record = records.get(exec)
    remove(key,record)
    return next()
  })
  const autoApprove = createEscalationListener({ enabled, calls, verifyGrant: grants.verify })
  ctx.on('approval/request', (req, next) => {
    const key = callKey(req.agent?.session?.header?.id, req.callId)
    // An outer listener may have changed the delegated decision after next() returned.
    // A question before tool dispatch disqualifies this call even if approved once.
    const tracked = calls.get(key)
    if (tracked && !tracked.dispatching && req.agent === tracked.exec.agent) {
      exclude(key, tracked)
      return next()
    }
    if (pending.has(key)) return next()
    const record = eligibleCall(req, calls)
    if (!record || !enabled()) return next()
    return autoApprove(req, async () => {
      const { exec } = record
      const command = exec.arguments.command
      const cwd = cwdOf(exec.agent)
      const entry = {
        token: randomUUID(), active: true, record, command, cwd, tool: exec.name, signal: req.signal,
        isCurrent: () => enabled() && eligibleCall(req, calls) === record
          && exec.arguments.command === command && cwdOf(exec.agent) === cwd && exec.name === entry.tool,
      }
      pending.set(key, entry)
      try { return await next() } finally {
        entry.active = false
        if (pending.get(key) === entry) pending.delete(key)
      }
    })
  }, { prepend: true })
  ctx.effect(() => () => {
    for (const [key,group] of liveByKey) for (const record of group) remove(key,record)
    pending.clear()
  }, 'always-allow: cleanup')
  ctx.effect(() => ctx.get('webServer').register({
    kind:'prefix',path:CHANNEL,auth:'required',
    handler:async (req,res,peer) => {
      const send = (status,value) => {
        res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'})
        res.end(JSON.stringify(value))
      }
      try {
        const connection = ctx.get('connection')
        let rejection
        let requestSignal
        if (typeof connection?.admit === 'function') {
          // WebServer already admitted this request through Connection.
          requestSignal = peer?.signal
          if (peer?.principal?.kind !== 'owner' || requestSignal?.aborted !== false) rejection = 403
        } else if (typeof connection?.requestRejection === 'function') {
          rejection = connection.requestRejection(req)
        } else {
          send(503,{ok:false,code:'unavailable',message:'authentication service unavailable'})
          return
        }
        if (rejection !== undefined) { send(rejection,{ok:false,code:'unauthorized',message:'not authorized'}); return }
        if (req.method !== 'POST') { send(405,{ok:false,code:'method',message:'POST only'}); return }
        const endpoint = new URL(req.url ?? '/', 'http://localhost').pathname.slice(CHANNEL.length+1)
        const body = await readJson(req,resolved.maxBodyBytes)
        if (requestSignal?.aborted) { send(403,{ok:false,code:'unauthorized',message:'not authorized'}); return }
        send(200, await dispatch({ pending, issue: grants.issue, requestSignal }, endpoint, body))
      } catch (error) {
        send(400,{ok:false,code:'invalid',message:error instanceof Error ? error.message : String(error)})
      }
    },
  }), 'always-allow: route')
}
