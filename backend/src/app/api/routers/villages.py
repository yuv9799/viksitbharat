"""GramSakhi AI - Villages Router"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.user import User, UserRole
from ...models.village import Village as VillageModel
from ...models.village import VillageType as DatabaseVillageType
from ...schemas.village import VillageCreate, VillageResponse
from ...services.audit import record_admin_action


villages_router = APIRouter(prefix="/villages", tags=["villages"])
super_admin = require_roles(UserRole.SUPER_ADMIN)


def _village_for_user(
    db: Session,
    village_id: UUID,
    current_user: User,
):
    query = db.query(VillageModel).filter(VillageModel.id == village_id)
    if current_user.role != UserRole.SUPER_ADMIN:
        if current_user.village_id is None:
            return None
        query = query.filter(VillageModel.id == current_user.village_id)
    return query.first()


def _database_village_type(value: str) -> DatabaseVillageType:
    try:
        return DatabaseVillageType(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported village type",
        ) from exc


@villages_router.post(
    "/", response_model=VillageResponse, status_code=status.HTTP_201_CREATED
)
def create_village(
    village_data: VillageCreate,
    db: Session = Depends(get_db),
    _: User = Depends(super_admin),
):
    """Create a village. Access is restricted to super administrators."""
    new_village = VillageModel(
        name=village_data.name,
        type=_database_village_type(village_data.type),
        state=village_data.state,
        district=village_data.district,
        block=village_data.block,
        panchayat=village_data.panchayat,
        pincode=village_data.pincode,
        total_population=village_data.total_population,
        is_active=True,
    )
    db.add(new_village)
    db.flush()
    record_admin_action(
        db,
        _,
        "village.created",
        "village",
        new_village.id,
        new_village.id,
    )
    db.commit()
    db.refresh(new_village)
    return new_village


@villages_router.get("/{village_id}", response_model=VillageResponse)
def get_village(
    village_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a village in the authenticated user's scope."""
    village = _village_for_user(db, village_id, current_user)
    if not village:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Village not found",
        )
    return village


@villages_router.get("/", response_model=List[VillageResponse])
def list_villages(
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
    current_user: User = Depends(get_current_user),
):
    """List villages in the authenticated user's scope."""
    query = db.query(VillageModel)
    if current_user.role != UserRole.SUPER_ADMIN:
        if current_user.village_id is None:
            return []
        query = query.filter(VillageModel.id == current_user.village_id)
    return query.offset(skip).limit(limit).all()


@villages_router.put("/{village_id}", response_model=VillageResponse)
def update_village(
    village_id: UUID,
    village_data: VillageCreate,
    db: Session = Depends(get_db),
    _: User = Depends(super_admin),
):
    """Update a village. Access is restricted to super administrators."""
    village = db.query(VillageModel).filter(VillageModel.id == village_id).first()
    if not village:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Village not found",
        )

    village.name = village_data.name
    village.type = _database_village_type(village_data.type)
    village.state = village_data.state
    village.district = village_data.district
    village.block = village_data.block
    village.panchayat = village_data.panchayat
    village.pincode = village_data.pincode
    village.total_population = village_data.total_population
    record_admin_action(
        db,
        _,
        "village.updated",
        "village",
        village.id,
        village.id,
    )
    db.commit()
    db.refresh(village)
    return village


@villages_router.delete("/{village_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_village(
    village_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(super_admin),
):
    """Delete a village. Access is restricted to super administrators."""
    village = db.query(VillageModel).filter(VillageModel.id == village_id).first()
    if not village:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Village not found",
        )
    village.is_active = False
    record_admin_action(
        db,
        _,
        "village.deactivated",
        "village",
        village.id,
        village.id,
    )
    db.commit()
