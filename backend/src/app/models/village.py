"""GramSakhi AI - Village Database Models"""

import uuid

from sqlalchemy import (
    UUID,
    Boolean,
    Column,
    DateTime,
    Enum as SqlEnum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.sql import func

from ..core.database import Base
import enum


class VillageType(enum.Enum):
    """Types of villages in the GramSakhi platform."""
    RURAL = "rural"
    TRIBAL = "tribal"
    COASTAL = "coastal"
    MOUNTAIN = "mountain"
    PERI_URBAN = "peri_urban"


class Village(Base):
    """Village model representing a geographical village unit."""

    __tablename__ = "villages"

    id = Column(
        UUID(True), primary_key=True, index=True, default=lambda: uuid.uuid4()
    )
    name = Column(String(255), nullable=False, index=True)
    type = Column(SqlEnum(VillageType), nullable=False, default=VillageType.RURAL)
    state = Column(String(100), nullable=True)
    district = Column(String(100), nullable=True)
    block = Column(String(100), nullable=True)
    panchayat = Column(String(100), nullable=True)
    pincode = Column(String(10), nullable=True)
    total_population = Column(Integer, nullable=True, default=0)
    households_count = Column(Integer, nullable=True, default=0)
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

    # Geospatial index
    location = Column(
        # PostGIS Point type - will use WKT format for compatibility
        String(100),
        nullable=True,
        comment="WKT POINT format: POINT(lon lat)"
    )

    # Relationship backrefs will be defined in models initialization

    __table_args__ = (
        Index("ix_villages_type", "type"),
        Index("ix_villages_active", "is_active"),
        Index("ix_villages_location", "location"),
    )

    def to_dict(self) -> dict:
        """Convert village to dictionary representation."""
        return {
            "id": str(self.id),
            "name": self.name,
            "type": self.type.value,
            "state": self.state,
            "district": self.district,
            "block": self.block,
            "panchayat": self.panchayat,
            "pincode": self.pincode,
            "total_population": self.total_population,
            "households_count": self.households_count,
            "is_active": self.is_active,
            "location": self.location,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }