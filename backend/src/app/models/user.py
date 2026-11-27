"""GramSakhi AI - User Database Models"""

import uuid

from sqlalchemy import (
    UUID,
    Boolean,
    Column,
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    String,
    Text,
)
from sqlalchemy.sql import func

from ..core.database import Base
import enum


class UserRole(enum.Enum):
    """User roles for the GramSakhi AI platform."""
    RESIDENT = "resident"
    HEALTHCARE_WORKER = "healthcare_worker"
    ASHA_WORKER = "asha_worker"
    DOCTOR = "doctor"
    TEACHER = "teacher"
    EMERGENCY_RESPONDER = "emergency_responder"
    VILLAGE_ADMINISTRATOR = "village_administrator"
    SUPER_ADMIN = "super_admin"


class User(Base):
    """User model representing all platform users."""

    __tablename__ = "users"

    id = Column(UUID(True), primary_key=True, index=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    role = Column(SqlEnum(UserRole), nullable=False, default=UserRole.RESIDENT)
    phone_number = Column(String(20), nullable=True)
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    household_id = Column(
        UUID(True),
        ForeignKey("households.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    last_login = Column(DateTime(timezone=True), nullable=True)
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
        Index("idx_users_email", "email", unique=True),
        Index("idx_users_role", "role"),
        Index("idx_users_active", "is_active"),
        Index("idx_users_created", "created_at"),
    )

    def to_dict(self) -> dict:
        """Convert user to dictionary representation."""
        return {
            "id": str(self.id),
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role.value,
            "phone_number": self.phone_number,
            "is_active": self.is_active,
            "is_verified": self.is_verified,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def is_admin(self) -> bool:
        """Check if user has administrative privileges."""
        return self.role in [
            UserRole.VILLAGE_ADMINISTRATOR,
            UserRole.SUPER_ADMIN,
        ]

    def can_access_health_data(self) -> bool:
        """Check if user can access health-related data."""
        return self.role in [
            UserRole.RESIDENT,
            UserRole.HEALTHCARE_WORKER,
            UserRole.DOCTOR,
            UserRole.VILLAGE_ADMINISTRATOR,
            UserRole.SUPER_ADMIN,
        ]

    def can_manage_sos(self) -> bool:
        """Check if user can manage SOS incidents."""
        return self.role in [
            UserRole.RESIDENT,
            UserRole.EMERGENCY_RESPONDER,
            UserRole.VILLAGE_ADMINISTRATOR,
            UserRole.SUPER_ADMIN,
        ]