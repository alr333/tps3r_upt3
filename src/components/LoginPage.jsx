// EDIT: Halaman autentikasi login lokal sebelum masuk ke workspace utama.
// COMMAND: Jalankan npm.cmd run dev untuk menguji alur login dan logout.
import { useState } from 'react'
import { Eye, EyeOff, LogIn, ShieldCheck } from 'lucide-react'
import { authenticateUser, DEMO_ACCOUNTS } from '../data/auth.js'
import { useAppState } from '../data/AppStateContext.jsx'
import { Badge, Button, Card, ValidationMessage } from './shared.jsx'

export default function LoginPage({ onLoginSuccess }) {
  const { systemSettings } = useAppState()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const result = authenticateUser({ username, password })

    if (!result.ok) {
      setFieldErrors(result.fieldErrors || {})
      setFormError(result.error)
      return
    }

    setFieldErrors({})
    setFormError('')
    onLoginSuccess(result.session, result.users)
  }

  const fillDemoAccount = (account) => {
    setUsername(account.username)
    setPassword(account.password)
    setFieldErrors({})
    setFormError('')
  }

  return (
    <main className="login-shell">
      <Card className="login-card">
        <header className="login-header">
          <div className="login-brand">
            <span className="brand-mark" aria-hidden="true">T</span>
            <div>
              <strong>{systemSettings.appName}</strong>
              <span>{systemSettings.agencyName}</span>
            </div>
          </div>
          <Badge tone="warning">Autentikasi simulasi</Badge>
        </header>

        <div className="login-intro">
          <h1>Masuk ke Sistem</h1>
          <p>
            Masukkan akun untuk mengakses dashboard SPK penentuan lokasi TPS3R berbasis TOPSIS.
          </p>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-field">
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Contoh: admin"
              value={username}
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={fieldErrors.username ? 'login-username-error' : undefined}
              onChange={(event) => {
                setUsername(event.target.value)
                if (fieldErrors.username || formError) {
                  setFieldErrors((prev) => ({ ...prev, username: '' }))
                  setFormError('')
                }
              }}
            />
            {fieldErrors.username && (
              <span id="login-username-error" className="field-error">
                {fieldErrors.username}
              </span>
            )}
          </div>

          <div className="login-field">
            <label htmlFor="login-password">Kata Sandi</label>
            <div className="password-input-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                value={password}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (fieldErrors.password || formError) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }))
                    setFormError('')
                  }
                }}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {fieldErrors.password && (
              <span id="login-password-error" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <ValidationMessage>{formError}</ValidationMessage>

          <Button type="submit" className="login-submit">
            <LogIn size={18} aria-hidden="true" />
            <span>Masuk</span>
          </Button>
        </form>

        <section className="login-demo-panel" aria-label="Akun simulasi prototipe">
          <div className="login-demo-heading">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Akun simulasi (prototipe lokal tanpa backend)</span>
          </div>
          <div className="login-demo-list">
            {DEMO_ACCOUNTS.map((account) => (
              <div key={account.username} className="login-demo-item">
                <div>
                  <strong>{account.name}</strong>
                  <span>
                    {account.role} · <code>{account.username}</code> / <code>{account.password}</code>
                  </span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  className="login-demo-fill"
                  onClick={() => fillDemoAccount(account)}
                >
                  Gunakan
                </Button>
              </div>
            ))}
          </div>
        </section>
      </Card>
    </main>
  )
}
