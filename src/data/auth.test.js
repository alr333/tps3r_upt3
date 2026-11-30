// EDIT: Tambah atau ubah unit test autentikasi login di sini.
// COMMAND: Jalankan npm.cmd test.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AUTH_VERSION,
  authenticateUser,
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
  validateLoginInput,
} from './auth.js'
import { STORAGE_KEYS } from './dataModel.js'

function createMemoryStorage(initialEntries = []) {
  const values = new Map(initialEntries)
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    has: (key) => values.has(key),
  }
}

test('login validation rejects blank username or password', () => {
  const result = validateLoginInput({ username: '   ', password: '' })

  assert.equal(result.valid, false)
  assert.ok(result.errors.username)
  assert.ok(result.errors.password)
})

test('authenticateUser accepts valid demo credentials and omits password from session', () => {
  const result = authenticateUser({ username: '  ADMIN ', password: 'admin123' })

  assert.equal(result.ok, true)
  assert.equal(result.session.version, AUTH_VERSION)
  assert.equal(result.session.user.username, 'admin')
  assert.equal(result.session.user.role, 'Admin/Operator')
  assert.equal('password' in result.session.user, false)
  assert.ok(result.session.loggedInAt)
})

test('authenticateUser rejects wrong credentials', () => {
  const result = authenticateUser({ username: 'admin', password: 'salah' })

  assert.equal(result.ok, false)
  assert.ok(result.error)
})

test('auth session save, load, and clear work with storage', () => {
  const storage = createMemoryStorage()
  const auth = authenticateUser({ username: 'pimpinan', password: 'pimpinan123' })

  assert.equal(saveAuthSession(auth.session, storage), true)
  const loaded = loadAuthSession(storage)
  assert.deepEqual(loaded, auth.session)

  assert.equal(clearAuthSession(storage), true)
  assert.equal(storage.has(STORAGE_KEYS.auth), false)
  assert.equal(loadAuthSession(storage), null)
})

test('loadAuthSession returns null on corrupted or outdated storage data', () => {
  const corruptedStorage = createMemoryStorage([[STORAGE_KEYS.auth, '{bad-json']])
  assert.equal(loadAuthSession(corruptedStorage), null)

  const invalidUserStorage = createMemoryStorage([
    [
      STORAGE_KEYS.auth,
      JSON.stringify({
        version: AUTH_VERSION,
        user: { username: 'unknown', name: 'Anonim', role: 'Guest' },
        loggedInAt: '2026-11-30T00:00:00Z',
      }),
    ],
  ])
  assert.equal(loadAuthSession(invalidUserStorage), null)
})
