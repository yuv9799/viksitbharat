"""Village-scoped administrative aggregates backed by persisted records."""

from uuid import UUID

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import require_roles
from ...models.audit import AuditLog
from ...models.disaster import DisasterAlert, DisasterShelter
from ...models.education import Assessment, Course, Student
from ...models.health import HealthRecord, ScreeningStatus
from ...models.household import Household
from ...models.maternal import MaternalCheckup, VaccinationRecord
from ...models.resident import Resident
from ...models.safety import SOSIncident
from ...models.user import User, UserRole
from ...models.village import Village
from ...models.water import WaterDevice, WaterReading
from ...schemas.admin import (
    AdminAuditPage,
    AdminModuleCounts,
    AdminOverview,
)


admin_router = APIRouter(prefix="/admin", tags=["Administration"])
admin_roles = require_roles(UserRole.VILLAGE_ADMINISTRATOR, UserRole.SUPER_ADMIN)


def _count(db: Session, model, *criteria) -> int:
    return db.query(func.count(model.id)).filter(*criteria).scalar() or 0


def _scoped_village_id(user: User) -> UUID | None:
    if user.role == UserRole.SUPER_ADMIN:
        return None
    if user.village_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not assigned to a village",
        )
    return user.village_id


@admin_router.get("/overview", response_model=AdminOverview)
def get_admin_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_roles),
):
    """Return real persisted counts for the administrator's permitted scope."""
    village_id = _scoped_village_id(current_user)

    def scoped_user_query():
        query = db.query(User)
        if village_id is not None:
            query = query.filter(User.village_id == village_id)
        return query

    def scoped_record_count(
        model,
        village_column=None,
        join_model=None,
        join_on=None,
        criteria=(),
    ):
        query = db.query(func.count(model.id))
        if join_model is not None:
            query = query.join(join_model, join_on)
        if village_id is not None:
            if village_column is None:
                raise ValueError("A village scope column is required")
            query = query.filter(village_column == village_id)
        if criteria:
            query = query.filter(*criteria)
        return query.scalar() or 0

    user_query = scoped_user_query()
    user_records = (
        user_query.order_by(User.created_at.desc())
        .limit(10)
        .with_entities(User.id, User.role, User.created_at, User.is_active, User.is_verified)
        .all()
    )
    villages_count = (
        _count(db, Village, Village.id == village_id)
        if village_id is not None
        else _count(db, Village)
    )

    return AdminOverview(
        scope_village_id=village_id,
        registered_users=user_query.count(),
        active_users=user_query.filter(User.is_active.is_(True)).count(),
        inactive_users=user_query.filter(User.is_active.is_(False)).count(),
        verified_users=user_query.filter(User.is_verified.is_(True)).count(),
        unverified_users=user_query.filter(User.is_verified.is_(False)).count(),
        villages=villages_count,
        households=_count(
            db,
            Household,
            *(
                [Household.village_id == village_id]
                if village_id is not None
                else []
            ),
        ),
        modules=AdminModuleCounts(
            health_screenings=scoped_record_count(
                HealthRecord,
                Resident.village_id,
                Resident,
                HealthRecord.resident_id == Resident.id,
            ),
            pending_health_follow_ups=scoped_record_count(
                HealthRecord,
                Resident.village_id,
                Resident,
                HealthRecord.resident_id == Resident.id,
                criteria=(
                    HealthRecord.screening_status.in_(
                        (ScreeningStatus.PENDING, ScreeningStatus.REFERRAL)
                    ),
                ),
            ),
            maternal_visits=scoped_record_count(
                MaternalCheckup,
                Resident.village_id,
                Resident,
                MaternalCheckup.resident_id == Resident.id,
            ),
            vaccination_records=scoped_record_count(
                VaccinationRecord,
                Resident.village_id,
                Resident,
                VaccinationRecord.resident_id == Resident.id,
            ),
            water_devices=scoped_record_count(WaterDevice, WaterDevice.village_id),
            water_readings=scoped_record_count(
                WaterReading,
                WaterDevice.village_id,
                WaterDevice,
                WaterReading.device_id == WaterDevice.id,
            ),
            courses=scoped_record_count(Course, Course.village_id),
            students=scoped_record_count(Student, Student.village_id),
            assessments=scoped_record_count(
                Assessment,
                Student.village_id,
                Student,
                Assessment.student_id == Student.id,
            ),
            safety_incidents=scoped_record_count(
                SOSIncident,
                Resident.village_id,
                Resident,
                SOSIncident.resident_id == Resident.id,
            ),
            active_safety_incidents=scoped_record_count(
                SOSIncident,
                Resident.village_id,
                Resident,
                SOSIncident.resident_id == Resident.id,
                criteria=(SOSIncident.is_active.is_(True),),
            ),
            active_disaster_alerts=scoped_record_count(
                DisasterAlert,
                DisasterAlert.village_id,
                criteria=(DisasterAlert.is_active.is_(True),),
            ),
            shelters=scoped_record_count(DisasterShelter, DisasterShelter.village_id),
        ),
        recent_registrations=[
            {
                "id": record.id,
                "role": record.role,
                "created_at": record.created_at,
                "is_active": record.is_active,
                "is_verified": record.is_verified,
            }
            for record in user_records
        ],
    )


@admin_router.get("/audit-logs", response_model=AdminAuditPage)
def list_admin_audit_logs(
    action: str | None = Query(default=None, max_length=100),
    resource_type: str | None = Query(default=None, max_length=100),
    result: str | None = Query(default=None, pattern="^(success|failure)$"),
    actor_user_id: UUID | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_roles),
):
    """List administrative actions within the caller's authorized scope."""
    village_id = _scoped_village_id(current_user)
    if start and end and start > end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Start time must be earlier than end time",
        )
    query = db.query(AuditLog)
    if village_id is not None:
        query = query.filter(AuditLog.village_id == village_id)
    if action:
        query = query.filter(AuditLog.action == action)
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if result:
        query = query.filter(AuditLog.result == result)
    if actor_user_id:
        query = query.filter(AuditLog.actor_user_id == actor_user_id)
    if start:
        query = query.filter(AuditLog.created_at >= start)
    if end:
        query = query.filter(AuditLog.created_at <= end)

    total = query.count()
    items = (
        query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return AdminAuditPage(
        items=[
            {
                "id": item.id,
                "actor_user_id": item.actor_user_id,
                "village_id": item.village_id,
                "action": item.action,
                "resource_type": item.resource_type,
                "resource_id": item.resource_id,
                "result": item.result,
                "details": item.details,
                "created_at": item.created_at,
            }
            for item in items
        ],
        total=total,
        skip=skip,
        limit=limit,
    )
