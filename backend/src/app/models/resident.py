"""GramSakhi AI - Resident Database Models"""

from datetime import date
import uuid

from sqlalchemy import (
    UUID,
    Boolean,
    Column,
    Date,
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.sql import func

from ..core.database import Base
import enum


class Gender(enum.Enum):
    """Gender options for residents."""
    MALE = "male"
    FEMALE = "female"
    TRANSGENDER = "transgender"
    PREFER_NOT_TO_SAY = "prefer_not_to_say"


class MaritalStatus(enum.Enum):
    """Marital status options."""
    NEVER_MARRIED = "never_married"
    MARRIED = "married"
    DIVORCED = "divorced"
    WIDOWED = "widowed"
    PREFER_NOT_TO_SAY = "prefer_not_to_say"


class Resident(Base):
    """Resident model representing a villager."""

    __tablename__ = "residents"

    id = Column(
        UUID(True), primary_key=True, index=True, default=lambda: uuid.uuid4()
    )
    household_id = Column(
        UUID(True),
        ForeignKey("households.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    aadhaar_number = Column(
        String(50), unique=True, nullable=False, index=True
    )
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=True)
    gender = Column(SqlEnum(Gender), nullable=False)
    date_of_birth = Column(Date, nullable=True)
    age = Column(Integer, nullable=True)
    marital_status = Column(SqlEnum(MaritalStatus), nullable=True)
    occupation = Column(String(255), nullable=True)
    education_level = Column(
        String(50), nullable=True,
        comment="literacy, primary, secondary, higher_secondary, graduate, etc."
    )
    blood_group = Column(String(5), nullable=True)
    phone_number = Column(String(20), nullable=True)
    emergency_contact_name = Column(String(255), nullable=True)
    emergency_contact_phone = Column(String(20), nullable=True)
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
        Index("ix_residents_household", "household_id"),
        Index("ix_residents_village", "village_id"),
        Index("ix_residents_aadhaar", "aadhaar_number", unique=True),
        Index("ix_residents_gender", "gender"),
        Index("ix_residents_dob", "date_of_birth"),
        Index("ix_residents_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert resident to dictionary representation."""
        return {
            "id": str(self.id),
            "household_id": str(self.household_id) if self.household_id else None,
            "village_id": str(self.village_id) if self.village_id else None,
            "aadhaar_number": self.aadhaar_number,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "gender": self.gender.value if self.gender else None,
            "date_of_birth": self.date_of_birth.isoformat() if self.date_of_birth else None,
            "age": self.age,
            "marital_status": self.marital_status.value if self.marital_status else None,
            "occupation": self.occupation,
            "education_level": self.education_level,
            "blood_group": self.blood_group,
            "phone_number": self.phone_number,
            "emergency_contact_name": self.emergency_contact_name,
            "emergency_contact_phone": self.emergency_contact_phone,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    @property
    def age_in_years(self) -> int:
        """Calculate age from date of birth."""
        if self.date_of_birth:
            today = date.today()
            return today.year - self.date_of_birth.year - (
                (today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day)
            )
        return self.age or 0
