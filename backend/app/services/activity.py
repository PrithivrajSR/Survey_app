"""Contributor activity figures, worked out from responses and wallet_transactions
(BACKEND_PLAN.md section 3: calculated rather than stored).

Days are the contributor's local days: callers pass the phone's offset from UTC in minutes.
"""

from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import ContributorProfile, Response, Survey, TransactionType, User, WalletTransaction
from app.schemas.account import (
    ActivityOut,
    ActivityStats,
    LeaderboardEntry,
    LeaderboardOut,
    TimelineDay,
    TimelineItem,
)
from app.schemas.common import utcnow

# What counts as "earned": money paid in for taking part (not refunds of withdrawals).
EARNING_TYPES = (TransactionType.SURVEY_REWARD, TransactionType.BONUS)
LEADERBOARD_SIZE = 10


def local_date(moment: datetime, offset: timedelta) -> date:
    return (moment + offset).date()


def surveys_taken(db: Session, user_id: int) -> int:
    return db.scalar(
        select(func.count()).where(Response.contributor_id == user_id, Response.submitted_at.is_not(None))
    ) or 0


def total_earned(db: Session, user_id: int) -> Decimal:
    total = db.scalar(
        select(func.sum(WalletTransaction.amount)).where(
            WalletTransaction.user_id == user_id, WalletTransaction.type.in_(EARNING_TYPES)
        )
    )
    return Decimal(total or 0).quantize(Decimal("0.01"))


def streak_from_days(days: set[date], today: date) -> int:
    """Consecutive days with activity, ending today or (if nothing yet today) yesterday."""
    day = today if today in days else today - timedelta(days=1)
    streak = 0
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    return streak


def current_streak(db: Session, user_id: int, offset: timedelta) -> int:
    submitted = db.scalars(
        select(Response.submitted_at).where(
            Response.contributor_id == user_id, Response.submitted_at.is_not(None)
        )
    )
    days = {local_date(moment, offset) for moment in submitted}
    return streak_from_days(days, local_date(utcnow(), offset))


def timeline(db: Session, user_id: int, offset: timedelta, limit: int) -> list[TimelineDay]:
    """Submitted responses and wallet transactions, newest first, grouped by local day."""
    items: list[TimelineItem] = []
    responses = db.execute(
        select(Response.id, Response.submitted_at, Survey.title)
        .join(Survey, Survey.id == Response.survey_id)
        .where(Response.contributor_id == user_id, Response.submitted_at.is_not(None))
        .order_by(Response.submitted_at.desc())
        .limit(limit)
    )
    for response_id, submitted_at, title in responses:
        items.append(TimelineItem(
            id=f"resp-{response_id}",
            kind="survey_completed",
            title=f'Completed "{title}"',
            amount=None,
            at=submitted_at,
        ))
    transactions = db.scalars(
        select(WalletTransaction)
        .where(WalletTransaction.user_id == user_id)
        .order_by(WalletTransaction.created_at.desc(), WalletTransaction.id.desc())
        .limit(limit)
    )
    for tx in transactions:
        items.append(TimelineItem(
            id=f"tx-{tx.id}", kind=tx.type.value, title=tx.description, amount=tx.amount, at=tx.created_at
        ))

    items.sort(key=lambda item: item.at, reverse=True)
    groups: dict[date, list[TimelineItem]] = defaultdict(list)
    for item in items[:limit]:
        groups[local_date(item.at, offset)].append(item)
    return [TimelineDay(date=day, items=day_items) for day, day_items in groups.items()]


def activity(db: Session, user_id: int, offset_minutes: int = 0, limit: int = 50) -> ActivityOut:
    offset = timedelta(minutes=offset_minutes)
    return ActivityOut(
        stats=ActivityStats(
            surveys_taken=surveys_taken(db, user_id),
            total_earned=total_earned(db, user_id),
            current_streak=current_streak(db, user_id, offset),
        ),
        timeline=timeline(db, user_id, offset, limit),
    )


# ---------- leaderboard ----------


def short_name(full_name: str) -> str:
    """'Sarah Mathew' -> 'Sarah M.', so the leaderboard doesn't show full names."""
    parts = full_name.split()
    if not parts:
        return "Anonymous"
    if len(parts) == 1:
        return parts[0]
    return f"{parts[0]} {parts[-1][0].upper()}."


def _earnings_query():
    total = func.sum(WalletTransaction.amount).label("total")
    return (
        select(ContributorProfile.user_id, ContributorProfile.full_name, total)
        .join(WalletTransaction, WalletTransaction.user_id == ContributorProfile.user_id)
        .join(User, User.id == ContributorProfile.user_id)
        .where(WalletTransaction.type.in_(EARNING_TYPES), User.is_active.is_(True))
        .group_by(ContributorProfile.user_id, ContributorProfile.full_name)
    ), total


def leaderboard(db: Session, me: User | None) -> LeaderboardOut:
    """Top contributors by total earned, all time. Equal totals share a rank (1, 2, 2, 4)."""
    query, total = _earnings_query()
    rows = db.execute(query.order_by(total.desc(), ContributorProfile.user_id).limit(LEADERBOARD_SIZE)).all()
    me_id = me.id if me is not None else None

    entries: list[LeaderboardEntry] = []
    for index, (user_id, full_name, amount) in enumerate(rows):
        amount = Decimal(amount or 0)
        rank = entries[-1].rank if entries and entries[-1].total_earned == amount else index + 1
        entries.append(LeaderboardEntry(
            rank=rank, name=short_name(full_name), total_earned=amount, is_me=user_id == me_id
        ))

    me_entry = None
    if me is not None and me.contributor_profile is not None:
        mine = total_earned(db, me.id)
        totals = query.subquery()
        ahead = db.scalar(select(func.count()).select_from(totals).where(totals.c.total > mine)) or 0
        me_entry = LeaderboardEntry(
            rank=ahead + 1, name=short_name(me.contributor_profile.full_name), total_earned=mine, is_me=True
        )
    return LeaderboardOut(entries=entries, me=me_entry)
