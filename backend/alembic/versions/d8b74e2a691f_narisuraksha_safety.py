"""Add NariSuraksha emergency contacts and incidents.

Revision ID: d8b74e2a691f
Revises: b7130dca58e4
"""

from typing import Sequence, Union

from alembic import op


revision: str = "d8b74e2a691f"
down_revision: Union[str, Sequence[str], None] = "b7130dca58e4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import safety

    tables = [
        Base.metadata.tables[name]
        for name in ("sos_incidents", "emergency_contacts")
    ]
    Base.metadata.create_all(bind=op.get_bind(), tables=tables, checkfirst=True)


def downgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import safety

    tables = [
        Base.metadata.tables[name]
        for name in ("emergency_contacts", "sos_incidents")
    ]
    Base.metadata.drop_all(bind=op.get_bind(), tables=tables, checkfirst=True)
