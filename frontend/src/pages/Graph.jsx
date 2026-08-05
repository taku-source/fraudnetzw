import { useEffect, useState, useRef } from 'react'
import Layout from '../components/Layout'
import { getGraphSummary, getGraphStats, getNodeTransactions, getNodeCounterparties } from '../lib/api'
import ForceGraph2D from 'react-force-graph-2d'

export default function Graph() {
  const [graph, setGraph] = useState({ nodes: [], edges: [] })
  const [stats, setStats] = useState({ nodes: [], edges: [] })
  const [loading, setLoading] = useState(true)
  const [selectedNode, setSelectedNode] = useState(null)
  const [nodeTxs, setNodeTxs] = useState([])
  const [nodeCounterparties, setNodeCounterparties] = useState([])
  const [minWeight, setMinWeight] = useState(1)
  const [reciprocalOnly, setReciprocalOnly] = useState(false)
  const [windowHours, setWindowHours] = useState(24)
  const fgRef = useRef()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([getGraphSummary(), getGraphStats()])
      .then(([summary, stats]) => {
        if (!cancelled) {
          setGraph(summary)
          setStats(stats)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Layout title="Graph" subtitle="Account relationships (recent transactions)">
      {loading ? (
        <div className="px-5 py-8 text-center text-sm text-text-muted">Loading…</div>
      ) : (
        <div className="p-5">
          <div className="flex gap-4">
              <div>
                <div className="mb-3 flex gap-2">
                  <label className="text-sm">Min weight</label>
                  <input type="number" className="rounded border px-2" value={minWeight} onChange={e => setMinWeight(Number(e.target.value))} />
                  <label className="text-sm">Reciprocal</label>
                  <input type="checkbox" checked={reciprocalOnly} onChange={e => setReciprocalOnly(e.target.checked)} />
                  <label className="text-sm">Window hours</label>
                  <input type="number" className="rounded border px-2" value={windowHours} onChange={e => setWindowHours(Number(e.target.value))} />
                  <button className="ml-2 rounded bg-accent px-3 py-1 text-sm" onClick={() => {
                    setLoading(true)
                    Promise.all([getGraphSummary({ min_weight: minWeight, reciprocal: reciprocalOnly, window_hours: windowHours }), getGraphStats({ min_weight: minWeight, reciprocal: reciprocalOnly, window_hours: windowHours })])
                      .then(([summary, statsData]) => { setGraph(summary); setStats(statsData) })
                      .finally(() => setLoading(false))
                  }}>Apply</button>
                </div>
                <div className="w-2/3 h-[600px] rounded-lg border bg-base-surface p-2">
                  <ForceGraph2D
                    ref={fgRef}
                    graphData={{ nodes: stats.nodes.map(n => ({ id: n.id, val: n.avg_final_score, pagerank: n.pagerank, in_degree: n.in_degree, out_degree: n.out_degree })), links: stats.edges.map(e => ({ source: e.source, target: e.target, weight: e.weight })) }}
                    nodeAutoColorBy={n => {
                      const score = n.avg_final_score || n.val || 0
                      if (score >= 80) return '#b91c1c'
                      if (score >= 50) return '#f97316'
                      return '#10b981'
                    }}
                    nodeLabel={n => `id: ${n.id}\npagerank: ${n.pagerank}\nin: ${n.in_degree} out: ${n.out_degree}\navg_score: ${n.val}`}
                    nodeVal={n => n.val}
                    linkDirectionalParticles={2}
                    linkWidth={l => Math.max(1, Math.log(l.weight + 1))}
                    onNodeClick={n => {
                      setSelectedNode(n.id)
                      getNodeTransactions(n.id, { window_hours: windowHours }).then(txs => setNodeTxs(txs))
                      getNodeCounterparties(n.id, { window_hours: windowHours }).then(items => setNodeCounterparties(items))
                    }}
                    width={800}
                    height={600}
                  />
                </div>
              </div>

            <div className="w-1/3 space-y-4">
              <div className="rounded-lg border bg-base-surface p-4">
                <h3 className="font-semibold">Selected node</h3>
                <div className="mt-2 text-sm text-text-secondary">{selectedNode || 'Click a node'}</div>
              </div>
              <div className="rounded-lg border bg-base-surface p-4 h-[400px] overflow-auto">
                <h4 className="font-semibold">Recent transactions</h4>
                {nodeTxs.length === 0 ? (
                  <div className="text-sm text-text-muted mt-2">No transactions</div>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {nodeTxs.map((t) => (
                      <li key={t.transaction_id} className="rounded border px-2 py-1">
                        <div className="font-mono text-xs text-text-secondary">{t.transaction_id}</div>
                        <div>{t.amount} {t.currency} — {t.status}</div>
                        <div className="text-xs text-text-muted">Score: {t.final_score}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-lg border bg-base-surface p-4 h-[200px] overflow-auto">
                <h4 className="font-semibold">Top counterparties</h4>
                {nodeCounterparties.length === 0 ? (
                  <div className="text-sm text-text-muted mt-2">No counterparties</div>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {nodeCounterparties.map((c) => (
                      <li key={c.counterparty} className="rounded border px-2 py-1 flex items-center justify-between">
                        <div className="truncate">{c.counterparty}</div>
                        <div className="ml-4 text-xs text-text-muted">{c.count} txs • score {c.avg_final_score}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  )
}
