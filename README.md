# FraudNetZW

FraudNetZW is a fraud detection platform with a FastAPI backend and a React/Vite frontend.

## Repository structure

- `backend/` — FastAPI backend, SQLAlchemy models, JWT authentication, rule engine, database seeding.
- `frontend/` — React dashboard for analysts and administrators, with authentication, dashboards, transaction views, and rule management.
- `package.json` — root helper for starting both backend and frontend together.
- `.gitignore` — ignores generated build artifacts, virtual environments, and local database files.

## Getting started

### Backend

1. Create a Python virtual environment inside `backend/`:

   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. Configure environment variables:

   - Copy `.env.example` to `.env`
   - Update `DATABASE_URL`, `SECRET_KEY`, and other settings as needed.

3. Seed the database:

   ```powershell
   python seed.py
   ```

   This creates the first admin user:
   - Email: `admin@fraudnetzw.co.zw`
   - Password: `ChangeMe123!`

4. Run the backend:

   ```powershell
   uvicorn app.main:app --reload
   ```

5. API docs are available at:

   - `http://localhost:8000/docs`

### Frontend

1. Install dependencies:

   ```powershell
   cd frontend
   npm install
   ```

2. Start the frontend:

   ```powershell
   npm run dev -- --host 0.0.0.0
   ```

3. Open the UI in your browser:

   - `http://localhost:5173`

### Run both together from the repo root

The root package includes a convenience script for running both backend and frontend.

```powershell
npm install
npm start
```

> The backend command in `package.json` uses `backend\venv\Scripts\python.exe`, so ensure the backend venv is created before using `npm start`.

## What’s included

- JWT-based authentication and role-based access control.
- Profile and account management.
- Transaction ingestion and rule-based scoring.
- Multi-layer scoring with rule, behaviour, ML, and optional graph scores.
- Aggregated `final_score` used by the Module 8 Decision Engine to determine transaction status.
- Admin controls for rule management and analyst access.
- A React dashboard with transaction and graph views.

## Decision Engine

This project now includes a Module 8 Decision Engine workflow in the backend:

- Each transaction is scored across four layers: rule, behaviour, ML, and graph.
- Scores are combined into a single weighted `final_score`.
- `final_score` is used to decide whether a transaction is `APPROVED`, `UNDER_REVIEW`, or `BLOCKED`.
- Hard-block rules still override the aggregated score and force a block.

## Notes

- This repo includes local dev artifacts such as `backend/dev.db`, `backend/venv/`, and `frontend/node_modules/` in `.gitignore`.
- For production, replace the SQLite dev database with a managed database and secure the `SECRET_KEY`.
- The backend now supports configurable Module 8 thresholds in `backend/app/config.py`:
  - `FINAL_BLOCK_THRESHOLD`
  - `FINAL_REVIEW_THRESHOLD`
- Change the seeded admin password immediately after deployment.
