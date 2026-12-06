// EDIT: Tambah atau ubah unit test autentikasi dan manajemen pengguna di sini.
// COMMAND: Jalankan npm.cmd test.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AUTH_VERSION,
  authenticateUser,
  clearAuthSession,
  createUserAccount,
  deleteUserAccount,
  hashPassword,
  loadAuthSession,
  loadUsers,
  saveAuthSession,
  toggleUserStatus,
  updateOwnProfile,
  updateUserAccount,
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

test('authenticateUser accepts Super Admin, Admin, and User demo accounts without exposing password', () => {
  const storage = createMemoryStorage()

  const superAdmin = authenticateUser({ username: 'superadmin', password: 'superadmin123' }, storage)
  assert.equal(superAdmin.ok, true)
  assert.equal(superAdmin.session.version, AUTH_VERSION)
  assert.equal(superAdmin.session.user.role, 'Super Admin')
  assert.equal('password' in superAdmin.session.user, false)
  assert.equal('passwordHash' in superAdmin.session.user, false)

  const admin = authenticateUser({ username: '  ADMIN ', password: 'admin123' }, storage)
  assert.equal(admin.ok, true)
  assert.equal(admin.session.user.role, 'Admin')

  const user = authenticateUser({ username: 'user', password: 'user123' }, storage)
  assert.equal(user.ok, true)
  assert.equal(user.session.user.role, 'User')
})

test('authenticateUser rejects wrong credentials and inactive accounts', () => {
  const storage = createMemoryStorage()
  const wrong = authenticateUser({ username: 'admin', password: 'salah' }, storage)
  assert.equal(wrong.ok, false)

  const users = loadUsers(storage).map((item) =>
    item.username === 'admin' ? { ...item, status: 'Nonaktif' } : item,
  )
  storage.setItem(STORAGE_KEYS.users, JSON.stringify(users))

  const inactive = authenticateUser({ username: 'admin', password: 'admin123' }, storage)
  assert.equal(inactive.ok, false)
  assert.match(inactive.error, /nonaktif/i)
})

test('auth session save, load, and clear work with storage', () => {
  const storage = createMemoryStorage()
  const auth = authenticateUser({ username: 'superadmin', password: 'superadmin123' }, storage)

  assert.equal(saveAuthSession(auth.session, storage), true)
  const loaded = loadAuthSession(storage)
  assert.equal(loaded.user.username, 'superadmin')
  assert.equal(loaded.user.role, 'Super Admin')

  assert.equal(clearAuthSession(storage), true)
  assert.equal(storage.has(STORAGE_KEYS.auth), false)
  assert.equal(loadAuthSession(storage), null)
})

test('loadAuthSession returns null on corrupted or unknown user data', () => {
  const corruptedStorage = createMemoryStorage([[STORAGE_KEYS.auth, '{bad-json']])
  assert.equal(loadAuthSession(corruptedStorage), null)

  const invalidUserStorage = createMemoryStorage([
    [
      STORAGE_KEYS.auth,
      JSON.stringify({
        version: AUTH_VERSION,
        user: { username: 'unknown', name: 'Anonim', role: 'User' },
        loggedInAt: '2026-12-06T00:00:00Z',
      }),
    ],
  ])
  assert.equal(loadAuthSession(invalidUserStorage), null)
})

test('Super Admin can create and update users while protecting the last active Super Admin', () => {
  const users = loadUsers(null)
  const superAdmin = users.find((user) => user.role === 'Super Admin')

  const forbiddenCreate = createUserAccount(users, {
    name: 'Baru',
    username: 'baru01',
    email: 'baru@example.com',
    role: 'Admin',
    status: 'Aktif',
    password: 'password123',
  }, 'Admin')
  assert.equal(forbiddenCreate.ok, false)

  const created = createUserAccount(users, {
    name: 'Operator Baru',
    username: 'operator2',
    email: 'op2@tps3r.id',
    role: 'Admin',
    status: 'Aktif',
    password: 'password123',
  }, 'Super Admin')
  assert.equal(created.ok, true)
  assert.equal(created.user.passwordHash, hashPassword('password123'))

  const deactivateLastSa = toggleUserStatus(created.users, superAdmin.id, 'Super Admin')
  assert.equal(deactivateLastSa.ok, false)

  const downgradeLastSa = updateUserAccount(created.users, superAdmin.id, {
    ...superAdmin,
    role: 'Admin',
    password: '',
  }, 'Super Admin')
  assert.equal(downgradeLastSa.ok, false)

  const deleteLastSa = deleteUserAccount(created.users, superAdmin.id, {
    id: 'OTHER-SA',
    role: 'Super Admin',
  })
  assert.equal(deleteLastSa.ok, false)
})

test('updateOwnProfile verifies current password and preserves role', () => {
  const users = loadUsers(null)
  const admin = users.find((user) => user.username === 'admin')

  const wrongCurrent = updateOwnProfile(users, admin.id, {
    name: 'Operator Baru',
    email: 'op@tps3r.id',
    currentPassword: 'wrong',
    newPassword: 'newpassword123',
  })
  assert.equal(wrongCurrent.ok, false)

  const success = updateOwnProfile(users, admin.id, {
    name: 'Operator Ciawi',
    email: 'op@tps3r.id',
    currentPassword: 'admin123',
    newPassword: 'newpassword123',
  })
  assert.equal(success.ok, true)
  assert.equal(success.user.name, 'Operator Ciawi')
  assert.equal(success.user.role, 'Admin')
})
