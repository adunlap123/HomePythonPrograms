import getpass

from pwdlib import PasswordHash

from auth.auth_database import AuthSessionLocal
from auth.auth_models import User


password_hasher = PasswordHash.recommended()


def create_admin():
    db = AuthSessionLocal()

    try:
        username = input(
            "Enter administrator username: "
        ).strip()

        if not username:
            print("Username cannot be empty.")
            return

        existing = (
            db.query(User)
            .filter(User.username == username)
            .first()
        )

        if existing:
            print("Username already exists.")
            return

        password = getpass.getpass(
            "Enter administrator password: "
        )

        confirm = getpass.getpass(
            "Confirm administrator password: "
        )

        if password != confirm:
            print("Passwords do not match.")
            return

        if len(password) < 12:
            print(
                "Password must contain at least 12 characters."
            )
            return

        hashed_password = password_hasher.hash(
            password
        )

        admin = User(
            username=username,
            password_hash=hashed_password,
            role="admin",
            is_active=True
        )

        db.add(admin)
        db.commit()

        print(
            f"Administrator '{username}' created successfully."
        )

    except Exception:
        db.rollback()
        print("Unable to create administrator account.")
        raise

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()