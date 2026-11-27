"""Administrative audit records without request bodies or secret values."""

import uuid

from sqlalchemy import JSON, UUID, Column, DateTime, ForeignKey, Index, String
from sqlalchemy.sql import func

from ..core.database import Base


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(True), primary_key=True, default=uuid.uuid4)
    actor_user_id = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    action = Column(String(100), nullable=False, index=True)
    resource_type = Column(String(100), nullable=False, index=True)
    resource_id = Column(String(100), nullable=True)
    result = Column(String(20), nullable=False, default="success")
    details = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    __table_args__ = (
        Index("ix_audit_log_created", "created_at"),
        Index("ix_audit_log_village_created", "village_id", "created_at"),
    )
