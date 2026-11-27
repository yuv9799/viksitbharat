"""Request and response contracts for DisasterShield."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

DisasterTypeValue = Literal[
    "flood", "cyclone", "earthquake", "tsunami", "landslide",
    "heat_wave", "cold_wave", "epidemic",
]
DisasterSeverityValue = Literal["low", "moderate", "high", "severe"]


class DisasterAlertCreate(BaseModel):
    village_id: UUID | None = None
    alert_type: DisasterTypeValue
    severity: DisasterSeverityValue
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    affected_area: str | None = Field(default=None, max_length=255)
    alert_level: str | None = Field(default=None, max_length=100)
    start_time: datetime
    end_time: datetime | None = None
    expires_at: datetime | None = None


class DisasterAlert(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    village_id: UUID
    alert_type: DisasterTypeValue
    severity: DisasterSeverityValue
    title: str
    description: str | None
    affected_area: str | None
    alert_level: str | None
    start_time: datetime
    end_time: datetime | None
    issued_at: datetime
    expires_at: datetime | None
    is_active: bool

    @field_validator("alert_type", "severity", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class DisasterAlertPage(BaseModel):
    items: list[DisasterAlert]
    total: int
    skip: int
    limit: int


class DisasterShelterCreate(BaseModel):
    village_id: UUID | None = None
    name: str = Field(min_length=1, max_length=255)
    capacity: int | None = Field(default=None, ge=0)
    location_lat: float | None = Field(default=None, ge=-90, le=90)
    location_lon: float | None = Field(default=None, ge=-180, le=180)
    address: str | None = None
    facilities: str | None = None


class DisasterShelterUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    capacity: int | None = Field(default=None, ge=0)
    current_occupants: int | None = Field(default=None, ge=0)
    location_lat: float | None = Field(default=None, ge=-90, le=90)
    location_lon: float | None = Field(default=None, ge=-180, le=180)
    address: str | None = None
    facilities: str | None = None
    is_active: bool | None = None


class DisasterShelter(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    village_id: UUID
    name: str
    capacity: int | None
    current_occupants: int | None
    location_lat: float | None
    location_lon: float | None
    address: str | None
    facilities: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class DisasterShelterPage(BaseModel):
    items: list[DisasterShelter]
    total: int
    skip: int
    limit: int
