"""NariSuraksha contacts, SOS activation and responder incident workflow."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.resident import Resident
from ...models.safety import (
    EmergencyContact as EmergencyContactModel,
    IncidentType,
    SOSIncident as SOSIncidentModel,
    SOSStatus,
)
from ...models.user import User, UserRole
from ...schemas.safety import (
    EmergencyContact,
    EmergencyContactCreate,
    EmergencyContactPage,
    EmergencyContactUpdate,
    SOSIncident,
    SOSIncidentCreate,
    SOSIncidentPage,
    SOSIncidentStatusUpdate,
)

safety_router = APIRouter(prefix="/safety", tags=["NariSuraksha"])

INCIDENT_MANAGERS = (
    UserRole.EMERGENCY_RESPONDER,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
)
INCIDENT_READERS = (*INCIDENT_MANAGERS, UserRole.RESIDENT)

ALLOWED_TRANSITIONS = {
    SOSStatus.ACTIVE: {SOSStatus.ACKNOWLEDGED, SOSStatus.RESOLVED},
    SOSStatus.ACKNOWLEDGED: {SOSStatus.RESPONDING, SOSStatus.RESOLVED},
    SOSStatus.RESPONDING: {SOSStatus.RESOLVED},
    SOSStatus.RESOLVED: {SOSStatus.CLOSED},
    SOSStatus.CLOSED: set(),
}


def _resident_for_user(
    db: Session,
    resident_id: UUID,
    user: User,
    *,
    allow_responder: bool = False,
) -> Resident:
    resident = db.query(Resident).filter(Resident.id == resident_id).first()
    if resident is None:
        raise HTTPException(status_code=404, detail="Resident not found")
    if user.role == UserRole.RESIDENT:
        if user.household_id is None or resident.household_id != user.household_id:
            raise HTTPException(status_code=403, detail="Resident is outside your household")
        return resident
    allowed_staff = set(INCIDENT_MANAGERS)
    if allow_responder:
        allowed_staff.add(UserRole.HEALTHCARE_WORKER)
        allowed_staff.add(UserRole.ASHA_WORKER)
        allowed_staff.add(UserRole.DOCTOR)
    if user.role not in allowed_staff:
        raise HTTPException(status_code=403, detail="Safety records are restricted")
    if user.role != UserRole.SUPER_ADMIN and (
        user.village_id is None or resident.village_id != user.village_id
    ):
        raise HTTPException(status_code=403, detail="Resident is outside your village")
    return resident


def _incident_query(db: Session, user: User):
    query = db.query(SOSIncidentModel).join(
        Resident, SOSIncidentModel.resident_id == Resident.id
    )
    if user.role == UserRole.SUPER_ADMIN:
        return query
    if user.role in INCIDENT_MANAGERS:
        if user.village_id is None:
            raise HTTPException(
                status_code=403,
                detail="Your account is not assigned to a village",
            )
        return query.filter(Resident.village_id == user.village_id)
    if user.role == UserRole.RESIDENT and user.household_id is not None:
        return query.filter(Resident.household_id == user.household_id)
    raise HTTPException(status_code=403, detail="Safety records are restricted")


@safety_router.get("/incidents", response_model=SOSIncidentPage)
def list_incidents(
    active_only: bool = True,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in INCIDENT_READERS:
        raise HTTPException(status_code=403, detail="Safety records are restricted")
    query = _incident_query(db, current_user)
    if active_only:
        query = query.filter(SOSIncidentModel.is_active.is_(True))
    total = query.count()
    items = (
        query.order_by(SOSIncidentModel.reported_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return SOSIncidentPage(items=items, total=total, skip=skip, limit=limit)


@safety_router.post(
    "/incidents",
    response_model=SOSIncident,
    status_code=status.HTTP_201_CREATED,
)
def create_incident(
    data: SOSIncidentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(
            UserRole.RESIDENT,
            *INCIDENT_MANAGERS,
        )
    ),
):
    resident = _resident_for_user(db, data.resident_id, current_user)
    incident = SOSIncidentModel(
        resident_id=resident.id,
        incident_type=IncidentType(data.incident_type),
        title=data.title,
        description=data.description,
        location_lat=data.location_lat,
        location_lon=data.location_lon,
        status=SOSStatus.ACTIVE,
        emergency_contacts_notified=False,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)
    return incident


@safety_router.patch("/incidents/{incident_id}/status", response_model=SOSIncident)
def update_incident_status(
    incident_id: UUID,
    data: SOSIncidentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*INCIDENT_MANAGERS)),
):
    incident = (
        _incident_query(db, current_user)
        .filter(SOSIncidentModel.id == incident_id)
        .first()
    )
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    next_status = SOSStatus(data.status)
    if next_status != incident.status and next_status not in ALLOWED_TRANSITIONS[incident.status]:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot move an incident from {incident.status.value} to {next_status.value}",
        )
    now = datetime.now(timezone.utc)
    if next_status == SOSStatus.ACKNOWLEDGED and incident.acknowledged_at is None:
        incident.acknowledged_at = now
        incident.acknowledged_by = current_user.id
    elif next_status == SOSStatus.RESOLVED and incident.resolved_at is None:
        incident.resolved_at = now
        incident.resolved_by = current_user.id
    elif next_status == SOSStatus.CLOSED and incident.closed_at is None:
        incident.closed_at = now
        incident.closed_by = current_user.id
    incident.status = next_status
    if next_status in (SOSStatus.RESOLVED, SOSStatus.CLOSED):
        incident.is_active = False
    db.commit()
    db.refresh(incident)
    return incident


@safety_router.get(
    "/residents/{resident_id}/contacts",
    response_model=EmergencyContactPage,
)
def list_emergency_contacts(
    resident_id: UUID,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resident = _resident_for_user(
        db,
        resident_id,
        current_user,
        allow_responder=True,
    )
    query = db.query(EmergencyContactModel).filter(
        EmergencyContactModel.resident_id == resident.id,
        EmergencyContactModel.is_active.is_(True),
    )
    total = query.count()
    items = (
        query.order_by(EmergencyContactModel.is_primary.desc(), EmergencyContactModel.contact_name)
        .offset(skip)
        .limit(limit)
        .all()
    )
    return EmergencyContactPage(items=items, total=total, skip=skip, limit=limit)


@safety_router.post(
    "/contacts",
    response_model=EmergencyContact,
    status_code=status.HTTP_201_CREATED,
)
def create_emergency_contact(
    data: EmergencyContactCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.RESIDENT)),
):
    resident = _resident_for_user(db, data.resident_id, current_user)
    if data.is_primary:
        db.query(EmergencyContactModel).filter(
            EmergencyContactModel.resident_id == resident.id
        ).update({EmergencyContactModel.is_primary: False})
    contact = EmergencyContactModel(**data.model_dump())
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@safety_router.patch("/contacts/{contact_id}", response_model=EmergencyContact)
def update_emergency_contact(
    contact_id: UUID,
    data: EmergencyContactUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.RESIDENT)),
):
    contact = db.query(EmergencyContactModel).filter(
        EmergencyContactModel.id == contact_id
    ).first()
    if contact is None or not contact.is_active:
        raise HTTPException(status_code=404, detail="Emergency contact not found")
    _resident_for_user(db, contact.resident_id, current_user)
    values = data.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(status_code=422, detail="Provide at least one contact field")
    if values.get("is_primary") is True:
        db.query(EmergencyContactModel).filter(
            EmergencyContactModel.resident_id == contact.resident_id,
            EmergencyContactModel.id != contact.id,
        ).update({EmergencyContactModel.is_primary: False})
    for field, value in values.items():
        setattr(contact, field, value)
    db.commit()
    db.refresh(contact)
    return contact


@safety_router.delete("/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_emergency_contact(
    contact_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.RESIDENT)),
):
    contact = db.query(EmergencyContactModel).filter(
        EmergencyContactModel.id == contact_id
    ).first()
    if contact is None or not contact.is_active:
        raise HTTPException(status_code=404, detail="Emergency contact not found")
    _resident_for_user(db, contact.resident_id, current_user)
    contact.is_active = False
    contact.is_primary = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
