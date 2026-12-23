"""Ask Tripura Index and conversation routes."""
from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from ..controllers import ask as ask_controller
from ..database import get_db

router = APIRouter()


@router.post("/api/ask")
def ask(
    payload: dict,
    authorization: str | None = Header(None),
    db: Session = Depends(get_db),
):
    return ask_controller.ask(db, payload, authorization)


@router.post("/api/ask/stream")
def ask_stream(payload: dict, db: Session = Depends(get_db)):
    return ask_controller.ask_stream(db, payload)


@router.get("/api/conversations")
def conversations(authorization: str = Header(...), db: Session = Depends(get_db)):
    return ask_controller.conversations(db, authorization)
