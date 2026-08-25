import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, AlertCircle, ShieldCheck } from 'lucide-react'
import { register } from '../lib/api'

export default function Signup() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone_number: '',
    department: '',
    department_other: '',
    occupation: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const departmentValue = form.department === 'Other' ? (form.department_other || null) : (form.department || null)
      await register({
        ...form,
        phone_number: form.phone_number || null,
        department: departmentValue,
        occupation: form.occupation || null,
      })
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create your account right now.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-bg px-4 py-8">
      <div className="w-full max-w-lg rounded-xl border border-base-border bg-base-surface p-6 shadow-lg shadow-black/10">
        <div className="mb-6 flex items-center justify-between text-xs text-text-secondary">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-accent">
            <ArrowLeft size={14} /> Back home
          </Link>
          <Link to="/login" className="font-medium text-accent hover:underline">
            Already have an account? Sign in →
          </Link>
        </div>

        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-accent/15 text-accent">
            <ShieldCheck size={22} />
          </div>
          <h1 className="font-display text-xl font-semibold text-text-primary">Create Fraud Analyst Account</h1>
          <p className="mt-1 text-sm text-text-secondary">Self-registration creates a <strong>Fraud Analyst</strong> account. Administrator accounts can only be created by an existing admin.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">Full name</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">Password</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">Phone number</label>
              <input
                value={form.phone_number}
                onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-text-secondary">Occupation</label>
            <input
              placeholder="e.g. Merchant, Money Changer, Teacher"
              value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
              className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
            />
          </div>

          <div className="mt-2">
            <label className="mb-1.5 block text-xs font-medium text-text-secondary">Password visibility</label>
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <input id="show-pw" type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
              <label htmlFor="show-pw">Show password while typing</label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-text-secondary">Department</label>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
            >
              <option value="">Select department</option>
              <option value="Fraud Operations">Fraud Operations</option>
              <option value="Investigations">Investigations</option>
              <option value="Analytics">Analytics</option>
              <option value="Risk">Risk</option>
              <option value="Product">Product</option>
              <option value="IT">IT</option>
              <option value="Other">Other (specify)</option>
            </select>
            {form.department === 'Other' && (
              <input
                placeholder="Enter department"
                value={form.department_other}
                onChange={(e) => setForm({ ...form, department_other: e.target.value })}
                className="mt-2 w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm"
              />
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md bg-risk-critical/10 px-3 py-2 text-xs text-risk-critical">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-accent py-2.5 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-60"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  )
}
