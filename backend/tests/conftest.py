"""Tests run against a throwaway SQLite file, so they never touch the shared MySQL database.

These environment variables are set before any app module is imported, and they
take priority over backend/.env.
"""

import os
import tempfile
from pathlib import Path

_TMP_DIR = Path(tempfile.mkdtemp(prefix="bloomsurvey-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DIR / 'test.db'}"
os.environ["DB_SSL_CA"] = ""
os.environ["JWT_SECRET"] = "test-secret-test-secret-test-secret-123"
os.environ["ENVIRONMENT"] = "test"
os.environ["SEED_PASSWORD"] = "Password123"

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session")
def migrated_db() -> None:
    """Build the schema with the real Alembic migrations (the same ones MySQL runs)."""
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    command.upgrade(config, "head")


@pytest.fixture
def client(migrated_db) -> TestClient:
    from app.main import app

    return TestClient(app)
