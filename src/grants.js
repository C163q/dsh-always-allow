/** The only persistent authority for local sandbox escalation. */
import { randomUUID } from 'node:crypto'
import {
  constants, closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync,
  realpathSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { proposeRule } from './prefix.js'

export function ledgerPath() {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  return resolve(home, 'always-allow', 'grants-v2.json')
}

function inside(root, file) {
  const rel = relative(root, file)
  return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel)
}

// Resolve the nearest existing parent before a first save. Dangling links fail closed.
function canonical(path) {
  let parent = resolve(path)
  while (!lstatSync(parent, { throwIfNoEntry: false })) {
    if (parent === dirname(parent)) throw new Error('cannot resolve ledger location')
    parent = dirname(parent)
  }
  return resolve(realpathSync(parent), relative(parent, path))
}

function checkLocation(file, workspace) {
  const actual = canonical(file)
  for (const root of ['/tmp', tmpdir(), workspace].filter(Boolean)) {
    if (inside(resolve(root), file) || inside(canonical(root), actual)) {
      throw new Error('authorization ledger must be outside workspace and temporary locations')
    }
  }
}

function validGrant(grant) {
  if (!grant || typeof grant.workspace !== 'string' || !isAbsolute(grant.workspace)
    || resolve(grant.workspace) !== grant.workspace || typeof grant.tool !== 'string' || !grant.tool.trim()
    || grant.permission !== 'danger-full-access' || !Array.isArray(grant.prefix)
    || !grant.prefix.every(word => typeof word === 'string')) return false
  const proposal = proposeRule(grant.prefix.join(' '))
  return proposal.ok && proposal.command === grant.prefix[0] && proposal.args.length + 1 === grant.prefix.length
    && proposal.args.every((arg, i) => arg === grant.prefix[i + 1])
}

function matches(entry, grant) {
  return entry.workspace === grant.workspace && entry.tool === grant.tool && entry.permission === grant.permission
    && entry.prefix.length === grant.prefix.length && entry.prefix.every((word, i) => word === grant.prefix[i])
}

function readText(file) {
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return undefined
  if (!stat.isFile()) throw new Error('authorization ledger must be a regular file')
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try { return readFileSync(fd, 'utf8') } finally { closeSync(fd) }
}

function decode(text) {
  if (text === undefined) return []
  const data = JSON.parse(text)
  if (data?.version !== 2 || !Array.isArray(data.grants)) throw new Error('invalid authorization ledger')
  const ids = new Set()
  for (const entry of data.grants) {
    if (!validGrant(entry) || typeof entry.id !== 'string' || !entry.id || ids.has(entry.id)
      || Object.keys(entry).some(key => !['id', 'workspace', 'tool', 'prefix', 'permission'].includes(key))) {
      throw new Error('invalid authorization record')
    }
    ids.add(entry.id)
  }
  return data.grants
}

export function createGrantStore(file = ledgerPath()) {
  // Serialize Host and CLI writers across processes. A failed edit never replaces the old ledger.
  function update(workspace, edit, beforeCommit) {
    checkLocation(file, workspace)
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    checkLocation(file, workspace)
    const lock = file + '.lock'
    const lockFd = openSync(lock, 'wx', 0o600)
    try {
      const original = readText(file)
      const grants = decode(original)
      const result = edit(grants)
      const text = JSON.stringify({ version: 2, grants }, null, 2) + '\n'
      const temp = file + '.' + randomUUID() + '.tmp'
      const fd = openSync(temp, 'wx', 0o600)
      try {
        try {
          writeFileSync(fd, text)
          fsyncSync(fd)
        } finally { closeSync(fd) }
        checkLocation(file, workspace)
        if (readText(file) !== original || readText(temp) !== text) throw new Error('authorization ledger changed')
        beforeCommit()
        renameSync(temp, file)
        return result
      } finally {
        if (lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp)
      }
    } finally {
      closeSync(lockFd)
      unlinkSync(lock)
    }
  }

  return {
    list() {
      checkLocation(file)
      return decode(readText(file))
    },
    issue(grant, beforeCommit = () => {}) {
      if (!validGrant(grant)) throw new Error('invalid authorization scope')
      return update(grant.workspace, grants => {
        const existing = grants.find(entry => matches(entry, grant))
        if (existing) return existing.id
        const id = randomUUID()
        grants.push({ id, ...grant })
        return id
      }, beforeCommit)
    },
    verify(grant) {
      try {
        if (!validGrant(grant)) return false
        checkLocation(file, grant.workspace)
        return decode(readText(file)).some(entry => matches(entry, grant))
      } catch {
        return false
      }
    },
    revoke(id) {
      return update(undefined, grants => {
        const index = grants.findIndex(entry => entry.id === id)
        if (index < 0) throw new Error('unknown grant id')
        grants.splice(index, 1)
      }, () => {})
    },
  }
}
