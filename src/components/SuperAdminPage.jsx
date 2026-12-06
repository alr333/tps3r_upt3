// EDIT: Halaman pengendalian Super Admin (Dashboard SA, Pengguna, Role, Master/TOPSIS, Audit Log, Sistem).
// COMMAND: Masuk sebagai superadmin lalu buka menu SUPER ADMIN pada sidebar.
import { useMemo, useState } from 'react'
import {
  Activity,
  Database,
  Lock,
  Settings,
  Shield,
  Sliders,
  UserPlus,
  Users,
} from 'lucide-react'
import { Badge, Button, Card, EmptyState, Modal, Toast, ValidationMessage } from './shared.jsx'
import { useAppState } from '../data/AppStateContext.jsx'
import {
  createUserAccount,
  deleteUserAccount,
  ROLES,
  toggleUserStatus,
  updateUserAccount,
  USER_STATUSES,
} from '../data/auth.js'
import {
  cloneDefaultCriteria,
  cloneDefaultRolePermissions,
  DEFAULT_SYSTEM_SETTINGS,
  PERMISSION_DEFINITIONS,
  saveCriteriaDefinitions,
  saveSystemSettings,
  updateRolePermission,
} from '../data/superAdmin.js'
import { invalidateAnalysisSnapshot } from '../data/localStorage.js'

const emptyUserDraft = {
  name: '',
  username: '',
  email: '',
  role: 'Admin',
  status: 'Aktif',
  password: '',
}

function formatDateTime(isoString) {
  if (!isoString) return 'Belum pernah'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function SuperAdminPage({ section, onNavigate }) {
  const {
    authSession,
    users,
    setUsers,
    rolePermissions,
    setRolePermissions,
    auditLogs,
    recordAudit,
    systemSettings,
    setSystemSettings,
    criteriaDefs,
    setCriteriaDefs,
    state,
  } = useAppState()

  const actor = authSession?.user

  // User management state
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('Semua')
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUserId, setEditingUserId] = useState(null)
  const [userDraft, setUserDraft] = useState(emptyUserDraft)
  const [userErrors, setUserErrors] = useState({})
  const [userFormError, setUserFormError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  // Criteria master draft state
  const [criteriaDraft, setCriteriaDraft] = useState(() => structuredClone(criteriaDefs))

  // System settings draft state
  const [settingsDraft, setSettingsDraft] = useState(() => ({ ...systemSettings }))
  const [settingsError, setSettingsError] = useState('')

  // Audit filter state
  const [auditSearch, setAuditSearch] = useState('')
  const [auditModule, setAuditModule] = useState('Semua')

  const filteredUsers = useMemo(() => (
    users.filter((user) => {
      const matchesRole = roleFilter === 'Semua' || user.role === roleFilter
      const query = userSearch.trim().toLowerCase()
      const matchesQuery = !query || `${user.name} ${user.username} ${user.email}`.toLowerCase().includes(query)
      return matchesRole && matchesQuery
    })
  ), [users, userSearch, roleFilter])

  const filteredAuditLogs = useMemo(() => (
    auditLogs.filter((entry) => {
      const matchesModule = auditModule === 'Semua' || entry.module === auditModule
      const query = auditSearch.trim().toLowerCase()
      const matchesQuery = !query ||
        `${entry.user} ${entry.username} ${entry.action} ${entry.module} ${entry.details}`
          .toLowerCase()
          .includes(query)
      return matchesModule && matchesQuery
    })
  ), [auditLogs, auditSearch, auditModule])

  const auditModules = useMemo(() => (
    ['Semua', ...new Set(auditLogs.map((entry) => entry.module))]
  ), [auditLogs])

  const openCreateUser = () => {
    setEditingUserId(null)
    setUserDraft(emptyUserDraft)
    setUserErrors({})
    setUserFormError('')
    setUserModalOpen(true)
  }

  const openEditUser = (user) => {
    setEditingUserId(user.id)
    setUserDraft({
      name: user.name,
      username: user.username,
      email: user.email || '',
      role: user.role,
      status: user.status,
      password: '',
    })
    setUserErrors({})
    setUserFormError('')
    setUserModalOpen(true)
  }

  const handleSaveUser = (event) => {
    event.preventDefault()
    const result = editingUserId
      ? updateUserAccount(users, editingUserId, userDraft, actor?.role)
      : createUserAccount(users, userDraft, actor?.role)

    if (!result.ok) {
      setUserErrors(result.fieldErrors || {})
      setUserFormError(result.error)
      return
    }

    setUsers(result.users)
    recordAudit({
      action: editingUserId ? 'Ubah Pengguna' : 'Tambah Pengguna',
      module: 'Manajemen Pengguna',
      details: `${editingUserId ? 'Memperbarui' : 'Menambahkan'} akun ${result.user.username} (${result.user.role}).`,
    })
    setUserModalOpen(false)
    setNotice(editingUserId ? 'Data pengguna berhasil diperbarui.' : 'Pengguna baru berhasil ditambahkan.')
    setActionError('')
  }

  const handleToggleStatus = (user) => {
    const result = toggleUserStatus(users, user.id, actor?.role)
    if (!result.ok) {
      setActionError(result.error)
      setNotice('')
      return
    }

    setUsers(result.users)
    recordAudit({
      action: result.nextStatus === 'Aktif' ? 'Aktifkan Akun' : 'Nonaktifkan Akun',
      module: 'Manajemen Pengguna',
      details: `Status akun ${user.username} diubah menjadi ${result.nextStatus}.`,
    })
    setActionError('')
    setNotice(`Status akun ${user.username} diubah menjadi ${result.nextStatus}.`)
  }

  const handleDeleteUser = () => {
    if (!deleteTarget) return
    const result = deleteUserAccount(users, deleteTarget.id, actor)
    if (!result.ok) {
      setActionError(result.error)
      setNotice('')
      setDeleteTarget(null)
      return
    }

    setUsers(result.users)
    recordAudit({
      action: 'Hapus Pengguna',
      module: 'Manajemen Pengguna',
      details: `Akun ${deleteTarget.username} (${deleteTarget.role}) dihapus.`,
    })
    setDeleteTarget(null)
    setActionError('')
    setNotice(`Akun ${deleteTarget.username} berhasil dihapus.`)
  }

  const handleTogglePermission = (targetRole, permissionKey, allowed) => {
    const result = updateRolePermission(rolePermissions, targetRole, permissionKey, allowed, actor?.role)
    if (!result.ok) {
      setActionError(result.error)
      return
    }

    setRolePermissions(result.permissions)
    const permLabel = PERMISSION_DEFINITIONS.find((item) => item.key === permissionKey)?.label || permissionKey
    recordAudit({
      action: 'Ubah Hak Akses',
      module: 'Role & Hak Akses',
      details: `Izin "${permLabel}" untuk role ${targetRole} diubah menjadi ${allowed ? 'Diizinkan' : 'Ditolak'}.`,
    })
    setActionError('')
    setNotice(`Hak akses ${targetRole} berhasil diperbarui.`)
  }

  const handleResetPermissions = () => {
    const defaults = cloneDefaultRolePermissions()
    setRolePermissions(defaults)
    recordAudit({
      action: 'Reset Hak Akses',
      module: 'Role & Hak Akses',
      details: 'Matriks hak akses dikembalikan ke pengaturan default SOT.',
    })
    setNotice('Hak akses role dikembalikan ke default.')
  }

  const handleSaveCriteria = (event) => {
    event.preventDefault()
    const result = saveCriteriaDefinitions(criteriaDraft, actor?.role)
    if (!result.ok) {
      setActionError(result.error)
      setNotice('')
      return
    }

    setCriteriaDefs(result.criteria)
    invalidateAnalysisSnapshot()
    recordAudit({
      action: 'Ubah Data Master Kriteria',
      module: 'Data Master',
      details: 'Definisi kriteria C1–C5 diperbarui; hasil analisis lama diinvalidasi.',
    })
    setActionError('')
    setNotice('Definisi kriteria disimpan. Jalankan ulang analisis TOPSIS untuk hasil terbaru.')
  }

  const handleResetCriteria = () => {
    const defaults = cloneDefaultCriteria()
    const result = saveCriteriaDefinitions(defaults, actor?.role)
    if (!result.ok) return
    setCriteriaDraft(structuredClone(result.criteria))
    setCriteriaDefs(result.criteria)
    invalidateAnalysisSnapshot()
    recordAudit({
      action: 'Reset Kriteria Default',
      module: 'Data Master',
      details: 'Definisi kriteria C1–C5 dikembalikan ke default SOT.',
    })
    setActionError('')
    setNotice('Kriteria dikembalikan ke pengaturan default.')
  }

  const handleSaveSettings = (event) => {
    event.preventDefault()
    const result = saveSystemSettings(settingsDraft, actor?.role)
    if (!result.ok) {
      setSettingsError(result.error)
      setNotice('')
      return
    }

    setSystemSettings(result.settings)
    recordAudit({
      action: 'Ubah Pengaturan Sistem',
      module: 'Sistem',
      details: `Identitas sistem diperbarui (${result.settings.appName} v${result.settings.version}).`,
    })
    setSettingsError('')
    setNotice('Pengaturan sistem berhasil disimpan.')
  }

  const handleResetSettings = () => {
    const result = saveSystemSettings(DEFAULT_SYSTEM_SETTINGS, actor?.role)
    if (!result.ok) return
    setSettingsDraft({ ...result.settings })
    setSystemSettings(result.settings)
    recordAudit({
      action: 'Reset Pengaturan Sistem',
      module: 'Sistem',
      details: 'Pengaturan sistem dikembalikan ke nilai default.',
    })
    setSettingsError('')
    setNotice('Pengaturan sistem dikembalikan ke default.')
  }

  const activeCount = users.filter((user) => user.status === 'Aktif').length
  const roleCounts = {
    'Super Admin': users.filter((user) => user.role === 'Super Admin').length,
    Admin: users.filter((user) => user.role === 'Admin').length,
    User: users.filter((user) => user.role === 'User').length,
  }

  return (
    <div className="sa-stack">
      <Card className="sa-banner">
        <div className="sa-banner-content">
          <div className="sa-banner-title">
            <Shield size={20} aria-hidden="true" />
            <div>
              <strong>Mode Pengendali Super Admin</strong>
              <span>Akses penuh pengguna, role, data master, konfigurasi TOPSIS, audit log, dan sistem.</span>
            </div>
          </div>
          <Badge tone="success">Prototipe role lokal</Badge>
        </div>
      </Card>

      {notice && <Toast>{notice}</Toast>}
      {actionError && <Toast tone="error">{actionError}</Toast>}

      {section === 'sa-dashboard' && (
        <>
          <div className="kpi-grid">
            <Card className="kpi-card">
              <span>Total pengguna</span>
              <strong>{users.length}</strong>
              <small>{activeCount} aktif · {users.length - activeCount} nonaktif</small>
            </Card>
            <Card className="kpi-card">
              <span>Sebaran role</span>
              <strong>{roleCounts['Super Admin']}/{roleCounts.Admin}/{roleCounts.User}</strong>
              <small>Super Admin / Admin / User</small>
            </Card>
            <Card className="kpi-card">
              <span>Data master aktif</span>
              <strong>{state.alternatives.length} lokasi</strong>
              <small>{criteriaDefs.length} kriteria penilaian</small>
            </Card>
            <Card className="kpi-card">
              <span>Tercatat di Audit Log</span>
              <strong>{auditLogs.length}</strong>
              <small>Aktivitas sistem terekam</small>
            </Card>
          </div>

          <div className="sa-dashboard-grid">
            <Card className="sa-card">
              <div className="sa-card-header">
                <div>
                  <h2><Activity size={18} aria-hidden="true" /> Aktivitas Terbaru</h2>
                  <p>Jejak perubahan data, autentikasi, dan konfigurasi.</p>
                </div>
                <Button variant="secondary" onClick={() => onNavigate('sa-audit')}>
                  Lihat semua log
                </Button>
              </div>
              {auditLogs.length === 0 ? (
                <EmptyState
                  title="Belum ada catatan aktivitas"
                  description="Setiap login, perubahan user, bobot, kandidat, dan TOPSIS akan muncul di sini."
                />
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Waktu</th>
                        <th>Pengguna</th>
                        <th>Aktivitas</th>
                        <th>Modul</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.slice(0, 6).map((log) => (
                        <tr key={log.id}>
                          <td>{formatDateTime(log.timestamp)}</td>
                          <td>
                            <strong>{log.user}</strong>
                            <span className="cell-secondary">{log.role}</span>
                          </td>
                          <td>{log.action}</td>
                          <td><Badge>{log.module}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="sa-card">
              <h2><Sliders size={18} aria-hidden="true" /> Akses Cepat Super Admin</h2>
              <div className="sa-quick-links">
                <button type="button" className="sa-quick-button" onClick={() => onNavigate('sa-users')}>
                  <Users size={18} aria-hidden="true" />
                  <div>
                    <strong>Manajemen Pengguna</strong>
                    <span>Tambah akun, ubah role, aktif/nonaktif</span>
                  </div>
                </button>
                <button type="button" className="sa-quick-button" onClick={() => onNavigate('sa-roles')}>
                  <Lock size={18} aria-hidden="true" />
                  <div>
                    <strong>Role & Hak Akses</strong>
                    <span>Atur matriks izin Admin & User</span>
                  </div>
                </button>
                <button type="button" className="sa-quick-button" onClick={() => onNavigate('sa-master')}>
                  <Database size={18} aria-hidden="true" />
                  <div>
                    <strong>Data Master & TOPSIS</strong>
                    <span>Kriteria C1–C5, atribut Benefit/Cost</span>
                  </div>
                </button>
                <button type="button" className="sa-quick-button" onClick={() => onNavigate('sa-settings')}>
                  <Settings size={18} aria-hidden="true" />
                  <div>
                    <strong>Pengaturan Sistem</strong>
                    <span>Identitas aplikasi & instansi</span>
                  </div>
                </button>
              </div>
            </Card>
          </div>
        </>
      )}

      {section === 'sa-users' && (
        <>
          <div className="toolbar">
            <label className="search-box">
              <span className="sr-only">Cari pengguna</span>
              <input
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Cari nama, username, atau email"
              />
            </label>
            <select
              className="sa-select"
              aria-label="Filter role"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="Semua">Semua Role</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
            <Button type="button" onClick={openCreateUser}>
              <UserPlus size={16} aria-hidden="true" /> Tambah Pengguna
            </Button>
          </div>

          <Card className="table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>ID User</th>
                    <th>Pengguna</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Terakhir Login</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td><code>{user.id}</code></td>
                      <td>
                        <strong>{user.name}</strong>
                        <span className="cell-secondary">@{user.username}</span>
                      </td>
                      <td>{user.email || '—'}</td>
                      <td>
                        <Badge tone={user.role === 'Super Admin' ? 'success' : user.role === 'Admin' ? 'warning' : 'neutral'}>
                          {user.role}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={user.status === 'Aktif' ? 'success' : 'warning'}>
                          {user.status}
                        </Badge>
                      </td>
                      <td>{formatDateTime(user.lastLoginAt)}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" onClick={() => openEditUser(user)}>Edit</button>
                          <button type="button" onClick={() => handleToggleStatus(user)}>
                            {user.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            className="danger-link"
                            onClick={() => setDeleteTarget(user)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Modal
            open={userModalOpen}
            title={editingUserId ? 'Ubah Data Pengguna' : 'Tambah Pengguna Baru'}
            onClose={() => setUserModalOpen(false)}
          >
            <form className="form-grid" onSubmit={handleSaveUser}>
              <label>
                Nama lengkap
                <input
                  value={userDraft.name}
                  onChange={(event) => setUserDraft((prev) => ({ ...prev, name: event.target.value }))}
                  aria-invalid={Boolean(userErrors.name)}
                />
                {userErrors.name && <span className="field-error">{userErrors.name}</span>}
              </label>
              <label>
                Username
                <input
                  value={userDraft.username}
                  onChange={(event) => setUserDraft((prev) => ({ ...prev, username: event.target.value }))}
                  aria-invalid={Boolean(userErrors.username)}
                />
                {userErrors.username && <span className="field-error">{userErrors.username}</span>}
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={userDraft.email}
                  onChange={(event) => setUserDraft((prev) => ({ ...prev, email: event.target.value }))}
                  aria-invalid={Boolean(userErrors.email)}
                />
                {userErrors.email && <span className="field-error">{userErrors.email}</span>}
              </label>
              <label>
                Role
                <select
                  value={userDraft.role}
                  onChange={(event) => setUserDraft((prev) => ({ ...prev, role: event.target.value }))}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </label>
              <label>
                Status akun
                <select
                  value={userDraft.status}
                  onChange={(event) => setUserDraft((prev) => ({ ...prev, status: event.target.value }))}
                >
                  {USER_STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label>
                {editingUserId ? 'Reset kata sandi (opsional)' : 'Kata sandi awal'}
                <input
                  type="password"
                  value={userDraft.password}
                  placeholder={editingUserId ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'}
                  onChange={(event) => setUserDraft((prev) => ({ ...prev, password: event.target.value }))}
                  aria-invalid={Boolean(userErrors.password)}
                />
                {userErrors.password && <span className="field-error">{userErrors.password}</span>}
              </label>
              <div className="form-full">
                <ValidationMessage>{userFormError}</ValidationMessage>
              </div>
              <div className="modal-actions form-full">
                <Button type="button" variant="secondary" onClick={() => setUserModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit">Simpan Pengguna</Button>
              </div>
            </form>
          </Modal>

          <Modal
            open={Boolean(deleteTarget)}
            title="Hapus Akun Pengguna"
            onClose={() => setDeleteTarget(null)}
          >
            <p>
              Hapus akun <strong>{deleteTarget?.name}</strong> (<code>@{deleteTarget?.username}</code>)?
              Sistem tetap menjaga agar minimal satu Super Admin aktif tetap tersedia.
            </p>
            <div className="modal-actions">
              <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>
                Batal
              </Button>
              <Button type="button" className="button-danger" onClick={handleDeleteUser}>
                Hapus Akun
              </Button>
            </div>
          </Modal>
        </>
      )}

      {section === 'sa-roles' && (
        <Card className="table-card">
          <div className="sa-card-header sa-padded-header">
            <div>
              <h2>Matriks Role & Hak Akses</h2>
              <p>
                Hak akses Super Admin bersifat penuh dan terkunci. Perubahan untuk Admin atau User tercatat di Audit Log.
              </p>
            </div>
            <Button type="button" variant="secondary" onClick={handleResetPermissions}>
              Reset Default
            </Button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Izin / Modul</th>
                  <th>Kategori</th>
                  {ROLES.map((role) => (
                    <th key={role}>{role}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_DEFINITIONS.map((perm) => (
                  <tr key={perm.key}>
                    <td><strong>{perm.label}</strong></td>
                    <td><Badge>{perm.group}</Badge></td>
                    {ROLES.map((role) => {
                      const checked = Boolean(rolePermissions?.[role]?.[perm.key])
                      return (
                        <td key={role}>
                          <label className="sa-checkbox-label">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={role === 'Super Admin'}
                              aria-label={`${perm.label} untuk ${role}`}
                              onChange={(event) => handleTogglePermission(role, perm.key, event.target.checked)}
                            />
                            <span>{checked ? 'Izinkan' : 'Batasi'}</span>
                          </label>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {section === 'sa-master' && (
        <div className="sa-stack">
          <Card className="sa-card">
            <div className="sa-card-header">
              <div>
                <h2>Konfigurasi Kriteria & Parameter TOPSIS</h2>
                <p>
                  Mengubah nama, satuan, atau atribut Benefit/Cost memicu invalidasi hasil analisis TOPSIS sebelumnya.
                </p>
              </div>
              <div className="sa-inline-actions">
                <Button type="button" variant="secondary" onClick={() => onNavigate('bobot')}>
                  Atur Bobot ({Object.values(state.weights).reduce((sum, val) => sum + Number(val), 0).toFixed(2)})
                </Button>
                <Button type="button" variant="secondary" onClick={() => onNavigate('kandidat')}>
                  Kelola Alternatif ({state.alternatives.length})
                </Button>
              </div>
            </div>

            <form onSubmit={handleSaveCriteria}>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Nama Kriteria</th>
                      <th>Satuan</th>
                      <th>Tipe Atribut</th>
                      <th>Bobot Aktif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {criteriaDraft.map((criterion, index) => (
                      <tr key={criterion.id}>
                        <td><span className="criterion-code">{criterion.id}</span></td>
                        <td>
                          <input
                            className="sa-table-input"
                            aria-label={`Nama ${criterion.id}`}
                            value={criterion.name}
                            onChange={(event) => {
                              const next = [...criteriaDraft]
                              next[index] = { ...next[index], name: event.target.value }
                              setCriteriaDraft(next)
                            }}
                          />
                        </td>
                        <td>
                          <input
                            className="sa-table-input"
                            aria-label={`Satuan ${criterion.id}`}
                            value={criterion.unit}
                            onChange={(event) => {
                              const next = [...criteriaDraft]
                              next[index] = { ...next[index], unit: event.target.value }
                              setCriteriaDraft(next)
                            }}
                          />
                        </td>
                        <td>
                          <select
                            className="sa-select"
                            aria-label={`Tipe ${criterion.id}`}
                            value={criterion.type}
                            onChange={(event) => {
                              const next = [...criteriaDraft]
                              next[index] = { ...next[index], type: event.target.value }
                              setCriteriaDraft(next)
                            }}
                          >
                            <option value="benefit">Benefit</option>
                            <option value="cost">Cost</option>
                          </select>
                        </td>
                        <td>{(Number(state.weights[criterion.id] ?? criterion.weight) * 100).toFixed(0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="criteria-actions">
                <Button type="button" variant="secondary" onClick={handleResetCriteria}>
                  Reset Kriteria Default
                </Button>
                <Button type="submit">Simpan Konfigurasi Kriteria</Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {section === 'sa-audit' && (
        <>
          <div className="toolbar">
            <label className="search-box">
              <span className="sr-only">Cari audit log</span>
              <input
                value={auditSearch}
                onChange={(event) => setAuditSearch(event.target.value)}
                placeholder="Cari pelaku, aktivitas, atau detail perubahan"
              />
            </label>
            <select
              className="sa-select"
              aria-label="Filter modul audit"
              value={auditModule}
              onChange={(event) => setAuditModule(event.target.value)}
            >
              {auditModules.map((mod) => (
                <option key={mod} value={mod}>{mod}</option>
              ))}
            </select>
            <Badge tone="neutral">Log bersifat read-only</Badge>
          </div>

          <Card className="table-card">
            {filteredAuditLogs.length === 0 ? (
              <EmptyState
                title="Tidak ada log yang cocok"
                description="Belum ada aktivitas tercatat atau tidak ada yang sesuai dengan filter."
              />
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>ID Log</th>
                      <th>Pengguna</th>
                      <th>Role</th>
                      <th>Aktivitas</th>
                      <th>Modul</th>
                      <th>Waktu</th>
                      <th>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAuditLogs.map((entry) => (
                      <tr key={entry.id}>
                        <td><code>{entry.id}</code></td>
                        <td>
                          <strong>{entry.user}</strong>
                          <span className="cell-secondary">@{entry.username}</span>
                        </td>
                        <td><Badge>{entry.role}</Badge></td>
                        <td><strong>{entry.action}</strong></td>
                        <td>{entry.module}</td>
                        <td>{formatDateTime(entry.timestamp)}</td>
                        <td>{entry.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {section === 'sa-settings' && (
        <Card className="sa-card">
          <div className="sa-card-header">
            <div>
              <h2>Pengaturan Sistem</h2>
              <p>Kelola identitas aplikasi, unit instansi, versi, dan catatan operasional.</p>
            </div>
          </div>

          <form className="form-grid" onSubmit={handleSaveSettings}>
            <label>
              Nama aplikasi
              <input
                value={settingsDraft.appName}
                onChange={(event) => setSettingsDraft((prev) => ({ ...prev, appName: event.target.value }))}
              />
            </label>
            <label>
              Versi aplikasi
              <input
                value={settingsDraft.version}
                onChange={(event) => setSettingsDraft((prev) => ({ ...prev, version: event.target.value }))}
              />
            </label>
            <label className="form-full">
              Identitas instansi
              <input
                value={settingsDraft.agencyName}
                onChange={(event) => setSettingsDraft((prev) => ({ ...prev, agencyName: event.target.value }))}
              />
            </label>
            <label className="form-full">
              Catatan sesi / keamanan
              <input
                value={settingsDraft.sessionNote}
                onChange={(event) => setSettingsDraft((prev) => ({ ...prev, sessionNote: event.target.value }))}
              />
            </label>
            <label className="form-full">
              Pengumuman banner topbar (opsional)
              <textarea
                rows="3"
                value={settingsDraft.announcement}
                placeholder="Contoh: Jadwal verifikasi lapangan dimulai Senin pukul 09.00 WIB"
                onChange={(event) => setSettingsDraft((prev) => ({ ...prev, announcement: event.target.value }))}
              />
            </label>
            <div className="form-full">
              <ValidationMessage>{settingsError}</ValidationMessage>
            </div>
            <div className="criteria-actions form-full">
              <Button type="button" variant="secondary" onClick={handleResetSettings}>
                Reset Pengaturan Default
              </Button>
              <Button type="submit">Simpan Pengaturan</Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  )
}
