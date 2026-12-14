"""Importing this package registers every table with Base.metadata (Alembic relies on it)."""

from app.models.base import Base
from app.models.misc import AlertFiring, Notification, NotificationType, SupportTicket, TicketStatus
from app.models.response import Answer, Response, ResponseStatus
from app.models.survey import Category, Question, QuestionOption, QuestionType, Survey, SurveyStatus
from app.models.user import (
    AlertRuleType,
    Company,
    CompanyAlertRule,
    ContributorProfile,
    PasswordResetToken,
    User,
    UserPreferences,
    UserRole,
    VerificationStatus,
)
from app.models.wallet import (
    TransactionType,
    Voucher,
    VoucherRedemption,
    WalletTransaction,
    Withdrawal,
    WithdrawalStatus,
)

__all__ = [
    "AlertFiring",
    "AlertRuleType",
    "Answer",
    "Base",
    "Category",
    "Company",
    "CompanyAlertRule",
    "ContributorProfile",
    "Notification",
    "NotificationType",
    "PasswordResetToken",
    "Question",
    "QuestionOption",
    "QuestionType",
    "Response",
    "ResponseStatus",
    "SupportTicket",
    "Survey",
    "SurveyStatus",
    "TicketStatus",
    "TransactionType",
    "User",
    "UserPreferences",
    "UserRole",
    "VerificationStatus",
    "Voucher",
    "VoucherRedemption",
    "WalletTransaction",
    "Withdrawal",
    "WithdrawalStatus",
]
