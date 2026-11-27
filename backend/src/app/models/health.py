"""GramSakhi AI - Health Database Models"""

from datetime import date, datetime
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


class ScreeningStatus(enum.Enum):
    """Status of a health screening."""
    PENDING = "pending"
    COMPLETED = "completed"
    HIGH_RISK = "high_risk"
    REFERRAL = "referral"
    ESCALATED = "escalated"


class RiskLevel(enum.Enum):
    """Risk level from health screening."""
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"


class HealthRecord(Base):
    """Health record model for resident health screenings."""

    __tablename__ = "health_records"

    id = Column(
        UUID(True), primary_key=True, index=True, default=lambda: uuid.uuid4()
    )
    resident_id = Column(
        UUID(True),
        ForeignKey("residents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    screening_status = Column(
        SqlEnum(ScreeningStatus),
        default=ScreeningStatus.PENDING,
        nullable=False,
    )
    risk_level = Column(
        SqlEnum(RiskLevel),
        default=RiskLevel.LOW,
        nullable=False,
    )
    temperature = Column(Float, nullable=True)
    blood_pressure_systolic = Column(Integer, nullable=True)
    blood_pressure_diastolic = Column(Integer, nullable=True)
    heart_rate = Column(Integer, nullable=True)
    oxygen_saturation = Column(Float, nullable=True, comment="SpO2 %")
    weight = Column(Float, nullable=True)
    height = Column(Float, nullable=True)
    bmi = Column(Float, nullable=True)
    symptoms_reported = Column(Text, nullable=True)
    diagnosis_notes = Column(Text, nullable=True)
    prescribed_medications = Column(Text, nullable=True)
    referred_to = Column(String(255), nullable=True)
    referred_on = Column(DateTime(timezone=True), nullable=True)
    screened_by = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    screened_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    reviewed_by = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Indexes
    __table_args__ = (
        Index("ix_health_records_resident", "resident_id"),
        Index("ix_health_records_status", "screening_status"),
        Index("ix_health_records_risk", "risk_level"),
        Index("ix_health_records_screened_at", "screened_at"),
        Index("ix_health_records_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert health record to dictionary representation."""
        return {
            "id": str(self.id),
            "resident_id": str(self.resident_id) if self.resident_id else None,
            "screening_status": self.screening_status.value
            if self.screening_status
            else None,
            "risk_level": self.risk_level.value if self.risk_level else None,
            "temperature": self.temperature,
            "blood_pressure_systolic": self.blood_pressure_systolic,
            "blood_pressure_diastolic": self.blood_pressure_diastolic,
            "heart_rate": self.heart_rate,
            "oxygen_saturation": self.oxygen_saturation,
            "weight": self.weight,
            "height": self.height,
            "bmi": self.bmi,
            "symptoms_reported": self.symptoms_reported,
            "diagnosis_notes": self.diagnosis_notes,
            "prescribed_medications": self.prescribed_medications,
            "referred_to": self.referred_to,
            "referred_on": (
                self.referred_on.isoformat() if self.referred_on else None
            ),
            "screened_by": str(self.screened_by) if self.screened_by else None,
            "screened_at": (
                self.screened_at.isoformat() if self.screened_at else None
            ),
            "reviewed_by": str(self.reviewed_by) if self.reviewed_by else None,
            "reviewed_at": (
                self.reviewed_at.isoformat() if self.reviewed_at else None
            ),
            "is_active": self.is_active,
        }