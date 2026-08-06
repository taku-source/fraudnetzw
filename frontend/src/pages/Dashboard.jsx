import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  ShieldAlert,
  ShieldX,
  Gauge,
  AlertCircle,
  Bell,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts'
import Layout from '../components/Layout'
import StatCard from '../components/StatCard'
import StatusPill from '../components/StatusPill'
import RiskRing from '../components/RiskRing'
import { listTransactions, listPendingAlerts } from '../lib/api'

export default function Dashboard() {
  const [transactions, setTransactions] = useState([])
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const refreshTransactions = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = { limit: 200 }
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      const data = await listTransactions(params)
      setTransactions(data)
    } catch {
      setError('Could not load transactions from the API.')
    } finally {
      setLoading(false)
    }
  }

  const refreshAlerts = async () => {
    try {
      const data = await listPendingAlerts()
      setAlerts(data)
    } catch {
      // non-critical
    }
  }

  useEffect(() => {
    let cancelled = false
    const doRefresh = async () => {
      if (cancelled) return
      await refreshTransactions()
      await refreshAlerts()
    }

    doRefresh()
    const interval = setInterval(doRefresh, 5000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [dateFrom, dateTo])

  const stats = useMemo(() => {
    const total = transactions.length
    const blocked = transactions.filter((t) => t.status === 'blocked').length
    const underReview = transactions.filter((t) => t.status === 'under_review').length
    const avgScore = total
      ? (transactions.reduce((sum, t) => sum + (t.final_score || 0), 0) / total).toFixed(1)
      : '0.0'
    return { total, blocked, underReview, avgScore, pendingAlerts: alerts.length }
  }, [transactions, alerts])

  const riskDistribution = useMemo(() => {
    const buckets = { 'Low\n0–25': 0, 'Medium\n26–50': 0, 'High\n51–80': 0, 'Critical\n81–100': 0 }
    transactions.forEach((t) => {
      const s = t.final_score || 0
      if (s <= 25) buckets['Low\n0–25']++
      else if (s <= 50) buckets['Medium\n26–50']++
      else if (s <= 80) buckets['High\n51–80']++
      else buckets['Critical\n81–100']++
    })
    return Object.entries(buckets).map(([name, count]) => ({ name, count }))
  }, [transactions])

  const volumeTrend = useMemo(() => {
    const byDay = {}
    transactions.forEach((t) => {
      const day = new Date(t.timestamp).toISOString().slice(0, 10)
      byDay[day] = (byDay[day] || 0) + 1
    })
    return Object.entries(byDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date: date.slice(5), count }))
  }, [transactions])

  const recentFlagged = useMemo(() => {
    return transactions
      .filter((t) => t.status !== 'approved')
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 6)
  }, [transactions])

  return (
    <Layout
      title="Overview"
      subtitle="Real-time snapshot of fraud detection activity across the platform"
    >
      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-md border border-risk-critical/30 bg-risk-critical/10 px-4 py-3 text-sm text-risk-critical">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-text-secondary">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-text-secondary">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
        <button
          onClick={refreshTransactions}
          className="inline-flex items-center gap-2 rounded-md border border-base-border bg-base-surface px-3 py-2 text-xs font-medium text-text-primary transition hover:bg-base-raised"
        >
          Apply filter
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Transactions monitored"
          value={loading ? '—' : stats.total}
          icon={ArrowLeftRight}
        />
        <StatCard
          label="Under review"
          value={loading ? '—' : stats.underReview}
          icon={ShieldAlert}
          tone="medium"
        />
        <StatCard
          label="Blocked"
          value={loading ? '—' : stats.blocked}
          icon={ShieldX}
          tone="critical"
        />
        <StatCard
          label="Pending alerts"
          value={loading ? '—' : stats.pendingAlerts}
          icon={Bell}
          tone={stats.pendingAlerts > 0 ? 'critical' : 'default'}
        />
        <StatCard
          label="Average risk score"
          value={loading ? '—' : stats.avgScore}
          icon={Gauge}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-base-border bg-base-surface p-5 lg:col-span-2">
          <h2 className="font-display text-sm font-semibold text-text-primary">
            Transaction volume
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">Transactions processed per day</p>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={volumeTrend}>
                <defs>
                  <linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5B8DBA" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#5B8DBA" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#2A323D" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" stroke="#5C6774" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#5C6774" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: '#171D26',
                    border: '1px solid #2A323D',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  labelStyle={{ color: '#8B96A5' }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#5B8DBA"
                  strokeWidth={2}
                  fill="url(#volumeGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-base-border bg-base-surface p-5">
          <h2 className="font-display text-sm font-semibold text-text-primary">
            Risk score distribution
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">Where flagged risk concentrates</p>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskDistribution}>
                <CartesianGrid stroke="#2A323D" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#5C6774"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                />
                <YAxis stroke="#5C6774" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: '#171D26',
                    border: '1px solid #2A323D',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  cursor={{ fill: '#1E2530' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} fill="#5B8DBA" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-base-border bg-base-surface">
        <div className="border-b border-base-border px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-text-primary">
            Recent flagged transactions
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Transactions currently under review or blocked
          </p>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-center text-sm text-text-muted">Loading…</div>
        ) : recentFlagged.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-text-muted">
            Nothing flagged. All monitored transactions are clean.
          </div>
        ) : (
          <div className="divide-y divide-base-border">
            {recentFlagged.map((t) => (
              <div key={t.transaction_id} className="flex items-center gap-4 px-5 py-3">
                <RiskRing score={t.final_score} size={40} strokeWidth={4} showLabel={false} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-xs text-text-secondary">
                    {t.transaction_id}
                  </div>
                  <div className="mt-0.5 text-sm text-text-primary">
                    {t.currency} {t.amount.toLocaleString()}
                  </div>
                </div>
                <div className="hidden text-xs text-text-muted sm:block">
                  {new Date(t.timestamp).toLocaleString()}
                </div>
                <StatusPill status={t.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
