"""GramSakhi AI - Main FastAPI Application"""

import os
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from .core.config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS, DATABASE_URL, REDIS_URL, DEBUG, ENVIRONMENT, IS_DEPLOYED
from .core.security import create_access_token, decode_access_token
from .core.database import get_db, engine, Base
from .models import audit, disaster, education, health, household, maternal, resident, safety, user, village, water

# Import all routers
from .api.routers import (
    auth_router,
    users_router,
    villages_router,
    health_router,
    maternal_router,
    residents_router,
    water_router,
    education_router,
    safety_router,
    disaster_router,
    admin_router,
)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # Deployed databases are managed by migrations only.
    if not IS_DEPLOYED:
        Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="GramSakhi AI API",
    description="Smart Village Ecosystem - AI-Powered Rural Community Platform",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Trusted host middleware. On Vercel the platform only routes this project's
# own domains here, so an explicit list is needed only when one is configured.
if os.getenv("ALLOWED_HOSTS") or not os.getenv("VERCEL"):
    app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=[
        host.strip()
        for host in os.getenv(
            "ALLOWED_HOSTS", "localhost,127.0.0.1,.localhost"
        ).split(",")
        if host.strip()
    ],
)

# Include API routers with /api/v1 prefix
api_v1_routers = [
    auth_router,
    users_router,
    villages_router,
    health_router,
    maternal_router,
    residents_router,
    water_router,
    education_router,
    safety_router,
    disaster_router,
    admin_router,
]

for router in api_v1_routers:
    app.include_router(router, prefix="/api/v1")


@app.get("/", tags=["root"])
async def root():
    """Root endpoint returning API information."""
    return {
        "success": True,
        "message": "GramSakhi AI - Smart Village Ecosystem API",
        "version": "1.0.0",
        "status": "operational"
    }


@app.get("/api/health-check", tags=["root"])
def database_health_check(db: Session = Depends(get_db)):
    """Confirm that the API can query its database."""
    try:
        db.execute(text("select 1 from users limit 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database is unavailable")
    return {"success": True, "status": "ok", "database": "connected"}


@app.get("/health", tags=["root"])
async def health_check():
    """Health check endpoint."""
    return {
        "success": True,
        "message": "API is healthy",
        "status": "ok"
    }