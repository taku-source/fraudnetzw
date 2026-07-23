import { useEffect, useState } from 'react'
import { Plus, X, Power, PowerOff } from 'lucide-react'
import Layout from '../components/Layout'
import { listRules, createRule, updateRule, disableRule } from '../lib/api'

const CATEGORIES = [
  'amount',
  'frequency',
  'device',
  'location',
  'sim',
  'authentication',
  'recipient',
  'behaviour',
]

const SEVERITIES = ['low', 'medium', 'high', 'critical']

const SEVERITY_COLOR = {
  low: 'text-risk-low',
  medium: 'text-risk-medium',
  high: 'text-risk-high',
  critical: 'text-risk-critical',
}

export default function Rules() {
  const [rules, setRules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)

  function refresh() {
    setLoading(true)
    listRules()
      .then(setRules)
      .catch(() => setError('Could not load fraud rules from the API.'))
      .finally(() => setLoading(false))
  }

  useEffect(refresh, [])

  async function handleToggle(rule) {
    try {
      if (rule.is_active) {
        await disableRule(rule.rule_id)
      } else {
        await updateRule(rule.rule_id, { is_active: true })
      }
      refresh()
    } catch {
      setError('Could not update that rule. You may need administrator access.')
    }
  }

  const grouped = CATEGORIES.map((cat) => ({
    category: cat,
    items: rules.filter((r) => r.category === cat),
  })).filter((g) => g.items.length > 0)

  return (
    <Layout
      title="Fraud rules"
      subtitle="Configure the Layer 1 rule engine — every rule evaluates on each transaction"
      actions={
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          <Plus size={15} />
          New rule
        </button>
      }
    >
      {error && (
        <div className="mb-4 rounded-md border border-risk-critical/30 bg-risk-critical/10 px-4 py-3 text-sm text-risk-critical">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-text-muted">Loading rules…</div>
      ) : rules.length === 0 ? (
        <div className="rounded-lg border border-base-border bg-base-surface py-10 text-center text-sm text-text-muted">
          No fraud rules configured yet. Create your first rule to start scoring transactions.
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <div key={group.category}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                {group.category}
              </h3>
              <div className="overflow-hidden rounded-lg border border-base-border bg-base-surface">
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-base-border">
                    {group.items.map((rule) => (
                      <tr key={rule.rule_id} className={rule.is_active ? '' : 'opacity-50'}>
                        <td className="px-5 py-3">
                          <div className="text-text-primary">{rule.name}</div>
                          <div className="mt-0.5 text-xs text-text-muted">{rule.description}</div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`text-xs font-medium uppercase ${SEVERITY_COLOR[rule.severity] || 'text-text-secondary'}`}>
                            {rule.severity}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-xs text-text-secondary">
                          {rule.points} pts
                        </td>
                        <td className="px-4 py-3 text-center text-xs text-text-muted">
                          v{rule.version}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {rule.is_hard_block && (
                            <span className="rounded-full bg-risk-critical/15 px-2 py-0.5 text-[10px] font-medium uppercase text-risk-critical">
                              Hard block
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => handleToggle(rule)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-base-border px-2.5 py-1.5 text-xs text-text-secondary hover:bg-base-raised hover:text-text-primary"
                          >
                            {rule.is_active ? <PowerOff size={13} /> : <Power size={13} />}
                            {rule.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <NewRuleModal
          onClose={() => setShowForm(false)}
          onCreated={() => {
            setShowForm(false)
            refresh()
          }}
        />
      )}
    </Layout>
  )
}

function NewRuleModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    category: 'amount',
    rule_type: '',
    description: '',
    severity: 'medium',
    confidence: 70,
    points: 15,
    is_hard_block: false,
    conditionText: '{}',
  })
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError(null)

    let condition_json
    try {
      condition_json = JSON.parse(form.conditionText)
    } catch {
      setFormError('Condition must be valid JSON, e.g. {"amount_threshold": 5000}')
      return
    }

    setSubmitting(true)
    try {
      await createRule({
        name: form.name,
        category: form.category,
        rule_type: form.rule_type,
        description: form.description,
        severity: form.severity,
        confidence: Number(form.confidence),
        points: Number(form.points),
        is_hard_block: form.is_hard_block,
        is_active: true,
        cooldown_seconds: 0,
        condition_json,
      })
      onCreated()
    } catch (err) {
      setFormError(
        err.response?.status === 403
          ? 'Only administrators can create fraud rules.'
          : 'Could not create that rule. Check the fields and try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 px-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-lg border border-base-border bg-base-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-base-border px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-text-primary">New fraud rule</h2>
          <button onClick={onClose} className="rounded-md p-1.5 text-text-secondary hover:bg-base-raised">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[70vh] overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" className="col-span-2">
              <input
                required
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="e.g. Unusually Large Transaction"
                className="input"
              />
            </Field>

            <Field label="Category">
              <select value={form.category} onChange={(e) => update('category', e.target.value)} className="input">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Rule type key">
              <input
                required
                value={form.rule_type}
                onChange={(e) => update('rule_type', e.target.value)}
                placeholder="large_amount"
                className="input font-mono"
              />
            </Field>

            <Field label="Description" className="col-span-2">
              <input
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="What this rule detects"
                className="input"
              />
            </Field>

            <Field label="Severity">
              <select value={form.severity} onChange={(e) => update('severity', e.target.value)} className="input">
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Confidence (0–100)">
              <input
                type="number"
                min={0}
                max={100}
                value={form.confidence}
                onChange={(e) => update('confidence', e.target.value)}
                className="input"
              />
            </Field>

            <Field label="Points">
              <input
                type="number"
                min={0}
                value={form.points}
                onChange={(e) => update('points', e.target.value)}
                className="input"
              />
            </Field>

            <Field label="Hard block">
              <label className="mt-1.5 flex items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={form.is_hard_block}
                  onChange={(e) => update('is_hard_block', e.target.checked)}
                  className="h-4 w-4 rounded border-base-border bg-base-bg accent-accent"
                />
                Blocks immediately when triggered
              </label>
            </Field>

            <Field label="Condition (JSON)" className="col-span-2">
              <textarea
                value={form.conditionText}
                onChange={(e) => update('conditionText', e.target.value)}
                rows={3}
                placeholder='{"amount_threshold": 5000}'
                className="input font-mono"
              />
              <p className="mt-1 text-xs text-text-muted">
                Must match the fields the rule_type checker expects — see rule_engine.py.
              </p>
            </Field>
          </div>

          {formError && (
            <div className="mt-3 rounded-md bg-risk-critical/10 px-3 py-2 text-xs text-risk-critical">
              {formError}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-base-border px-4 py-2 text-sm text-text-secondary hover:bg-base-raised"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting ? 'Creating…' : 'Create rule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({ label, children, className = '' }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-medium text-text-secondary">{label}</label>
      {children}
    </div>
  )
}
