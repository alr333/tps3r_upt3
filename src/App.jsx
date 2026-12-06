// EDIT: navigation mengatur menu; pageContent mengatur judul; renderActivePage mengatur halaman dan proteksi role.
// COMMAND: Jalankan npm.cmd run dev setelah mengubah route atau halaman.
import { useEffect, useState } from 'react'
import { LogOut, Shield, UserCog } from 'lucide-react'
import {
  Badge,
  Breadcrumbs,
  Button,
  Card,
  EmptyState,
  PageHeader,
} from './components/shared.jsx'
import CandidatePage from './components/CandidatePage.jsx'
import CriteriaPage from './components/CriteriaPage.jsx'
import WeightPage from './components/WeightPage.jsx'
import AnalysisPage from './components/AnalysisPage.jsx'
import ResultsPage from './components/ResultsPage.jsx'
import DashboardPage from './components/DashboardPage.jsx'
import LoginPage from './components/LoginPage.jsx'
import SuperAdminPage from './components/SuperAdminPage.jsx'
import ProfileModal from './components/ProfileModal.jsx'
import { useAppState } from './data/AppStateContext.jsx'

const navigation = [
  { id: 'dashboard', label: 'Dashboard', short: '01', permission: 'view_dashboard' },
  { id: 'kandidat', label: 'Kandidat Lokasi', short: '02', permission: 'view_alternatives' },
  { id: 'penilaian', label: 'Penilaian Kriteria', short: '03', permission: 'view_alternatives' },
  { id: 'analisis', label: 'Analisis TOPSIS', short: '04', permission: 'run_topsis' },
  { id: 'hasil', label: 'Hasil & Ranking', short: '05', permission: 'view_results' },
  { id: 'bobot', label: 'Pengaturan Bobot', short: '06', permission: 'view_dashboard' },
]

const superAdminNavigation = [
  { id: 'sa-dashboard', label: 'Dashboard Super Admin', short: 'SA1', permission: 'manage_users' },
  { id: 'sa-users', label: 'Manajemen Pengguna', short: 'SA2', permission: 'manage_users' },
  { id: 'sa-roles', label: 'Role & Hak Akses', short: 'SA3', permission: 'manage_roles' },
  { id: 'sa-master', label: 'Data Master & TOPSIS', short: 'SA4', permission: 'manage_criteria' },
  { id: 'sa-audit', label: 'Audit Log', short: 'SA5', permission: 'view_audit_logs' },
  { id: 'sa-settings', label: 'Pengaturan Sistem', short: 'SA6', permission: 'manage_system' },
]

const pageContent = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan keputusan kandidat TPS3R',
    permission: 'view_dashboard',
  },
  kandidat: {
    title: 'Kandidat Lokasi',
    subtitle: 'Kelola lokasi kandidat TPS3R',
    permission: 'view_alternatives',
  },
  penilaian: {
    title: 'Penilaian Kriteria',
    subtitle: 'Input dan validasi nilai lima kriteria',
    permission: 'view_alternatives',
  },
  analisis: {
    title: 'Analisis TOPSIS',
    subtitle: 'Tinjau input sebelum menjalankan perhitungan',
    permission: 'run_topsis',
  },
  hasil: {
    title: 'Hasil & Ranking',
    subtitle: 'Prioritas kandidat berdasarkan nilai preferensi',
    permission: 'view_results',
  },
  bobot: {
    title: 'Pengaturan Bobot',
    subtitle: 'Konfigurasi bobot kriteria keputusan',
    permission: 'view_dashboard',
  },
  'sa-dashboard': {
    title: 'Dashboard Super Admin',
    subtitle: 'Pusat pengendalian pengguna, data master, dan aktivitas sistem',
    permission: 'manage_users',
  },
  'sa-users': {
    title: 'Manajemen Pengguna',
    subtitle: 'Kelola akun, role, status aktif, dan kata sandi pengguna',
    permission: 'manage_users',
  },
  'sa-roles': {
    title: 'Role & Hak Akses',
    subtitle: 'Pengaturan kewenangan Super Admin, Admin, dan User',
    permission: 'manage_roles',
  },
  'sa-master': {
    title: 'Data Master & Konfigurasi TOPSIS',
    subtitle: 'Kelola definisi kriteria C1–C5 dan atribut Benefit/Cost',
    permission: 'manage_criteria',
  },
  'sa-audit': {
    title: 'Audit Log',
    subtitle: 'Rekaman riwayat login, perubahan data, dan konfigurasi sistem',
    permission: 'view_audit_logs',
  },
  'sa-settings': {
    title: 'Pengaturan Sistem',
    subtitle: 'Identitas aplikasi, instansi, versi, dan informasi sesi',
    permission: 'manage_system',
  },
}

function getRouteFromHash() {
  const route = window.location.hash.replace('#/', '')
  return pageContent[route] ? route : 'dashboard'
}

function App() {
  const {
    authSession,
    loginWithSession,
    logoutSession,
    can,
    systemSettings,
  } = useAppState()
  const [activeRoute, setActiveRoute] = useState(getRouteFromHash)
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedCandidateId, setSelectedCandidateId] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    const handleHashChange = () => {
      setActiveRoute(getRouteFromHash())
      setMenuOpen(false)
    }

    window.addEventListener('hashchange', handleHashChange)
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const handleLoginSuccess = (session, updatedUsers) => {
    loginWithSession(session, updatedUsers)
    setMenuOpen(false)
    window.location.hash = session.user.role === 'Super Admin' ? '/sa-dashboard' : '/dashboard'
  }

  const handleLogout = () => {
    logoutSession()
    setProfileOpen(false)
    setMenuOpen(false)
  }

  if (!authSession) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />
  }

  const navigate = (route) => {
    window.location.hash = `/${route}`
  }

  const activePage = pageContent[activeRoute]
  const visibleMainNav = navigation.filter((item) => can(item.permission))
  const visibleSuperAdminNav = superAdminNavigation.filter((item) => can(item.permission))
  const activeNavigation = [...navigation, ...superAdminNavigation].find((item) => item.id === activeRoute)
  const isSuperAdmin = authSession.user.role === 'Super Admin'
  const routeAuthorized = can(activePage.permission)

  const openCriteria = (candidateId) => {
    setSelectedCandidateId(candidateId)
    navigate('penilaian')
  }

  const renderActivePage = () => {
    if (!routeAuthorized) {
      return (
        <Card className="placeholder-card">
          <EmptyState
            title="Akses dibatasi"
            description={`Role ${authSession.user.role} tidak memiliki izin untuk membuka halaman ${activePage.title}.`}
            action={<Button onClick={() => navigate('dashboard')}>Kembali ke Dashboard</Button>}
          />
        </Card>
      )
    }

    if (activeRoute.startsWith('sa-')) {
      return <SuperAdminPage section={activeRoute} onNavigate={navigate} />
    }
    if (activeRoute === 'dashboard') {
      return <DashboardPage onOpenAnalysis={() => navigate('analisis')} />
    }
    if (activeRoute === 'kandidat') {
      return <CandidatePage onOpenCriteria={openCriteria} />
    }
    if (activeRoute === 'penilaian') {
      return (
        <CriteriaPage
          selectedCandidateId={selectedCandidateId}
          onSelectionHandled={() => setSelectedCandidateId('')}
        />
      )
    }
    if (activeRoute === 'bobot') {
      return <WeightPage />
    }
    if (activeRoute === 'analisis') {
      return <AnalysisPage />
    }
    if (activeRoute === 'hasil') {
      return <ResultsPage />
    }
    return (
      <Card className="placeholder-card">
        <EmptyState
          title="Modul belum tersedia"
          description={`Area ${activePage.title} belum diimplementasikan.`}
        />
      </Card>
    )
  }

  return (
    <main className="app-shell">
      <button
        className="drawer-backdrop"
        aria-label="Tutup navigasi"
        data-open={menuOpen}
        onClick={() => setMenuOpen(false)}
      />

      <aside
        id="primary-navigation"
        className={`sidebar ${isSuperAdmin ? 'sidebar-super-admin' : ''} ${menuOpen ? 'sidebar-open' : ''}`}
        aria-label="Navigasi utama"
      >
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">T</span>
          <div>
            <strong>{systemSettings.appName}</strong>
            <span>v{systemSettings.version}</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            aria-label="Tutup navigasi"
            onClick={() => setMenuOpen(false)}
          >
            ×
          </button>
        </div>

        <nav className="sidebar-nav">
          {visibleSuperAdminNav.length > 0 && (
            <>
              <div className="sidebar-section-label">
                <Shield size={12} aria-hidden="true" />
                <span>SUPER ADMIN</span>
              </div>
              {visibleSuperAdminNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="nav-item nav-item-sa"
                  data-active={activeRoute === item.id}
                  aria-current={activeRoute === item.id ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                >
                  <span className="nav-short" aria-hidden="true">{item.short}</span>
                  <span>{item.label}</span>
                </button>
              ))}
              <div className="sidebar-section-label sidebar-section-divider">
                <span>OPERASIONAL SPK</span>
              </div>
            </>
          )}

          {visibleMainNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className="nav-item"
              data-active={activeRoute === item.id}
              aria-current={activeRoute === item.id ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <span className="nav-short" aria-hidden="true">{item.short}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <strong>{authSession.user.name}</strong>
            <span>{authSession.user.role}</span>
          </div>
          <Badge tone="warning">Data contoh</Badge>
          <span>{systemSettings.sessionNote}</span>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <button
            type="button"
            className="menu-button"
            aria-label="Buka navigasi"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
          <Breadcrumbs items={[systemSettings.appName, activeNavigation?.label || activePage.title]} />
          <div className="topbar-actions">
            {isSuperAdmin ? (
              <Badge tone="success">Super Admin</Badge>
            ) : (
              <Badge tone="warning">Data simulasi</Badge>
            )}
            <div className="topbar-user" aria-label="Pengguna aktif">
              <strong>{authSession.user.name}</strong>
              <span>{authSession.user.role}</span>
            </div>
            <button
              type="button"
              className="button button-secondary logout-button"
              onClick={() => setProfileOpen(true)}
            >
              <UserCog size={16} aria-hidden="true" />
              <span>Profil</span>
            </button>
            <button
              type="button"
              className="button button-secondary logout-button"
              onClick={handleLogout}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <div className="content">
          <PageHeader
            title={activePage.title}
            subtitle={activePage.subtitle}
            action={
              activeRoute === 'dashboard' && can('run_topsis')
                ? <Button onClick={() => navigate('analisis')}>Analisis TOPSIS</Button>
                : null
            }
          />

          {renderActivePage()}
        </div>
      </section>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </main>
  )
}

export default App
