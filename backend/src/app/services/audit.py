"""Helpers for recording successful administrative state changes."""

from uuid import UUID

from sqlalchemy.orm import Session

from ..models.audit import AuditLog
from ..models.user import User


def record_admin_action(
    db: Session,
    actor: User,
    action: str,
    resource_type: str,
    resource_id: UUID | str | None,
    village_id: UUID | None,
    details: dict | None = None,
) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor.id,
            village_id=village_id,
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id) if resource_id is not None else None,
            result="success",
            details=details or {},
        )
    )
