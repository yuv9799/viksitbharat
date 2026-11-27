"""Request and response contracts for NariSuraksha."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

IncidentTypeValue = Literal[
    "sos", "medical", "fire", "accident", "crime", "domestic", "other"
]
SOSStatusValue = Literal[
    "active", "acknowledged", "responding", "resolved", "closed"
]


class SOSIncidentCreate(BaseModel):
    resident_id: UUID
    incident_type: IncidentTypeValue = "sos"
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    location_lat: float | None = Field(default=None, ge=-90, le=90)
    location_lon: float | None = Field(default=None, ge=-180, le=180)


class SOSIncidentStatusUpdate(BaseModel):
    status: SOSStatusValue


class SOSIncident(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resident_id: UUID
    incident_type: IncidentTypeValue
    status: SOSStatusValue
    title: str
    description: str | None
    location_lat: float | None
    location_lon: float | None
    reported_at: datetime
    acknowledged_at: datetime | None
    resolved_at: datetime | None
    closed_at: datetime | None
    acknowledged_by: UUID | None
    resolved_by: UUID | None
    closed_by: UUID | None
    emergency_contacts_notified: bool
    is_active: bool

    @field_validator("incident_type", "status", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class SOSIncidentPage(BaseModel):
    items: list[SOSIncident]
    total: int
    skip: int
    limit: int


class EmergencyContactCreate(BaseModel):
    resident_id: UUID
    contact_name: str = Field(min_length=1, max_length=255)
    contact_phone: str = Field(min_length=3, max_length=20)
    contact_relationship: str | None = Field(default=None, max_length=100)
    is_primary: bool = False


class EmergencyContactUpdate(BaseModel):
    contact_name: str | None = Field(default=None, min_length=1, max_length=255)
    contact_phone: str | None = Field(default=None, min_length=3, max_length=20)
    contact_relationship: str | None = Field(default=None, max_length=100)
    is_primary: bool | None = None
    is_active: bool | None = None


class EmergencyContact(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resident_id: UUID
    contact_name: str
    contact_phone: str
    contact_relationship: str | None
    is_primary: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime


class EmergencyContactPage(BaseModel):
    items: list[EmergencyContact]
    total: int
    skip: int
    limit: int
