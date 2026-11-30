// EDIT: Kelola akun simulasi dan validasi sesi login di sini.
// COMMAND: Jalankan npm.cmd test untuk menguji modul autentikasi.
import { STORAGE_KEYS } from './dataModel.js'

export const AUTH_VERSION = 'v1'

export const DEMO_ACCOUNTS = Object.freeze([
  Object.freeze({
    username: 'admin',
    password: 'admin123',
    name: 'Operator UPT III',
    role: 'Admin/Operator',
  }),
  Object.freeze({
    username: 'pimpinan',
    password: 'pimpinan123',
    name: 'Kepala UPT III',
    role: 'Pimpinan',
  }),
])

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

export function authenticateUser(credentials = {}) {
  const validation = validateLoginInput(credentials)
  if (!validation.valid) {
    return {
      ok: false,
      error: 'Mohon lengkapi username dan kata sandi.',
      fieldErrors: validation.errors,
    }
  }

  const normalizedUsername = String(credentials.username).trim().toLowerCase()
  const password = String(credentials.password)

  const matched = DEMO_ACCOUNTS.find(
    (account) => account.username.toLowerCase() === normalizedUsername && account.password === password,
  )

  if (!matched) {
    return {
      ok: false,
      error: 'Username atau kata sandi tidak sesuai.',
      fieldErrors: {},
    }
  }

  return {
    ok: true,
    session: {
      version: AUTH_VERSION,
      user: {
        username: matched.username,
        name: matched.name,
        role: matched.role,
      },
      loggedInAt: new Date().toISOString(),
    },
  }
}

function isValidSession(session) {
  if (!session || session.version !== AUTH_VERSION || !session.user) {
    return false
  }

  const { username, name, role } = session.user
  if (typeof username !== 'string' || typeof name !== 'string' || typeof role !== 'string') {
    return false
  }

  const knownUser = DEMO_ACCOUNTS.some((account) => account.username === username)
  return knownUser && Boolean(session.loggedInAt)
}

export function loadAuthSession(storage = globalThis.localStorage) {
  if (!storage) return null

  try {
    const raw = storage.getItem(STORAGE_KEYS.auth)
    if (!raw) return null

    const parsed = JSON.parse(raw)
    if (!isValidSession(parsed)) {
      return null
    }

    return {
      version: AUTH_VERSION,
      user: {
        username: parsed.user.username,
        name: parsed.user.name,
        role: parsed.user.role,
      },
      loggedInAt: parsed.loggedInAt,
    }
  } catch {
    return null
  }
}

export function saveAuthSession(session, storage = globalThis.localStorage) {
  if (!storage || !isValidSession(session)) return false

  try {
    storage.setItem(STORAGE_KEYS.auth, JSON.stringify(session))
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
