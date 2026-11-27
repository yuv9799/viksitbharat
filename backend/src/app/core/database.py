"""GramSakhi AI - Database Module"""

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from .config import DATABASE_URL, REDIS_URL

# Create database engine - SQLAlchemy will auto-detect the driver
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    echo=False,
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=True, bind=engine)

# Create base class for models
Base = declarative_base()

# Dependency to get database session
def get_db() -> Session:
    """Get database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()