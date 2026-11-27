"""Add maternal-care and vaccination tables.

Revision ID: 91d4e7a3b2c1
Revises: cc271014aba4
"""

from typing import Sequence, Union

from alembic import op


revision: str = "91d4e7a3b2c1"
down_revision: Union[str, Sequence[str], None] = "cc271014aba4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import maternal, resident, user

    tables = [
        Base.metadata.tables[name]
        for name in ("maternal_checkups", "vaccination_records")
    ]
    Base.metadata.create_all(bind=op.get_bind(), tables=tables, checkfirst=True)


def downgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import maternal, resident, user

    tables = [
        Base.metadata.tables[name]
        for name in ("vaccination_records", "maternal_checkups")
    ]
    Base.metadata.drop_all(bind=op.get_bind(), tables=tables, checkfirst=True)
