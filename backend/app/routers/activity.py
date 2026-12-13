"""Phase 6 (agent: account-extras): contributor activity timeline, streak, leaderboard."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.deps import DB, ContributorUser, CurrentUser
from app.models import UserRole
from app.schemas.account import ActivityOut, LeaderboardOut
from app.services import activity as activity_service

router = APIRouter(tags=["activity"])


@router.get("/my/activity", response_model=ActivityOut)
def my_activity(
    user: ContributorUser,
    db: DB,
    tz_offset_minutes: Annotated[int, Query(ge=-720, le=840)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> ActivityOut:
    """tz_offset_minutes is the phone's offset from UTC (JS: -new Date().getTimezoneOffset())."""
    return activity_service.activity(db, user.id, tz_offset_minutes, limit)


@router.get("/leaderboard", response_model=LeaderboardOut)
def leaderboard(user: CurrentUser, db: DB) -> LeaderboardOut:
    return activity_service.leaderboard(db, user if user.role == UserRole.CONTRIBUTOR else None)
