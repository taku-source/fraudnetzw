import { useEffect, useState } from 'react'
import { Plus, Upload } from 'lucide-react'
import Layout from '../components/Layout'
import { listCustomers, createCustomer, importCustomersCsv } from '../lib/api'

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [form, setForm] = useState({ full_name: '', phone_number: '', email: '', national_id: '', occupation: '' })
  const [createLoading, setCreateLoading] = useState(false)
  const [csvLoading, setCsvLoading] = useState(false)
  const [importResult, setImportResult] = useState(null)

  useEffect(() => {
    refresh()
  }, [])

  async function refresh() {
    setLoading(true)
    setError(null)
    try {
      const data = await listCustomers()
      setCustomers(data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not load customers')
    } finally {
      setLoading(false)
    }
  }

  async function handleCreate(e) {
    e.preventDefault()
    setCreateLoading(true)
    setError(null)
    try {
      await createCustomer(form)
      setForm({ full_name: '', phone_number: '', email: '', national_id: '', occupation: '' })
      await refresh()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create customer')
    } finally {
      setCreateLoading(false)
    }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setCsvLoading(true)
    setImportResult(null)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await importCustomersCsv(formData)
      setImportResult(res)
      await refresh()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not import customers CSV')
    } finally {
      setCsvLoading(false)
      e.target.value = ''
    }
  }

  return (
    <Layout title="Customers" subtitle="Manage customer records and bulk import">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-base-border bg-base-surface p-4">
          <h2 className="text-sm font-semibold text-text-primary">Create customer</h2>
          <p className="mt-1 text-xs text-text-secondary">Add a single customer record.</p>
          <form onSubmit={handleCreate} className="mt-4 grid gap-3">
            <input required placeholder="Full name" value={form.full_name} onChange={(e)=>setForm({...form, full_name: e.target.value})} className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm" />
            <input required placeholder="Phone number" value={form.phone_number} onChange={(e)=>setForm({...form, phone_number: e.target.value})} className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm" />
            <input placeholder="Email" value={form.email} onChange={(e)=>setForm({...form, email: e.target.value})} className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm" />
            <input placeholder="National ID" value={form.national_id} onChange={(e)=>setForm({...form, national_id: e.target.value})} className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm" />
            <input placeholder="Occupation" value={form.occupation} onChange={(e)=>setForm({...form, occupation: e.target.value})} className="w-full rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm" />
            {error && <div className="text-xs text-risk-critical">{error}</div>}
            <button type="submit" disabled={createLoading} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
              <Plus size={14} /> {createLoading ? 'Creating…' : 'Create customer'}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-base-border bg-base-surface p-4">
          <h2 className="text-sm font-semibold text-text-primary">Bulk import customers</h2>
          <p className="mt-1 text-xs text-text-secondary">Upload a CSV with columns: full_name,phone_number,email,national_id,occupation</p>
          <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-base-border bg-base-bg px-4 py-3 text-sm text-text-secondary">
            <Upload size={16} />
            <span>{csvLoading ? 'Uploading…' : 'Upload customer CSV'}</span>
            <input type="file" accept=".csv" onChange={handleImport} className="hidden" />
          </label>
          {importResult && (
            <div className="mt-4 rounded-md border border-base-border bg-base-bg p-3 text-sm">
              <div>Created: {importResult.created_count}</div>
              {importResult.errors && importResult.errors.length > 0 && (
                <div className="mt-2 text-xs text-risk-critical">Errors: {importResult.errors.length}. See console for details.</div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-base-border bg-base-surface p-4">
        <h3 className="text-sm font-semibold text-text-primary">Customer list</h3>
        <div className="mt-3 overflow-x-auto">
          {loading ? (
            <div className="text-sm text-text-muted">Loading…</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-text-muted">
                  <th className="px-2 py-2">Full name</th>
                  <th className="px-2 py-2">Phone</th>
                  <th className="px-2 py-2">Email</th>
                  <th className="px-2 py-2">Occupation</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.user_id} className="border-t border-base-border">
                    <td className="px-2 py-2">{c.full_name}</td>
                    <td className="px-2 py-2">{c.phone_number}</td>
                    <td className="px-2 py-2">{c.email}</td>
                    <td className="px-2 py-2">{c.occupation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  )
}
