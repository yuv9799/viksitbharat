"""Create the first super administrator.

Usage (from the backend folder, with DATABASE_URL set):
    python -m scripts.create_admin you@example.com "Your Name"
"""

import getpass
import sys

from src.app.core.database import SessionLocal
from src.app.core.security import hash_password
from src.app.models import household, user, village  # noqa: F401  (registers tables)
from src.app.models.user import User, UserRole
from src.app.schemas.user import AdminUserCreate


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    data = AdminUserCreate(
        email=sys.argv[1],
        full_name=sys.argv[2],
        password=getpass.getpass("Password: "),
        role=UserRole.SUPER_ADMIN,
    )
    with SessionLocal() as db:
        if db.query(User).filter(User.email == data.email).first():
            raise SystemExit("An account with this email already exists.")
        db.add(
            User(
                email=data.email,
                full_name=data.full_name,
                role=data.role,
                hashed_password=hash_password(data.password),
                is_active=True,
                is_verified=True,
            )
        )
        db.commit()
    print("Super administrator created.")


if __name__ == "__main__":
    main()
