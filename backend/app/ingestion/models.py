"""Additive ingestion tables. Existing website records remain the public read model."""
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, JSON, String, Text, UniqueConstraint
from ..models import Base, now, uid


class SourceConfig(Base):
    __tablename__ = "ingestion_sources"
    source_id = Column(String, ForeignKey("sources.id"), primary_key=True)
    domain = Column(String(255), unique=True, nullable=False)
    settings = Column(JSON, nullable=False, default=dict)
    next_scan_at = Column(DateTime(timezone=True), index=True)
    created_at = Column(DateTime(timezone=True), default=now)


class Resource(Base):
    __tablename__ = "ingestion_resources"
    id = Column(String(64), primary_key=True)
    source_id = Column(String, ForeignKey("sources.id"), nullable=False, index=True)
    url = Column(Text, nullable=False)
    role = Column(String(20), default="item")
    title_hint = Column(Text)
    hints = Column(JSON, default=dict)
    etag = Column(Text)
    last_modified = Column(Text)
    body_hash = Column(String(64))
    last_checked_at = Column(DateTime(timezone=True))
    last_success_at = Column(DateTime(timezone=True))
    next_check_at = Column(DateTime(timezone=True), index=True)
    http_status = Column(Integer)
    status = Column(String(30), default="discovered")
    missing_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=now)


class Item(Base):
    __tablename__ = "ingestion_items"
    id = Column(String, primary_key=True, default=uid)
    canonical_key = Column(String(64), nullable=False, unique=True)
    kind = Column(String(20), nullable=False)
    record_id = Column(String, nullable=False)
    fingerprint = Column(String(64))
    revision = Column(Integer, default=0, nullable=False)
    payload = Column(JSON, default=dict, nullable=False)
    authority = Column(Integer, default=0, nullable=False)
    first_seen_at = Column(DateTime(timezone=True), default=now)
    last_seen_at = Column(DateTime(timezone=True), default=now)
    __table_args__ = (UniqueConstraint("kind", "record_id"),)


class Identity(Base):
    __tablename__ = "ingestion_identities"
    id = Column(String(64), primary_key=True)
    value = Column(Text, nullable=False)
    item_id = Column(String, ForeignKey("ingestion_items.id"), nullable=False, index=True)


class Attribution(Base):
    __tablename__ = "ingestion_attributions"
    id = Column(String(64), primary_key=True)
    item_id = Column(String, ForeignKey("ingestion_items.id"), nullable=False, index=True)
    source_id = Column(String, ForeignKey("sources.id"), nullable=False, index=True)
    resource_id = Column(String(64), ForeignKey("ingestion_resources.id"), nullable=False)
    url = Column(Text, nullable=False)
    last_seen_at = Column(DateTime(timezone=True), default=now)


class Revision(Base):
    __tablename__ = "ingestion_revisions"
    id = Column(String, primary_key=True, default=uid)
    item_id = Column(String, ForeignKey("ingestion_items.id"), nullable=False, index=True)
    source_id = Column(String, ForeignKey("sources.id"), nullable=False)
    resource_id = Column(String(64), ForeignKey("ingestion_resources.id"), nullable=False)
    version = Column(Integer, nullable=False)
    fingerprint = Column(String(64), nullable=False)
    before = Column(JSON)
    after = Column(JSON, nullable=False)
    changed_fields = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), default=now)
    __table_args__ = (UniqueConstraint("item_id", "version"),)


class Observation(Base):
    __tablename__ = "ingestion_observations"
    id = Column(String(64), primary_key=True)
    item_id = Column(String, ForeignKey("ingestion_items.id"), index=True)
    resource_id = Column(String(64), ForeignKey("ingestion_resources.id"), nullable=False)
    source_id = Column(String, ForeignKey("sources.id"), nullable=False)
    payload = Column(JSON, nullable=False)
    review_required = Column(Boolean, default=False, nullable=False)
    first_seen_at = Column(DateTime(timezone=True), default=now)
    last_seen_at = Column(DateTime(timezone=True), default=now)


class Task(Base):
    __tablename__ = "ingestion_tasks"
    id = Column(String, primary_key=True, default=uid)
    dedup_key = Column(String(64), nullable=False, unique=True)
    source_id = Column(String, ForeignKey("sources.id"), nullable=False, index=True)
    resource_id = Column(String(64), ForeignKey("ingestion_resources.id"))
    kind = Column(String(20), nullable=False)
    state = Column(String(20), default="pending", nullable=False)
    attempts = Column(Integer, default=0, nullable=False)
    available_at = Column(DateTime(timezone=True), default=now, nullable=False)
    lease_until = Column(DateTime(timezone=True))
    lease_owner = Column(String)
    delivered_at = Column(DateTime(timezone=True))
    delivery_generation = Column(Integer, default=0, nullable=False)
    error = Column(Text)
    metrics = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=now)
    completed_at = Column(DateTime(timezone=True))
    __table_args__ = (Index("ix_ingestion_ready_tasks", "state", "available_at"),)


class Lease(Base):
    __tablename__ = "ingestion_leases"
    name = Column(String(255), primary_key=True)
    owner = Column(String, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
