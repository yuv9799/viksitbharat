"""Authenticated maternal-care and vaccination endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.maternal import (
    MaternalCheckup as MaternalCheckupModel,
    PregnancyStatus,
    Trimester,
    VaccinationRecord,
    VisitType,
)
from ...models.resident import Resident
from ...models.user import User, UserRole
from ...schemas.maternal import (
    MaternalCheckup,
    MaternalCheckupCreate,
    MaternalCheckupPage,
    MaternalFollowUpUpdate,
    VaccinationRecordCreate,
    VaccinationRecordPage,
    VaccinationRecordSchema,
)

maternal_router = APIRouter(prefix="/maternal", tags=["maternal"])

MATERNAL_STAFF = (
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
    if user.role in MATERNAL_STAFF:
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


def _scoped_checkups(db: Session, user: User):
    query = db.query(MaternalCheckupModel).join(
        Resident, MaternalCheckupModel.resident_id == Resident.id
    )
    if user.role in MATERNAL_STAFF:
        if user.role != UserRole.SUPER_ADMIN:
            if user.village_id is None:
                raise HTTPException(
                    status_code=403,
                    detail="Your account is not assigned to a village",
                )
            query = query.filter(Resident.village_id == user.village_id)
    elif user.role == UserRole.RESIDENT and user.household_id is not None:
        query = query.filter(Resident.household_id == user.household_id)
    else:
        raise HTTPException(status_code=403, detail="Maternal records are restricted")
    return query


def _scoped_vaccinations(db: Session, user: User):
    query = db.query(VaccinationRecord).join(
        Resident, VaccinationRecord.resident_id == Resident.id
    )
    if user.role in MATERNAL_STAFF:
        if user.role != UserRole.SUPER_ADMIN:
            if user.village_id is None:
                raise HTTPException(
                    status_code=403,
                    detail="Your account is not assigned to a village",
                )
            query = query.filter(Resident.village_id == user.village_id)
    elif user.role == UserRole.RESIDENT and user.household_id is not None:
        query = query.filter(Resident.household_id == user.household_id)
    else:
        raise HTTPException(status_code=403, detail="Maternal records are restricted")
    return query


@maternal_router.get("/checkups", response_model=MaternalCheckupPage)
def list_maternal_checkups(
    resident_id: UUID | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _scoped_checkups(db, current_user)
    if resident_id is not None:
        _resident_for_user(db, resident_id, current_user)
        query = query.filter(MaternalCheckupModel.resident_id == resident_id)
    total = query.count()
    items = (
        query.order_by(
            MaternalCheckupModel.visit_date.desc(),
            MaternalCheckupModel.created_at.desc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )
    return MaternalCheckupPage(items=items, total=total, skip=skip, limit=limit)


@maternal_router.post(
    "/checkups",
    response_model=MaternalCheckup,
    status_code=status.HTTP_201_CREATED,
)
@maternal_router.post(
    "/checkup",
    response_model=MaternalCheckup,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def create_maternal_checkup(
    checkup_data: MaternalCheckupCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*MATERNAL_STAFF)),
):
    resident = _resident_for_user(db, checkup_data.resident_id, current_user)
    values = checkup_data.model_dump(exclude={"resident_id", "high_risk_flags"})
    values["pregnancy_status"] = PregnancyStatus(values["pregnancy_status"])
    values["current_trimester"] = Trimester(values["current_trimester"])
    values["visit_type"] = VisitType(values["visit_type"])
    values["high_risk_flags"] = ",".join(checkup_data.high_risk_flags) or None

    checkup = MaternalCheckupModel(
        resident_id=resident.id,
        attended_by=current_user.id,
        **values,
    )
    db.add(checkup)
    db.commit()
    db.refresh(checkup)
    return checkup


@maternal_router.get(
    "/checkup/{resident_id}",
    response_model=MaternalCheckup,
    include_in_schema=False,
)
def get_latest_maternal_checkup(
    resident_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resident = _resident_for_user(db, resident_id, current_user)
    checkup = (
        db.query(MaternalCheckupModel)
        .filter(MaternalCheckupModel.resident_id == resident.id)
        .order_by(
            MaternalCheckupModel.visit_date.desc(),
            MaternalCheckupModel.created_at.desc(),
        )
        .first()
    )
    if checkup is None:
        raise HTTPException(status_code=404, detail="Maternal checkup not found")
    return checkup


@maternal_router.patch("/checkups/{checkup_id}", response_model=MaternalCheckup)
def update_maternal_follow_up(
    checkup_id: UUID,
    update: MaternalFollowUpUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*MATERNAL_STAFF)),
):
    checkup = (
        db.query(MaternalCheckupModel)
        .filter(MaternalCheckupModel.id == checkup_id)
        .first()
    )
    if checkup is None:
        raise HTTPException(status_code=404, detail="Maternal checkup not found")
    _resident_for_user(db, checkup.resident_id, current_user)
    values = update.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(status_code=422, detail="Provide at least one follow-up field")
    for field, value in values.items():
        setattr(checkup, field, value)
    db.commit()
    db.refresh(checkup)
    return checkup


@maternal_router.get("/vaccinations", response_model=VaccinationRecordPage)
def list_vaccinations(
    resident_id: UUID | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _scoped_vaccinations(db, current_user)
    if resident_id is not None:
        _resident_for_user(db, resident_id, current_user)
        query = query.filter(VaccinationRecord.resident_id == resident_id)
    total = query.count()
    items = (
        query.order_by(VaccinationRecord.administered_on.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return VaccinationRecordPage(items=items, total=total, skip=skip, limit=limit)


@maternal_router.get(
    "/vaccinations/{resident_id}",
    response_model=list[VaccinationRecordSchema],
    include_in_schema=False,
)
def get_vaccination_records(
    resident_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _resident_for_user(db, resident_id, current_user)
    return (
        db.query(VaccinationRecord)
        .filter(VaccinationRecord.resident_id == resident_id)
        .order_by(VaccinationRecord.administered_on.desc())
        .all()
    )


@maternal_router.post(
    "/vaccinations",
    response_model=VaccinationRecordSchema,
    status_code=status.HTTP_201_CREATED,
)
def create_vaccination_record(
    vaccination_data: VaccinationRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*MATERNAL_STAFF)),
):
    resident = _resident_for_user(db, vaccination_data.resident_id, current_user)
    record = VaccinationRecord(
        **vaccination_data.model_dump(exclude={"resident_id"}),
        resident_id=resident.id,
        administered_by=current_user.id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
