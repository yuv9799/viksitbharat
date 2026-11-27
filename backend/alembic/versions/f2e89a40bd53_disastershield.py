"""Add DisasterShield alerts and shelters.

Revision ID: f2e89a40bd53
Revises: d8b74e2a691f
"""

from typing import Sequence, Union

from alembic import op


revision: str = "f2e89a40bd53"
down_revision: Union[str, Sequence[str], None] = "d8b74e2a691f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import disaster

    tables = [
        Base.metadata.tables[name]
        for name in ("disaster_alerts", "disaster_shelters")
    ]
    Base.metadata.create_all(bind=op.get_bind(), tables=tables, checkfirst=True)


def downgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import disaster

    tables = [
        Base.metadata.tables[name]
        for name in ("disaster_shelters", "disaster_alerts")
    ]
    Base.metadata.drop_all(bind=op.get_bind(), tables=tables, checkfirst=True)
