"""Request and response contracts for maternal-care records."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

PregnancyStatusValue = Literal[
    "not_pregnant", "pregnant", "delivered", "miscarried", "terminated"
]
TrimesterValue = Literal["first", "second", "third"]
VisitTypeValue = Literal[
    "registration",
    "first_trimester_check",
    "second_trimester_check",
    "third_trimester_check",
    "last_month_check",
    "delivery_plan",
]


class MaternalCheckupCreate(BaseModel):
    resident_id: UUID
    pregnancy_status: PregnancyStatusValue = "pregnant"
    current_trimester: TrimesterValue = "first"
    visit_type: VisitTypeValue = "registration"
    visit_date: date
    last_menstrual_period: date | None = None
    estimated_date_of_delivery: date | None = None
    gestational_age_weeks: int | None = Field(default=None, ge=0, le=45)
    weight_mother: float | None = Field(default=None, gt=0, le=500)
    weight_change: float | None = None
    blood_pressure_systolic: int | None = Field(default=None, ge=40, le=300)
    blood_pressure_diastolic: int | None = Field(default=None, ge=20, le=200)
    urine_protein: str | None = Field(default=None, max_length=50)
    hemoglobin: float | None = Field(default=None, gt=0, le=30)
    blood_group: str | None = Field(default=None, max_length=5)
    tetanus_toxoid: bool = False
    iron_folic_acid_supplements: int | None = Field(default=None, ge=0)
    calcium_supplements: int | None = Field(default=None, ge=0)
    high_risk_flags: list[str] = Field(default_factory=list)
    high_risk_flag_details: str | None = None
    referred_to: str | None = Field(default=None, max_length=255)
    referred_on: datetime | None = None
    follow_up_date: date | None = None
    follow_up_completed: bool = False


class MaternalCheckup(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resident_id: UUID
    pregnancy_status: str
    current_trimester: str
    visit_type: str
    visit_date: date
    last_menstrual_period: date | None
    estimated_date_of_delivery: date | None
    gestational_age_weeks: int | None
    weight_mother: float | None
    weight_change: float | None
    blood_pressure_systolic: int | None
    blood_pressure_diastolic: int | None
    urine_protein: str | None
    hemoglobin: float | None
    blood_group: str | None
    tetanus_toxoid: bool
    iron_folic_acid_supplements: int | None
    calcium_supplements: int | None
    high_risk_flags: list[str] = Field(default_factory=list)
    high_risk_flag_details: str | None
    referred_to: str | None
    referred_on: datetime | None
    follow_up_date: date | None
    follow_up_completed: bool
    attended_by: UUID | None
    created_at: datetime
    updated_at: datetime

    @field_validator(
        "pregnancy_status", "current_trimester", "visit_type", mode="before"
    )
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value

    @field_validator("high_risk_flags", mode="before")
    @classmethod
    def split_high_risk_flags(cls, value):
        if value is None or value == "":
            return []
        if isinstance(value, str):
            return value.split(",")
        return value


class MaternalCheckupPage(BaseModel):
    items: list[MaternalCheckup]
    total: int
    skip: int
    limit: int


class MaternalFollowUpUpdate(BaseModel):
    follow_up_date: date | None = None
    follow_up_completed: bool | None = None


class VaccinationRecordCreate(BaseModel):
    resident_id: UUID
    vaccine_name: str = Field(min_length=1, max_length=255)
    batch_number: str | None = Field(default=None, max_length=100)
    dose_number: int | None = Field(default=None, ge=1)
    administered_on: date
    next_due_date: date | None = None


class VaccinationRecordSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resident_id: UUID
    vaccine_name: str
    batch_number: str | None
    dose_number: int | None
    administered_on: date
    administered_by: UUID | None
    next_due_date: date | None
    is_active: bool
    created_at: datetime


class VaccinationRecordPage(BaseModel):
    items: list[VaccinationRecordSchema]
    total: int
    skip: int
    limit: int
