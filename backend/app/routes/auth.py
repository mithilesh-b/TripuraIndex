"""OAuth and session routes."""
from fastapi import APIRouter, Cookie, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..controllers import auth as auth_controller
from ..database import get_db

router = APIRouter()


class AdminLoginPayload(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=256)


def _google_exchange(code, verifier, redirect_uri):
    from .. import main as main_module
    hook = getattr(main_module, "_google_exchange", auth_controller.google_exchange)
    return hook(code, verifier, redirect_uri)


def _google_verify(id_token):
    from .. import main as main_module
    hook = getattr(main_module, "_google_verify", auth_controller.google_verify)
    return hook(id_token)


@router.get("/api/auth/providers")
def auth_providers():
    return auth_controller.providers()


@router.get("/api/auth/diagnostics")
def auth_diagnostics(request: Request, db: Session = Depends(get_db)):
    return auth_controller.diagnostics(db, request.app)


@router.post("/api/auth/logout")
def logout():
    return auth_controller.logout()


@router.post("/api/auth/admin/login")
def admin_login(payload: AdminLoginPayload, db: Session = Depends(get_db)):
    return auth_controller.admin_password_login(db, payload.model_dump())


@router.post("/api/auth/google")
def google_auth(payload: dict, db: Session = Depends(get_db)):
    return auth_controller.google_credential_signin(db, payload)


@router.get("/api/auth/google/login")
def google_login(request: Request, next: str = None, db: Session = Depends(get_db)):
    return auth_controller.google_login(db, request, next)


@router.get("/api/auth/neon/login")
def legacy_neon_login(next: str = None, db: Session = Depends(get_db)):
    return auth_controller.neon_login(db, next)


@router.get("/api/auth/google/callback")
def google_callback(
    request: Request, code: str = None, state: str = None, error: str = None,
    ti_google_state: str | None = Cookie(None),
    db: Session = Depends(get_db),
):
    return auth_controller.google_callback(
        db, request, code, state, error, ti_google_state,
        exchange=_google_exchange, verify=_google_verify,
    )


@router.get("/api/auth/facebook/login")
def facebook_login(request: Request, next: str = None, db: Session = Depends(get_db)):
    return auth_controller.facebook_login(db, request, next)


@router.get("/api/auth/facebook/callback")
def facebook_callback(
    request: Request, code: str = None, state: str = None, error: str = None,
    ti_facebook_state: str | None = Cookie(None),
    db: Session = Depends(get_db),
):
    return auth_controller.facebook_callback(
        db, request, code, state, error, ti_facebook_state
    )


@router.post("/api/auth/session")
def auth_session(u=Depends(auth_controller.current_user)):
    return auth_controller.session_refresh(u)


@router.post("/api/auth/google/link")
def google_link(
    request: Request,
    u=Depends(auth_controller.current_user),
    db: Session = Depends(get_db),
):
    return auth_controller.google_link(db, request, u)


@router.post("/api/auth/facebook/link")
def facebook_link(
    request: Request,
    u=Depends(auth_controller.current_user),
    db: Session = Depends(get_db),
):
    return auth_controller.facebook_link(db, request, u)
