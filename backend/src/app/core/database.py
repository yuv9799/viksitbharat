"""GramSakhi AI - Database Module"""

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.pool import NullPool
from .config import DATABASE_URL, IS_DEPLOYED

# Create database engine - SQLAlchemy will auto-detect the driver
# Serverless instances must not hold their own pools; the database pooler does that.
_pool_options = (
    {"poolclass": NullPool}
    if IS_DEPLOYED
    else {"pool_size": 10, "max_overflow": 20}
)
engine = create_engine(DATABASE_URL, pool_pre_ping=True, echo=False, **_pool_options)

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