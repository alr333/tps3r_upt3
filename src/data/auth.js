// EDIT: Kelola akun simulasi, hashing kata sandi lokal, manajemen pengguna, dan sesi login.
// COMMAND: Jalankan npm.cmd test untuk menguji modul autentikasi dan user.
import { STORAGE_KEYS } from './dataModel.js'

export const AUTH_VERSION = 'v2'
export const ROLES = Object.freeze(['Super Admin', 'Admin', 'User'])
export const USER_STATUSES = Object.freeze(['Aktif', 'Nonaktif'])

export function hashPassword(password) {
  const input = String(password ?? '')
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= ch + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `h1:${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

export const DEMO_ACCOUNTS = Object.freeze([
  Object.freeze({
    id: 'USR-001',
    username: 'superadmin',
    password: 'superadmin123',
    name: 'Super Admin UPT III',
    email: 'superadmin@tps3r.bogorkab.go.id',
    role: 'Super Admin',
    status: 'Aktif',
  }),
  Object.freeze({
    id: 'USR-002',
    username: 'admin',
    password: 'admin123',
    name: 'Operator UPT III',
    email: 'admin@tps3r.bogorkab.go.id',
    role: 'Admin',
    status: 'Aktif',
  }),
  Object.freeze({
    id: 'USR-003',
    username: 'user',
    password: 'user123',
    name: 'Kepala UPT III',
    email: 'pimpinan@tps3r.bogorkab.go.id',
    role: 'User',
    status: 'Aktif',
  }),
])

function createInitialUsers() {
  const now = '2026-12-01T08:00:00.000Z'
  return DEMO_ACCOUNTS.map((account) => ({
    id: account.id,
    username: account.username,
    name: account.name,
    email: account.email,
    role: account.role,
    status: account.status,
    passwordHash: hashPassword(account.password),
    lastLoginAt: null,
    createdAt: now,
  }))
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email || '',
    role: user.role,
    status: user.status,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt ?? null,
  }
}

function isValidStoredUser(user) {
  return Boolean(
    user &&
    typeof user.id === 'string' &&
    typeof user.username === 'string' &&
    user.username.trim() &&
    typeof user.name === 'string' &&
    user.name.trim() &&
    ROLES.includes(user.role) &&
    USER_STATUSES.includes(user.status) &&
    typeof user.passwordHash === 'string' &&
    user.passwordHash.startsWith('h1:'),
  )
}

export function loadUsers(storage = globalThis.localStorage) {
  const fallback = createInitialUsers()
  if (!storage) return fallback

  try {
    const raw = storage.getItem(STORAGE_KEYS.users)
    if (!raw) return fallback

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every(isValidStoredUser)) {
      return fallback
    }

    const hasActiveSuperAdmin = parsed.some(
      (user) => user.role === 'Super Admin' && user.status === 'Aktif',
    )
    return hasActiveSuperAdmin ? parsed : fallback
  } catch {
    return fallback
  }
}

export function saveUsers(users, storage = globalThis.localStorage) {
  if (!storage || !Array.isArray(users) || !users.every(isValidStoredUser)) return false

  try {
    storage.setItem(STORAGE_KEYS.users, JSON.stringify(users))
    return true
  } catch {
    return false
  }
}

export function validateLoginInput(credentials = {}) {
  const username = String(credentials.username ?? '').trim()
  const password = String(credentials.password ?? '')
  const errors = {}

  if (!username) {
    errors.username = 'Username wajib diisi.'
  }

  if (!password.trim()) {
    errors.password = 'Kata sandi wajib diisi.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function authenticateUser(credentials = {}, storage = globalThis.localStorage) {
  const validation = validateLoginInput(credentials)
  if (!validation.valid) {
    return {
      ok: false,
      error: 'Mohon lengkapi username dan kata sandi.',
      fieldErrors: validation.errors,
    }
  }

  const normalizedUsername = String(credentials.username).trim().toLowerCase()
  const passwordHash = hashPassword(String(credentials.password))
  const users = loadUsers(storage)

  const matched = users.find(
    (user) => user.username.toLowerCase() === normalizedUsername && user.passwordHash === passwordHash,
  )

  if (!matched) {
    return {
      ok: false,
      error: 'Username atau kata sandi tidak sesuai.',
      fieldErrors: {},
    }
  }

  if (matched.status !== 'Aktif') {
    return {
      ok: false,
      error: 'Akun Anda berstatus nonaktif. Hubungi Super Admin.',
      fieldErrors: {},
    }
  }

  const now = new Date().toISOString()
  const updatedUsers = users.map((user) =>
    user.id === matched.id ? { ...user, lastLoginAt: now } : user,
  )
  saveUsers(updatedUsers, storage)

  return {
    ok: true,
    users: updatedUsers,
    session: {
      version: AUTH_VERSION,
      user: sanitizeUser({ ...matched, lastLoginAt: now }),
      loggedInAt: now,
    },
  }
}

function isValidSession(session, users) {
  if (!session || session.version !== AUTH_VERSION || !session.user) {
    return false
  }

  const { username, role } = session.user
  if (typeof username !== 'string' || !ROLES.includes(role) || !session.loggedInAt) {
    return false
  }

  const activeUser = users.find(
    (user) => user.username.toLowerCase() === username.toLowerCase() && user.status === 'Aktif',
  )
  return Boolean(activeUser)
}

export function loadAuthSession(storage = globalThis.localStorage) {
  if (!storage) return null

  try {
    const raw = storage.getItem(STORAGE_KEYS.auth)
    if (!raw) return null

    const parsed = JSON.parse(raw)
    const users = loadUsers(storage)
    if (!isValidSession(parsed, users)) {
      return null
    }

    const currentUser = users.find(
      (user) => user.username.toLowerCase() === parsed.user.username.toLowerCase(),
    )

    return {
      version: AUTH_VERSION,
      user: sanitizeUser(currentUser),
      loggedInAt: parsed.loggedInAt,
    }
  } catch {
    return null
  }
}

export function saveAuthSession(session, storage = globalThis.localStorage) {
  const users = loadUsers(storage)
  if (!storage || !isValidSession(session, users)) return false

  try {
    storage.setItem(STORAGE_KEYS.auth, JSON.stringify({
      version: AUTH_VERSION,
      user: sanitizeUser(session.user),
      loggedInAt: session.loggedInAt,
    }))
    return true
  } catch {
    return false
  }
}

export function clearAuthSession(storage = globalThis.localStorage) {
  if (!storage) return false

  try {
    storage.removeItem(STORAGE_KEYS.auth)
    return true
  } catch {
    return false
  }
}

function validateUserDraft(draft, existingUsers, editingId = null) {
  const errors = {}
  const name = String(draft.name ?? '').trim()
  const username = String(draft.username ?? '').trim()
  const email = String(draft.email ?? '').trim()
  const role = draft.role
  const status = draft.status ?? 'Aktif'
  const password = String(draft.password ?? '')

  if (!name) errors.name = 'Nama lengkap wajib diisi.'
  if (!username) {
    errors.username = 'Username wajib diisi.'
  } else if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
    errors.username = 'Username 3–32 karakter (huruf, angka, titik, garis bawah, tanda hubung).'
  } else if (existingUsers.some(
    (user) => user.id !== editingId && user.username.toLowerCase() === username.toLowerCase(),
  )) {
    errors.username = 'Username sudah digunakan.'
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Format email tidak valid.'
  }

  if (!ROLES.includes(role)) {
    errors.role = 'Role tidak valid.'
  }

  if (!USER_STATUSES.includes(status)) {
    errors.status = 'Status akun tidak valid.'
  }

  if (!editingId && password.trim().length < 6) {
    errors.password = 'Kata sandi minimal 6 karakter.'
  }
  if (editingId && password && password.trim().length < 6) {
    errors.password = 'Kata sandi baru minimal 6 karakter.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: { name, username, email, role, status, password },
  }
}

function countActiveSuperAdmins(users) {
  return users.filter((user) => user.role === 'Super Admin' && user.status === 'Aktif').length
}

export function createUserAccount(users, draft, actorRole) {
  if (actorRole !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat menambah akun.' }
  }

  const validation = validateUserDraft(draft, users)
  if (!validation.valid) {
    return { ok: false, error: 'Periksa data pengguna.', fieldErrors: validation.errors }
  }

  const nextNum = users.reduce((max, user) => {
    const match = /^USR-(\d+)$/.exec(user.id)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0) + 1

  const newUser = {
    id: `USR-${String(nextNum).padStart(3, '0')}`,
    username: validation.cleaned.username,
    name: validation.cleaned.name,
    email: validation.cleaned.email,
    role: validation.cleaned.role,
    status: validation.cleaned.status,
    passwordHash: hashPassword(validation.cleaned.password),
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
  }

  return { ok: true, user: newUser, users: [...users, newUser] }
}

export function updateUserAccount(users, userId, draft, actorRole) {
  if (actorRole !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat mengubah akun.' }
  }

  const target = users.find((user) => user.id === userId)
  if (!target) {
    return { ok: false, error: 'Pengguna tidak ditemukan.' }
  }

  const validation = validateUserDraft(draft, users, userId)
  if (!validation.valid) {
    return { ok: false, error: 'Periksa data pengguna.', fieldErrors: validation.errors }
  }

  const wasActiveSuperAdmin = target.role === 'Super Admin' && target.status === 'Aktif'
  const staysActiveSuperAdmin =
    validation.cleaned.role === 'Super Admin' && validation.cleaned.status === 'Aktif'

  if (wasActiveSuperAdmin && !staysActiveSuperAdmin && countActiveSuperAdmins(users) <= 1) {
    return {
      ok: false,
      error: 'Minimal harus ada satu Super Admin aktif di dalam sistem.',
    }
  }

  const updated = {
    ...target,
    name: validation.cleaned.name,
    username: validation.cleaned.username,
    email: validation.cleaned.email,
    role: validation.cleaned.role,
    status: validation.cleaned.status,
    passwordHash: validation.cleaned.password
      ? hashPassword(validation.cleaned.password)
      : target.passwordHash,
  }

  return {
    ok: true,
    user: updated,
    users: users.map((user) => (user.id === userId ? updated : user)),
  }
}

export function toggleUserStatus(users, userId, actorRole) {
  if (actorRole !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat mengubah status akun.' }
  }

  const target = users.find((user) => user.id === userId)
  if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' }

  const nextStatus = target.status === 'Aktif' ? 'Nonaktif' : 'Aktif'
  if (target.role === 'Super Admin' && nextStatus === 'Nonaktif' && countActiveSuperAdmins(users) <= 1) {
    return { ok: false, error: 'Super Admin aktif terakhir tidak dapat dinonaktifkan.' }
  }

  const updatedUsers = users.map((user) =>
    user.id === userId ? { ...user, status: nextStatus } : user,
  )
  return { ok: true, nextStatus, users: updatedUsers }
}

export function deleteUserAccount(users, userId, actorUser) {
  if (actorUser?.role !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat menghapus akun.' }
  }

  const target = users.find((user) => user.id === userId)
  if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' }

  if (target.id === actorUser.id) {
    return { ok: false, error: 'Akun yang sedang login tidak dapat dihapus.' }
  }

  if (target.role === 'Super Admin' && target.status === 'Aktif' && countActiveSuperAdmins(users) <= 1) {
    return { ok: false, error: 'Super Admin aktif terakhir tidak dapat dihapus.' }
  }

  return {
    ok: true,
    deleted: target,
    users: users.filter((user) => user.id !== userId),
  }
}

export function updateOwnProfile(users, userId, { name, email, currentPassword, newPassword }) {
  const target = users.find((user) => user.id === userId)
  if (!target) return { ok: false, error: 'Akun tidak ditemukan.' }

  const cleanName = String(name ?? '').trim()
  const cleanEmail = String(email ?? '').trim()
  const errors = {}

  if (!cleanName) errors.name = 'Nama lengkap wajib diisi.'
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    errors.email = 'Format email tidak valid.'
  }

  let nextHash = target.passwordHash
  if (newPassword) {
    if (!currentPassword || hashPassword(currentPassword) !== target.passwordHash) {
      errors.currentPassword = 'Kata sandi saat ini tidak sesuai.'
    }
    if (String(newPassword).trim().length < 6) {
      errors.newPassword = 'Kata sandi baru minimal 6 karakter.'
    } else {
      nextHash = hashPassword(newPassword)
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, error: 'Periksa perubahan profil Anda.', fieldErrors: errors }
  }

  const updated = {
    ...target,
    name: cleanName,
    email: cleanEmail,
    passwordHash: nextHash,
  }

  return {
    ok: true,
    user: sanitizeUser(updated),
    users: users.map((user) => (user.id === userId ? updated : user)),
  }
}
