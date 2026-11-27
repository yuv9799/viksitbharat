"""GramSakhi AI - Household Database Models"""

import uuid

from sqlalchemy import (
    UUID,
    Boolean,
    Column,
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    Integer,
    String,
)
from sqlalchemy.sql import func

from ..core.database import Base
import enum


class HouseholdStatus(enum.Enum):
    """Status of a household in the GramSakhi platform."""
    ACTIVE = "active"
    INACTIVE = "inactive"
    MIGRATED = "migrated"
    DECOMMISSIONED = "decommissioned"


class Household(Base):
    """Household model representing a family unit in a village."""

    __tablename__ = "households"

    id = Column(
        UUID(True), primary_key=True, index=True, default=lambda: uuid.uuid4()
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    household_code = Column(String(50), unique=True, nullable=False, index=True)
    head_of_family = Column(String(255), nullable=True)
    family_size = Column(Integer, nullable=True, default=0)
    caste_category = Column(
        String(50), nullable=True,
        comment="SC, ST, OBC, General, etc."
    )
    economic_status = Column(
        String(50), nullable=True,
        comment="Below Poverty Line, Above Poverty Line, etc."
    )
    status = Column(SqlEnum(HouseholdStatus), default=HouseholdStatus.ACTIVE)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relationship backrefs will be defined in models initialization

    __table_args__ = (
        Index("ix_households_village", "village_id"),
        Index("ix_households_code", "household_code"),
        Index("ix_households_status", "status"),
        Index("ix_households_active", "is_active"),
        Index("ix_households_village_code", "village_id", "household_code"),
    )

    def to_dict(self) -> dict:
        """Convert household to dictionary representation."""
        return {
            "id": str(self.id),
            "village_id": str(self.village_id) if self.village_id else None,
            "household_code": self.household_code,
            "head_of_family": self.head_of_family,
            "family_size": self.family_size,
            "caste_category": self.caste_category,
            "economic_status": self.economic_status,
            "status": self.status.value if self.status else None,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }