import { useEffect, useState } from 'react'
import { Download, FileText, Calendar, RefreshCcw } from 'lucide-react'
import Layout from '../components/Layout'
import { getDailyReport, getWeeklyReport, getMonthlyReport } from '../lib/api'

const TODAY = new Date().toISOString().slice(0, 10)
const WEEK_START = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
const MONTH_START = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

export default function Reports() {
  const [reportType, setReportType] = useState('daily')
  const [dateInput, setDateInput] = useState(TODAY)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [exportLoading, setExportLoading] = useState(false)

  async function loadReport() {
    setLoading(true)
    setError(null)
    try {
      let data
      if (reportType === 'daily') {
        data = await getDailyReport(dateInput)
      } else if (reportType === 'weekly') {
        data = await getWeeklyReport(dateInput)
      } else {
        data = await getMonthlyReport(dateInput)
      }
      setReport(data)
    } catch {
      setError('Could not generate report. Ensure there is data for the selected period.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReport()
  }, [])

  function exportCsv() {
    if (!report) return
    setExportLoading(true)
    try {
      const rows = [
        ['Metric', 'Value'],
        ['Report type', report.report_type],
        ['Period start', report.period_start],
        ['Period end', report.period_end],
        ['Total transactions', report.total_transactions],
        ['Blocked', report.total_blocked],
        ['Under review', report.total_under_review],
        ['Approved', report.total_approved],
        ['Average risk score', report.avg_final_score],
      ]
      if (report.top_rules && report.top_rules.length) {
        rows.push([])
        rows.push(['Top rules'])
        rows.push(['Rule ID', 'Trigger count'])
        for (const rule of report.top_rules) {
          rows.push([rule.rule_id, rule.trigger_count])
        }
      }
      const csv = rows.map((r) => r.join(',')).join('\n')
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${report.report_type}-report-${report.period_start?.slice(0, 10) || 'export'}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } finally {
      setExportLoading(false)
    }
  }

  function exportPdf() {
    if (!report) return
    setExportLoading(true)
    try {
      const printWindow = window.open('', '_blank')
      const content = `
        <html>
          <head><title>${report.report_type} report</title></head>
          <body style="font-family: Arial, sans-serif; padding: 40px;">
            <h1>${report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)} Fraud Report</h1>
            <p><strong>Period:</strong> ${report.period_start} — ${report.period_end}</p>
            <table border="1" cellpadding="6" cellspacing="0" style="border-collapse: collapse; width: 100%; margin-top: 20px;">
              <tr><th>Metric</th><th>Value</th></tr>
              <tr><td>Total transactions</td><td>${report.total_transactions}</td></tr>
              <tr><td>Blocked</td><td>${report.total_blocked}</td></tr>
              <tr><td>Under review</td><td>${report.total_under_review}</td></tr>
              <tr><td>Approved</td><td>${report.total_approved}</td></tr>
              <tr><td>Average risk score</td><td>${report.avg_final_score}</td></tr>
            </table>
            ${report.top_rules?.length ? `
              <h2 style="margin-top: 30px;">Top triggered rules</h2>
              <table border="1" cellpadding="6" cellspacing="0" style="border-collapse: collapse; width: 100%;">
                <tr><th>Rule ID</th><th>Trigger count</th></tr>
                ${report.top_rules.map(r => `<tr><td>${r.rule_id}</td><td>${r.trigger_count}</td></tr>`).join('')}
              </table>
            ` : ''}
          </body>
        </html>
      `
      printWindow.document.write(content)
      printWindow.document.close()
      printWindow.print()
    } finally {
      setExportLoading(false)
    }
  }

  return (
    <Layout
      title="Reports"
      subtitle="Generate and export daily, weekly, and monthly fraud reports"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={loadReport}
            className="inline-flex items-center gap-2 rounded-md border border-base-border bg-base-surface px-3 py-2 text-xs font-medium text-text-primary transition hover:bg-base-raised"
          >
            <RefreshCcw size={14} />
            Refresh
          </button>
          {report && (
            <>
              <button
                onClick={exportCsv}
                disabled={exportLoading}
                className="inline-flex items-center gap-2 rounded-md border border-base-border bg-base-surface px-3 py-2 text-xs font-medium text-text-primary transition hover:bg-base-raised disabled:opacity-60"
              >
                <Download size={14} />
                Export CSV
              </button>
              <button
                onClick={exportPdf}
                disabled={exportLoading}
                className="inline-flex items-center gap-2 rounded-md border border-base-border bg-base-surface px-3 py-2 text-xs font-medium text-text-primary transition hover:bg-base-raised disabled:opacity-60"
              >
                <FileText size={14} />
                Export PDF
              </button>
            </>
          )}
        </div>
      }
    >
      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-md border border-risk-critical/30 bg-risk-critical/10 px-4 py-3 text-sm text-risk-critical">
          {error}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-end gap-4 rounded-lg border border-base-border bg-base-surface p-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-text-secondary">Report type</label>
          <select
            value={reportType}
            onChange={(e) => {
              setReportType(e.target.value)
              setDateInput(e.target.value === 'daily' ? TODAY : e.target.value === 'weekly' ? WEEK_START : MONTH_START)
            }}
            className="rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-text-secondary">Date</label>
          <input
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="rounded-md border border-base-border bg-base-bg px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
        <button
          onClick={loadReport}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-60"
        >
          <Calendar size={14} />
          Generate
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-text-muted">Generating report…</div>
      ) : report ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-base-border bg-base-surface p-5">
            <div className="text-xs uppercase tracking-wide text-text-muted">Total transactions</div>
            <div className="mt-2 text-2xl font-semibold text-text-primary">{report.total_transactions}</div>
          </div>
          <div className="rounded-lg border border-base-border bg-base-surface p-5">
            <div className="text-xs uppercase tracking-wide text-text-muted">Blocked</div>
            <div className="mt-2 text-2xl font-semibold text-risk-critical">{report.total_blocked}</div>
          </div>
          <div className="rounded-lg border border-base-border bg-base-surface p-5">
            <div className="text-xs uppercase tracking-wide text-text-muted">Under review</div>
            <div className="mt-2 text-2xl font-semibold text-risk-medium">{report.total_under_review}</div>
          </div>
          <div className="rounded-lg border border-base-border bg-base-surface p-5">
            <div className="text-xs uppercase tracking-wide text-text-muted">Approved</div>
            <div className="mt-2 text-2xl font-semibold text-risk-low">{report.total_approved}</div>
          </div>
          <div className="rounded-lg border border-base-border bg-base-surface p-5 lg:col-span-2">
            <div className="text-xs uppercase tracking-wide text-text-muted">Average risk score</div>
            <div className="mt-2 text-2xl font-semibold text-text-primary">{report.avg_final_score}</div>
          </div>
        </div>
      ) : (
        <div className="py-10 text-center text-sm text-text-muted">Select a period and click Generate.</div>
      )}
    </Layout>
  )
}
