import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app import models  # noqa: F401  (import so all tables register on Base.metadata)
from app.api.routes import auth, transactions, rules, customers, analysis, alerts, reports, ml
from app.core.middleware import LoggingMiddleware, RateLimitMiddleware
from app.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("fraudnetzw")

app = FastAPI(
    title="FraudNetZW API",
    description="Intelligent Multi-Layer Financial Fraud Detection Platform for Mobile Money in Zimbabwe",
    version="0.1.0",
)

app.add_middleware(LoggingMiddleware)
app.add_middleware(RateLimitMiddleware, max_requests=200, window_seconds=60)

frontend_url = settings.FRONTEND_URL if hasattr(settings, 'FRONTEND_URL') and settings.FRONTEND_URL else None
allow_origins = [frontend_url] if frontend_url else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(transactions.router)
app.include_router(rules.router)
app.include_router(analysis.router)
app.include_router(alerts.router)
app.include_router(reports.router)
app.include_router(ml.router)


@app.on_event("startup")
def on_startup():
    logger.info("FraudNetZW API starting up")
    Base.metadata.create_all(bind=engine)


@app.get("/api/health", tags=["System"])
def health_check():
    return {"status": "ok", "service": "FraudNetZW API"}
