"""JalRakshak water-device and manually entered reading endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.user import User, UserRole
from ...models.village import Village
from ...models.water import (
    ParameterType,
    WaterDevice as WaterDeviceModel,
    WaterQualityStatus,
    WaterReading as WaterReadingModel,
)
from ...schemas.water import (
    WaterDevice,
    WaterDeviceCreate,
    WaterDevicePage,
    WaterDeviceStatusUpdate,
    WaterReading,
    WaterReadingCreate,
    WaterReadingPage,
)

water_router = APIRouter(prefix="/water", tags=["JalRakshak"])

WATER_STAFF = (
    UserRole.HEALTHCARE_WORKER,
    UserRole.ASHA_WORKER,
    UserRole.DOCTOR,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
)
WATER_READERS = (*WATER_STAFF, UserRole.RESIDENT)


def _devices_for_user(db: Session, user: User):
    query = db.query(WaterDeviceModel)
    if user.role == UserRole.SUPER_ADMIN:
        return query
    if user.role in WATER_STAFF:
        if user.village_id is None:
            raise HTTPException(
                status_code=403,
                detail="Your account is not assigned to a village",
            )
        return query.filter(WaterDeviceModel.village_id == user.village_id)
    if user.role == UserRole.RESIDENT and user.village_id is not None:
        return query.filter(WaterDeviceModel.village_id == user.village_id)
    raise HTTPException(status_code=403, detail="Water records are restricted")


def _device_for_user(db: Session, device_id: UUID, user: User) -> WaterDeviceModel:
    device = db.query(WaterDeviceModel).filter(WaterDeviceModel.id == device_id).first()
    if device is None:
        raise HTTPException(status_code=404, detail="Water device not found")
    if user.role != UserRole.SUPER_ADMIN and (
        user.village_id is None or device.village_id != user.village_id
    ):
        raise HTTPException(status_code=403, detail="Device is outside your village")
    if user.role not in WATER_READERS:
        raise HTTPException(status_code=403, detail="Water records are restricted")
    return device


@water_router.get("/devices", response_model=WaterDevicePage)
def list_devices(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _devices_for_user(db, current_user)
    total = query.count()
    items = (
        query.order_by(WaterDeviceModel.device_name, WaterDeviceModel.device_id)
        .offset(skip)
        .limit(limit)
        .all()
    )
    return WaterDevicePage(items=items, total=total, skip=skip, limit=limit)


@water_router.post(
    "/devices",
    response_model=WaterDevice,
    status_code=status.HTTP_201_CREATED,
)
def register_device(
    data: WaterDeviceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*WATER_STAFF)),
):
    village_id = current_user.village_id
    if current_user.role == UserRole.SUPER_ADMIN:
        village_id = data.village_id
    elif data.village_id is not None and data.village_id != current_user.village_id:
        raise HTTPException(status_code=403, detail="Village is outside your access")
    if village_id is None:
        raise HTTPException(status_code=422, detail="A village must be assigned")
    if db.query(Village.id).filter(Village.id == village_id).first() is None:
        raise HTTPException(status_code=404, detail="Village not found")
    if (
        db.query(WaterDeviceModel.id)
        .filter(WaterDeviceModel.device_id == data.device_id)
        .first()
        is not None
    ):
        raise HTTPException(status_code=409, detail="Device ID is already registered")

    device = WaterDeviceModel(
        **data.model_dump(exclude={"village_id"}),
        village_id=village_id,
        status=WaterQualityStatus.UNKNOWN,
    )
    db.add(device)
    db.commit()
    db.refresh(device)
    return device


@water_router.patch("/devices/{device_id}/status", response_model=WaterDevice)
def update_device_status(
    device_id: UUID,
    data: WaterDeviceStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*WATER_STAFF)),
):
    device = _device_for_user(db, device_id, current_user)
    device.status = WaterQualityStatus(data.status)
    db.commit()
    db.refresh(device)
    return device


@water_router.get("/alerts", response_model=WaterDevicePage)
def list_water_alerts(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _devices_for_user(db, current_user).filter(
        WaterDeviceModel.status.in_(
            [WaterQualityStatus.POOR, WaterQualityStatus.CONTAMINATED]
        )
    )
    total = query.count()
    items = (
        query.order_by(WaterDeviceModel.updated_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return WaterDevicePage(items=items, total=total, skip=skip, limit=limit)


@water_router.get(
    "/devices/{device_id}/readings",
    response_model=WaterReadingPage,
)
def list_device_readings(
    device_id: UUID,
    parameter: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    device = _device_for_user(db, device_id, current_user)
    query = db.query(WaterReadingModel).filter(
        WaterReadingModel.device_id == device.id
    )
    if parameter is not None:
        try:
            parameter_value = ParameterType(parameter)
        except ValueError as error:
            raise HTTPException(
                status_code=422,
                detail="Unsupported water parameter",
            ) from error
        query = query.filter(WaterReadingModel.parameter == parameter_value)
    total = query.count()
    items = (
        query.order_by(WaterReadingModel.reading_date.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return WaterReadingPage(items=items, total=total, skip=skip, limit=limit)


@water_router.post(
    "/readings",
    response_model=WaterReading,
    status_code=status.HTTP_201_CREATED,
)
def create_water_reading(
    data: WaterReadingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*WATER_STAFF)),
):
    device = _device_for_user(db, data.device_id, current_user)
    if not device.is_active:
        raise HTTPException(status_code=409, detail="Device is inactive")
    reading = WaterReadingModel(
        **data.model_dump(exclude={"parameter"}),
        parameter=ParameterType(data.parameter),
    )
    db.add(reading)
    db.flush()
    device.last_reading_at = reading.reading_date
    db.commit()
    db.refresh(reading)
    return reading
