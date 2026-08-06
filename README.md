# FraudNetZW

FraudNetZW is a fraud detection platform with a FastAPI backend and a React/Vite frontend.

## Repository structure

- `backend/` — FastAPI backend, SQLAlchemy models, JWT authentication, rule engine, database seeding.
- `frontend/` — React dashboard for analysts and administrators, with authentication, dashboards, transaction views, and rule management.
- `package.json` — root helper for starting both backend and frontend together.
- `.gitignore` — ignores generated build artifacts, virtual environments, and local database files.

## Quick start (one minute)

```bash
# Terminal 1 — Backend (API + Swagger docs on :8000)
cd backend
source venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 — Frontend (dashboard on :5173)
cd frontend
npm run dev
```

Then open <http://localhost:5173> and log in with the seeded admin:

| Field | Value |
|---|---|
| Email | `admin@fraudnetzw.co.zw` |
| Password | `ChangeMe123!` |

---

## Prerequisites

- **Python 3.14+**
- **Node.js 20+**

### Backend setup

1. **Activate the venv and install deps:**

   ```bash
   cd backend
   source venv/bin/activate
   pip install -r requirements.txt
   ```

2. **Seed the database (creates SQLite file `fraudnetzw.db`):**

   ```bash
   python seed.py
   ```

3. **Environment variables (optional):**

   ```bash
   cp .env.example .env
   # Edit .env if you want to change FRONTEND_URL or SECRET_KEY
   ```

### Frontend setup

```bash
cd frontend
npm install          # first time only
npm run dev          # starts Vite dev server on :5173
```

---

## Database

The project uses **SQLite** by default — no external database server required.
The database file `backend/fraudnetzw.db` is created automatically on first run.

To use **PostgreSQL** instead (optional, for production):

1. Install PostgreSQL locally
2. Create a database and user
3. Set `DATABASE_URL` in `.env`:
   ```
   DATABASE_URL=postgresql+psycopg2://fraudnet_user:fraudnet_pass@localhost:5432/fraudnetzw
   ```

## Running tests

### Backend

```bash
source backend/venv/bin/activate
python -m pytest backend/tests/ -v
```

Tests use an in-memory SQLite database configured in `tests/conftest.py`.
No external database required.

### Frontend

```bash
cd frontend
npm test
```

---

## Features

| Module | Description |
|---|---|
| **Authentication** | JWT-based auth, role-based access control (admin / analyst) |
| **Transactions** | Ingest via API or CSV import, multi-layer scoring (rule + behaviour + ML + graph), final score drives decision engine |
| **Alerts** | Auto-generated from blocked/under-review transactions; full CRUD (list, get, create, update, close, delete) |
| **Reports** | Daily/weekly/monthly reports with CSV and PDF export |
| **ML Evaluation** | Train RandomForest model, evaluate with accuracy/precision/recall/F1/confusion matrix/ROC-AUC |
| **User Management** | Admin can list, edit, suspend/disable, and delete analyst accounts |
| **Dashboard** | Stat cards (transactions, blocked, under review, pending alerts, avg risk), volume trend, risk distribution chart |
| **Security** | Structured request logging, rate limiting (200 req/60s per IP), CORS tied to `FRONTEND_URL` |

## API docs

Once the backend is running, interactive API docs are available at:

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Alembic migrations

```bash
cd backend
alembic revision --autogenerate -m "description"
alembic upgrade head
```

## Notes

- For production, replace SQLite with PostgreSQL and secure the `SECRET_KEY`.
- Change the seeded admin password immediately after deployment.
