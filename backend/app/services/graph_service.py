from typing import Optional

try:
    import networkx as nx
except Exception:
    nx = None

from sqlalchemy.orm import Session

from app.config import settings
from app.models.transaction import Transaction


def _load_recent_transactions(db: Session, limit: int = 2000):
    return (
        db.query(Transaction)
        .order_by(Transaction.timestamp.desc())
        .limit(limit)
        .all()
    )


def compute_graph_score(db: Session, tx: Transaction) -> float:
    """Compute a simple graph-based risk score (0-100).

    If `networkx` is unavailable or graph analysis is disabled, returns 0.0.
    Otherwise builds a directed graph of recent transactions and uses
    PageRank for a node's relative suspiciousness.
    """
    if not settings.GRAPH_ANALYSIS_ENABLED or nx is None:
        return 0.0

    txs = _load_recent_transactions(db)
    if not txs:
        return 0.0

    G = nx.DiGraph()
    for t in txs:
        try:
            s = str(t.sender_id)
            r = str(t.receiver_id)
            if G.has_edge(s, r):
                G[s][r]['weight'] += 1
            else:
                G.add_edge(s, r, weight=1)
        except Exception:
            continue

    try:
        pr = nx.pagerank(G, weight='weight')
    except Exception:
        return 0.0

    node = str(tx.receiver_id)
    if node not in pr:
        return 0.0

    val = pr.get(node, 0.0)
    # scale PageRank to 0-100 relative to max in graph
    max_val = max(pr.values()) if pr else 1.0
    score = (val / max_val) * 100.0 if max_val > 0 else 0.0
    return round(float(score), 2)
