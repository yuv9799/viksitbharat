"""Privacy-scoped resident profile endpoints."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user
from ...models.household import Household
from ...models.resident import Gender, Resident
from ...models.user import User, UserRole

residents_router = APIRouter(prefix="/residents", tags=["residents"])

STAFF_ROLES = {
    UserRole.HEALTHCARE_WORKER,
    UserRole.ASHA_WORKER,
    UserRole.DOCTOR,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
}


class ResidentProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    household_id: UUID
    village_id: UUID
    first_name: str
    last_name: str | None = None
    gender: Gender
    date_of_birth: date | None = None
    age: int | None = None
    blood_group: str | None = None
    phone_number: str | None = None
    is_active: bool


class ResidentProfilePage(BaseModel):
    items: list[ResidentProfile]
    total: int
    skip: int
    limit: int


@residents_router.get("/", response_model=ResidentProfilePage)
def list_residents(
    village_id: UUID | None = None,
    search: str | None = Query(default=None, min_length=1, max_length=100),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Resident).filter(Resident.is_active.is_(True))
    if current_user.role in STAFF_ROLES:
        if current_user.role != UserRole.SUPER_ADMIN:
            if current_user.village_id is None:
                raise HTTPException(
                    status_code=403,
                    detail="Your account is not assigned to a village",
                )
            query = query.filter(Resident.village_id == current_user.village_id)
        if village_id is not None:
            query = query.filter(Resident.village_id == village_id)
    elif current_user.role == UserRole.RESIDENT and current_user.household_id:
        query = query.filter(Resident.household_id == current_user.household_id)
    else:
        raise HTTPException(status_code=403, detail="Resident profiles are restricted")

    if search:
        query = query.filter(
            (Resident.first_name.ilike(f"%{search}%"))
            | (Resident.last_name.ilike(f"%{search}%"))
        )
    total = query.count()
    items = (
        query.order_by(Resident.first_name, Resident.last_name)
        .offset(skip)
        .limit(limit)
        .all()
    )
    return ResidentProfilePage(items=items, total=total, skip=skip, limit=limit)


@residents_router.get("/{resident_id}", response_model=ResidentProfile)
def get_resident(
    resident_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resident = db.query(Resident).filter(Resident.id == resident_id).first()
    if resident is None:
        raise HTTPException(status_code=404, detail="Resident not found")
    if current_user.role in STAFF_ROLES:
        if (
            current_user.role != UserRole.SUPER_ADMIN
            and resident.village_id != current_user.village_id
        ):
            raise HTTPException(status_code=403, detail="Resident is outside your village")
    elif (
        current_user.role != UserRole.RESIDENT
        or resident.household_id != current_user.household_id
    ):
        raise HTTPException(status_code=403, detail="Resident profile is restricted")
    return resident
