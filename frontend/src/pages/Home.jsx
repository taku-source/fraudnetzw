import { Link, Navigate } from 'react-router-dom'
import { ShieldCheck, ArrowRight, Sparkles } from 'lucide-react'
import { useAuth } from '../lib/auth'

export default function Home() {
  const { user } = useAuth()

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-bg px-4 py-12">
      <div className="w-full max-w-5xl rounded-2xl border border-base-border bg-base-surface p-8 shadow-xl shadow-black/10">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-sm font-medium text-accent">
              <Sparkles size={16} />
              Fraud operations, simplified
            </div>
            <h1 className="font-display text-4xl font-semibold tracking-tight text-text-primary sm:text-5xl">
              Secure your transactions with FraudNetZW.
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-text-secondary">
              Monitor suspicious activity, manage fraud rules, and keep your team aligned from one place.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-medium text-white transition hover:bg-accent-hover"
              >
                Sign in <ArrowRight size={16} />
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center justify-center rounded-lg border border-base-border px-5 py-3 text-sm font-medium text-text-primary transition hover:bg-base-bg"
              >
                Create account
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-base-border bg-base-bg p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <ShieldCheck size={24} />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-primary">FraudNetZW</p>
                <p className="text-sm text-text-secondary">AI-assisted risk monitoring</p>
              </div>
            </div>

            <ul className="space-y-3 text-sm text-text-secondary">
              <li className="rounded-lg border border-base-border bg-base-surface px-4 py-3">
                Real-time monitoring for suspicious transactions
              </li>
              <li className="rounded-lg border border-base-border bg-base-surface px-4 py-3">
                Flexible rule management for analysts and admins
              </li>
              <li className="rounded-lg border border-base-border bg-base-surface px-4 py-3">
                Fast access to customer and transaction intelligence
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
