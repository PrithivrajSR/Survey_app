"""Schemas for phase 6: profiles, preferences, alert rules, notifications, support,
analytics and contributor activity."""

from datetime import date as Date
from typing import Literal

from pydantic import BaseModel, Field, StrictBool, StrictFloat, StrictInt, StrictStr

from app.models import AlertRuleType, NotificationType, SurveyStatus, TicketStatus, VerificationStatus
from app.schemas.common import APIModel, Money, UTCDateTime

# ---------- profiles ----------


class CompanyProfileOut(APIModel):
    id: int
    company_name: str
    industry: str | None
    email: str
    phone: str | None
    website: str | None
    address: str | None
    bio: str | None
    logo_url: str | None
    verification_status: VerificationStatus


class CompanyProfileUpdate(BaseModel):
    """Fields left out are unchanged. email, logo and verification are read-only (ignored)."""

    company_name: str = Field(max_length=150)
    industry: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    website: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=300)
    bio: str | None = Field(default=None, max_length=2000)


class ContributorProfileOut(APIModel):
    id: int
    full_name: str
    email: str
    phone: str | None
    dob: Date | None
    gender: str | None
    location: str | None
    education: str | None
    occupation: str | None
    interests: list[str]
    avatar_url: str | None
    wallet_balance: Money


class ContributorProfileUpdate(BaseModel):
    """Fields left out are unchanged. email, avatar and wallet balance are read-only (ignored)."""

    full_name: str = Field(max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    dob: Date | None = None
    gender: str | None = Field(default=None, max_length=30)
    location: str | None = Field(default=None, max_length=150)
    education: str | None = Field(default=None, max_length=150)
    occupation: str | None = Field(default=None, max_length=150)
    interests: list[str] | None = Field(default=None, max_length=20)


# ---------- preferences ----------


class CustomSetting(BaseModel):
    id: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=60)
    type: Literal["text", "number", "toggle"]
    # Strict types so "true" doesn't silently become a toggle value.
    value: StrictBool | StrictInt | StrictFloat | StrictStr


class PreferencesOut(BaseModel):
    notification_prefs: dict[str, bool]
    privacy_prefs: dict[str, bool]
    custom_settings: list[CustomSetting]


class PreferencesUpdate(BaseModel):
    """Each field sent replaces the stored value; fields left out are unchanged."""

    notification_prefs: dict[str, StrictBool] | None = None
    privacy_prefs: dict[str, StrictBool] | None = None
    custom_settings: list[CustomSetting] | None = Field(default=None, max_length=50)


class AlertRuleCreate(BaseModel):
    rule_type: AlertRuleType
    threshold: float = Field(allow_inf_nan=False)


class AlertRuleOut(APIModel):
    id: int
    rule_type: AlertRuleType
    threshold: Money
    created_at: UTCDateTime


# ---------- notifications ----------


class NotificationOut(APIModel):
    id: int
    type: NotificationType
    title: str
    message: str
    is_read: bool
    created_at: UTCDateTime


class UnreadCount(BaseModel):
    count: int


class ReadAllResult(BaseModel):
    message: str
    updated: int


# ---------- support ----------


class TicketCreate(BaseModel):
    topic: str = Field(max_length=60)
    message: str = Field(max_length=5000)


class TicketOut(APIModel):
    id: int
    code: str
    topic: str
    message: str
    status: TicketStatus
    created_at: UTCDateTime
    updated_at: UTCDateTime


# ---------- analytics ----------


class SeriesPoint(BaseModel):
    label: str
    start: Date
    responses: int


class TopSurvey(BaseModel):
    id: int
    title: str
    status: SurveyStatus
    responses: int  # submitted in the period
    approved_total: int  # all time
    target_responses: int | None
    target_percent: float | None


class AnalyticsOut(BaseModel):
    days: int
    period_start: Date
    responses_received: int
    approved: int
    rejected: int
    approval_rate: float | None
    started: int
    completion_rate: float | None
    series_unit: Literal["day", "week", "month"]
    series: list[SeriesPoint]
    top_surveys: list[TopSurvey]


# ---------- activity ----------


class ActivityStats(BaseModel):
    surveys_taken: int
    total_earned: Money
    current_streak: int


class TimelineItem(BaseModel):
    id: str
    kind: str  # "survey_completed" or a wallet transaction type
    title: str
    amount: Money | None
    at: UTCDateTime


class TimelineDay(BaseModel):
    date: Date
    items: list[TimelineItem]


class ActivityOut(BaseModel):
    stats: ActivityStats
    timeline: list[TimelineDay]


class LeaderboardEntry(BaseModel):
    rank: int
    name: str
    total_earned: Money
    is_me: bool


class LeaderboardOut(BaseModel):
    entries: list[LeaderboardEntry]
    me: LeaderboardEntry | None
