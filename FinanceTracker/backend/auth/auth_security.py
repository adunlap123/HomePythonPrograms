from pwdlib import PasswordHash

from auth.auth_database import AuthSessionLocal
from auth.auth_models import User


password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    try:
        return password_hasher.verify(
            plain_password,
            hashed_password
        )
    except Exception:
        return False


def authenticate_user(
    username: str,
    password: str
):
    db = AuthSessionLocal()

    try:
        user = (
            db.query(User)
            .filter(User.username == username)
            .first()
        )

        if not user:
            return None

        if not user.is_active:
            return None

        if not verify_password(
            password,
            user.password_hash
        ):
            return None

        return {
            "id": user.id,
            "username": user.username,
            "role": user.role
        }

    finally:
        db.close()