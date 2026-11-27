"""Health screening endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.health import HealthRecord, RiskLevel, ScreeningStatus
from ...models.resident import Resident
from ...models.user import User, UserRole
from ...schemas.health import (
    HealthScreening,
    HealthScreeningCreate,
    HealthScreeningPage,
    HealthStats,
)

health_router = APIRouter(prefix="/health", tags=["health"])

HEALTH_STAFF = (
    UserRole.HEALTHCARE_WORKER,
    UserRole.ASHA_WORKER,
    UserRole.DOCTOR,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
)


def _resident_for_user(db: Session, resident_id: UUID, user: User) -> Resident:
    resident = db.query(Resident).filter(Resident.id == resident_id).first()
    if resident is None:
        raise HTTPException(status_code=404, detail="Resident not found")
    if user.role in HEALTH_STAFF:
        if user.role != UserRole.SUPER_ADMIN and (
            user.village_id is None or resident.village_id != user.village_id
        ):
            raise HTTPException(status_code=403, detail="Resident is outside your village")
    elif (
        user.role != UserRole.RESIDENT
        or user.household_id is None
        or resident.household_id != user.household_id
    ):
        raise HTTPException(status_code=403, detail="Resident is outside your household")
    return resident


@health_router.post(
    "/screening",
    response_model=HealthScreening,
    status_code=status.HTTP_201_CREATED,
)
def create_health_screening(
    screening_data: HealthScreeningCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*HEALTH_STAFF)),
):
    resident = _resident_for_user(db, screening_data.resident_id, current_user)
    values = screening_data.model_dump(exclude={"resident_id"})
    height_m = (values.get("height") or 0) / 100
    if height_m and values.get("weight"):
        values["bmi"] = round(values["weight"] / (height_m * height_m), 1)

    record = HealthRecord(
        resident_id=resident.id,
        screened_by=current_user.id,
        **values,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@health_router.get("/screenings", response_model=HealthScreeningPage)
def list_health_screenings(
    resident_id: UUID | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(HealthRecord).join(Resident, HealthRecord.resident_id == Resident.id)
    if current_user.role in HEALTH_STAFF:
        if current_user.role != UserRole.SUPER_ADMIN:
            if current_user.village_id is None:
                raise HTTPException(
                    status_code=403,
                    detail="Your account is not assigned to a village",
                )
            query = query.filter(Resident.village_id == current_user.village_id)
    elif current_user.role == UserRole.RESIDENT and current_user.household_id:
        query = query.filter(Resident.household_id == current_user.household_id)
    else:
        raise HTTPException(status_code=403, detail="Health records are restricted")
    if resident_id is not None:
        query = query.filter(HealthRecord.resident_id == resident_id)

    total = query.count()
    items = (
        query.order_by(HealthRecord.screened_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return HealthScreeningPage(items=items, total=total, skip=skip, limit=limit)


@health_router.get("/screening/{resident_id}", response_model=HealthScreening)
def get_latest_health_screening(
    resident_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resident = _resident_for_user(db, resident_id, current_user)
    record = (
        db.query(HealthRecord)
        .filter(HealthRecord.resident_id == resident.id)
        .order_by(HealthRecord.screened_at.desc())
        .first()
    )
    if record is None:
        raise HTTPException(status_code=404, detail="Health screening not found")
    return record


@health_router.get(
    "/village/{village_id}",
    response_model=list[HealthScreening],
)
def get_village_health_screenings(
    village_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*HEALTH_STAFF)),
):
    if (
        current_user.role != UserRole.SUPER_ADMIN
        and current_user.village_id != village_id
    ):
        raise HTTPException(status_code=403, detail="Village is outside your access")
    return (
        db.query(HealthRecord)
        .join(Resident, HealthRecord.resident_id == Resident.id)
        .filter(Resident.village_id == village_id)
        .order_by(HealthRecord.screened_at.desc())
        .all()
    )


@health_router.get("/village/{village_id}/stats", response_model=HealthStats)
def get_village_health_stats(
    village_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*HEALTH_STAFF)),
):
    if (
        current_user.role != UserRole.SUPER_ADMIN
        and current_user.village_id != village_id
    ):
        raise HTTPException(status_code=403, detail="Village is outside your access")
    resident_count = (
        db.query(func.count(Resident.id))
        .filter(Resident.village_id == village_id, Resident.is_active.is_(True))
        .scalar()
        or 0
    )
    screenings = (
        db.query(HealthRecord)
        .join(Resident, HealthRecord.resident_id == Resident.id)
        .filter(Resident.village_id == village_id, HealthRecord.is_active.is_(True))
    )
    return HealthStats(
        residents=resident_count,
        screenings=screenings.count(),
        high_risk=screenings.filter(
            HealthRecord.risk_level.in_([RiskLevel.HIGH, RiskLevel.CRITICAL])
        ).count(),
        pending_follow_up=screenings.filter(
            HealthRecord.screening_status.in_(
                [ScreeningStatus.PENDING, ScreeningStatus.REFERRAL]
            )
        ).count(),
    )
