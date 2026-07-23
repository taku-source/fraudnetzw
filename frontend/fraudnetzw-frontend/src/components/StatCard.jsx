export default function StatCard({ label, value, icon: Icon, tone = 'default', hint }) {
  const toneStyles = {
    default: 'text-text-primary',
    low: 'text-risk-low',
    medium: 'text-risk-medium',
    high: 'text-risk-high',
    critical: 'text-risk-critical',
  }

  return (
    <div className="rounded-lg border border-base-border bg-base-surface p-5">
      <div className="flex items-start justify-between">
        <span className="text-sm text-text-secondary">{label}</span>
        {Icon && <Icon size={16} className="text-text-muted" />}
      </div>
      <div className={`mt-2 font-mono text-2xl font-medium ${toneStyles[tone]}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-text-muted">{hint}</div>}
    </div>
  )
}
