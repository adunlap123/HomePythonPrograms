import hmac
import os
from fastapi import Cookie, Depends, HTTPException, Request, status
from auth.auth_sessions import get_session_user, csrf_token_for_session

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

def check_origin(request: Request):
    expected = os.environ.get("FINANCE_PUBLIC_ORIGIN", "").rstrip("/")
    if not expected.startswith("https://"):
        raise HTTPException(status_code=503, detail="HTTPS origin not configured")
    origin = request.headers.get("origin", "")
    if origin != expected:
        raise HTTPException(status_code=403, detail="Invalid request origin")

def get_current_user(request: Request, finance_session: str | None = Cookie(default=None)):
    if not finance_session:
        raise HTTPException(status_code=401, detail="Authentication required")
    user = get_session_user(finance_session)
    if not user:
        raise HTTPException(status_code=401, detail="Session expired or invalid")
    if request.method not in SAFE_METHODS:
        check_origin(request)
        supplied = request.headers.get("X-CSRF-Token", "")
        expected = csrf_token_for_session(finance_session)
        if not hmac.compare_digest(supplied, expected):
            raise HTTPException(status_code=403, detail="Invalid CSRF token")
    return user

def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator privileges required")
    return current_user
