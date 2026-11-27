"""GramSakhi AI - Disaster Database Models"""

import enum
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


class DisasterType(enum.Enum):
    """Types of disasters."""
    FLOOD = "flood"
    CYCLONE = "cyclone"
    EARTHQUAKE = "earthquake"
    TSUNAMI = "tsunami"
    LANDSLIDE = "landslide"
    HEAT_WAVE = "heat_wave"
    COLD_WAVE = "cold_wave"
    EPIDEMIC = "epidemic"


class DisasterSeverity(enum.Enum):
    """Disaster severity levels."""
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    SEVERE = "severe"


class DisasterAlert(Base):
    """Disaster alert model for tracking alerts."""

    __tablename__ = "disaster_alerts"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    alert_type = Column(SqlEnum(DisasterType), nullable=False)
    severity = Column(SqlEnum(DisasterSeverity), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    affected_area = Column(String(255), nullable=True)
    alert_level = Column(String(100), nullable=True, comment="warning, watch, emergency")
    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=True)
    issued_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    expires_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Indexes
    __table_args__ = (
        Index("ix_disaster_alerts_village", "village_id"),
        Index("ix_disaster_alerts_type", "alert_type"),
        Index("ix_disaster_alerts_severity", "severity"),
        Index("ix_disaster_alerts_start", "start_time"),
        Index("ix_disaster_alerts_expires", "expires_at"),
        Index("ix_disaster_alerts_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert disaster alert to dictionary representation."""
        return {
            "id": str(self.id),
            "village_id": str(self.village_id) if self.village_id else None,
            "alert_type": self.alert_type.value if self.alert_type else None,
            "severity": self.severity.value if self.severity else None,
            "title": self.title,
            "description": self.description,
            "affected_area": self.affected_area,
            "alert_level": self.alert_level,
            "start_time": (
                self.start_time.isoformat() if self.start_time else None
            ),
            "end_time": self.end_time.isoformat() if self.end_time else None,
            "issued_at": (
                self.issued_at.isoformat() if self.issued_at else None
            ),
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "is_active": self.is_active,
        }


class DisasterShelter(Base):
    """Emergency shelter model."""

    __tablename__ = "disaster_shelters"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String(255), nullable=False)
    capacity = Column(Integer, nullable=True)
    current_occupants = Column(Integer, nullable=True, default=0)
    location_lat = Column(Float, nullable=True, comment="Latitude")
    location_lon = Column(Float, nullable=True, comment="Longitude")
    address = Column(Text, nullable=True)
    facilities = Column(Text, nullable=True, comment="JSON array of facilities")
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

    # Indexes
    __table_args__ = (
        Index("ix_disaster_shelters_village", "village_id"),
        Index("ix_disaster_shelters_active", "is_active"),
        Index("ix_disaster_shelters_location", "location_lat", "location_lon"),
    )

    def to_dict(self) -> dict:
        """Convert disaster shelter to dictionary representation."""
        return {
            "id": str(self.id),
            "village_id": str(self.village_id) if self.village_id else None,
            "name": self.name,
            "capacity": self.capacity,
            "current_occupants": self.current_occupants,
            "location_lat": self.location_lat,
            "location_lon": self.location_lon,
            "address": self.address,
            "facilities": self.facilities,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }