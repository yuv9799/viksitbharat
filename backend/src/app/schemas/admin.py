"""Schemas for role-scoped administrative overviews."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from ..models.user import UserRole


class AdminRegistration(BaseModel):
    id: UUID
    role: UserRole
    created_at: datetime
    is_active: bool
    is_verified: bool


class AdminModuleCounts(BaseModel):
    health_screenings: int
    pending_health_follow_ups: int
    maternal_visits: int
    vaccination_records: int
    water_devices: int
    water_readings: int
    courses: int
    students: int
    assessments: int
    safety_incidents: int
    active_safety_incidents: int
    active_disaster_alerts: int
    shelters: int


class AdminOverview(BaseModel):
    scope_village_id: UUID | None
    registered_users: int
    active_users: int
    inactive_users: int
    verified_users: int
    unverified_users: int
    villages: int
    households: int
    modules: AdminModuleCounts
    recent_registrations: list[AdminRegistration]


class AdminAuditRecord(BaseModel):
    id: UUID
    actor_user_id: UUID | None
    village_id: UUID | None
    action: str
    resource_type: str
    resource_id: str | None
    result: str
    details: dict
    created_at: datetime


class AdminAuditPage(BaseModel):
    items: list[AdminAuditRecord]
    total: int
    skip: int
    limit: int
