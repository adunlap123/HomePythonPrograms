import hashlib
import hmac
import os
import secrets

from datetime import datetime, timedelta, timezone

from auth.auth_database import AuthSessionLocal
from auth.auth_models import User, UserSession


SESSION_HOURS = 24


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def hash_token(token: str) -> str:
    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)

    now = utc_now()

    db = AuthSessionLocal()

    try:
        session = UserSession(
            user_id=user_id,
            token_hash=hash_token(token),
            created_at=now,
            expires_at=now + timedelta(hours=SESSION_HOURS)
        )

        db.add(session)
        db.commit()

        return token

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def get_session_user(token: str):
    if not token:
        return None

    db = AuthSessionLocal()

    try:
        session = (
            db.query(UserSession)
            .filter(
                UserSession.token_hash == hash_token(token),
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > utc_now()
            )
            .first()
        )

        if not session:
            return None

        user = (
            db.query(User)
            .filter(
                User.id == session.user_id,
                User.is_active.is_(True)
            )
            .first()
        )

        if not user:
            return None

        return {
            "id": user.id,
            "username": user.username,
            "role": user.role
        }

    finally:
        db.close()


def revoke_session(token: str):
    if not token:
        return

    db = AuthSessionLocal()

    try:
        session = (
            db.query(UserSession)
            .filter(
                UserSession.token_hash == hash_token(token)
            )
            .first()
        )

        if session and session.revoked_at is None:
            session.revoked_at = utc_now()
            db.commit()

    finally:
        db.close()


def csrf_token_for_session(token: str) -> str:
    secret = os.environ.get("FINANCE_CSRF_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("FINANCE_CSRF_SECRET must be at least 32 characters")
    return hmac.new(secret.encode("utf-8"), token.encode("utf-8"), hashlib.sha256).hexdigest()
