"""DisasterShield village alerts and shelter inventory."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.disaster import (
    DisasterAlert as DisasterAlertModel,
    DisasterSeverity,
    DisasterShelter as DisasterShelterModel,
    DisasterType,
)
from ...models.user import User, UserRole
from ...models.village import Village
from ...schemas.disaster import (
    DisasterAlert,
    DisasterAlertCreate,
    DisasterAlertPage,
    DisasterShelter,
    DisasterShelterCreate,
    DisasterShelterPage,
    DisasterShelterUpdate,
)

disaster_router = APIRouter(prefix="/disaster", tags=["DisasterShield"])

ALERT_MANAGERS = (
    UserRole.EMERGENCY_RESPONDER,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
)
SHELTER_MANAGERS = (
    UserRole.EMERGENCY_RESPONDER,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
)
VILLAGE_READERS = (
    UserRole.RESIDENT,
    UserRole.HEALTHCARE_WORKER,
    UserRole.ASHA_WORKER,
    UserRole.DOCTOR,
    UserRole.TEACHER,
    *ALERT_MANAGERS,
)


def _village_scope(db: Session, user: User, model):
    query = db.query(model)
    if user.role == UserRole.SUPER_ADMIN:
        return query
    if user.role not in VILLAGE_READERS:
        raise HTTPException(status_code=403, detail="Disaster records are restricted")
    if user.village_id is None:
        raise HTTPException(
            status_code=403,
            detail="Your account is not assigned to a village",
        )
    return query.filter(model.village_id == user.village_id)


def _village_id_for_write(
    db: Session,
    user: User,
    requested_village_id: UUID | None,
) -> UUID:
    village_id = user.village_id
    if user.role == UserRole.SUPER_ADMIN:
        village_id = requested_village_id
    elif requested_village_id is not None and requested_village_id != user.village_id:
        raise HTTPException(status_code=403, detail="Village is outside your access")
    if village_id is None:
        raise HTTPException(status_code=422, detail="A village must be assigned")
    if db.query(Village.id).filter(Village.id == village_id).first() is None:
        raise HTTPException(status_code=404, detail="Village not found")
    return village_id


@disaster_router.get("/alerts", response_model=DisasterAlertPage)
def list_disaster_alerts(
    active_only: bool = True,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _village_scope(db, current_user, DisasterAlertModel)
    if active_only:
        now = datetime.now(timezone.utc)
        query = query.filter(
            DisasterAlertModel.is_active.is_(True),
            or_(
                DisasterAlertModel.expires_at.is_(None),
                DisasterAlertModel.expires_at > now,
            ),
        )
    total = query.count()
    items = (
        query.order_by(DisasterAlertModel.issued_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return DisasterAlertPage(items=items, total=total, skip=skip, limit=limit)


@disaster_router.post(
    "/alerts",
    response_model=DisasterAlert,
    status_code=status.HTTP_201_CREATED,
)
def create_disaster_alert(
    data: DisasterAlertCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*ALERT_MANAGERS)),
):
    village_id = _village_id_for_write(db, current_user, data.village_id)
    if data.end_time is not None and data.end_time < data.start_time:
        raise HTTPException(status_code=422, detail="End time precedes alert start time")
    if data.expires_at is not None and data.expires_at < data.start_time:
        raise HTTPException(status_code=422, detail="Expiry precedes alert start time")
    alert = DisasterAlertModel(
        village_id=village_id,
        alert_type=DisasterType(data.alert_type),
        severity=DisasterSeverity(data.severity),
        title=data.title,
        description=data.description,
        affected_area=data.affected_area,
        alert_level=data.alert_level,
        start_time=data.start_time,
        end_time=data.end_time,
        expires_at=data.expires_at,
        is_active=True,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


@disaster_router.patch("/alerts/{alert_id}/deactivate", response_model=DisasterAlert)
def deactivate_disaster_alert(
    alert_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*ALERT_MANAGERS)),
):
    alert = (
        _village_scope(db, current_user, DisasterAlertModel)
        .filter(DisasterAlertModel.id == alert_id)
        .first()
    )
    if alert is None:
        raise HTTPException(status_code=404, detail="Disaster alert not found")
    alert.is_active = False
    db.commit()
    db.refresh(alert)
    return alert


@disaster_router.get("/shelters", response_model=DisasterShelterPage)
def list_shelters(
    active_only: bool = True,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _village_scope(db, current_user, DisasterShelterModel)
    if active_only:
        query = query.filter(DisasterShelterModel.is_active.is_(True))
    total = query.count()
    items = (
        query.order_by(DisasterShelterModel.name)
        .offset(skip)
        .limit(limit)
        .all()
    )
    return DisasterShelterPage(items=items, total=total, skip=skip, limit=limit)


@disaster_router.post(
    "/shelters",
    response_model=DisasterShelter,
    status_code=status.HTTP_201_CREATED,
)
def create_disaster_shelter(
    data: DisasterShelterCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*SHELTER_MANAGERS)),
):
    village_id = _village_id_for_write(db, current_user, data.village_id)
    shelter = DisasterShelterModel(
        **data.model_dump(exclude={"village_id"}),
        village_id=village_id,
    )
    db.add(shelter)
    db.commit()
    db.refresh(shelter)
    return shelter


@disaster_router.patch("/shelters/{shelter_id}", response_model=DisasterShelter)
def update_disaster_shelter(
    shelter_id: UUID,
    data: DisasterShelterUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*SHELTER_MANAGERS)),
):
    shelter = (
        _village_scope(db, current_user, DisasterShelterModel)
        .filter(DisasterShelterModel.id == shelter_id)
        .first()
    )
    if shelter is None:
        raise HTTPException(status_code=404, detail="Shelter not found")
    values = data.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(status_code=422, detail="Provide at least one shelter field")
    capacity = values.get("capacity", shelter.capacity)
    occupants = values.get("current_occupants", shelter.current_occupants) or 0
    if capacity is not None and occupants > capacity:
        raise HTTPException(
            status_code=422,
            detail="Current occupants cannot exceed shelter capacity",
        )
    for field, value in values.items():
        setattr(shelter, field, value)
    db.commit()
    db.refresh(shelter)
    return shelter
