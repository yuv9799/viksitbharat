"""GramSakhi AI - Authentication Router"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any

from ...core.database import get_db
from ...core.security import verify_password, create_access_token, decode_access_token, hash_password
from ...core.config import SECRET_KEY, ALGORITHM
from ...core.permissions import get_current_user as authenticated_user
from ...models.user import User, UserRole
from ...schemas.user import UserCreate, UserResponse


auth_router = APIRouter(prefix="/auth", tags=["authentication"])


class LoginRequest(BaseModel):
    email: str
    password: str


@auth_router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    user_data: UserCreate,
    db: Session = Depends(get_db),
):
    """Register a new user."""
    if user_data.role != "resident":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public registration is limited to resident accounts",
        )
    # Check if user already exists
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this email already exists",
        )

    # Create new user
    hashed_password = hash_password(user_data.password)
    new_user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        role=UserRole.RESIDENT,
        hashed_password=hashed_password,
        is_active=True,
        is_verified=False,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@auth_router.post("/login", response_model=Dict[str, Any])
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db),
):
    """User login."""
    user = db.query(User).filter(User.email == credentials.email).first()
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled",
        )

    user.last_login = datetime.now(timezone.utc)
    db.commit()
    access_token = create_access_token(
        data={"sub": str(user.email)}
    )

    return {
        "success": True,
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role.value,
            "village_id": str(user.village_id) if user.village_id else None,
            "household_id": str(user.household_id) if user.household_id else None,
        }
    }


@auth_router.get("/me", response_model=UserResponse)
def get_current_user(
    current_user: User = Depends(authenticated_user),
):
    """Get current user profile."""
    return current_user