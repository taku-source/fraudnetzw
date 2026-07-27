# FraudNetZW — Backend Core

Backend foundation for the FraudNetZW platform: authentication/RBAC,
transaction management, and the **Layer 1 rule-based fraud detection engine**.
This is the base that Layers 2–4 (behaviour analysis, ML, graph analysis) and
the Decision Engine (Module 8) will plug into next.

## What's included

- **Module 1 — Auth**: JWT login, RBAC (`administrator` / `fraud_analyst`)
- **Module 3 — Transaction Management**: create, list, filter, get-by-id
- **Module 4 — Rule-Based Fraud Detection Engine**: 13 rule types across all
  8 categories (amount, frequency, device, location, SIM, authentication,
  recipient, behaviour-ready), with dynamic rule configuration, versioning,
  cooldowns, hard-block rules, and full explainability (every rule
  evaluation — triggered or not — is logged)
- **Module 9 — Alerts** (basic): auto-created when a transaction is
  blocked/reviewed
- **Module 10 — Fraud Rule Management**: create/list/update/disable rules
  (admin-only for mutations)
- Supporting tables: Customers, Devices, Blacklist, SIM Swap Events,
  Authentication Events — used by the rule engine and ready for the other
  modules to build on

## Project structure

```
fraudnetzw-backend/
├── app/
│   ├── main.py                 # FastAPI app entrypoint
│   ├── config.py                # settings (reads .env)
│   ├── database.py              # SQLAlchemy engine/session
│   ├── models/                  # ORM models (one file per table group)
│   ├── schemas/                 # Pydantic request/response models
│   ├── core/
│   │   ├── security.py          # password hashing, JWT
│   │   └── deps.py               # get_current_user, require_role (RBAC)
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── rule_engine.py        # ⭐ Layer 1 detection logic
│   │   └── transaction_service.py # orchestrates ingestion → scoring → decision
│   └── api/routes/               # auth.py, customers.py, transactions.py, rules.py
├── seed.py                       # bootstraps first admin + 13 example rules
├── requirements.txt
└── .env.example
```

## Setup

1. **Create a PostgreSQL database:**
   ```sql
   CREATE DATABASE fraudnetzw;
   CREATE USER fraudnet_user WITH PASSWORD 'fraudnet_pass';
   GRANT ALL PRIVILEGES ON DATABASE fraudnetzw TO fraudnet_user;
   ```

2. **Copy and edit environment variables:**
   ```bash
   cp .env.example .env
   # edit DATABASE_URL and SECRET_KEY
   ```

3. **Install dependencies** (Python 3.11+ recommended):
   ```bash
   python3 -m venv venv
   source venv/bin/activate      # Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

4. **Seed the database** (creates tables, one admin account, 13 example
   fraud rules):
   ```bash
   python seed.py
   ```
   This prints the bootstrap admin credentials
   (`admin@fraudnetzw.co.zw` / `ChangeMe123!`) — **change the password
   immediately** in a real deployment (there's no "change password" endpoint
   yet — update it directly in the DB or add one before going live).

5. **Run the API:**
   ```bash
   uvicorn app.main:app --reload
   ```
   Interactive docs: http://localhost:8000/docs

## Trying it out

1. `POST /api/auth/login` with the seeded admin credentials → get a JWT.
2. `POST /api/customers` (twice) to create a sender and receiver.
3. `POST /api/transactions` with `sender_id`, `receiver_id`, `amount` → the
   rule engine runs immediately and returns the decision plus every rule
   evaluation (triggered or not) for full explainability.
4. `GET /api/rules` to see/edit the seeded rules; `PATCH /api/rules/{id}`
   to change thresholds (this automatically bumps the rule's version).

## Design notes / what's intentionally simplified for this slice

- **`final_score` = `rule_score` only.** The Decision Engine (Module 8)
  that combines rule + behaviour + ML + graph scores isn't built yet —
  `transaction_service.py` currently makes the approve/review/block call
  using Layer 1 alone, with thresholds you can tune
  (`BLOCK_THRESHOLD` / `REVIEW_THRESHOLD` in `transaction_service.py`).
- **`Base.metadata.create_all()`** runs on startup for convenience. Swap in
  **Alembic migrations** before production — the package is already in
  `requirements.txt`.
- **Impossible-travel detection** currently compares location *strings*
  (a simplified proxy). Once the mobile app captures lat/lng, swap in a
  haversine-distance/speed calculation in `rule_engine.py`.
- **CORS is wide open** (`allow_origins=["*"]`) for local dev — restrict
  this to your dashboard's origin before deploying.
- **First admin** is created via `seed.py` directly (not the API) since
  `/api/auth/register` intentionally requires an existing admin — there's
  no public self-registration for dashboard accounts, by design.

## What's next

- **Module 5 — Behaviour Analysis Engine** (Layer 2): build customer
  behaviour profiles and drift detection, feeding `behaviour_score`
- **Module 6 — ML Fraud Detection** (Layer 3): scikit-learn model
  consuming the features already captured (amount, frequency, device
  history, rule_score, etc.), feeding `ml_score`
- **Module 7 — Graph Analysis** (Layer 4): NetworkX-based fraud ring /
  money mule detection, feeding `graph_score`
- **Module 8 — Decision Engine**: combine all four scores into
  `final_score` with configurable weights
- **React dashboard** (frontend) consuming this API
