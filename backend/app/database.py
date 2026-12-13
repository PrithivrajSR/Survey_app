"""Database engine and session.

Every request gets its own session through the `get_db` dependency:

    @router.get("/things")
    def list_things(db: Session = Depends(get_db)): ...
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings


def _connect_args(database_url: str, ssl_ca: str | None) -> dict:
    if not database_url.startswith("mysql"):
        return {}
    args: dict = {
        "charset": "utf8mb4",  # full Unicode, so emoji icons can be stored
        "init_command": "SET time_zone = '+00:00'",  # store and read all times in UTC
    }
    if ssl_ca:
        args["ssl"] = {"ca": ssl_ca}
    return args


settings = get_settings()

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args(settings.database_url, settings.db_ssl_ca),
    pool_pre_ping=True,  # drop connections the cloud database closed while idle
    pool_recycle=280,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
