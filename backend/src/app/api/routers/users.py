"""Role-scoped user administration routes."""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import String, cast, or_
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import require_roles
from ...core.security import hash_password
from ...models.household import Household
from ...models.user import User, UserRole
from ...models.village import Village
from ...schemas.user import AdminUserCreate, UserResponse, UserUpdate
from ...services.audit import record_admin_action


users_router = APIRouter(prefix="/users", tags=["users"])
admin_roles = require_roles(UserRole.VILLAGE_ADMINISTRATOR, UserRole.SUPER_ADMIN)
VILLAGE_ASSIGNABLE_ROLES = {
    UserRole.RESIDENT,
    UserRole.HEALTHCARE_WORKER,
    UserRole.ASHA_WORKER,
    UserRole.DOCTOR,
    UserRole.TEACHER,
    UserRole.EMERGENCY_RESPONDER,
}


def _scoped_users(db: Session, current_user: User):
    query = db.query(User)
    if current_user.role == UserRole.SUPER_ADMIN:
        return query
    if current_user.village_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not assigned to a village",
        )
    return query.filter(User.village_id == current_user.village_id)


def _user_for_admin(
    db: Session,
    user_id: UUID,
    current_user: User,
) -> User:
    user = _scoped_users(db, current_user).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if current_user.role == UserRole.VILLAGE_ADMINISTRATOR and user.role in {
        UserRole.VILLAGE_ADMINISTRATOR,
        UserRole.SUPER_ADMIN,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot manage an administrator account",
        )
    return user


def _validate_household(
    db: Session,
    household_id: UUID | None,
    village_id: UUID | None,
) -> None:
    if household_id is None:
        return
    household = db.query(Household).filter(Household.id == household_id).first()
    if household is None or household.village_id != village_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Household must belong to the selected village",
        )


def _validate_village(db: Session, village_id: UUID | None) -> None:
    if village_id is None:
        return
    village = db.query(Village).filter(Village.id == village_id).first()
    if village is None or not village.is_active:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Selected village does not exist or is inactive",
        )


def _validate_assignable_role(current_user: User, role: UserRole) -> None:
    if (
        current_user.role == UserRole.VILLAGE_ADMINISTRATOR
        and role not in VILLAGE_ASSIGNABLE_ROLES
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Village administrators cannot assign administrative roles",
        )


@users_router.get("/", response_model=List[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    role: Optional[UserRole] = None,
    is_active: Optional[bool] = None,
    is_verified: Optional[bool] = None,
    search: Optional[str] = Query(default=None, max_length=100),
    current_user: User = Depends(admin_roles),
):
    """List users with server-side filters, limited to the administrator's scope."""
    query = _scoped_users(db, current_user)
    if role is not None:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active.is_(is_active))
    if is_verified is not None:
        query = query.filter(User.is_verified.is_(is_verified))
    if search:
        search_pattern = f"%{search.strip()}%"
        conditions = [
            User.full_name.ilike(search_pattern),
            User.email.ilike(search_pattern),
            User.phone_number.ilike(search_pattern),
        ]
        try:
            conditions.append(User.id == UUID(search))
        except ValueError:
            conditions.append(cast(User.id, String).ilike(search_pattern))
        query = query.filter(or_(*conditions))
    return query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()


@users_router.post(
    "/", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
def create_user(
    user_data: AdminUserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_roles),
):
    """Create an account within the administrator's permitted scope."""
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this email already exists",
        )
    _validate_assignable_role(current_user, user_data.role)

    if current_user.role == UserRole.SUPER_ADMIN:
        village_id = user_data.village_id
    else:
        if current_user.village_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not assigned to a village",
            )
        if (
            user_data.village_id is not None
            and user_data.village_id != current_user.village_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot create accounts outside your village",
            )
        village_id = current_user.village_id
    _validate_village(db, village_id)
    _validate_household(db, user_data.household_id, village_id)

    user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        phone_number=user_data.phone_number,
        role=user_data.role,
        village_id=village_id,
        household_id=user_data.household_id,
        hashed_password=hash_password(user_data.password),
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    db.flush()
    record_admin_action(
        db,
        current_user,
        "account.created",
        "user",
        user.id,
        village_id,
        {"role": user.role.value},
    )
    db.commit()
    db.refresh(user)
    return user


@users_router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_roles),
):
    """Get an account without password data, within the administrator's scope."""
    return _user_for_admin(db, user_id, current_user)


@users_router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: UUID,
    user_data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_roles),
):
    """Update an account while enforcing village and role assignment boundaries."""
    user = _user_for_admin(db, user_id, current_user)
    changes = user_data.model_dump(exclude_unset=True)

    if "email" in changes and changes["email"] != user.email:
        existing_user = db.query(User).filter(User.email == changes["email"]).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User with this email already exists",
            )
    if "role" in changes:
        _validate_assignable_role(current_user, changes["role"])
        if user.id == current_user.id and changes["role"] != UserRole.SUPER_ADMIN:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You cannot remove your own super-administrator access",
            )
    if user.id == current_user.id and changes.get("is_active") is False:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot deactivate your own account",
        )

    village_id = changes.get("village_id", user.village_id)
    household_id = changes.get("household_id", user.household_id)
    if (
        current_user.role == UserRole.VILLAGE_ADMINISTRATOR
        and village_id != current_user.village_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot move accounts outside your village",
        )
    _validate_village(db, village_id)
    _validate_household(db, household_id, village_id)

    for field, value in changes.items():
        setattr(user, field, value)
    record_admin_action(
        db,
        current_user,
        "account.updated",
        "user",
        user.id,
        user.village_id,
        {"changed_fields": sorted(changes)},
    )
    db.commit()
    db.refresh(user)
    return user


@users_router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(admin_roles),
):
    """Deactivate an account without deleting records referenced by service history."""
    user = _user_for_admin(db, user_id, current_user)
    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot deactivate your own account",
        )
    user.is_active = False
    record_admin_action(
        db,
        current_user,
        "account.deactivated",
        "user",
        user.id,
        user.village_id,
    )
    db.commit()
