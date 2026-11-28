"""GramSakhi AI - User Schemas"""

import re
from datetime import datetime
from typing import Optional, List
from uuid import UUID
from pydantic import AfterValidator, BaseModel, Field
from typing import Annotated
from ..models.user import UserRole as DatabaseUserRole


def _check_password(value: str) -> str:
    if len(value) < 8:
        raise ValueError("Password must be at least 8 characters")
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must be at most 72 bytes")
    return value


def _check_email(value: str) -> str:
    value = value.strip()
    if len(value) > 255 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
        raise ValueError("Enter a valid email address")
    return value


Password = Annotated[str, AfterValidator(_check_password)]
Email = Annotated[str, AfterValidator(_check_email)]


class UserRole:
    """User role constants."""
    RESIDENT = "resident"
    HEALTHCARE_WORKER = "healthcare_worker"
    ASHA_WORKER = "asha_worker"
    DOCTOR = "doctor"
    TEACHER = "teacher"
    EMERGENCY_RESPONDER = "emergency_responder"
    VILLAGE_ADMINISTRATOR = "village_administrator"
    SUPER_ADMIN = "super_admin"


class UserBase(BaseModel):
    """Base user schema."""
    email: str = Field(..., description="User email address")
    full_name: str = Field(..., description="Full name of the user")
    phone_number: Optional[str] = Field(None, description="Phone number")
    role: str = Field(..., description="User role")


class UserCreate(UserBase):
    """Schema for creating a new user."""
    email: Email
    full_name: str = Field(..., min_length=1, max_length=255)
    phone_number: Optional[str] = Field(None, max_length=20)
    password: Password


class UserUpdate(BaseModel):
    """Fields that an authorized village or super administrator may update."""
    email: Optional[Email] = None
    full_name: Optional[str] = Field(None, min_length=1, max_length=255)
    phone_number: Optional[str] = Field(None, max_length=20)
    role: Optional[DatabaseUserRole] = None
    is_active: Optional[bool] = None
    village_id: Optional[UUID] = None
    household_id: Optional[UUID] = None


class AdminUserCreate(BaseModel):
    """Fields required to create an account from the admin interface."""
    email: Email
    full_name: str = Field(..., min_length=1, max_length=255)
    password: Password
    role: DatabaseUserRole
    phone_number: Optional[str] = Field(None, max_length=20)
    village_id: Optional[UUID] = None
    household_id: Optional[UUID] = None


class UserInDB(UserBase):
    """User schema as stored in database."""
    id: str = Field(..., description="User UUID")
    hashed_password: str = Field(..., description="Hashed password")
    is_active: bool = Field(True, description="Whether the user is active")
    is_verified: bool = Field(False, description="Whether the user is verified")
    last_login: Optional[datetime] = Field(None, description="Last login timestamp")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True


class UserResponse(BaseModel):
    """Public user profile returned by the API."""
    id: UUID
    email: str
    full_name: str
    phone_number: Optional[str] = None
    role: DatabaseUserRole
    village_id: Optional[UUID] = None
    household_id: Optional[UUID] = None
    is_active: bool
    is_verified: bool
    created_at: datetime

    class Config:
        from_attributes = True