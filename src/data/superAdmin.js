// EDIT: Matriks role/hak akses, audit log, pengaturan sistem, dan master kriteria.
// COMMAND: Jalankan npm.cmd test untuk menguji kontrol akses dan audit log.
import { CRITERIA_CODES, STORAGE_KEYS } from './dataModel.js'
import { criteria as defaultCriteria } from './seedAlternatives.js'
import { ROLES } from './auth.js'

export const PERMISSION_DEFINITIONS = Object.freeze([
  { key: 'view_dashboard', label: 'Dashboard', group: 'Operasional' },
  { key: 'view_alternatives', label: 'Melihat Alternatif Lokasi', group: 'Operasional' },
  { key: 'edit_alternatives', label: 'Menambah & Mengubah Alternatif', group: 'Operasional' },
  { key: 'delete_alternatives', label: 'Menghapus Alternatif', group: 'Operasional' },
  { key: 'edit_criteria_scores', label: 'Mengisi Penilaian Kriteria', group: 'Operasional' },
  { key: 'manage_criteria', label: 'Mengelola Kriteria & Atribut', group: 'SPK & Master' },
  { key: 'manage_weights', label: 'Mengatur Bobot Kriteria', group: 'SPK & Master' },
  { key: 'run_topsis', label: 'Menjalankan Analisis TOPSIS', group: 'Operasional' },
  { key: 'view_results', label: 'Melihat Hasil & Ekspor Laporan', group: 'Operasional' },
  { key: 'manage_users', label: 'Manajemen Pengguna', group: 'Super Admin' },
  { key: 'manage_roles', label: 'Manajemen Role & Hak Akses', group: 'Super Admin' },
  { key: 'view_audit_logs', label: 'Melihat Audit Log', group: 'Super Admin' },
  { key: 'manage_system', label: 'Pengaturan Sistem', group: 'Super Admin' },
])

export const DEFAULT_ROLE_PERMISSIONS = Object.freeze({
  'Super Admin': Object.fromEntries(PERMISSION_DEFINITIONS.map((perm) => [perm.key, true])),
  Admin: {
    view_dashboard: true,
    view_alternatives: true,
    edit_alternatives: true,
    delete_alternatives: false,
    edit_criteria_scores: true,
    manage_criteria: false,
    manage_weights: false,
    run_topsis: true,
    view_results: true,
    manage_users: false,
    manage_roles: false,
    view_audit_logs: false,
    manage_system: false,
  },
  User: {
    view_dashboard: true,
    view_alternatives: true,
    edit_alternatives: false,
    delete_alternatives: false,
    edit_criteria_scores: false,
    manage_criteria: false,
    manage_weights: false,
    run_topsis: false,
    view_results: true,
    manage_users: false,
    manage_roles: false,
    view_audit_logs: false,
    manage_system: false,
  },
})

export function cloneDefaultRolePermissions() {
  return structuredClone(DEFAULT_ROLE_PERMISSIONS)
}

export function hasPermission(rolePermissions, role, permissionKey) {
  if (!role || !permissionKey) return false
  if (role === 'Super Admin') return true
  return Boolean(rolePermissions?.[role]?.[permissionKey])
}

export function loadRolePermissions(storage = globalThis.localStorage) {
  const fallback = cloneDefaultRolePermissions()
  if (!storage) return fallback

  try {
    const raw = storage.getItem(STORAGE_KEYS.roles)
    if (!raw) return fallback

    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback

    return Object.fromEntries(
      ROLES.map((role) => [
        role,
        Object.fromEntries(
          PERMISSION_DEFINITIONS.map((perm) => [
            perm.key,
            role === 'Super Admin'
              ? true
              : typeof parsed?.[role]?.[perm.key] === 'boolean'
                ? parsed[role][perm.key]
                : DEFAULT_ROLE_PERMISSIONS[role][perm.key],
          ]),
        ),
      ]),
    )
  } catch {
    return fallback
  }
}

export function updateRolePermission(rolePermissions, targetRole, permissionKey, allowed, actorRole) {
  if (actorRole !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat mengubah hak akses role.' }
  }
  if (targetRole === 'Super Admin') {
    return { ok: false, error: 'Hak akses Super Admin bersifat penuh dan tidak dapat dikurangi.' }
  }
  if (!ROLES.includes(targetRole) || !PERMISSION_DEFINITIONS.some((item) => item.key === permissionKey)) {
    return { ok: false, error: 'Role atau izin akses tidak dikenali.' }
  }

  return {
    ok: true,
    permissions: {
      ...rolePermissions,
      [targetRole]: {
        ...rolePermissions[targetRole],
        [permissionKey]: Boolean(allowed),
      },
    },
  }
}

export function saveRolePermissions(rolePermissions, storage = globalThis.localStorage) {
  if (!storage) return false
  try {
    storage.setItem(STORAGE_KEYS.roles, JSON.stringify(rolePermissions))
    return true
  } catch {
    return false
  }
}

const MAX_AUDIT_LOGS = 200

export function createAuditEntry({ actor, action, module, details }) {
  const timestamp = new Date().toISOString()
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase()
  return {
    id: `LOG-${Date.now()}-${randomSuffix}`,
    user: actor?.name || actor?.username || 'Sistem',
    username: actor?.username || 'system',
    role: actor?.role || 'Sistem',
    action: String(action || 'Aktivitas'),
    module: String(module || 'Sistem'),
    details: String(details || ''),
    timestamp,
  }
}

export function loadAuditLogs(storage = globalThis.localStorage) {
  if (!storage) return []
  try {
    const raw = storage.getItem(STORAGE_KEYS.auditLogs)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function appendAuditLog(logs, entry, storage = globalThis.localStorage) {
  const nextLogs = [entry, ...(Array.isArray(logs) ? logs : [])].slice(0, MAX_AUDIT_LOGS)
  if (storage) {
    try {
      storage.setItem(STORAGE_KEYS.auditLogs, JSON.stringify(nextLogs))
    } catch {
      return nextLogs
    }
  }
  return nextLogs
}

export const DEFAULT_SYSTEM_SETTINGS = Object.freeze({
  appName: 'TPS3R Site Intelligence',
  agencyName: 'UPT III Pengelolaan Sampah Wilayah III Ciawi — DLH Kabupaten Bogor',
  version: '1.0.0',
  sessionNote: 'Prototipe simulasi berbasis LocalStorage (tanpa backend)',
  announcement: '',
})

export function loadSystemSettings(storage = globalThis.localStorage) {
  const fallback = { ...DEFAULT_SYSTEM_SETTINGS }
  if (!storage) return fallback

  try {
    const raw = storage.getItem(STORAGE_KEYS.systemSettings)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback
    return {
      appName: String(parsed.appName || fallback.appName),
      agencyName: String(parsed.agencyName || fallback.agencyName),
      version: String(parsed.version || fallback.version),
      sessionNote: String(parsed.sessionNote || fallback.sessionNote),
      announcement: String(parsed.announcement ?? ''),
    }
  } catch {
    return fallback
  }
}

export function saveSystemSettings(settings, actorRole, storage = globalThis.localStorage) {
  if (actorRole !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat mengubah pengaturan sistem.' }
  }

  const appName = String(settings?.appName ?? '').trim()
  const agencyName = String(settings?.agencyName ?? '').trim()
  const version = String(settings?.version ?? '').trim()
  const sessionNote = String(settings?.sessionNote ?? '').trim()
  const announcement = String(settings?.announcement ?? '').trim()

  if (!appName || !agencyName || !version) {
    return { ok: false, error: 'Nama aplikasi, instansi, dan versi wajib diisi.' }
  }

  const next = { appName, agencyName, version, sessionNote, announcement }
  if (storage) {
    try {
      storage.setItem(STORAGE_KEYS.systemSettings, JSON.stringify(next))
    } catch {
      return { ok: false, error: 'Gagal menyimpan pengaturan ke penyimpanan lokal.' }
    }
  }
  return { ok: true, settings: next }
}

export function cloneDefaultCriteria() {
  return structuredClone(defaultCriteria)
}

export function loadCriteriaDefinitions(storage = globalThis.localStorage) {
  const fallback = cloneDefaultCriteria()
  if (!storage) return fallback

  try {
    const raw = storage.getItem(STORAGE_KEYS.criteria)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length !== CRITERIA_CODES.length) return fallback

    const valid = parsed.every((item, index) =>
      item &&
      item.id === CRITERIA_CODES[index] &&
      typeof item.name === 'string' &&
      item.name.trim() &&
      typeof item.unit === 'string' &&
      item.unit.trim() &&
      (item.type === 'benefit' || item.type === 'cost'),
    )
    return valid ? parsed : fallback
  } catch {
    return fallback
  }
}

export function saveCriteriaDefinitions(criteriaList, actorRole, storage = globalThis.localStorage) {
  if (actorRole !== 'Super Admin') {
    return { ok: false, error: 'Hanya Super Admin yang dapat mengubah definisi kriteria.' }
  }

  if (!Array.isArray(criteriaList) || criteriaList.length !== CRITERIA_CODES.length) {
    return { ok: false, error: 'Jumlah kriteria harus tepat 5 (C1–C5).' }
  }

  const cleaned = criteriaList.map((item, index) => ({
    id: CRITERIA_CODES[index],
    name: String(item.name ?? '').trim(),
    unit: String(item.unit ?? '').trim(),
    type: item.type === 'cost' ? 'cost' : 'benefit',
    weight: Number(item.weight ?? defaultCriteria[index].weight),
  }))

  const invalid = cleaned.some((item) => !item.name || !item.unit)
  if (invalid) {
    return { ok: false, error: 'Nama dan satuan setiap kriteria wajib diisi.' }
  }

  if (storage) {
    try {
      storage.setItem(STORAGE_KEYS.criteria, JSON.stringify(cleaned))
    } catch {
      return { ok: false, error: 'Gagal menyimpan kriteria ke penyimpanan lokal.' }
    }
  }
  return { ok: true, criteria: cleaned }
}
