#!/usr/bin/env node
/** Local operator commands. Only the authenticated Web approval flow can issue grants. */
import { createGrantStore } from './grants.js'

const store = createGrantStore()
const [command, id, ...extra] = process.argv.slice(2)
try {
  if (command === 'list' && id === undefined) {
    console.log(JSON.stringify(store.list(), null, 2))
  } else if (command === 'revoke' && id && !extra.length) {
    store.revoke(id)
    console.log('Revoked', id)
  } else {
    throw new Error('Usage: dsh-always-allow list | revoke <id>')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
