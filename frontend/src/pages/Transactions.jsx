import { useEffect, useMemo, useState, useCallback } from 'react'
import { Search, X, CheckCircle2, XCircle, Upload, Download, Plus, RefreshCcw } from 'lucide-react'
import Layout from '../components/Layout'
import RiskRing from '../components/RiskRing'
import StatusPill from '../components/StatusPill'
import {
  listTransactions,
  getTransaction,
  createTransaction,
  listCustomers,
  createCustomer,
  importTransactionsCsv,
  exportTransactionsCsv,
} from '../lib/api'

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
  const [simulationOn, setSimulationOn] = useState(false)
  const [simulationLog, setSimulationLog] = useState([])
  const [customers, setCustomers] = useState([])
  const [uploadLoading, setUploadLoading] = useState(false)
  const [downloadLoading, setDownloadLoading] = useState(false)
  const [manualTx, setManualTx] = useState({
    sender_id: '',
    receiver_id: '',
    amount: '',
    currency: 'USD',
    ip_address: '',
    location: '',
  })
  const [manualLoading, setManualLoading] = useState(false)
  const [simInterval, setSimInterval] = useState(null)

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

  useEffect(() => {
    if (!simulationOn) return
    let cancelled = false
    let intervalId = setInterval(async () => {
      if (cancelled) return
      await generateSimulatedTransaction()
      await refreshTransactions()
    }, 3000)
    setSimInterval(intervalId)
    return () => {
      cancelled = true
      clearInterval(intervalId)
      setSimInterval(null)
    }
  }, [simulationOn])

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

  async function refreshTransactions() {
    try {
      const data = await listTransactions({ limit: 200, status: statusFilter || undefined })
      setTransactions(data)
    } catch {
      setError('Could not load transactions from the API.')
    }
  }

  async function submitManualTransaction(e) {
    e.preventDefault()
    setManualLoading(true)
    setError(null)

    try {
      await createTransaction({
        sender_id: manualTx.sender_id,
        receiver_id: manualTx.receiver_id,
        amount: Number(manualTx.amount),
        currency: manualTx.currency,
        ip_address: manualTx.ip_address || undefined,
        location: manualTx.location || undefined,
      })
      setManualTx({ sender_id: '', receiver_id: '', amount: '', currency: 'USD', ip_address: '', location: '' })
      setSimulationLog((log) => [`${new Date().toLocaleTimeString()}: Manual transaction created`, ...log.slice(0, 19)])
      await refreshTransactions()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create transaction.')
    } finally {
      setManualLoading(false)
    }
  }

  async function importCsv(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadLoading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      await importTransactionsCsv(formData)
      setSimulationLog((log) => [`${new Date().toLocaleTimeString()}: CSV imported`, ...log.slice(0, 19)])
      await refreshTransactions()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not import CSV.')
    } finally {
      setUploadLoading(false)
      event.target.value = ''
    }
  }

  const exportCsv = useCallback(async () => {
    setDownloadLoading(true)
    setError(null)

    try {
      const blob = await exportTransactionsCsv({ status: statusFilter || undefined })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'transactions.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not export CSV.')
    } finally {
      setDownloadLoading(false)
    }
  }, [statusFilter])

  async function ensureCustomers() {
    if (customers.length >= 4) return
    try {
      const existing = await listCustomers()
      if (existing.length >= 4) {
        setCustomers(existing)
        return
      }
      const generated = []
      for (let i = existing.length; i < 4; i += 1) {
        const payload = {
          full_name: `Customer ${i + 1}`,
          phone_number: `+2637${Math.floor(100000000 + Math.random() * 900000000)}`,
          email: `customer${i + 1}@fraudnetzw.co.zw`,
        }
        const created = await createCustomer(payload)
        generated.push(created)
      }
      setCustomers([...existing, ...generated])
    } catch {
      setError('Could not load or create customers for simulation.')
    }
  }

  function randomAmount() {
    return Math.round((Math.random() * 9500 + 100) * 100) / 100
  }

  function randomLocation() {
    const locations = ['Harare, ZW', 'Bulawayo, ZW', 'Mutare, ZW', 'Gweru, ZW', 'Masvingo, ZW']
    return locations[Math.floor(Math.random() * locations.length)]
  }

  async function generateSimulatedTransaction() {
    if (customers.length < 2) {
      await ensureCustomers()
      return
    }
    const sender = customers[Math.floor(Math.random() * customers.length)]
    let receiver = customers[Math.floor(Math.random() * customers.length)]
    while (receiver.user_id === sender.user_id) {
      receiver = customers[Math.floor(Math.random() * customers.length)]
    }
    const payload = {
      sender_id: sender.user_id,
      receiver_id: receiver.user_id,
      amount: randomAmount(),
      currency: 'USD',
      ip_address: `41.${Math.floor(100 + Math.random() * 155)}.${Math.floor(0 + Math.random() * 255)}.${Math.floor(0 + Math.random() * 255)}`,
      location: randomLocation(),
    }
    try {
      await createTransaction(payload)
      setSimulationLog((log) => [
        `${new Date().toLocaleTimeString()}: ${sender.full_name} → ${receiver.full_name} ${payload.currency} ${payload.amount.toFixed(2)}`,
        ...log.slice(0, 19),
      ])
    } catch {
      setSimulationLog((log) => [`${new Date().toLocaleTimeString()}: Simulation failed`, ...log.slice(0, 19)])
    }
  }

  async function toggleSimulation() {
    if (!simulationOn) {
      await ensureCustomers()
    }
    setSimulationOn(!simulationOn)
  }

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

      <div className="mb-6 rounded-xl border border-base-border bg-base-surface p-4">
        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-xl border border-base-border bg-base-bg p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">Manual transaction entry</h2>
                <p className="mt-1 text-xs text-text-secondary">
                  Submit a transaction directly and see it scored immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualTx({ sender_id: '', receiver_id: '', amount: '', currency: 'USD', ip_address: '', location: '' })}
                className="inline-flex items-center gap-2 rounded-lg border border-base-border bg-base-surface px-3 py-2 text-xs font-medium text-text-primary transition hover:bg-base-raised"
              >
                <RefreshCcw size={14} /> Reset
              </button>
            </div>

            <form onSubmit={submitManualTransaction} className="mt-4 grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-text-secondary">
                  Sender ID
                  <input
                    required
                    value={manualTx.sender_id}
                    onChange={(e) => setManualTx((prev) => ({ ...prev, sender_id: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-text-secondary">
                  Receiver ID
                  <input
                    required
                    value={manualTx.receiver_id}
                    onChange={(e) => setManualTx((prev) => ({ ...prev, receiver_id: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-medium text-text-secondary">
                  Amount
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={manualTx.amount}
                    onChange={(e) => setManualTx((prev) => ({ ...prev, amount: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-text-secondary">
                  Currency
                  <select
                    value={manualTx.currency}
                    onChange={(e) => setManualTx((prev) => ({ ...prev, currency: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="ZWL">ZWL</option>
                    <option value="EUR">EUR</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-text-secondary">
                  IP address
                  <input
                    value={manualTx.ip_address}
                    onChange={(e) => setManualTx((prev) => ({ ...prev, ip_address: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block text-xs font-medium text-text-secondary">
                Location
                <input
                  value={manualTx.location}
                  onChange={(e) => setManualTx((prev) => ({ ...prev, location: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-base-border bg-base-surface px-3 py-2 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={manualLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-60"
              >
                <Plus size={14} />
                {manualLoading ? 'Submitting…' : 'Submit transaction'}
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-base-border bg-base-bg p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">CSV import / export</h2>
                <p className="mt-1 text-xs text-text-secondary">
                  Upload transactions from CSV or download the current list.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={downloadLoading}
                  className="inline-flex items-center gap-2 rounded-lg bg-base-surface px-3 py-2 text-xs font-medium text-text-primary transition hover:bg-base-raised disabled:opacity-60"
                >
                  <Download size={14} />
                  {downloadLoading ? 'Exporting…' : 'Export CSV'}
                </button>
              </div>
            </div>

            <div className="mt-4">
              <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-base-border bg-base-surface px-4 py-8 text-center text-sm text-text-secondary transition hover:border-accent hover:text-text-primary">
                <Upload size={18} className="mr-2" />
                <span>{uploadLoading ? 'Uploading…' : 'Upload transaction CSV'}</span>
                <input type="file" accept=".csv" onChange={importCsv} className="hidden" />
              </label>

              <div className="mt-4 rounded-md border border-base-border bg-base-bg p-3 text-xs text-text-secondary">
                CSV columns: <code>sender_id, receiver_id, amount, currency, device_id, ip_address, location</code>
              </div>
            </div>
          </div>
        </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-base-border bg-base-bg p-3 text-sm text-text-primary">
              <div className="text-xs uppercase tracking-wide text-text-muted">Customers available</div>
              <div className="mt-2 text-lg font-semibold">{customers.length}</div>
            </div>
            <div className="rounded-lg border border-base-border bg-base-bg p-3 text-sm text-text-primary">
              <div className="text-xs uppercase tracking-wide text-text-muted">Simulation status</div>
              <div className="mt-3 flex flex-col gap-3">
                <div className="text-lg font-semibold text-text-primary">
                  {simulationOn ? 'Running' : 'Stopped'}
                </div>
                <button
                  type="button"
                  onClick={toggleSimulation}
                  className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition ${simulationOn ? 'bg-risk-critical hover:bg-risk-critical/90' : 'bg-accent hover:bg-accent-hover'}`}
                >
                  {simulationOn ? 'Stop simulation' : 'Start simulation'}
                </button>
              </div>
            <div className="text-xs uppercase tracking-wide text-text-muted">Simulation log</div>
            <div className="mt-2 h-20 overflow-y-auto text-xs text-text-secondary">
              {simulationLog.length === 0 ? (
                <div>No simulated transactions yet.</div>
              ) : (
                simulationLog.map((entry, index) => (
                  <div key={index} className="mb-1">
                    {entry}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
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
