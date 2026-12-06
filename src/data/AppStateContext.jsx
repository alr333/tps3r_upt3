// EDIT: State global aplikasi (alternatif, bobot, auth, user, role, audit log, dan sistem) disimpan di context ini.
// COMMAND: Jalankan npm.cmd run dev untuk melihat perubahan state.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { datasetMeta } from './seedAlternatives.js'
import {
  getDatasetStatus,
  loadState,
  resetState,
  saveState,
} from './localStorage.js'
import {
  clearAuthSession,
  loadAuthSession,
  loadUsers,
  saveAuthSession,
  saveUsers,
} from './auth.js'
import {
  appendAuditLog,
  createAuditEntry,
  hasPermission,
  loadAuditLogs,
  loadCriteriaDefinitions,
  loadRolePermissions,
  loadSystemSettings,
  saveRolePermissions,
} from './superAdmin.js'

const AppStateContext = createContext(null)

export function AppStateProvider({ children }) {
  const [state, setState] = useState(() => loadState())
  const [users, setUsers] = useState(() => loadUsers())
  const [authSession, setAuthSession] = useState(() => loadAuthSession())
  const [rolePermissions, setRolePermissions] = useState(() => loadRolePermissions())
  const [auditLogs, setAuditLogs] = useState(() => loadAuditLogs())
  const [systemSettings, setSystemSettings] = useState(() => loadSystemSettings())
  const [criteriaDefs, setCriteriaDefs] = useState(() => loadCriteriaDefinitions())

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    saveUsers(users)
  }, [users])

  useEffect(() => {
    saveRolePermissions(rolePermissions)
  }, [rolePermissions])

  const recordAudit = useCallback(({ actor, action, module, details }) => {
    const effectiveActor = actor ?? authSession?.user
    const entry = createAuditEntry({ actor: effectiveActor, action, module, details })
    setAuditLogs((current) => appendAuditLog(current, entry))
  }, [authSession])

  const loginWithSession = useCallback((session, updatedUsers) => {
    if (Array.isArray(updatedUsers)) {
      setUsers(updatedUsers)
    }
    saveAuthSession(session)
    setAuthSession(session)
    recordAudit({
      actor: session.user,
      action: 'Login',
      module: 'Autentikasi',
      details: `Pengguna ${session.user.username} (${session.user.role}) masuk ke sistem.`,
    })
  }, [recordAudit])

  const logoutSession = useCallback(() => {
    if (authSession?.user) {
      recordAudit({
        actor: authSession.user,
        action: 'Logout',
        module: 'Autentikasi',
        details: `Pengguna ${authSession.user.username} keluar dari sistem.`,
      })
    }
    clearAuthSession()
    setAuthSession(null)
  }, [authSession, recordAudit])

  const can = useCallback((permissionKey) => (
    hasPermission(rolePermissions, authSession?.user?.role, permissionKey)
  ), [authSession, rolePermissions])

  const value = useMemo(() => ({
    state,
    setState,
    resetToSampleData: () => setState(resetState()),
    datasetMeta,
    getStatus: () => getDatasetStatus(state),
    users,
    setUsers,
    authSession,
    setAuthSession,
    loginWithSession,
    logoutSession,
    rolePermissions,
    setRolePermissions,
    can,
    auditLogs,
    recordAudit,
    systemSettings,
    setSystemSettings,
    criteriaDefs,
    setCriteriaDefs,
  }), [
    state,
    users,
    authSession,
    loginWithSession,
    logoutSession,
    rolePermissions,
    can,
    auditLogs,
    recordAudit,
    systemSettings,
    criteriaDefs,
  ])

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  )
}

export function useAppState() {
  const context = useContext(AppStateContext)
  if (!context) {
    throw new Error('useAppState harus digunakan di dalam AppStateProvider.')
  }
  return context
}
