import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { closeSync, openSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createGrantStore } from '../src/grants.js'

async function fixture(t) {
  await mkdir('.tmp', { recursive: true })
  const root = await mkdtemp(join(process.cwd(), '.tmp/aa-store-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const workspace = join(root, 'workspace')
  const home = join(root, 'host')
  const dir = join(home, 'always-allow')
  await mkdir(dir, { recursive: true })
  await mkdir(workspace)
  const file = join(dir, 'grants-v2.json')
  const store = createGrantStore(file)
  const grant = { workspace, tool: 'bash', prefix: ['git', 'status'], permission: 'danger-full-access' }
  return { root, home, workspace, file, dir, store, grant }
}

test('v1 records remain inert and untouched, even after a new explicit grant', async t => {
  const { store, dir, grant } = await fixture(t)
  const legacy = join(dir, 'grants.json')
  const data = JSON.stringify({ version: 1, grants: { old: JSON.stringify([1, grant.workspace, 'rules.yaml', 'bash', 'git status', grant.permission]) } })
  await writeFile(legacy, data)
  assert.equal(store.verify(grant), false)
  assert.deepEqual(store.list(), [])
  store.issue(grant)
  assert.equal(await readFile(legacy, 'utf8'), data)
})

test('independent grants persist with exact workspace, tool, literal prefix and target', async t => {
  const { store, file, grant } = await fixture(t)
  const id = store.issue(grant)
  assert.equal(store.issue(grant), id)
  const fresh = createGrantStore(file)
  assert.equal(fresh.verify(grant), true)
  assert.equal(fresh.list().length, 1)
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600)
  for (const override of [{ workspace: '/' }, { tool: 'pwsh' }, { prefix: ['git'] },
    { prefix: ['git', 'statusx'] }, { prefix: ['bin/git', 'status'] }, { permission: 'workspace-write' }]) {
    assert.equal(fresh.verify({ ...grant, ...override }), false)
  }
})

test('CLI lists and revokes exactly one grant without a Host restart', async t => {
  const { store, home, grant } = await fixture(t)
  const id = store.issue(grant)
  const other = { ...grant, prefix: ['bin/probe'] }
  store.issue(other)
  const output = join(home, 'cli.log')
  const run = (...args) => {
    const fd = openSync(output, 'w')
    try {
      const result = spawnSync(process.execPath, ['src/manage.js', ...args], {
        env: { ...process.env, DSH_HOME: home }, stdio: ['ignore', fd, fd], timeout: 15000,
      })
      if (result.error) throw result.error
      const text = readFileSync(output, 'utf8')
      if (result.status !== 0) throw new Error(text)
      return text
    } finally { closeSync(fd) }
  }
  assert.equal(JSON.parse(run('list')).length, 2)
  assert.throws(() => run('revoke', 'unknown'), /unknown grant id/)
  run('revoke', id)
  assert.equal(store.verify(grant), false)
  assert.equal(store.verify(other), true)
  assert.equal(JSON.parse(run('list')).length, 1)
})

test('invalid or obsolete ledgers fail closed and are never overwritten', async t => {
  const { store, file, grant } = await fixture(t)
  for (const text of ['{', '{"version":1,"grants":{}}', '{"version":2,"grants":[null]}',
    JSON.stringify({ version: 2, grants: [{ ...grant, id: 'x', prefix: ['git'] }] })]) {
    await writeFile(file, text)
    assert.equal(store.verify(grant), false)
    assert.throws(() => store.issue(grant))
    assert.equal(await readFile(file, 'utf8'), text)
  }
})

test('grant writes refuse workspace, temporary and symlinked writable locations', async t => {
  const { root, workspace, file, grant } = await fixture(t)
  const alias = join(root, 'alias')
  await symlink(workspace, alias, 'junction')
  for (const path of [join(workspace, 'ledger'), join(alias, 'ledger'), join(tmpdir(), 'aa-test-unsafe')]) {
    const unsafe = createGrantStore(path)
    assert.throws(() => unsafe.issue(grant), /workspace|temporary/)
    assert.equal(unsafe.verify(grant), false)
  }
  await symlink(join(workspace, 'missing'), file)
  assert.throws(() => createGrantStore(file).issue(grant))
})

test('failed final check and a competing writer cannot restore a revoked grant', async t => {
  const { store, grant, file } = await fixture(t)
  assert.throws(() => store.issue(grant, () => { throw new Error('expired') }), /expired/)
  assert.deepEqual(store.list(), [])
  await writeFile(file + '.lock', '')
  assert.throws(() => store.issue(grant))
  assert.deepEqual(store.list(), [])
})

test('a path grant never merges aliases or executables with the same basename', async t => {
  const { store, grant } = await fixture(t)
  const path = { ...grant, prefix: ['bin/fff-timer-query'] }
  store.issue(path)
  assert.equal(store.verify(path), true)
  for (const name of ['fff-timer-query', './bin/fff-timer-query', 'other/fff-timer-query', '/bin/fff-timer-query']) {
    assert.equal(store.verify({ ...path, prefix: [name] }), false)
  }
})

test('a ledger replaced by a symlink cannot authorize or overwrite another file', async t => {
  const { store, grant, file, dir } = await fixture(t)
  const target = join(dir, 'other.json')
  const other = createGrantStore(target)
  other.issue(grant)
  const original = await readFile(target, 'utf8')
  await symlink(target, file)
  assert.equal(store.verify(grant), false)
  assert.throws(() => store.issue(grant))
  assert.equal(await readFile(target, 'utf8'), original)
})
