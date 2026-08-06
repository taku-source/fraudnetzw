import { useEffect, useState } from 'react'
import { ShieldCheck, User, Lock, AlertTriangle, X, Trash2 } from 'lucide-react'
import Layout from '../components/Layout'
import StatusPill from '../components/StatusPill'
import { useAuth } from '../lib/auth'
import {
  fetchCurrentUser,
  updateCurrentUser,
  updateCurrentPassword,
  listUsers,
  updateUserStatus,
  updateUser,
  deleteUser,
} from '../lib/api'

export default function Account() {
  const { user, refreshUser } = useAuth()
  const [profile, setProfile] = useState(user)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pwdSaving, setPwdSaving] = useState(false)
  const [error, setError] = useState('')
  const [users, setUsers] = useState([])
  const [editingUser, setEditingUser] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [editSaving, setEditSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchCurrentUser()
      .then((data) => {
        if (!cancelled) setProfile(data)
      })
      .catch(() => setError('Could not load account details.'))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!user || user.role !== 'administrator') return
    listUsers()
      .then(setUsers)
      .catch(() => setError('Could not load analyst accounts.'))
  }, [user])

  async function handleProfileSave(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const updated = await updateCurrentUser({
        full_name: profile.full_name,
        email: profile.email,
        phone_number: profile.phone_number,
        department: profile.department,
      })
      setProfile(updated)
      await refreshUser()
      setStatus('Profile updated successfully.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update account details.')
    } finally {
      setSaving(false)
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault()
    setPwdSaving(true)
    setError('')
    try {
      await updateCurrentPassword({
        current_password: profile.current_password,
        new_password: profile.new_password,
      })
      setProfile((p) => ({ ...p, current_password: '', new_password: '' }))
      setStatus('Password updated successfully.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not change password.')
    } finally {
      setPwdSaving(false)
    }
  }

  async function handleStatusChange(userId, newStatus) {
    setError('')
    try {
      const updated = await updateUserStatus(userId, { account_status: newStatus })
      setUsers((prev) => prev.map((u) => (u.system_user_id === updated.system_user_id ? updated : u)))
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update analyst status.')
    }
  }

  function startEdit(u) {
    setEditingUser(u.system_user_id)
    setEditForm({
      full_name: u.full_name,
      email: u.email,
      phone_number: u.phone_number || '',
      department: u.department || '',
    })
  }

  async function saveEdit() {
    setEditSaving(true)
    setError('')
    try {
      const updated = await updateUser(editingUser, editForm)
      setUsers((prev) => prev.map((u) => (u.system_user_id === updated.system_user_id ? updated : u)))
      setEditingUser(null)
      setStatus('User updated successfully.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update user.')
    } finally {
      setEditSaving(false)
    }
  }

  async function confirmDelete(userId) {
    setDeletingId(userId)
    setError('')
    try {
      await deleteUser(userId)
      setUsers((prev) => prev.filter((u) => u.system_user_id !== userId))
      setStatus('User deleted successfully.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete user.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Layout title="Account" subtitle="Manage your profile and analyst access">
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="rounded-xl border border-base-border bg-base-surface p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-3 text-lg font-semibold text-text-primary">
            <ShieldCheck size={20} /> Your account
          </div>
          {error && (
            <div className="mb-4 rounded-md border border-risk-critical/20 bg-risk-critical/10 px-4 py-3 text-sm text-risk-critical">
              {error}
            </div>
          )}
          {status && (
            <div className="mb-4 rounded-md border border-accent/20 bg-accent/10 px-4 py-3 text-sm text-accent">
              {status}
            </div>
          )}
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">Full name</label>
              <input
                value={profile?.full_name || ''}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">Email</label>
              <input
                type="email"
                value={profile?.email || ''}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">Phone</label>
              <input
                value={profile?.phone_number || ''}
                onChange={(e) => setProfile({ ...profile, phone_number: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">Department</label>
              <input
                value={profile?.department || ''}
                onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </form>

          <div className="mt-10 rounded-xl border border-base-border bg-base-surface p-6">
            <div className="mb-4 flex items-center gap-3 text-lg font-semibold text-text-primary">
              <Lock size={20} /> Change password
            </div>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">Current password</label>
                <input
                  type="password"
                  value={profile?.current_password || ''}
                  onChange={(e) => setProfile({ ...profile, current_password: e.target.value })}
                  className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase text-text-secondary">New password</label>
                <input
                  type="password"
                  value={profile?.new_password || ''}
                  onChange={(e) => setProfile({ ...profile, new_password: e.target.value })}
                  className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={pwdSaving}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-60"
              >
                {pwdSaving ? 'Updating…' : 'Change password'}
              </button>
            </form>
          </div>
        </section>

        {user?.role === 'administrator' && (
          <section className="rounded-xl border border-base-border bg-base-surface p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3 text-lg font-semibold text-text-primary">
              <User size={20} /> Analyst accounts
            </div>
            <div className="space-y-4">
              {users.length === 0 ? (
                <div className="rounded-lg border border-base-border bg-base-bg p-4 text-sm text-text-muted">
                  No analyst accounts found.
                </div>
              ) : (
                users.map((analyst) => (
                  <div key={analyst.system_user_id} className="rounded-xl border border-base-border bg-base-bg p-4">
                    {editingUser === analyst.system_user_id ? (
                      <div className="space-y-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-text-secondary">Full name</label>
                          <input
                            value={editForm.full_name || ''}
                            onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                            className="w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-text-secondary">Email</label>
                          <input
                            type="email"
                            value={editForm.email || ''}
                            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            className="w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-text-secondary">Phone</label>
                          <input
                            value={editForm.phone_number || ''}
                            onChange={(e) => setEditForm({ ...editForm, phone_number: e.target.value })}
                            className="w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-text-secondary">Department</label>
                          <input
                            value={editForm.department || ''}
                            onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                            className="w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={saveEdit}
                            disabled={editSaving}
                            className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition hover:bg-accent-hover disabled:opacity-60"
                          >
                            {editSaving ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            onClick={() => setEditingUser(null)}
                            className="rounded-md border border-base-border px-3 py-1.5 text-xs text-text-secondary transition hover:bg-base-raised"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <div className="font-medium text-text-primary">{analyst.full_name}</div>
                            <div className="text-xs text-text-muted">{analyst.email}</div>
                          </div>
                          <div className="inline-flex items-center gap-2 text-sm text-text-secondary">
                            <StatusPill status={analyst.account_status} />
                            <button
                              onClick={() => startEdit(analyst)}
                              className="rounded-md border border-base-border px-2 py-1 text-xs text-text-secondary hover:bg-base-raised hover:text-text-primary"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm('Delete this user? This cannot be undone.')) {
                                  confirmDelete(analyst.system_user_id)
                                }
                              }}
                              disabled={deletingId === analyst.system_user_id}
                              className="rounded-md border border-base-border px-2 py-1 text-xs text-risk-critical hover:bg-risk-critical/10 disabled:opacity-60"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            onClick={() => handleStatusChange(analyst.system_user_id, 'active')}
                            className="rounded-md bg-emerald-500 px-3 py-1 text-xs text-white transition hover:bg-emerald-600"
                          >
                            Activate
                          </button>
                          <button
                            onClick={() => handleStatusChange(analyst.system_user_id, 'suspended')}
                            className="rounded-md bg-orange-500 px-3 py-1 text-xs text-white transition hover:bg-orange-600"
                          >
                            Suspend
                          </button>
                          <button
                            onClick={() => handleStatusChange(analyst.system_user_id, 'disabled')}
                            className="rounded-md bg-red-500 px-3 py-1 text-xs text-white transition hover:bg-red-600"
                          >
                            Disable
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="mt-6 rounded-lg border border-base-border bg-base-bg p-4 text-sm text-text-secondary">
              Use these controls to monitor analyst accounts, update their details, or remove access.
            </div>
          </section>
        )}
      </div>
    </Layout>
  )
}
