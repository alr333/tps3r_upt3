// EDIT: Tambah atau ubah unit test role, hak akses, audit log, dan pengaturan sistem di sini.
// COMMAND: Jalankan npm.cmd test.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  appendAuditLog,
  createAuditEntry,
  DEFAULT_ROLE_PERMISSIONS,
  hasPermission,
  loadAuditLogs,
  loadCriteriaDefinitions,
  loadRolePermissions,
  loadSystemSettings,
  saveCriteriaDefinitions,
  saveSystemSettings,
  updateRolePermission,
} from './superAdmin.js'
import { calculateTopsis } from './topsis.js'
import { alternatives, defaultWeights } from './seedAlternatives.js'
import { normalizeAlternative } from './dataModel.js'

function createMemoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('default role permissions restrict Admin and User from Super Admin modules', () => {
  assert.equal(hasPermission(DEFAULT_ROLE_PERMISSIONS, 'Super Admin', 'manage_users'), true)
  assert.equal(hasPermission(DEFAULT_ROLE_PERMISSIONS, 'Admin', 'manage_users'), false)
  assert.equal(hasPermission(DEFAULT_ROLE_PERMISSIONS, 'Admin', 'delete_alternatives'), false)
  assert.equal(hasPermission(DEFAULT_ROLE_PERMISSIONS, 'Admin', 'run_topsis'), true)
  assert.equal(hasPermission(DEFAULT_ROLE_PERMISSIONS, 'User', 'run_topsis'), false)
  assert.equal(hasPermission(DEFAULT_ROLE_PERMISSIONS, 'User', 'view_results'), true)
})

test('only Super Admin can update role permissions and cannot lock Super Admin out', () => {
  const storage = createMemoryStorage()
  const permissions = loadRolePermissions(storage)

  const forbidden = updateRolePermission(permissions, 'Admin', 'manage_users', true, 'Admin')
  assert.equal(forbidden.ok, false)

  const lockSuperAdmin = updateRolePermission(permissions, 'Super Admin', 'manage_users', false, 'Super Admin')
  assert.equal(lockSuperAdmin.ok, false)

  const allowed = updateRolePermission(permissions, 'Admin', 'delete_alternatives', true, 'Super Admin')
  assert.equal(allowed.ok, true)
  assert.equal(hasPermission(allowed.permissions, 'Admin', 'delete_alternatives'), true)
})

test('audit logs record entries in reverse chronological order', () => {
  const storage = createMemoryStorage()
  const entry = createAuditEntry({
    actor: { name: 'Super Admin UPT III', username: 'superadmin', role: 'Super Admin' },
    action: 'Ubah Bobot',
    module: 'Pengaturan SPK',
    details: 'Bobot C1 diperbarui',
  })

  const logs = appendAuditLog([], entry, storage)
  const loaded = loadAuditLogs(storage)

  assert.equal(logs.length, 1)
  assert.equal(loaded[0].action, 'Ubah Bobot')
  assert.equal(loaded[0].role, 'Super Admin')
})

test('system settings and criteria definitions validate Super Admin authority', () => {
  const storage = createMemoryStorage()
  const forbiddenSettings = saveSystemSettings(loadSystemSettings(storage), 'User', storage)
  assert.equal(forbiddenSettings.ok, false)

  const validSettings = saveSystemSettings({
    appName: 'TPS3R Bogor',
    agencyName: 'DLH Kabupaten Bogor',
    version: '1.1.0',
    sessionNote: 'Simulasi',
    announcement: 'Pemeliharaan jadwal',
  }, 'Super Admin', storage)
  assert.equal(validSettings.ok, true)
  assert.equal(loadSystemSettings(storage).appName, 'TPS3R Bogor')

  const baseCriteria = loadCriteriaDefinitions(storage)
  const updatedCriteria = baseCriteria.map((item) =>
    item.id === 'C1' ? { ...item, name: 'Timbulan sampah harian' } : item,
  )
  const savedCriteria = saveCriteriaDefinitions(updatedCriteria, 'Super Admin', storage)
  assert.equal(savedCriteria.ok, true)
  assert.equal(loadCriteriaDefinitions(storage)[0].name, 'Timbulan sampah harian')

  const topsisResult = calculateTopsis(
    alternatives.map(normalizeAlternative),
    defaultWeights,
    savedCriteria.criteria,
  )
  assert.equal(topsisResult.valid, true)
})
