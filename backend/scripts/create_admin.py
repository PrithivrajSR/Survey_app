"""Create an admin account (or give an existing account a new admin password).

Run from the backend/ folder, with the virtual environment active:
    python -m scripts.create_admin

Admins log in through the app's normal Login screen and see the Withdrawals screen.
"""

import getpass
import sys

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select

from app.database import SessionLocal
from app.models import User, UserPreferences, UserRole
from app.security import hash_password


def main() -> int:
    try:
        email = TypeAdapter(EmailStr).validate_python(input("Admin email: ").strip()).lower()
    except ValidationError:
        print("That isn't a valid email address.")
        return 1
    password = getpass.getpass("Password (at least 8 characters): ")
    if len(password) < 8 or len(password.encode("utf-8")) > 72:
        print("The password must be 8 to 72 characters.")
        return 1
    if getpass.getpass("Repeat password: ") != password:
        print("The passwords don't match.")
        return 1

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is not None and user.role != UserRole.ADMIN:
            print(f"{email} is already a {user.role.value} account. Use a different email for the admin.")
            return 1
        if user is None:
            user = User(email=email, role=UserRole.ADMIN, password_hash=hash_password(password))
            db.add(user)
            db.flush()
            db.add(UserPreferences(user_id=user.id))
            print(f"Created admin account {email}.")
        else:
            user.password_hash = hash_password(password)
            print(f"Updated the password for admin {email}.")
        db.commit()
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("\nCancelled.")
        sys.exit(1)
