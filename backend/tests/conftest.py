"""Test-suite defaults. Runtime requires PostgreSQL; tests use an isolated SQLite file."""
import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_tripura.db")
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("ENABLE_SCHEDULER", "false")
