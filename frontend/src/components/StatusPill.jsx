const STATUS_STYLES = {
  approved: { bg: 'bg-risk-low/15', text: 'text-risk-low', dot: 'bg-risk-low' },
  under_review: { bg: 'bg-risk-medium/15', text: 'text-risk-medium', dot: 'bg-risk-medium' },
  blocked: { bg: 'bg-risk-critical/15', text: 'text-risk-critical', dot: 'bg-risk-critical' },
  active: { bg: 'bg-emerald-500/15', text: 'text-emerald-600', dot: 'bg-emerald-600' },
  suspended: { bg: 'bg-orange-500/15', text: 'text-orange-600', dot: 'bg-orange-600' },
  disabled: { bg: 'bg-red-500/15', text: 'text-red-600', dot: 'bg-red-600' },
}

const STATUS_LABELS = {
  approved: 'Approved',
  under_review: 'Under review',
  blocked: 'Blocked',
  active: 'Active',
  suspended: 'Suspended',
  disabled: 'Disabled',
}

export default function StatusPill({ status }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.under_review
  const label = STATUS_LABELS[status] ?? status

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style.bg} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {label}
    </span>
  )
}
