"""initial

Revision ID: cc271014aba4
Revises:
Create Date: 2026-11-27 13:37:58.843236

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'cc271014aba4'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the core village and Health Guardian schema."""
    from src.app.core.database import Base
    from src.app.models import health, household, resident, user, village

    tables = [
        Base.metadata.tables[name]
        for name in (
            "villages",
            "households",
            "users",
            "residents",
            "health_records",
        )
    ]
    Base.metadata.create_all(bind=op.get_bind(), tables=tables, checkfirst=True)


def downgrade() -> None:
    """Drop the core village and Health Guardian schema."""
    from src.app.core.database import Base
    from src.app.models import health, household, resident, user, village

    tables = [
        Base.metadata.tables[name]
        for name in (
            "health_records",
            "residents",
            "users",
            "households",
            "villages",
        )
    ]
    Base.metadata.drop_all(bind=op.get_bind(), tables=tables, checkfirst=True)
