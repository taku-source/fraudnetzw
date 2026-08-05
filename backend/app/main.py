from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app import models  # noqa: F401  (import so all tables register on Base.metadata)
from app.api.routes import auth, transactions, rules, customers, analysis

app = FastAPI(
    title="FraudNetZW API",
    description="Intelligent Multi-Layer Financial Fraud Detection Platform for Mobile Money in Zimbabwe",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten this to your dashboard's origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(transactions.router)
app.include_router(rules.router)
app.include_router(analysis.router)


@app.on_event("startup")
def on_startup():
    # For local dev only. Use Alembic migrations in production instead of create_all.
    Base.metadata.create_all(bind=engine)


@app.get("/api/health", tags=["System"])
def health_check():
    return {"status": "ok", "service": "FraudNetZW API"}
