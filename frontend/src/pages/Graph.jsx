import { useEffect, useState, useRef, useMemo, useCallback } from 'react'
import Layout from '../components/Layout'
import { getGraphSummary, getGraphStats, getNodeTransactions, getNodeCounterparties } from '../lib/api'
import ForceGraph2D from 'react-force-graph-2d'
import { Filter, RefreshCw, Layers, ArrowRight, UserCheck, Activity } from 'lucide-react'

export default function Graph() {
  const [stats, setStats] = useState({ nodes: [], edges: [] })
  const [loading, setLoading] = useState(true)
  const [selectedNode, setSelectedNode] = useState(null)
  const [nodeTxs, setNodeTxs] = useState([])
  const [nodeTxLoading, setNodeTxLoading] = useState(false)
  const [nodeTxError, setNodeTxError] = useState(null)
  const [nodeCounterparties, setNodeCounterparties] = useState([])
  const [hoveredNode, setHoveredNode] = useState(null)
  const hoveredNodeRef = useRef(null)
  const [minWeight, setMinWeight] = useState(1)
  const [reciprocalOnly, setReciprocalOnly] = useState(false)
  const [windowHours, setWindowHours] = useState(24)
  const fgRef = useRef()

  const fetchGraphData = (mw = minWeight, rec = reciprocalOnly, wh = windowHours) => {
    setLoading(true)
    Promise.all([
      getGraphSummary({ min_weight: mw, reciprocal: rec, window_hours: wh }),
      getGraphStats({ min_weight: mw, reciprocal: rec, window_hours: wh }),
    ])
      .then(([, statsData]) => {
        setStats(statsData)
      })
      .catch((err) => console.error('Failed to load graph data:', err))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchGraphData(1, false, 24)
  }, [])

  const handleNodeClick = useCallback((node) => {
    console.debug('Graph: node clicked', node?.id)
    setSelectedNode(node)
    // load counterparties for inspector; transactions are loaded by the effect below
    getNodeCounterparties(node.id, { window_hours: windowHours }).then(setNodeCounterparties).catch(() => setNodeCounterparties([]))
    // center the view on the clicked node and slightly zoom in, then spread nearby nodes
    try {
      const fg = fgRef.current
      if (fg && node && typeof node.x === 'number' && typeof node.y === 'number') {
        // center and zoom for visibility
        if (typeof fg.centerAt === 'function') fg.centerAt(node.x, node.y, 400)
        if (typeof fg.zoom === 'function') fg.zoom(Math.max(0.8, Math.min(2, 1.4)), 400)

        // nudge nearby nodes away from the clicked node to make space
        const graph = fg.graphData && fg.graphData()
        if (graph && Array.isArray(graph.nodes)) {
          const nodes = graph.nodes
          const padding = 12
          const extraSpread = 20
          const clickedRadius = Math.max(12, (Math.max(3, Number(node.avg_final_score || node.val || 0) / 10)))
          for (const n of nodes) {
            if (!n || n.id === node.id) continue
            if (typeof n.x !== 'number' || typeof n.y !== 'number') continue
            const dx = n.x - node.x
            const dy = n.y - node.y
            let dist = Math.sqrt(dx * dx + dy * dy) || 1e-6
            const r = Math.max(12, (Math.max(3, Number(n.avg_final_score || n.val || 0) / 10)))
            const desired = clickedRadius + r + padding + extraSpread
            if (dist < desired) {
              const nx = dx / dist
              const ny = dy / dist
              const push = (desired - dist) * 1.4
              n.x += nx * push
              n.y += ny * push
            }
          }
        }
      }
    } catch (e) {
      // ignore UI centering/spread errors
    }
  }, [windowHours])

  const handleNodeHover = useCallback((node) => {
    const id = node ? node.id : null
    if (hoveredNodeRef.current !== id) {
      hoveredNodeRef.current = id
      setHoveredNode(node || null)
      try {
        const canvas = fgRef?.current?.canvas()
        if (canvas) canvas.style.cursor = node ? 'pointer' : 'default'
      } catch (e) {
        // ignore
      }
    }
  }, [])

  // Whenever the selected node or time window changes, (re)load its recent transactions
  useEffect(() => {
    if (!selectedNode) {
      setNodeTxs([])
      return
    }
    let cancelled = false
    // clear while loading so UI shows a spinner
    setNodeTxs([])
    setNodeTxError(null)
    setNodeTxLoading(true)
    console.debug('Graph: fetching node transactions for', selectedNode?.id, 'windowHours=', windowHours)
    getNodeTransactions(selectedNode.id, { window_hours: windowHours })
      .then((data) => {
        console.debug('Graph: node transactions response', data)
        if (!cancelled) setNodeTxs(data)
      })
      .catch((err) => {
        console.error('Graph: failed to fetch node transactions', err)
        if (!cancelled) setNodeTxError(err?.message || 'Failed to load transactions')
      })
      .finally(() => {
        if (!cancelled) setNodeTxLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedNode, windowHours])

  const formattedGraphData = useMemo(() => ({
    nodes: (stats.nodes || []).map((n) => ({
      id: n.id,
      val: Number(n.avg_final_score || 0),
      avg_final_score: Number(n.avg_final_score || 0),
      pagerank: Number(n.pagerank || 0),
      in_degree: n.in_degree || 0,
      out_degree: n.out_degree || 0,
    })),
    links: (stats.edges || []).map((e) => ({
      source: e.source,
      target: e.target,
      weight: Number(e.weight || 1),
    })),
  }), [stats])

  return (
    <Layout title="Graph Topology" subtitle="Visual account relationships & money flow network">
      <div className="p-5 space-y-4">
        {/* Controls Toolbar & Color Legend */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-base-border bg-base-surface p-4">
          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-text-secondary">
              <Filter size={14} className="text-accent" />
              <span>Filters:</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-md border border-base-border bg-base-bg px-2.5 py-1.5">
              <label htmlFor="minWeight" className="text-text-muted">Min Transfers:</label>
              <input
                id="minWeight"
                type="number"
                min="1"
                max="50"
                className="w-12 bg-transparent text-center font-mono font-medium text-text-primary focus:outline-none"
                value={minWeight}
                onChange={(e) => setMinWeight(Number(e.target.value))}
              />
            </div>

            <div className="flex items-center gap-1.5 rounded-md border border-base-border bg-base-bg px-2.5 py-1.5">
              <label htmlFor="windowHours" className="text-text-muted">Time Window:</label>
              <select
                id="windowHours"
                className="bg-transparent font-medium text-text-primary focus:outline-none"
                value={windowHours}
                onChange={(e) => setWindowHours(Number(e.target.value))}
              >
                <option value={6}>Last 6 Hours</option>
                <option value={24}>Last 24 Hours</option>
                <option value={72}>Last 3 Days</option>
                <option value={168}>Last 7 Days</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-base-border bg-base-bg px-2.5 py-1.5 text-text-secondary hover:text-text-primary">
              <input
                type="checkbox"
                checked={reciprocalOnly}
                onChange={(e) => setReciprocalOnly(e.target.checked)}
                className="rounded text-accent focus:ring-0"
              />
              <span>Reciprocal Only</span>
            </label>

            <button
              type="button"
              onClick={() => fetchGraphData(minWeight, reciprocalOnly, windowHours)}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition hover:bg-accent-hover"
            >
              <RefreshCw size={13} />
              <span>Apply Filters</span>
            </button>
          </div>

          {/* Color Legend */}
          <div className="flex items-center gap-4 border-l border-base-border pl-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#ef4444]" />
              <span className="font-medium text-text-primary">High Risk (≥80)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#f97316]" />
              <span className="font-medium text-text-primary">Medium Risk (40-79)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#10b981]" />
              <span className="font-medium text-text-primary">Low Risk (&lt;40)</span>
            </div>
          </div>
        </div>

        {/* Main Graph & Inspector Grid */}
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Canvas Wrapper */}
          <div className="flex-1 relative rounded-xl border border-base-border bg-base-surface overflow-hidden h-[620px]">
            {loading ? (
              <div className="flex h-full items-center justify-center text-sm text-text-muted">
                Rendering Graph Network Topology…
              </div>
            ) : (
              <ForceGraph2D
                ref={fgRef}
                graphData={formattedGraphData}
                // Node styling
                nodeColor={(n) => {
                  const score = Number(n.avg_final_score || n.val || 0)
                  if (score >= 80) return '#ef4444' // Red
                  if (score >= 40) return '#f97316' // Orange
                  return '#10b981'                   // Green
                }}
                // visual node size slightly smaller so links remain visible
                nodeRelSize={8}
                nodeVal={(n) => Math.max(3, Number(n.avg_final_score || 0) / 10)}
                // enlarge pointer hit area so small/overlapped nodes remain clickable (larger than visual radius)
                nodePointerAreaPaint={(node, color, ctx) => {
                  const rHit = Math.max(18, (node.__r || (Math.max(3, Number(node.avg_final_score || 0) / 10))))
                  ctx.fillStyle = color
                  ctx.beginPath()
                  ctx.arc(node.x, node.y, rHit, 0, 2 * Math.PI, false)
                  ctx.fill()
                }}
                // draw nodes with a subtle stroke so links are still visible when nodes overlap
                nodeCanvasObject={(node, ctx, globalScale) => {
                  const rVis = Math.max(6, (node.__r || (Math.max(3, Number(node.avg_final_score || 0) / 10))))
                  ctx.fillStyle = (node && node.__color) || ((Number(node.avg_final_score || node.val || 0) >= 80) ? '#ef4444' : (Number(node.avg_final_score || node.val || 0) >= 40) ? '#f97316' : '#10b981')
                  ctx.beginPath()
                  ctx.arc(node.x, node.y, rVis, 0, 2 * Math.PI, false)
                  ctx.fill()
                  ctx.lineWidth = Math.max(1, 1.5 / globalScale)
                  ctx.strokeStyle = 'rgba(15,23,42,0.6)'
                  ctx.stroke()
                }}
                nodeLabel={(n) => `Account ID: ${n.id}\nAverage Risk Score: ${n.avg_final_score}\nPageRank: ${n.pagerank}\nIncoming Transfers: ${n.in_degree} | Outgoing: ${n.out_degree}`}
                // Link / Edge styling
                // make links brighter and slightly thicker so paths remain visible under/near nodes
                linkColor={() => '#93c5fd'}
                // increase link distance so nodes space out more (4x larger)
                linkDistance={(l) => Math.max(240, (Number(l.weight || 1) * 80))}
                // make links moderately weak so nodes repel more
                linkStrength={0.05}
                // slightly lower velocity decay so simulation settles more smoothly
                d3VelocityDecay={0.35}
                // slightly slower alpha decay to allow more layout time
                d3AlphaDecay={0.02}
                linkWidth={(l) => Math.max(2.2, Math.log(Number(l.weight || 1) + 1) * 3)}
                linkDirectionalArrowLength={8}
                linkDirectionalArrowRelPos={0.9}
                linkDirectionalArrowColor={() => '#60a5fa'}
                linkDirectionalParticles={4}
                linkDirectionalParticleSpeed={0.008}
                linkDirectionalParticleWidth={2}
                linkDirectionalParticleColor={() => '#60a5fa'}
                onNodeClick={handleNodeClick}
                onNodeHover={handleNodeHover}
                onEngineTick={() => {
                  try {
                    const fg = fgRef.current
                    if (!fg) return
                    const nodes = (fg.graphData && fg.graphData().nodes) || []
                    const padding = 6 // extra space between nodes
                    const nodeRadius = (n) => Math.max(12, (Math.max(3, Number(n.avg_final_score || n.val || 0) / 10)))
                    for (let i = 0; i < nodes.length; i++) {
                      for (let j = i + 1; j < nodes.length; j++) {
                        const a = nodes[i]
                        const b = nodes[j]
                        if (a.x == null || b.x == null) continue
                        const dx = a.x - b.x
                        const dy = a.y - b.y
                        let dist = Math.sqrt(dx * dx + dy * dy)
                        if (dist === 0) {
                          // jitter slightly to avoid divide-by-zero
                          a.x += (Math.random() - 0.5) * 1e-6
                          a.y += (Math.random() - 0.5) * 1e-6
                          dist = 1e-6
                        }
                        const desired = nodeRadius(a) + nodeRadius(b) + padding
                        if (dist < desired) {
                          const overlap = (desired - dist) / 2
                          const nx = dx / dist
                          const ny = dy / dist
                          a.x += nx * overlap
                          a.y += ny * overlap
                          b.x -= nx * overlap
                          b.y -= ny * overlap
                        }
                      }
                    }
                  } catch (e) {
                    // swallow occasional engine access errors
                  }
                }}
                backgroundColor="#0f172a"
                style={{ cursor: 'default' }}
              />
            )}
          </div>

          {/* Inspector Panel */}
          <div className="w-full lg:w-96 space-y-4">
            {/* Selected Node Header */}
            <div className="rounded-xl border border-base-border bg-base-surface p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                <UserCheck size={14} className="text-accent" />
                <span>Selected Account Node</span>
              </div>
              {selectedNode ? (
                <div className="space-y-2">
                  <div className="font-mono text-xs font-bold text-text-primary break-all bg-base-bg p-2 rounded border border-base-border">
                    {selectedNode.id}
                  </div>
                  {hoveredNode && hoveredNode.id && hoveredNode.id !== selectedNode.id ? (
                    <div className="text-[11px] text-text-muted">Hover: <span className="font-mono text-[11px] text-text-primary">{hoveredNode.id}</span></div>
                  ) : null}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded border border-base-border bg-base-bg py-1.5">
                      <div className="font-bold text-text-primary">{selectedNode.avg_final_score}</div>
                      <div className="text-[10px] text-text-muted">Avg Risk</div>
                    </div>
                    <div className="rounded border border-base-border bg-base-bg py-1.5">
                      <div className="font-bold text-text-primary">{selectedNode.in_degree}</div>
                      <div className="text-[10px] text-text-muted">In Degree</div>
                    </div>
                    <div className="rounded border border-base-border bg-base-bg py-1.5">
                      <div className="font-bold text-text-primary">{selectedNode.out_degree}</div>
                      <div className="text-[10px] text-text-muted">Out Degree</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-base-border bg-base-bg p-4 text-center text-xs text-text-muted">
                  Click any node circle in the graph to inspect account network relationships & transaction history.
                </div>
              )}
            </div>

            {/* Recent Transactions List */}
            <div className="rounded-xl border border-base-border bg-base-surface p-4 space-y-2 h-[260px] flex flex-col">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                <Activity size={14} className="text-accent" />
                <span>Recent Account Transactions ({nodeTxs.length})</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {nodeTxLoading ? (
                  <div className="py-8 text-center text-xs text-text-muted">Loading transactions…</div>
                ) : nodeTxError ? (
                  <div className="py-6 px-3 text-center text-xs text-risk-critical">Error loading transactions: {nodeTxError}</div>
                ) : nodeTxs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-text-muted">No transactions recorded for selected node.</div>
                ) : (
                  nodeTxs.map((t) => (
                    <div key={t.transaction_id} className="rounded border border-base-border bg-base-bg p-2 text-xs space-y-1">
                      <div className="flex items-center justify-between font-mono font-bold text-text-primary">
                        <span>{t.currency} {Number(t.amount || 0).toLocaleString()}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${t.status === 'blocked' ? 'bg-risk-critical/20 text-risk-critical' : t.status === 'under_review' ? 'bg-orange-500/20 text-orange-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                          {t.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-text-muted text-[11px]">
                        <span className="font-mono text-[10px] truncate max-w-[160px]">{t.transaction_id}</span>
                        <span>Score: <b className="text-text-primary">{t.final_score}</b></span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Top Counterparties List */}
            <div className="rounded-xl border border-base-border bg-base-surface p-4 space-y-2 h-[200px] flex flex-col">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                <Layers size={14} className="text-accent" />
                <span>Top Counterparties ({nodeCounterparties.length})</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {nodeCounterparties.length === 0 ? (
                  <div className="py-6 text-center text-xs text-text-muted">
                    No counterparties found.
                  </div>
                ) : (
                  nodeCounterparties.map((c) => (
                    <button
                      key={c.counterparty}
                      type="button"
                      onClick={() => {
                        const found = (formattedGraphData.nodes || []).find((n) => String(n.id) === String(c.counterparty))
                        setSelectedNode(found || { id: c.counterparty, avg_final_score: c.avg_final_score, in_degree: 0, out_degree: 0 })
                        getNodeCounterparties(c.counterparty, { window_hours: windowHours }).then(setNodeCounterparties).catch(() => setNodeCounterparties([]))
                      }}
                      className="w-full text-left flex items-center justify-between rounded border border-base-border bg-base-bg p-2 text-xs cursor-pointer"
                    >
                      <div className="font-mono text-[11px] text-text-primary truncate max-w-[180px]">
                        {c.counterparty}
                      </div>
                      <div className="text-right text-[11px] text-text-muted">
                        <div><b>{c.count}</b> transfers</div>
                        <div>Avg: <b className="text-text-primary">{c.avg_final_score}</b></div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}
