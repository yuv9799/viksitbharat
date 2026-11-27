"""Add Digital Learning Hub tables.

Revision ID: b7130dca58e4
Revises: a6c09f72d831
"""

from typing import Sequence, Union

from alembic import op


revision: str = "b7130dca58e4"
down_revision: Union[str, Sequence[str], None] = "a6c09f72d831"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import education

    tables = [
        Base.metadata.tables[name]
        for name in ("courses", "students", "assessments")
    ]
    Base.metadata.create_all(bind=op.get_bind(), tables=tables, checkfirst=True)


def downgrade() -> None:
    from src.app.core.database import Base
    from src.app.models import education

    tables = [
        Base.metadata.tables[name]
        for name in ("assessments", "students", "courses")
    ]
    Base.metadata.drop_all(bind=op.get_bind(), tables=tables, checkfirst=True)
