# FraudNetZW — Completion Plan

## Phases

| Phase | Task | Status | Notes |
|---|---|---|---|
| 0 | Fix root `package.json` start script for Linux | done | |
| 0 | Add backend tests (pytest + httpx + testclient + SQLite override) | done | 47 passed, 2 skipped |
| 0 | Add frontend tests (vitest + jsdom + setup) | done | 8 passed |
| 0 | Add lint/format scripts to package.json | done | |
| 0 | Create `.env.example` with FRONTEND_URL | done | |
| 0 | Write AGENTS.md with correct test commands | done | |
| 4 | Transaction `amount > 0` validation (`Field(gt=0)`) | done | |
| 4 | Duplicate transaction prevention (dedup within ±5s window) | done | Returns 409 |
| 4 | Date-range filter (`date_from`, `date_to`) on transaction list | done | |
| 4 | Risk-level filter on transaction list | done | |
| 4 | CSV import: file-type validation (.csv) | done | |
| 4 | CSV import: empty-file validation | done | |
| 4 | CSV import: missing required columns validation | done | |
| 1 | Alerts API — list, get, create, update, delete, pending | done | `app/api/routes/alerts.py` |
| 1 | Alerts API tests | done | 6 tests |
| 1 | Alerts frontend page with detail panel | done | `src/pages/Alerts.jsx` |
| 1 | Alerts nav item in sidebar | done | |
| 2 | Reports API — daily/weekly/monthly | done | `app/api/routes/reports.py` |
| 2 | Report service with stats + top rules | done | `app/services/report_service.py` |
| 2 | Reports API tests | done | 4 tests |
| 2 | Reports frontend page with CSV + PDF export | done | `src/pages/Reports.jsx` |
| 2 | Reports nav item in sidebar | done | |
| 3 | ML evaluation metrics endpoint (`/api/ml/evaluate`) | done | Returns accuracy/precision/recall/F1/confusion_matrix/ROC-AUC |
| 3 | ML training endpoint (`/api/ml/train`) | done | Admin only, saves joblib model |
| 3 | ML status endpoint | done | Returns enabled/path/loaded |
| 3 | ML tests | done | 4 tests (2 skipped if sklearn not installed) |
| 3 | Updated `ml_train_demo.py` with full metrics | done | |
| 5 | Admin edit any user (`PATCH /api/auth/users/{user_id}`) | done | |
| 5 | Admin delete user (`DELETE /api/auth/users/{user_id}`) | done | Prevents self-delete |
| 5 | Admin user management tests | done | 2 tests added |
| 5 | Account page: edit user modal + delete button | done | |
| 6 | Dashboard: pending alerts stat card | done | |
| 6 | Dashboard: date-range filter | done | Filters transactions by date |
| 7 | Structured logging middleware | done | `app/core/middleware.py` |
| 7 | Rate limiting middleware (200 req/60s per IP) | done | Returns 429 |
| 7 | CORS tightened to FRONTEND_URL | done | Falls back to `*` if unset |
| 8 | Backend tests for alerts | done | |
| 8 | Backend tests for reports | done | |
| 8 | Backend tests for ML | done | |
| 8 | Backend tests for user management | done | |
| 8 | Frontend tests for Alerts page | done | |
| 8 | Frontend tests for Reports page | done | |
| 9 | Transaction CSV export with new filters | done | |

## Remaining / Out of scope
- DB indexes on `Transaction.timestamp`, `Transaction.status`, `Transaction.final_score` (Phase 9)
- Alembic migration setup (Phase 9)
- Frontend: full ML management page (API + page exist, page not yet built)
