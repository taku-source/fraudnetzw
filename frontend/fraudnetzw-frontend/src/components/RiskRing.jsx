// The signature element of FraudNetZW: every risk score in the product —
// dashboard summary, table row, transaction detail — renders through this
// same ring, so an analyst's eye trains on one consistent shape for "risk"
// no matter where they encounter it.

const RISK_BANDS = [
  { max: 25, color: '#4A9B7F', label: 'Low' },
  { max: 50, color: '#D4A94D', label: 'Medium' },
  { max: 80, color: '#C4633F', label: 'High' },
  { max: Infinity, color: '#B8455C', label: 'Critical' },
]

function bandFor(score) {
  return RISK_BANDS.find((b) => score <= b.max) ?? RISK_BANDS[RISK_BANDS.length - 1]
}

export default function RiskRing({ score = 0, size = 56, strokeWidth = 5, showLabel = true }) {
  const clamped = Math.max(0, Math.min(100, score))
  const band = bandFor(clamped)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#2A323D"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={band.color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.5s ease' }}
          />
        </svg>
        <div
          className="absolute inset-0 flex items-center justify-center font-mono font-medium"
          style={{ fontSize: size * 0.28, color: band.color }}
        >
          {Math.round(clamped)}
        </div>
      </div>
      {showLabel && (
        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: band.color }}>
          {band.label}
        </span>
      )}
    </div>
  )
}

export { RISK_BANDS, bandFor }
