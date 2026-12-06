// EDIT: Modal profil dan keamanan pengguna yang sedang login.
// COMMAND: Klik tombol Profil pada topbar untuk membuka modal ini.
import { useEffect, useState } from 'react'
import { Button, Modal, Toast, ValidationMessage } from './shared.jsx'
import { updateOwnProfile } from '../data/auth.js'
import { useAppState } from '../data/AppStateContext.jsx'
import { saveAuthSession } from '../data/auth.js'

export default function ProfileModal({ open, onClose }) {
  const { authSession, setAuthSession, users, setUsers, recordAudit } = useAppState()
  const currentUser = authSession?.user

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (open && currentUser) {
      setName(currentUser.name || '')
      setEmail(currentUser.email || '')
      setCurrentPassword('')
      setNewPassword('')
      setFieldErrors({})
      setError('')
      setNotice('')
    }
  }, [open, currentUser])

  if (!open || !currentUser) return null

  const handleSubmit = (event) => {
    event.preventDefault()
    const result = updateOwnProfile(users, currentUser.id, {
      name,
      email,
      currentPassword,
      newPassword,
    })

    if (!result.ok) {
      setFieldErrors(result.fieldErrors || {})
      setError(result.error)
      setNotice('')
      return
    }

    const updatedSession = {
      ...authSession,
      user: result.user,
    }
    setUsers(result.users)
    saveAuthSession(updatedSession)
    setAuthSession(updatedSession)
    recordAudit({
      actor: result.user,
      action: 'Ubah Profil',
      module: 'Profil',
      details: newPassword
        ? `Pengguna ${result.user.username} memperbarui profil dan kata sandi.`
        : `Pengguna ${result.user.username} memperbarui profil.`,
    })
    setFieldErrors({})
    setError('')
    setCurrentPassword('')
    setNewPassword('')
    setNotice('Profil berhasil diperbarui.')
  }

  return (
    <Modal open={open} title="Profil & Keamanan Akun" onClose={onClose}>
      {notice && <Toast>{notice}</Toast>}
      <form className="form-grid" onSubmit={handleSubmit}>
        <label>
          Username
          <input value={currentUser.username} disabled />
        </label>
        <label>
          Role aktif
          <input value={currentUser.role} disabled />
        </label>
        <label>
          Nama lengkap
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
          />
          {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
        </label>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
        </label>
        <label>
          Kata sandi saat ini (opsional)
          <input
            type="password"
            value={currentPassword}
            placeholder="Isi jika ingin mengganti sandi"
            onChange={(event) => setCurrentPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.currentPassword)}
          />
          {fieldErrors.currentPassword && (
            <span className="field-error">{fieldErrors.currentPassword}</span>
          )}
        </label>
        <label>
          Kata sandi baru (min. 6 karakter)
          <input
            type="password"
            value={newPassword}
            placeholder="Kosongkan jika tidak diubah"
            onChange={(event) => setNewPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.newPassword)}
          />
          {fieldErrors.newPassword && (
            <span className="field-error">{fieldErrors.newPassword}</span>
          )}
        </label>
        <div className="form-full">
          <ValidationMessage>{error}</ValidationMessage>
        </div>
        <div className="modal-actions form-full">
          <Button type="button" variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          <Button type="submit">Simpan Perubahan</Button>
        </div>
      </form>
    </Modal>
  )
}
