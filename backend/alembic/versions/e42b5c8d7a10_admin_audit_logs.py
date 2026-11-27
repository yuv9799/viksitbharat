"""Add administrative audit records.

Revision ID: e42b5c8d7a10
Revises: f2e89a40bd53
"""

from typing import Sequence, Union

from alembic import op


revision: str = "e42b5c8d7a10"
down_revision: Union[str, Sequence[str], None] = "f2e89a40bd53"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import audit, user, village

    Base.metadata.create_all(
        bind=op.get_bind(),
        tables=[Base.metadata.tables["audit_logs"]],
        checkfirst=True,
    )


def downgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import audit, user, village

    Base.metadata.drop_all(
        bind=op.get_bind(),
        tables=[Base.metadata.tables["audit_logs"]],
        checkfirst=True,
    )
