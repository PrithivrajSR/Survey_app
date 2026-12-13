"""Types shared by every API schema. Use these so all endpoints look the same to the app.

- Money: stored as Decimal, sent to the app as a JSON number (20.0), never a string.
- UTCDateTime: database times are naive UTC; sent as ISO 8601 with a trailing "Z"
  so the phone converts them to local time correctly.
"""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, PlainSerializer


def _money_to_json(value: Decimal) -> float:
    return float(value)


def _utc_to_json(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


Money = Annotated[Decimal, PlainSerializer(_money_to_json, return_type=float, when_used="json")]
UTCDateTime = Annotated[datetime, PlainSerializer(_utc_to_json, return_type=str, when_used="json")]


class APIModel(BaseModel):
    """Base for response schemas: can be built straight from SQLAlchemy objects."""

    model_config = ConfigDict(from_attributes=True)


class Message(BaseModel):
    message: str


def utcnow() -> datetime:
    """Current time as naive UTC, matching how the database stores times."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
