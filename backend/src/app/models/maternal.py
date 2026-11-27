"""GramSakhi AI - Maternal Care Database Models"""

from datetime import date
import uuid
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Enum as SqlEnum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Boolean,
    UUID,
)
from sqlalchemy.sql import func

from ..core.database import Base
import enum


class PregnancyStatus(enum.Enum):
    NOT_PREGNANT = "not_pregnant"
    PREGNANT = "pregnant"
    DELIVERED = "delivered"
    MISCARRIED = "miscarried"
    TERMINATED = "terminated"


class Trimester(enum.Enum):
    FIRST = "first"
    SECOND = "second"
    THIRD = "third"


class VisitType(enum.Enum):
    REGISTRATION = "registration"
    FIRST_TRIMESTER_CHECK = "first_trimester_check"
    SECOND_TRIMESTER_CHECK = "second_trimester_check"
    THIRD_TRIMESTER_CHECK = "third_trimester_check"
    LAST_MONTH_CHECK = "last_month_check"
    DELIVERY_PLAN = "delivery_plan"


class HighRiskFlag(enum.Enum):
    NONE = "none"
    AGE_UNDER_18 = "age_under_18"
    AGE_OVER_35 = "age_over_35"
    PREVIOUS_C_SECTION = "previous_c_section"
    MULTIPLE_PREGNANCY = "multiple_pregnancy"
    HYPERTENSION = "hypertension"
    DIABETES = "diabetes"
    ANEMIA = "anemia"
    PREVIOUS_PREMATURE = "previous_premature"
    OTHER = "other"


class MaternalCheckup(Base):
    __tablename__ = "maternal_checkups"

    id = Column(UUID(as_uuid=True), primary_key=True, index=True, default=uuid.uuid4)
    resident_id = Column(
        UUID(as_uuid=True), ForeignKey("residents.id"), nullable=False, index=True
    )
    pregnancy_status = Column(
        SqlEnum(PregnancyStatus), default=PregnancyStatus.PREGNANT, nullable=False
    )
    current_trimester = Column(
        SqlEnum(Trimester), default=Trimester.FIRST, nullable=False
    )
    last_menstrual_period = Column(Date, nullable=True)
    estimated_date_of_delivery = Column(Date, nullable=True)
    visit_type = Column(SqlEnum(VisitType), default=VisitType.REGISTRATION)
    visit_date = Column(Date, nullable=False)
    gestational_age_weeks = Column(Integer, nullable=True)
    weight_mother = Column(Float, nullable=True)
    weight_change = Column(Float, nullable=True)
    blood_pressure_systolic = Column(Integer, nullable=True)
    blood_pressure_diastolic = Column(Integer, nullable=True)
    urine_protein = Column(String(50), nullable=True)
    hemoglobin = Column(Float, nullable=True)
    blood_group = Column(String(5), nullable=True)
    tetanus_toxoid = Column(Boolean, default=False, nullable=False)
    iron_folic_acid_supplements = Column(Integer, nullable=True)
    calcium_supplements = Column(Integer, nullable=True)
    high_risk_flags = Column(String(255), nullable=True)
    high_risk_flag_details = Column(Text, nullable=True)
    referred_to = Column(String(255), nullable=True)
    referred_on = Column(DateTime(timezone=True), nullable=True)
    follow_up_date = Column(Date, nullable=True)
    follow_up_completed = Column(Boolean, default=False, nullable=False)
    attended_by = Column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        Index("ix_maternal_resident", "resident_id"),
        Index("ix_maternal_status", "pregnancy_status"),
        Index("ix_maternal_visit_date", "visit_date"),
    )


class VaccinationRecord(Base):
    __tablename__ = "vaccination_records"

    id = Column(UUID(as_uuid=True), primary_key=True, index=True, default=uuid.uuid4)
    resident_id = Column(
        UUID(as_uuid=True), ForeignKey("residents.id"), nullable=False, index=True
    )
    vaccine_name = Column(String(255), nullable=False)
    batch_number = Column(String(100), nullable=True)
    dose_number = Column(Integer, nullable=True)
    administered_on = Column(Date, nullable=False)
    administered_by = Column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    next_due_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("ix_vaccinations_resident", "resident_id"),
        Index("ix_vaccinations_name", "vaccine_name"),
        Index("ix_vaccinations_due", "next_due_date"),
    )
