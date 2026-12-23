import threading
import time
from collections import defaultdict, deque
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from auth.auth_security import authenticate_user
from auth.auth_sessions import create_session, revoke_session, csrf_token_for_session
from auth.auth_dependencies import get_current_user, check_origin

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Single-process, in-memory throttle for initial testing. Use persistent shared storage
# or reverse-proxy rate limiting before a multi-worker production deployment.
_attempts = defaultdict(deque)
_lock = threading.Lock()
WINDOW_SECONDS = 15 * 60
MAX_ATTEMPTS = 5

class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=1024)

def enforce_login_limit(key: str):
    now = time.monotonic()
    with _lock:
        history = _attempts[key]
        while history and history[0] <= now - WINDOW_SECONDS:
            history.popleft()
        if len(history) >= MAX_ATTEMPTS:
            raise HTTPException(status_code=429, detail="Too many login attempts. Try again later.", headers={"Retry-After": "900"})
        history.append(now)
        if len(_attempts) > 10000:
            for k in list(_attempts):
                if not _attempts[k] or _attempts[k][-1] <= now - WINDOW_SECONDS:
                    del _attempts[k]

@router.post("/login")
def login(credentials: LoginRequest, request: Request, response: Response):
    check_origin(request)
    # Behind a reverse proxy, peer IP may be the proxy; username also limits guessing.
    key = credentials.username.strip().casefold()
    enforce_login_limit(key)
    user = authenticate_user(credentials.username, credentials.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    with _lock:
        _attempts.pop(key, None)
    token = create_session(user["id"])
    response.set_cookie(key="finance_session", value=token, httponly=True, secure=True, samesite="strict", max_age=86400, path="/")
    return {"message": "Login successful", "user": user, "csrf_token": csrf_token_for_session(token)}

@router.get("/me")
def get_me(request: Request, current_user: dict = Depends(get_current_user)):
    token = request.cookies.get("finance_session")
    return {**current_user, "csrf_token": csrf_token_for_session(token)}

@router.post("/logout")
def logout(request: Request, response: Response, current_user: dict = Depends(get_current_user)):
    token = request.cookies.get("finance_session")
    revoke_session(token)
    response.delete_cookie(key="finance_session", path="/", secure=True, httponly=True, samesite="strict")
    return {"message": "Logged out successfully"}
