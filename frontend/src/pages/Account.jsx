import { useEffect, useState } from 'react'
import { ShieldCheck, User, Lock, AlertTriangle } from 'lucide-react'
import Layout from '../components/Layout'
import StatusPill from '../components/StatusPill'
import { useAuth } from '../lib/auth'
import { fetchCurrentUser, updateCurrentUser, updateCurrentPassword, listUsers, updateUserStatus } from '../lib/api'

export default function Account() {
  const { user, refreshUser } = useAuth()
  const [profile, setProfile] = useState(user)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pwdSaving, setPwdSaving] = useState(false)
  const [error, setError] = useState('')
  const [users, setUsers] = useState([])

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
            <div className="mb-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-lg font-semibold text-text-primary">
                <User size={20} /> Analyst Accounts
              </div>
              <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent">
                {users.filter(u => u.role === 'fraud_analyst').length} analyst{users.filter(u => u.role === 'fraud_analyst').length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="space-y-3">
              {users.filter(u => u.role === 'fraud_analyst').length === 0 ? (
                <div className="rounded-lg border border-base-border bg-base-bg p-4 text-sm text-text-muted">
                  No analyst accounts found.
                </div>
              ) : (
                users
                  .filter(u => u.role === 'fraud_analyst')
                  .map((analyst) => (
                    <div key={analyst.system_user_id} className="rounded-xl border border-base-border bg-base-bg p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-text-primary">{analyst.full_name}</span>
                            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">Analyst</span>
                          </div>
                          <div className="mt-0.5 text-xs text-text-muted">{analyst.email}</div>
                          {analyst.department && (
                            <div className="mt-0.5 text-xs text-text-muted">{analyst.department}</div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill status={analyst.account_status} />
                          <button
                            onClick={() => handleStatusChange(analyst.system_user_id, 'active')}
                            disabled={analyst.account_status === 'active'}
                            className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Activate
                          </button>
                          <button
                            onClick={() => handleStatusChange(analyst.system_user_id, 'suspended')}
                            disabled={analyst.account_status === 'suspended'}
                            className="rounded-md bg-orange-500 px-3 py-1 text-xs font-medium text-white transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Suspend
                          </button>
                          <button
                            onClick={() => handleStatusChange(analyst.system_user_id, 'disabled')}
                            disabled={analyst.account_status === 'disabled'}
                            className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Disable
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>
            <div className="mt-4 rounded-lg border border-base-border bg-base-bg p-3 text-xs text-text-muted">
              <strong className="text-text-secondary">Note:</strong> Only Fraud Analyst accounts are shown here. Administrator accounts cannot be managed through this panel.
            </div>
          </section>
        )}
      </div>
    </Layout>
  )
}
