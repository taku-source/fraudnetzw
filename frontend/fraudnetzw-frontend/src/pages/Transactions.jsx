import { useEffect, useMemo, useState } from 'react'
import { Search, X, CheckCircle2, XCircle } from 'lucide-react'
import Layout from '../components/Layout'
import RiskRing from '../components/RiskRing'
import StatusPill from '../components/StatusPill'
import { listTransactions, getTransaction } from '../lib/api'

const STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'approved', label: 'Approved' },
  { value: 'under_review', label: 'Under review' },
  { value: 'blocked', label: 'Blocked' },
]

export default function Transactions() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [selectedTx, setSelectedTx] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    listTransactions({ limit: 200, status: statusFilter || undefined })
      .then((data) => {
        if (!cancelled) setTransactions(data)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load transactions from the API.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter])

  useEffect(() => {
    if (!selectedId) {
      setSelectedTx(null)
      return
    }
    let cancelled = false
    setDetailLoading(true)
    getTransaction(selectedId)
      .then((data) => {
        if (!cancelled) setSelectedTx(data)
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId])

  const filtered = useMemo(() => {
    if (!search.trim()) return transactions
    const q = search.trim().toLowerCase()
    return transactions.filter(
      (t) =>
        t.transaction_id.toLowerCase().includes(q) ||
        t.sender_id.toLowerCase().includes(q) ||
        t.receiver_id.toLowerCase().includes(q)
    )
  }, [transactions, search])

  return (
    <Layout
      title="Transactions"
      subtitle="Search, filter, and investigate every transaction the platform has scored"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by transaction, sender, or receiver ID"
            className="w-full rounded-md border border-base-border bg-base-surface py-2 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-risk-critical/30 bg-risk-critical/10 px-4 py-3 text-sm text-risk-critical">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-base-border bg-base-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-base-border text-left text-xs uppercase tracking-wide text-text-muted">
              <th className="px-5 py-3 font-medium">Risk</th>
              <th className="px-5 py-3 font-medium">Transaction</th>
              <th className="px-5 py-3 font-medium">Amount</th>
              <th className="px-5 py-3 font-medium">Timestamp</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-base-border">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-text-muted">
                  Loading transactions…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-text-muted">
                  No transactions match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr
                  key={t.transaction_id}
                  onClick={() => setSelectedId(t.transaction_id)}
                  className="cursor-pointer transition-colors hover:bg-base-raised"
                >
                  <td className="px-5 py-3">
                    <RiskRing score={t.final_score} size={36} strokeWidth={4} showLabel={false} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="font-mono text-xs text-text-primary">{t.transaction_id}</div>
                  </td>
                  <td className="px-5 py-3 font-mono text-text-primary">
                    {t.currency} {t.amount.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-text-secondary">
                    {new Date(t.timestamp).toLocaleString()}
                  </td>
                  <td className="px-5 py-3">
                    <StatusPill status={t.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedId && (
        <TransactionDetailPanel
          transaction={selectedTx}
          loading={detailLoading}
          onClose={() => setSelectedId(null)}
        />
      )}
    </Layout>
  )
}

function TransactionDetailPanel({ transaction, loading, onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto border-l border-base-border bg-base-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-base-border px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-text-primary">
            Transaction detail
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-text-secondary hover:bg-base-raised hover:text-text-primary"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {loading || !transaction ? (
          <div className="px-5 py-10 text-center text-sm text-text-muted">Loading…</div>
        ) : (
          <div className="p-5">
            <div className="flex items-center gap-4">
              <RiskRing score={transaction.final_score} size={64} strokeWidth={6} />
              <div>
                <div className="font-mono text-lg text-text-primary">
                  {transaction.currency} {transaction.amount.toLocaleString()}
                </div>
                <div className="mt-1">
                  <StatusPill status={transaction.status} />
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2 rounded-md border border-base-border bg-base-bg p-3 text-xs">
              <DetailRow label="Transaction ID" value={transaction.transaction_id} mono />
              <DetailRow label="Sender" value={transaction.sender_id} mono />
              <DetailRow label="Receiver" value={transaction.receiver_id} mono />
              <DetailRow label="Timestamp" value={new Date(transaction.timestamp).toLocaleString()} />
              {transaction.location && <DetailRow label="Location" value={transaction.location} />}
              {transaction.ip_address && <DetailRow label="IP address" value={transaction.ip_address} mono />}
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2 text-center">
              <ScoreChip label="Rule" value={transaction.rule_score} />
              <ScoreChip label="Behaviour" value={transaction.behaviour_score} />
              <ScoreChip label="ML" value={transaction.ml_score} />
              <ScoreChip label="Graph" value={transaction.graph_score} />
            </div>

            {transaction.decision_reason && (
              <div className="mt-5">
                <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-text-muted">
                  Decision reason
                </div>
                <p className="rounded-md border border-base-border bg-base-bg p-3 text-sm text-text-primary">
                  {transaction.decision_reason}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function DetailRow({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-text-muted">{label}</span>
      <span className={`truncate text-right text-text-primary ${mono ? 'font-mono' : ''}`}>
        {value}
      </span>
    </div>
  )
}

function ScoreChip({ label, value }) {
  return (
    <div className="rounded-md border border-base-border bg-base-bg py-2">
      <div className="font-mono text-sm text-text-primary">{Math.round(value || 0)}</div>
      <div className="mt-0.5 text-[10px] uppercase tracking-wide text-text-muted">{label}</div>
    </div>
  )
}
