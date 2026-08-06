# Development Guide

## Backend tests
```bash
cd /home/kufrashe/FINAL_YEAR_PROJECT_TCFL/fraudnetzw
source backend/venv/bin/activate
python -m pytest backend/tests/ -v
```
Tests run against an in-memory SQLite database configured in `backend/tests/conftest.py`. No PostgreSQL required for CI.

## Frontend tests
```bash
cd /home/kufrashe/FINAL_YEAR_PROJECT_TCFL/fraudnetzw/frontend
npm test
```

## Backend
```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Frontend
```bash
cd frontend
npm run dev
```

## Alembic migrations
```bash
cd backend
alembic revision --autogenerate -m "description"
alembic upgrade head
```
