"""Shared SQLAlchemy declarative base and identifier/timestamp helpers."""
import datetime
import uuid

from sqlalchemy.orm import declarative_base

Base = declarative_base()


def uid():
    return str(uuid.uuid4())


def now():
    return datetime.datetime.now(datetime.timezone.utc)
