"""Request and response contracts for JalRakshak water monitoring."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

WaterStatusValue = Literal[
    "unknown", "excellent", "good", "fair", "poor", "contaminated"
]
WaterParameterValue = Literal[
    "ph", "turbidity", "tds", "temperature", "arsenic", "fluoride", "nitrate",
    "coliform", "e_coli",
]


class WaterDeviceCreate(BaseModel):
    village_id: UUID | None = None
    device_id: str = Field(min_length=1, max_length=100)
    device_name: str | None = Field(default=None, max_length=255)
    device_type: str | None = Field(default=None, max_length=100)
    manufacturer: str | None = Field(default=None, max_length=255)
    model_number: str | None = Field(default=None, max_length=100)
    installation_date: datetime | None = None
    location_lat: float | None = Field(default=None, ge=-90, le=90)
    location_lon: float | None = Field(default=None, ge=-180, le=180)


class WaterDevice(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    village_id: UUID
    device_id: str
    device_name: str | None
    device_type: str | None
    manufacturer: str | None
    model_number: str | None
    installation_date: datetime | None
    location_lat: float | None
    location_lon: float | None
    status: WaterStatusValue
    last_reading_at: datetime | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @field_validator("status", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class WaterDevicePage(BaseModel):
    items: list[WaterDevice]
    total: int
    skip: int
    limit: int


class WaterDeviceStatusUpdate(BaseModel):
    status: WaterStatusValue


class WaterReadingCreate(BaseModel):
    device_id: UUID
    parameter: WaterParameterValue
    value: float
    unit: str | None = Field(default=None, max_length=50)
    notes: str | None = None


class WaterReading(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    device_id: UUID
    parameter: WaterParameterValue
    value: float
    unit: str | None
    reading_date: datetime
    is_valid: bool
    notes: str | None

    @field_validator("parameter", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class WaterReadingPage(BaseModel):
    items: list[WaterReading]
    total: int
    skip: int
    limit: int
