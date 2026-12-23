"""Administrator-only user management for Finance Tracker.

Register with app.include_router(users_router) in main.py.
Uses existing auth database and cookie/CSRF authentication dependencies.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth.auth_database import get_auth_db
from auth.auth_dependencies import require_admin
from auth.auth_models import User, UserSession
from auth.auth_security import hash_password

router = APIRouter(prefix="/auth/users", tags=["User Management"])


class CreateUserRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=12, max_length=256)
    role: str = "user"


class UpdateUserRequest(BaseModel):
    role: str | None = None
    is_active: bool | None = None


class ResetPasswordRequest(BaseModel):
    password: str = Field(min_length=12, max_length=256)


def public_user(user: User):
    return {"id": user.id, "username": user.username,
            "role": user.role, "is_active": user.is_active,
            "created_at": user.created_at}


def validate_role(role: str):
    if role not in {"admin", "user"}:
        raise HTTPException(status_code=422, detail="Role must be admin or user")


def find_user(db: Session, user_id: int) -> User:
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def revoke_user_sessions(db: Session, user_id: int):
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    db.query(UserSession).filter(
        UserSession.user_id == user_id,
        UserSession.revoked_at.is_(None)
    ).update({UserSession.revoked_at: now}, synchronize_session=False)


def ensure_admin_remains(db: Session, user: User, new_role: str, active: bool):
    if user.role == "admin" and user.is_active and (new_role != "admin" or not active):
        remaining = db.query(User).filter(
            User.id != user.id, User.role == "admin", User.is_active.is_(True)
        ).count()
        if remaining == 0:
            raise HTTPException(status_code=409, detail="Cannot remove the last active administrator")


@router.get("")
def list_users(admin: dict = Depends(require_admin), db: Session = Depends(get_auth_db)):
    return [public_user(user) for user in db.query(User).order_by(User.username).all()]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_user(payload: CreateUserRequest, admin: dict = Depends(require_admin),
                db: Session = Depends(get_auth_db)):
    username = payload.username.strip()
    if not username:
        raise HTTPException(status_code=422, detail="Username cannot be blank")
    validate_role(payload.role)
    if db.query(User).filter(User.username == username).first():
        raise HTTPException(status_code=409, detail="Username already exists")
    user = User(username=username, password_hash=hash_password(payload.password),
                role=payload.role, is_active=True)
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Username already exists")
    return public_user(user)


@router.patch("/{user_id}")
def update_user(user_id: int, payload: UpdateUserRequest,
                admin: dict = Depends(require_admin), db: Session = Depends(get_auth_db)):
    user = find_user(db, user_id)
    role = payload.role if payload.role is not None else user.role
    active = payload.is_active if payload.is_active is not None else user.is_active
    validate_role(role)
    ensure_admin_remains(db, user, role, active)
    if user.id == admin["id"] and (role != "admin" or not active):
        raise HTTPException(status_code=409, detail="Cannot disable or demote your own account")
    changed = role != user.role or active != user.is_active
    user.role, user.is_active = role, active
    if changed:
        revoke_user_sessions(db, user.id)
    db.commit()
    db.refresh(user)
    return public_user(user)


@router.post("/{user_id}/reset-password")
def reset_password(user_id: int, payload: ResetPasswordRequest,
                   admin: dict = Depends(require_admin), db: Session = Depends(get_auth_db)):
    user = find_user(db, user_id)
    user.password_hash = hash_password(payload.password)
    revoke_user_sessions(db, user.id)
    db.commit()
    return {"message": "Password updated; existing sessions revoked"}
