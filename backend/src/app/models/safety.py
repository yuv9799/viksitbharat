"""GramSakhi AI - Safety Database Models"""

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


class SOSStatus(enum.Enum):
    """SOS incident status."""
    ACTIVE = "active"
    ACKNOWLEDGED = "acknowledged"
    RESPONDING = "responding"
    RESOLVED = "resolved"
    CLOSED = "closed"


class IncidentType(enum.Enum):
    """Types of emergency incidents."""
    SOS = "sos"
    MEDICAL = "medical"
    FIRE = "fire"
    ACCIDENT = "accident"
    CRIME = "crime"
    DOMESTIC = "domestic"
    OTHER = "other"


class SOSIncident(Base):
    """SOS incident model for emergency responses."""

    __tablename__ = "sos_incidents"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    resident_id = Column(
        UUID(True),
        ForeignKey("residents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    incident_type = Column(SqlEnum(IncidentType), default=IncidentType.SOS, nullable=False)
    status = Column(SqlEnum(SOSStatus), default=SOSStatus.ACTIVE, nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    location_lat = Column(Float, nullable=True, comment="Latitude")
    location_lon = Column(Float, nullable=True, comment="Longitude")
    reported_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    acknowledged_at = Column(DateTime(timezone=True), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    closed_at = Column(DateTime(timezone=True), nullable=True)
    acknowledged_by = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    resolved_by = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    closed_by = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    emergency_contacts_notified = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    # Indexes
    __table_args__ = (
        Index("ix_sos_incidents_resident", "resident_id"),
        Index("ix_sos_incidents_status", "status"),
        Index("ix_sos_incidents_type", "incident_type"),
        Index("ix_sos_incidents_reported", "reported_at"),
        Index("ix_sos_incidents_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert SOS incident to dictionary representation."""
        return {
            "id": str(self.id),
            "resident_id": str(self.resident_id) if self.resident_id else None,
            "incident_type": self.incident_type.value
            if self.incident_type
            else None,
            "status": self.status.value if self.status else None,
            "title": self.title,
            "description": self.description,
            "location_lat": self.location_lat,
            "location_lon": self.location_lon,
            "reported_at": (
                self.reported_at.isoformat() if self.reported_at else None
            ),
            "acknowledged_at": (
                self.acknowledged_at.isoformat() if self.acknowledged_at else None
            ),
            "resolved_at": (
                self.resolved_at.isoformat() if self.resolved_at else None
            ),
            "closed_at": self.closed_at.isoformat() if self.closed_at else None,
            "acknowledged_by": str(self.acknowledged_by) if self.acknowledged_by else None,
            "resolved_by": str(self.resolved_by) if self.resolved_by else None,
            "closed_by": str(self.closed_by) if self.closed_by else None,
            "emergency_contacts_notified": self.emergency_contacts_notified,
            "is_active": self.is_active,
        }


class EmergencyContact(Base):
    """Emergency contact model for residents."""

    __tablename__ = "emergency_contacts"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    resident_id = Column(
        UUID(True),
        ForeignKey("residents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    contact_name = Column(String(255), nullable=False)
    contact_phone = Column(String(20), nullable=False)
    contact_relationship = Column(String(100), nullable=True, comment="father, mother, spouse, neighbor, etc.")
    is_primary = Column(Boolean, default=False, nullable=False)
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
        Index("ix_emergency_contacts_resident", "resident_id"),
        Index("ix_emergency_contacts_primary", "is_primary"),
        Index("ix_emergency_contacts_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert emergency contact to dictionary representation."""
        return {
            "id": str(self.id),
            "resident_id": str(self.resident_id) if self.resident_id else None,
            "contact_name": self.contact_name,
            "contact_phone": self.contact_phone,
            "contact_relationship": self.contact_relationship,
            "is_primary": self.is_primary,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }