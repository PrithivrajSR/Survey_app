"""Tests run against a throwaway SQLite file, so they never touch your MySQL database.

These environment variables are set before any app module is imported, and they
take priority over backend/.env.

Shared fixtures for every test file:
    client                   FastAPI TestClient (tables already created)
    db                       a SQLAlchemy session for setting up or checking data
    make_account(role, ...)  creates a user through /auth/register and returns an Account
                             with .id, .email, .password and .headers (Authorization header)
    maker, contributor       one fresh account of each kind per test

The database is shared by the whole test run, so always use make_account() (unique
emails) rather than fixed emails, and don't assume tables start empty.
"""

import os
import tempfile
import uuid
from dataclasses import dataclass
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
from sqlalchemy import event  # noqa: E402

from app.database import SessionLocal, engine  # noqa: E402


@event.listens_for(engine, "connect")
def _sqlite_enforce_foreign_keys(dbapi_connection, _record):
    # MySQL always enforces foreign keys; SQLite only does when asked.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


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


@pytest.fixture
def db(migrated_db):
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@dataclass
class Account:
    id: int
    email: str
    password: str
    role: str
    name: str
    headers: dict


@pytest.fixture
def make_account(client):
    def _make(role: str = "contributor", name: str | None = None, password: str = "Password123") -> Account:
        email = f"{role}-{uuid.uuid4().hex[:10]}@example.com"
        name = name or f"Test {role.title()}"
        data = {"role": role, "email": email, "phone": "9876543210", "password": password}
        data["company_name" if role == "maker" else "full_name"] = name
        res = client.post("/api/v1/auth/register", data=data)
        assert res.status_code == 201, res.text
        body = res.json()
        return Account(
            id=body["user"]["id"],
            email=email,
            password=password,
            role=role,
            name=name,
            headers={"Authorization": f"Bearer {body['access_token']}"},
        )

    return _make


@pytest.fixture
def maker(make_account) -> Account:
    return make_account("maker", "Test Company")


@pytest.fixture
def contributor(make_account) -> Account:
    return make_account("contributor", "Test Person")
