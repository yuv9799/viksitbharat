"""Typed contracts for resident health screening."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from ..models.health import RiskLevel, ScreeningStatus


class HealthScreeningCreate(BaseModel):
    resident_id: UUID
    screening_status: ScreeningStatus = ScreeningStatus.COMPLETED
    risk_level: RiskLevel = RiskLevel.LOW
    temperature: float | None = Field(default=None, ge=30, le=45)
    blood_pressure_systolic: int | None = Field(default=None, ge=50, le=300)
    blood_pressure_diastolic: int | None = Field(default=None, ge=30, le=200)
    heart_rate: int | None = Field(default=None, ge=20, le=250)
    oxygen_saturation: float | None = Field(default=None, ge=0, le=100)
    weight: float | None = Field(default=None, gt=0, le=500)
    height: float | None = Field(default=None, gt=0, le=300)
    symptoms_reported: Annotated[str | None, Field(max_length=4000)] = None
    diagnosis_notes: Annotated[str | None, Field(max_length=4000)] = None
    referred_to: Annotated[str | None, Field(max_length=255)] = None


class HealthScreening(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resident_id: UUID
    screening_status: ScreeningStatus
    risk_level: RiskLevel
    temperature: float | None = None
    blood_pressure_systolic: int | None = None
    blood_pressure_diastolic: int | None = None
    heart_rate: int | None = None
    oxygen_saturation: float | None = None
    weight: float | None = None
    height: float | None = None
    bmi: float | None = None
    symptoms_reported: str | None = None
    diagnosis_notes: str | None = None
    referred_to: str | None = None
    screened_by: UUID | None = None
    screened_at: datetime


class HealthScreeningPage(BaseModel):
    items: list[HealthScreening]
    total: int
    skip: int
    limit: int


class HealthStats(BaseModel):
    residents: int
    screenings: int
    high_risk: int
    pending_follow_up: int
