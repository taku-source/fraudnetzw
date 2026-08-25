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
  importCustomersCsv,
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
  const [uploadCustomerLoading, setUploadCustomerLoading] = useState(false)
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
    const intervalId = setInterval(async () => {
      if (cancelled) return
      await generateSimulatedTransaction()
      if (!cancelled) await refreshTransactions()
    }, 3500)
    return () => {
      cancelled = true
      clearInterval(intervalId)
    }
  }, [simulationOn]) // eslint-disable-line react-hooks/exhaustive-deps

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

  async function importCustomers(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadCustomerLoading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await importCustomersCsv(formData)
      setSimulationLog((log) => [`${new Date().toLocaleTimeString()}: Customers imported (${res.created_count})`, ...log.slice(0, 19)])
      await ensureCustomers()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not import customers CSV.')
    } finally {
      setUploadCustomerLoading(false)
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
      const occChoices = ['money changer','merchant','small business','cash courier','market vendor','agent','farmer','teacher']
      for (let i = existing.length; i < 4; i += 1) {
        const payload = {
          full_name: `Customer ${i + 1}`,
          phone_number: `+2637${Math.floor(100000000 + Math.random() * 900000000)}`,
          email: `customer${i + 1}@fraudnetzw.co.zw`,
          occupation: occChoices[Math.floor(Math.random() * occChoices.length)],
        }
        const created = await createCustomer(payload)
        generated.push(created)
      }
      setCustomers([...existing, ...generated])
    } catch {
      setError('Could not load or create customers for simulation.')
    }
  }

  // ── Fraud profile templates that the rule engine will flag / block ──────────
  const FRAUD_PROFILES = [
    { label: 'Large Amount ($8,500)',        amount: 8500, location: 'Harare, ZW',     ip: '41.78.92.14' },
    { label: 'Large Amount ($9,900)',        amount: 9900, location: 'Bulawayo, ZW',   ip: '197.218.45.9' },
    { label: 'Impossible Travel → London',  amount: 3200, location: 'London, UK',     ip: '78.153.212.78' },
    { label: 'Impossible Travel → Dubai',   amount: 5100, location: 'Dubai, AE',      ip: '91.108.4.55' },
    { label: 'Impossible Travel → Singapore', amount: 4400, location: 'Singapore, SG', ip: '103.16.200.12' },
    { label: 'High-Value Foreign Transfer', amount: 7200, location: 'Cape Town, ZA',  ip: '105.27.44.13' },
    { label: 'Suspicious Mid-Tier',         amount: 5200, location: 'Gweru, ZW',      ip: '196.43.77.201' },
  ]

  function randomAmount() {
    return Math.round((Math.random() * 2000 + 80) * 100) / 100
  }

  function randomLocation() {
    const locations = ['Harare, ZW', 'Bulawayo, ZW', 'Mutare, ZW', 'Gweru, ZW', 'Masvingo, ZW']
    return locations[Math.floor(Math.random() * locations.length)]
  }

  async function generateSimulatedTransaction() {
    // Always fetch fresh customers to avoid stale closure from setInterval
    let pool
    try {
      pool = await listCustomers()
    } catch (err) {
      setSimulationLog((log) => [
        `${new Date().toLocaleTimeString()}: ⚡ Could not load customers: ${err.response?.data?.detail || err.message}`,
        ...log.slice(0, 24),
      ])
      return
    }

    if (pool.length < 2) {
      setSimulationLog((log) => [
        `${new Date().toLocaleTimeString()}: ⚠ Not enough customers (${pool.length}). Run seed.py first.`,
        ...log.slice(0, 24),
      ])
      return
    }

    const sender   = pool[Math.floor(Math.random() * pool.length)]
    let   receiver = pool[Math.floor(Math.random() * pool.length)]
    // Ensure sender !== receiver
    for (let i = 0; i < 10 && receiver.user_id === sender.user_id; i++) {
      receiver = pool[Math.floor(Math.random() * pool.length)]
    }
    if (receiver.user_id === sender.user_id) return // give up if pool too small

    // 40% of ticks use a fraud profile so the rule engine can block them
    const useFraud    = Math.random() < 0.4
    const fraudProfile = useFraud ? FRAUD_PROFILES[Math.floor(Math.random() * FRAUD_PROFILES.length)] : null

    const payload = {
      sender_id:  sender.user_id,
      receiver_id: receiver.user_id,
      amount:     fraudProfile ? fraudProfile.amount : randomAmount(),
      currency:   'USD',
      ip_address: fraudProfile
        ? fraudProfile.ip
        : `41.${Math.floor(100 + Math.random() * 155)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
      location:   fraudProfile ? fraudProfile.location : randomLocation(),
    }

    try {
      const result = await createTransaction(payload)
      const status    = result?.transaction?.status || 'processed'
      const label     = fraudProfile ? `[FRAUD] ${fraudProfile.label}` : `${sender.full_name} → ${receiver.full_name}`
      const statusTag = status === 'blocked' ? ' 🚫 BLOCKED' : status === 'under_review' ? ' ⚠ REVIEW' : ' ✓'
      setSimulationLog((log) => [
        `${new Date().toLocaleTimeString()}: ${label} $${payload.amount}${statusTag}`,
        ...log.slice(0, 24),
      ])
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'unknown error'
      setSimulationLog((log) => [
        `${new Date().toLocaleTimeString()}: ⚡ Error — ${detail}`,
        ...log.slice(0, 24),
      ])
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
              <div className="grid gap-3">
                <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-base-border bg-base-surface px-4 py-8 text-center text-sm text-text-secondary transition hover:border-accent hover:text-text-primary">
                  <Upload size={18} className="mr-2" />
                  <span>{uploadLoading ? 'Uploading…' : 'Upload transaction CSV'}</span>
                  <input type="file" accept=".csv" onChange={importCsv} className="hidden" />
                </label>

                <div className="rounded-md border border-base-border bg-base-bg p-3 text-xs text-text-secondary">
                  CSV columns: <code>sender_id, receiver_id, amount, currency, device_id, ip_address, location</code>
                </div>

                <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-base-border bg-base-surface px-4 py-8 text-center text-sm text-text-secondary transition hover:border-accent hover:text-text-primary">
                  <Upload size={18} className="mr-2" />
                  <span>{uploadCustomerLoading ? 'Uploading…' : 'Upload customer CSV'}</span>
                  <input type="file" accept=".csv" onChange={importCustomers} className="hidden" />
                </label>

                <div className="rounded-md border border-base-border bg-base-bg p-3 text-xs text-text-secondary">
                  Customer CSV columns: <code>full_name, phone_number, email, national_id, occupation</code>
                </div>
              </div>
            </div>
          </div>
        </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-base-border bg-base-bg p-3 text-sm text-text-primary">
              <div className="text-xs uppercase tracking-wide text-text-muted">Customers available</div>
              <div className="mt-2 text-lg font-semibold">{customers.length}</div>
            </div>

            {/* Simulation Controls */}
            <div className="rounded-lg border border-base-border bg-base-bg p-3 text-sm text-text-primary space-y-3">
              <div className="text-xs uppercase tracking-wide text-text-muted">Simulation</div>
              <div className="flex flex-col gap-2">
                <div className="text-xs text-text-secondary">
                  Status: <span className={simulationOn ? 'font-semibold text-green-400' : 'text-text-muted'}>{simulationOn ? 'Running — mixing fraud & legitimate transactions' : 'Stopped'}</span>
                </div>
                <button
                  type="button"
                  onClick={toggleSimulation}
                  className={`w-full rounded-lg px-3 py-2 text-xs font-semibold text-white transition ${simulationOn ? 'bg-risk-critical hover:bg-risk-critical/90' : 'bg-accent hover:bg-accent-hover'}`}
                >
                  {simulationOn ? 'Stop Simulation' : 'Start Simulation'}
                </button>
                <p className="text-[11px] text-text-muted">
                  Each tick sends a transaction. ~40% of ticks use fraud patterns (large amount, foreign location, impossible travel) that the rule engine evaluates and may block.
                </p>
              </div>
            </div>

            {/* Simulation log */}
            <div className="rounded-lg border border-base-border bg-base-bg p-3 text-sm text-text-primary">
              <div className="text-xs uppercase tracking-wide text-text-muted mb-2">Live Simulation Log</div>
              <div className="h-36 overflow-y-auto space-y-0.5 font-mono text-[11px]">
                {simulationLog.length === 0 ? (
                  <div className="text-text-muted py-4 text-center">No simulated transactions yet.</div>
                ) : (
                  simulationLog.map((entry, index) => (
                    <div
                      key={index}
                      className={`leading-relaxed ${
                        entry.includes('BLOCKED') ? 'text-risk-critical' :
                        entry.includes('REVIEW') ? 'text-orange-400' :
                        entry.includes('error') ? 'text-red-400' :
                        'text-text-secondary'
                      }`}
                    >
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

function TransactionDetailPanel({ transaction: rawTxData, loading, onClose }) {
  const tx = rawTxData?.transaction || rawTxData || {}
  const layerEvals = rawTxData?.layer_evaluations || []
  const ruleEvals = rawTxData?.rule_evaluations || []

  const rScore = Number(tx.rule_score || 0)
  const mScore = Number(tx.ml_score || 0)
  const gScore = Number(tx.graph_score || 0)
  const bScore = Number(tx.behaviour_score || 0)

  const rContrib = (rScore * 0.40).toFixed(2)
  const mContrib = (mScore * 0.30).toFixed(2)
  const gContrib = (gScore * 0.15).toFixed(2)
  const bContrib = (bScore * 0.15).toFixed(2)
  const computedFinal = (Number(rContrib) + Number(mContrib) + Number(gContrib) + Number(bContrib)).toFixed(2)

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={onClose}>
      <div
        className="h-full w-full max-w-lg overflow-y-auto border-l border-base-border bg-base-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-base-border px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-text-primary">
            Transaction Detail & Explainability Audit
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-text-secondary hover:bg-base-raised hover:text-text-primary"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {loading || !tx.transaction_id ? (
          <div className="px-5 py-10 text-center text-sm text-text-muted">Loading detail audit…</div>
        ) : (
          <div className="p-5 space-y-6">
            {/* Header / Summary */}
            <div className="flex items-center justify-between gap-4 rounded-xl border border-base-border bg-base-bg p-4">
              <div className="flex items-center gap-4">
                <RiskRing score={tx.final_score} size={64} strokeWidth={6} />
                <div>
                  <div className="font-mono text-lg font-bold text-text-primary">
                    {tx.currency} {Number(tx.amount || 0).toLocaleString()}
                  </div>
                  <div className="mt-1">
                    <StatusPill status={tx.status} />
                  </div>
                </div>
              </div>
              <div className="text-right font-mono text-xs text-text-muted">
                Final Score: <span className="text-sm font-bold text-text-primary">{tx.final_score}</span> / 100
              </div>
            </div>

            {/* Metadata */}
            <div className="space-y-2 rounded-md border border-base-border bg-base-bg p-3 text-xs">
              <DetailRow label="Transaction ID" value={tx.transaction_id} mono />
              <DetailRow label="Sender" value={tx.sender_id} mono />
              <DetailRow label="Receiver" value={tx.receiver_id} mono />
              <DetailRow label="Timestamp" value={tx.timestamp ? new Date(tx.timestamp).toLocaleString() : 'N/A'} />
              {tx.location && <DetailRow label="Location" value={tx.location} />}
              {tx.ip_address && <DetailRow label="IP address" value={tx.ip_address} mono />}
            </div>

            {/* Layer Scores with Weights */}
            <div>
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-muted">
                1. Four Risk Detection Layer Scores
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <ScoreChip label="Rule (40%)" value={rScore} contrib={rContrib} />
                <ScoreChip label="ML (30%)" value={mScore} contrib={mContrib} />
                <ScoreChip label="Graph (15%)" value={gScore} contrib={gContrib} />
                <ScoreChip label="Behaviour (15%)" value={bScore} contrib={bContrib} />
              </div>
            </div>

            {/* Mathematical Score Calculation Formula */}
            <div>
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-muted">
                2. Decision Engine Mathematical Formula Calculation
              </div>
              <div className="rounded-md border border-base-border bg-base-bg p-3 text-xs font-mono space-y-1 text-text-primary">
                <div className="text-text-muted text-[11px] mb-2 font-sans">
                  Formula: Final Score = (0.40 × Rule) + (0.30 × ML) + (0.15 × Graph) + (0.15 × Behaviour)
                </div>
                <div className="flex justify-between border-b border-base-border/50 pb-1">
                  <span>(0.40 × {rScore}) Rule Contribution</span>
                  <span className="font-bold">+{rContrib}</span>
                </div>
                <div className="flex justify-between border-b border-base-border/50 pb-1">
                  <span>(0.30 × {mScore}) ML Model Contribution</span>
                  <span className="font-bold">+{mContrib}</span>
                </div>
                <div className="flex justify-between border-b border-base-border/50 pb-1">
                  <span>(0.15 × {gScore}) Graph PageRank Contribution</span>
                  <span className="font-bold">+{gContrib}</span>
                </div>
                <div className="flex justify-between border-b border-base-border/50 pb-1">
                  <span>(0.15 × {bScore}) Behaviour Anomaly Contribution</span>
                  <span className="font-bold">+{bContrib}</span>
                </div>
                <div className="flex justify-between pt-1 text-sm font-bold text-accent">
                  <span>Aggregated Final Risk Score</span>
                  <span>= {tx.final_score}</span>
                </div>
              </div>
            </div>

            {/* Layer Explanations Audit */}
            <div>
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-text-muted">
                3. Layer Explanations & Audit Trail
              </div>
              <div className="space-y-2">
                {layerEvals.length > 0 ? (
                  layerEvals.map((item) => (
                    <div key={item.evaluation_id} className="rounded-md border border-base-border bg-base-bg p-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-text-primary capitalize">
                        <span>Layer: {item.layer_name}</span>
                        <span className="font-mono text-text-secondary">Score: {item.score}</span>
                      </div>
                      <div className="mt-1 text-text-secondary">{item.explanation}</div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-md border border-base-border bg-base-bg p-3 text-xs text-text-muted">
                    • <b>Rule Layer:</b> Evaluates custom expert system parameters & threshold points.<br/>
                    • <b>ML Model Layer:</b> Scikit-learn RandomForestClassifier model inference.<br/>
                    • <b>Graph Layer:</b> PageRank network centrality over sender/receiver graph.<br/>
                    • <b>Behaviour Layer:</b> 24-hour transaction velocity & volume anomaly detection.
                  </div>
                )}
              </div>
            </div>

            {/* Decision Reason */}
            {tx.decision_reason && (
              <div>
                <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-text-muted">
                  4. Automated Decision Reason
                </div>
                <p className="rounded-md border border-base-border bg-base-bg p-3 text-xs font-medium text-text-primary">
                  {tx.decision_reason}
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

function ScoreChip({ label, value, contrib }) {
  return (
    <div className="rounded-md border border-base-border bg-base-bg py-2 px-1">
      <div className="font-mono text-sm font-bold text-text-primary">{Math.round(value || 0)}</div>
      {contrib && <div className="font-mono text-[10px] text-accent font-semibold">+{contrib} pts</div>}
      <div className="mt-0.5 text-[9px] uppercase tracking-wide text-text-muted">{label}</div>
    </div>
  )
}

