"""Add JalRakshak water-monitoring tables.

Revision ID: a6c09f72d831
Revises: 91d4e7a3b2c1
"""

from typing import Sequence, Union

from alembic import op


revision: str = "a6c09f72d831"
down_revision: Union[str, Sequence[str], None] = "91d4e7a3b2c1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import water

    tables = [
        Base.metadata.tables[name]
        for name in ("water_devices", "water_readings")
    ]
    Base.metadata.create_all(bind=op.get_bind(), tables=tables, checkfirst=True)


def downgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import water

    tables = [
        Base.metadata.tables[name]
        for name in ("water_readings", "water_devices")
    ]
    Base.metadata.drop_all(bind=op.get_bind(), tables=tables, checkfirst=True)
