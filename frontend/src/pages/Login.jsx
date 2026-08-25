import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, AlertCircle, Lock } from 'lucide-react'
import { useAuth } from '../lib/auth'

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const { login, loading, error } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    try {
      await login(form.email, form.password)
      navigate('/dashboard', { replace: true })
    } catch {
      // error surfaced via auth context
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-bg px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-accent/15">
            <ShieldCheck size={22} className="text-accent" />
          </div>
          <h1 className="font-display text-xl font-semibold text-text-primary">FraudNetZW</h1>
          <p className="mt-1 text-sm text-text-secondary">Fraud operations console</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-base-border bg-base-surface p-6"
        >
          <div className="mb-4">
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-text-secondary">
              Work email
            </label>
            <input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="analyst@fraudnetzw.co.zw"
              className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>
          <div className="mb-5">
            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-text-secondary">
              Password
            </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                />
                <button type="button" onClick={() => setShowPassword(s => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-text-muted">
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
          </div>

          {error && (() => {
            const isAdminAction = error.toLowerCase().includes('suspended') || error.toLowerCase().includes('disabled')
            return (
              <div className={`mb-4 flex items-start gap-2.5 rounded-md px-3 py-3 text-sm ${
                isAdminAction
                  ? 'border border-orange-500/30 bg-orange-500/10 text-orange-400'
                  : 'border border-risk-critical/30 bg-risk-critical/10 text-risk-critical'
              }`}>
                {isAdminAction
                  ? <Lock size={15} className="mt-0.5 shrink-0" />
                  : <AlertCircle size={15} className="mt-0.5 shrink-0" />
                }
                <span>{error}</span>
              </div>
            )
          })()}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-accent py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-base-border bg-base-surface px-4 py-3 text-xs text-text-secondary">
          <span>Don't have an account?</span>
          <button
            type="button"
            onClick={() => navigate('/signup')}
            className="font-medium text-accent hover:underline focus:outline-none"
          >
            Create account →
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-text-muted">
          Dashboard accounts are created by an administrator or requested via sign up.
        </p>
      </div>
    </div>
  )
}
