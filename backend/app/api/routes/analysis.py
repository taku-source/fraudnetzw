from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timedelta

from app.database import get_db
from app.models.transaction import Transaction
from app.schemas.transaction import TransactionCreate
from app.services.ml_service import get_ml_score
from app.services.graph_service import compute_graph_score
from app.core.deps import require_role
from app.models.enums import UserRole
from collections import defaultdict
import uuid


router = APIRouter(prefix="/api/analysis", tags=["Analysis"])
analyst_or_admin = require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)


@router.post("/predict")
def predict_transaction(payload: TransactionCreate, db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    tx = Transaction(**payload.model_dump())
    # run lightweight scoring (does not persist)
    rule_score = float(tx.rule_score or 0.0)
    ml_score = get_ml_score(db, tx)
    graph_score = compute_graph_score(db, tx)
    final = round(0.5 * rule_score + 0.3 * ml_score + 0.2 * graph_score, 2)
    return {
        "rule_score": rule_score,
        "ml_score": ml_score,
        "graph_score": graph_score,
        "final_score": final,
    }



@router.get("/graph")
def graph_summary(
    limit: int = 100,
    min_weight: int = 1,
    reciprocal: bool = False,
    window_hours: Optional[int] = None,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    """Return a simple graph summary (nodes + weighted edges) built from recent transactions.

    Filters:
    - `min_weight`: include only edges with weight >= min_weight
    - `reciprocal`: include only edges where the reverse edge also exists
    - `window_hours`: restrict transactions to the last N hours
    """
    query = db.query(Transaction).order_by(Transaction.timestamp.desc())
    if window_hours:
        cutoff = datetime.utcnow() - timedelta(hours=window_hours)
        query = query.filter(Transaction.timestamp >= cutoff)
    txs = query.limit(limit).all()

    edges = defaultdict(int)
    nodes = set()
    for t in txs:
        s = str(t.sender_id)
        r = str(t.receiver_id)
        nodes.add(s)
        nodes.add(r)
        edges[(s, r)] += 1

    # Apply min_weight filter
    if min_weight > 1:
        edges = {k: v for k, v in edges.items() if v >= min_weight}

    # Apply reciprocal filter
    if reciprocal:
        edges = {k: v for k, v in edges.items() if (k[1], k[0]) in edges}

    edge_list = [{"source": s, "target": r, "weight": w} for (s, r), w in edges.items()]
    node_list = [{"id": n} for n in nodes]
    return {"nodes": node_list, "edges": edge_list}


@router.get("/graph/stats")
def graph_stats(
    limit: int = 200,
    min_weight: int = 1,
    reciprocal: bool = False,
    window_hours: Optional[int] = None,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    """Return aggregated node stats: in-degree, out-degree, avg final_score, and PageRank."""
    query = db.query(Transaction).order_by(Transaction.timestamp.desc())
    if window_hours:
        cutoff = datetime.utcnow() - timedelta(hours=window_hours)
        query = query.filter(Transaction.timestamp >= cutoff)
    txs = query.limit(limit).all()
    import networkx as nx

    G = nx.DiGraph()
    scores = {}
    for t in txs:
        s = str(t.sender_id)
        r = str(t.receiver_id)
        G.add_node(s)
        G.add_node(r)
        if G.has_edge(s, r):
            G[s][r]['weight'] += 1
        else:
            G.add_edge(s, r, weight=1)
        # collect final_score for sender and receiver
        scores.setdefault(s, []).append(float(t.final_score or 0.0))
        scores.setdefault(r, []).append(float(t.final_score or 0.0))

    try:
        pr = nx.pagerank(G, weight='weight')
    except Exception:
        pr = {n: 0.0 for n in G.nodes}

    # Apply min_weight and reciprocal filters to edges before computing degrees
    if min_weight > 1 or reciprocal:
        edges_to_keep = []
        for u, v, d in G.edges(data=True):
            w = int(d.get('weight', 1))
            if w < min_weight:
                continue
            if reciprocal and not G.has_edge(v, u):
                continue
            edges_to_keep.append((u, v, w))
        H = nx.DiGraph()
        for u, v, w in edges_to_keep:
            H.add_edge(u, v, weight=w)
    else:
        H = G

    node_stats = []
    for n in H.nodes:
        indeg = G.in_degree(n, weight='weight')
        outdeg = G.out_degree(n, weight='weight')
        avg_score = sum(scores.get(n, [0.0])) / len(scores.get(n, [0.0])) if scores.get(n) else 0.0
        node_stats.append({
            'id': n,
            'in_degree': indeg,
            'out_degree': outdeg,
            'avg_final_score': round(avg_score, 2),
            'pagerank': round(float(pr.get(n, 0.0)), 6),
        })

    # Also return edges for visualization
    edges = []
    for u, v, d in H.edges(data=True):
        edges.append({'source': u, 'target': v, 'weight': int(d.get('weight', 1))})

    return {'nodes': node_stats, 'edges': edges}


@router.get('/node/{node_id}/transactions')
def node_transactions(node_id: str, limit: int = 200, window_hours: Optional[int] = None, db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    # Transaction.sender_id/receiver_id are UUID columns; convert incoming node_id string to UUID
    try:
        node_uuid = uuid.UUID(node_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid node_id UUID")

    query = db.query(Transaction).filter(
        (Transaction.sender_id == node_uuid) | (Transaction.receiver_id == node_uuid)
    ).order_by(Transaction.timestamp.desc())
    if window_hours:
        cutoff = datetime.utcnow() - timedelta(hours=window_hours)
        query = query.filter(Transaction.timestamp >= cutoff)
    txs = query.limit(limit).all()
    # return list of transactions (fastapi will serialize)
    return txs


@router.get('/node/{node_id}/counterparties')
def node_counterparties(node_id: str, limit: int = 50, window_hours: Optional[int] = None, db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    """Return top counterparties for a node with interaction counts and avg scores."""
    query = db.query(Transaction).order_by(Transaction.timestamp.desc())
    if window_hours:
        cutoff = datetime.utcnow() - timedelta(hours=window_hours)
        query = query.filter(Transaction.timestamp >= cutoff)
    txs = query.limit(2000).all()
    counts = {}
    scores = {}
    for t in txs:
        s = str(t.sender_id)
        r = str(t.receiver_id)
        if s == node_id:
            counts[r] = counts.get(r, 0) + 1
            scores.setdefault(r, []).append(float(t.final_score or 0.0))
        if r == node_id:
            counts[s] = counts.get(s, 0) + 1
            scores.setdefault(s, []).append(float(t.final_score or 0.0))
    items = []
    for k, v in counts.items():
        avg = sum(scores.get(k, [0.0])) / len(scores.get(k, [0.0])) if scores.get(k) else 0.0
        items.append({'counterparty': k, 'count': v, 'avg_final_score': round(avg, 2)})
    items.sort(key=lambda x: x['count'], reverse=True)
    return items[:limit]
