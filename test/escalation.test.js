import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEscalationListener, callKey } from '../src/escalation.js'

function fixture() {
  const agent = { session: { header: { id: 's1', cwd: process.cwd() } } }
  const exec = { agent, name: 'bash', callId: 'c1', arguments: {
    command: 'git status --short', sandbox_permissions: 'danger-full-access', justification: 'test',
  }, signal: new AbortController().signal }
  const record = { exec, gate: 'allow', dispatching: true, alive: true }
  const calls = new Map([[callKey('s1', 'c1'), record]])
  const req = { agent, toolName: 'bash', callId: 'c1', reason: 'escalate sandbox to danger-full-access: test', signal: exec.signal }
  const deps = {
    enabled: () => true, calls,
    verifyGrant: grant => grant.workspace === process.cwd() && grant.tool === 'bash'
      && grant.permission === 'danger-full-access' && JSON.stringify(grant.prefix) === '["git","status"]',
  }
  const ask = (overrides = {}) => createEscalationListener({ ...deps, ...overrides })(req, async () => 'human')
  return { exec, req, record, calls, ask }
}

test('only the exact re-derived literal prefix allows later arguments', async () => {
  const f = fixture()
  for (const command of ['git status', 'git status -sb', 'git status --short']) {
    f.exec.arguments.command = command
    assert.equal(await f.ask(), 'allowed-once')
  }
  for (const command of ['git statusx', 'git push status', 'git status; id', 'git status\nid', 'git status\n',
    'git status | id', 'git status $(id)', 'git status *', 'git', '/bin/git status', 'GIT status', 'git --version']) {
    f.exec.arguments.command = command
    assert.equal(await f.ask(), 'human', command)
  }
})

test('only the live, local, dispatching tool may use a grant', async () => {
  for (const override of [{ agent: { session: { header: { id: 's1' } } } }, { toolName: 'pwsh' },
    { callId: 'other' }, { reason: 'ordinary ask' }, { reason: 'escalate sandbox to danger-full-access: forged' },
    { signal: AbortSignal.abort() }]) {
    const f = fixture()
    Object.assign(f.req, override)
    assert.equal(await f.ask(), 'human')
  }
  for (const override of [{ host: { id: 'remote' } }, { environment: { id: 'remote' } }, { signal: AbortSignal.abort() }]) {
    const f = fixture()
    Object.assign(f.exec, override)
    assert.equal(await f.ask(), 'human')
  }
  for (const override of [{ gate: 'ask' }, { gate: 'deny' }, { gate: undefined }, { dispatching: false }, { alive: false }]) {
    const f = fixture()
    Object.assign(f.record, override)
    assert.equal(await f.ask(), 'human')
  }
  const f = fixture()
  f.exec.arguments.sandbox_permissions = 'workspace-write'
  assert.equal(await f.ask(), 'human')
  f.calls.clear()
  assert.equal(await f.ask(), 'human')
})

test('disabled opt-in, missing or unreadable host grants leave approval to the user', async () => {
  const f = fixture()
  for (const deps of [{ enabled: () => false }, { verifyGrant: () => false }, { verifyGrant: () => { throw Error('offline') } }]) {
    assert.equal(await f.ask(deps), 'human')
  }
})
