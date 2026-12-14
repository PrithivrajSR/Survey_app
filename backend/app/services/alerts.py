"""Company alert rules (Settings > Custom Alert Rules).

Rule types and when they are checked:
- response_percent: approved responses reach X% of the survey's target. Checked on each approval.
- valid_responses:  a survey reaches X approved (valid) responses. Checked on each approval.
- deadline_days:    an active survey ends within X days. Checked whenever the company loads its
                    dashboard, survey list or notifications, so the alert is waiting when they look.
- budget_below:     not used (there is no company budget yet; see BACKEND_PLAN.md decision 3).

Each rule fires at most once per survey (recorded in alert_firings). Alerts are in-app
notifications. They aren't gated by the notification switches, because the company created
the rule on purpose.
"""

import math
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    AlertFiring,
    AlertRuleType,
    CompanyAlertRule,
    NotificationType,
    Survey,
    SurveyStatus,
)
from app.schemas.common import utcnow
from app.services.notifications import notify


def _number(value) -> str:
    return f"{value:g}" if isinstance(value, float) else f"{float(value):g}"


def _fire(db: Session, rule: CompanyAlertRule, survey: Survey, title: str, message: str) -> bool:
    """Records the firing and sends the notification, unless this rule already fired for this survey."""
    already = db.scalar(
        select(AlertFiring.id).where(AlertFiring.rule_id == rule.id, AlertFiring.survey_id == survey.id)
    )
    if already:
        return False
    try:
        with db.begin_nested():  # a savepoint: a duplicate from a parallel request is simply skipped
            db.add(AlertFiring(rule_id=rule.id, survey_id=survey.id))
            db.flush()
    except IntegrityError:
        return False
    notify(db, survey.company_id, NotificationType.SURVEY, title, message)
    return True


def _rules(db: Session, company_id: int, *types: AlertRuleType) -> list[CompanyAlertRule]:
    return list(db.scalars(
        select(CompanyAlertRule)
        .where(CompanyAlertRule.company_id == company_id, CompanyAlertRule.rule_type.in_(types))
        .order_by(CompanyAlertRule.id)
    ))


def check_response_alerts(db: Session, survey: Survey, approved_count: int) -> None:
    """Call after a response is approved, with the survey's new approved count. Doesn't commit."""
    for rule in _rules(db, survey.company_id, AlertRuleType.RESPONSE_PERCENT, AlertRuleType.VALID_RESPONSES):
        threshold = float(rule.threshold)
        if rule.rule_type == AlertRuleType.RESPONSE_PERCENT:
            if not survey.target_responses:
                continue
            needed = math.ceil(survey.target_responses * threshold / 100)
            title = f"Alert: {_number(threshold)}% of responses reached"
        else:
            needed = math.ceil(threshold)
            title = f"Alert: {needed} valid responses reached"
        if approved_count >= needed:
            target = f" of {survey.target_responses}" if survey.target_responses else ""
            _fire(db, rule, survey, title,
                  f"\"{survey.title}\" now has {approved_count}{target} approved responses.")


def check_deadline_alerts(db: Session, company_id: int) -> None:
    """Fires deadline_days rules for the company's active surveys. Doesn't commit."""
    rules = _rules(db, company_id, AlertRuleType.DEADLINE_DAYS)
    if not rules:
        return
    now = utcnow()
    surveys = db.scalars(
        select(Survey).where(
            Survey.company_id == company_id,
            Survey.status == SurveyStatus.ACTIVE,
            Survey.ends_at.is_not(None),
            Survey.ends_at > now,
        )
    ).all()
    for survey in surveys:
        remaining = survey.ends_at - now
        for rule in rules:
            if remaining <= timedelta(days=float(rule.threshold)):
                days = max(1, math.ceil(remaining.total_seconds() / 86400))
                _fire(db, rule, survey, "Alert: survey ending soon",
                      f"\"{survey.title}\" ends in {days} day{'s' if days != 1 else ''}.")
