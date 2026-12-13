"""Phase 6 (agent: account-extras): company/contributor profiles, uploads, preferences, alert rules."""

import re
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from sqlalchemy import func, select

from app.deps import DB, ContributorUser, MakerUser
from app.models import AlertRuleType, CompanyAlertRule, User, UserPreferences, UserRole
from app.schemas.account import (
    AlertRuleCreate,
    AlertRuleOut,
    CompanyProfileOut,
    CompanyProfileUpdate,
    ContributorProfileOut,
    ContributorProfileUpdate,
    PreferencesOut,
    PreferencesUpdate,
)
from app.schemas.common import Message, utcnow
from app.uploads import IMAGE_TYPES, delete_upload, save_upload

router = APIRouter(tags=["profiles"])

# Defaults match the toggles in SettingsScreen / UserSettingsScreen.
COMPANY_NOTIFICATION_DEFAULTS = {
    "surveyApproval": True,
    "responseTarget": True,
    "lowBudget": True,
    "deadlineReminder": True,
    "newResponses": False,
    "aiReport": True,
    "paymentAlert": True,
    "verificationAlert": True,
}
CONTRIBUTOR_NOTIFICATION_DEFAULTS = {"push": True, "email": False, "sms": True}
CONTRIBUTOR_PRIVACY_DEFAULTS = {"publicProfile": True, "dataSharing": False}

MAX_ALERT_RULES = 20


def _bad_request(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, detail)


def _clean(value: str | None) -> str | None:
    """Trims text; an empty string becomes None."""
    if value is None:
        return None
    value = value.strip()
    return value or None


def _clean_phone(value: str | None) -> str | None:
    phone = _clean(value)
    if phone is None:
        return None
    phone = re.sub(r"[\s-]", "", phone)
    if not re.fullmatch(r"\d{10}", phone):
        raise _bad_request("Phone number must be 10 digits.")
    return phone


# ---------- company profile ----------


def _company_out(user: User) -> CompanyProfileOut:
    c = user.company
    return CompanyProfileOut(
        id=user.id,
        company_name=c.company_name,
        industry=c.industry,
        email=user.email,
        phone=user.phone,
        website=c.website,
        address=c.address,
        bio=c.bio,
        logo_url=c.logo_url,
        verification_status=c.verification_status,
    )


@router.get("/company/profile", response_model=CompanyProfileOut)
def get_company_profile(user: MakerUser) -> CompanyProfileOut:
    return _company_out(user)


@router.put("/company/profile", response_model=CompanyProfileOut)
def update_company_profile(body: CompanyProfileUpdate, user: MakerUser, db: DB) -> CompanyProfileOut:
    name = _clean(body.company_name)
    if not name:
        raise _bad_request("Please enter your Company Name.")
    fields = body.model_fields_set
    company = user.company
    company.company_name = name
    if "phone" in fields:
        user.phone = _clean_phone(body.phone)
    for field in ("industry", "website", "address", "bio"):
        if field in fields:
            setattr(company, field, _clean(getattr(body, field)))
    db.commit()
    db.refresh(user)
    return _company_out(user)


@router.post("/company/profile/logo", response_model=CompanyProfileOut)
def upload_company_logo(user: MakerUser, db: DB, file: Annotated[UploadFile, File()]) -> CompanyProfileOut:
    new_url = save_upload(file, "logos", IMAGE_TYPES)
    old_url = user.company.logo_url
    try:
        user.company.logo_url = new_url
        db.commit()
    except Exception:
        db.rollback()
        delete_upload(new_url)
        raise
    delete_upload(old_url)
    db.refresh(user)
    return _company_out(user)


# ---------- contributor profile ----------


def _contributor_out(user: User) -> ContributorProfileOut:
    p = user.contributor_profile
    return ContributorProfileOut(
        id=user.id,
        full_name=p.full_name,
        email=user.email,
        phone=user.phone,
        dob=p.dob,
        gender=p.gender,
        location=p.location,
        education=p.education,
        occupation=p.occupation,
        interests=p.interests or [],
        avatar_url=p.avatar_url,
        wallet_balance=p.wallet_balance,
    )


@router.get("/me/profile", response_model=ContributorProfileOut)
def get_my_profile(user: ContributorUser) -> ContributorProfileOut:
    return _contributor_out(user)


@router.put("/me/profile", response_model=ContributorProfileOut)
def update_my_profile(body: ContributorProfileUpdate, user: ContributorUser, db: DB) -> ContributorProfileOut:
    name = _clean(body.full_name)
    if not name:
        raise _bad_request("Please enter your Full Name.")
    fields = body.model_fields_set
    profile = user.contributor_profile
    profile.full_name = name
    if "phone" in fields:
        user.phone = _clean_phone(body.phone)
    if "dob" in fields:
        if body.dob is not None and body.dob >= utcnow().date():
            raise _bad_request("Date of birth must be in the past.")
        profile.dob = body.dob
    for field in ("gender", "location", "education", "occupation"):
        if field in fields:
            setattr(profile, field, _clean(getattr(body, field)))
    if "interests" in fields:
        interests: list[str] = []
        for item in body.interests or []:
            item = item.strip()[:50]
            if item and item not in interests:
                interests.append(item)
        profile.interests = interests
    db.commit()
    db.refresh(user)
    return _contributor_out(user)


@router.post("/me/profile/avatar", response_model=ContributorProfileOut)
def upload_my_avatar(user: ContributorUser, db: DB, file: Annotated[UploadFile, File()]) -> ContributorProfileOut:
    new_url = save_upload(file, "avatars", IMAGE_TYPES)
    profile = user.contributor_profile
    old_url = profile.avatar_url
    try:
        profile.avatar_url = new_url
        db.commit()
    except Exception:
        db.rollback()
        delete_upload(new_url)
        raise
    delete_upload(old_url)
    db.refresh(user)
    return _contributor_out(user)


# ---------- preferences ----------


def _defaults(role: UserRole) -> tuple[dict, dict]:
    if role == UserRole.MAKER:
        return COMPANY_NOTIFICATION_DEFAULTS, {}
    return CONTRIBUTOR_NOTIFICATION_DEFAULTS, CONTRIBUTOR_PRIVACY_DEFAULTS


def _get_prefs_row(user: User, db: DB) -> UserPreferences:
    prefs = db.get(UserPreferences, user.id)
    if prefs is None:
        prefs = UserPreferences(user_id=user.id)
        db.add(prefs)
    return prefs


def _prefs_out(user: User, prefs: UserPreferences | None) -> PreferencesOut:
    """Stored values laid over the defaults, so new toggles show up with their default."""
    notif_defaults, privacy_defaults = _defaults(user.role)
    stored_notif = (prefs.notification_prefs if prefs else None) or {}
    stored_privacy = (prefs.privacy_prefs if prefs else None) or {}
    return PreferencesOut(
        notification_prefs={k: bool(stored_notif.get(k, v)) for k, v in notif_defaults.items()},
        privacy_prefs={k: bool(stored_privacy.get(k, v)) for k, v in privacy_defaults.items()},
        custom_settings=(prefs.custom_settings if prefs else None) or [],
    )


def _update_prefs(body: PreferencesUpdate, user: User, db: DB) -> PreferencesOut:
    notif_defaults, privacy_defaults = _defaults(user.role)
    for setting in body.custom_settings or []:
        expected = {"text": str, "number": (int, float), "toggle": bool}[setting.type]
        # bool is a subclass of int, so rule it out for number fields explicitly.
        if not isinstance(setting.value, expected) or (setting.type == "number" and isinstance(setting.value, bool)):
            raise _bad_request(f"The value of '{setting.name}' doesn't match its type ({setting.type}).")
    prefs = _get_prefs_row(user, db)
    # Unknown keys are dropped; only the toggles the app knows about are stored.
    if body.notification_prefs is not None:
        prefs.notification_prefs = {k: v for k, v in body.notification_prefs.items() if k in notif_defaults}
    if body.privacy_prefs is not None:
        prefs.privacy_prefs = {k: v for k, v in body.privacy_prefs.items() if k in privacy_defaults}
    if body.custom_settings is not None:
        prefs.custom_settings = [s.model_dump() for s in body.custom_settings]
    db.commit()
    db.refresh(prefs)
    return _prefs_out(user, prefs)


@router.get("/company/preferences", response_model=PreferencesOut)
def get_company_preferences(user: MakerUser, db: DB) -> PreferencesOut:
    return _prefs_out(user, db.get(UserPreferences, user.id))


@router.put("/company/preferences", response_model=PreferencesOut)
def update_company_preferences(body: PreferencesUpdate, user: MakerUser, db: DB) -> PreferencesOut:
    return _update_prefs(body, user, db)


@router.get("/me/preferences", response_model=PreferencesOut)
def get_my_preferences(user: ContributorUser, db: DB) -> PreferencesOut:
    return _prefs_out(user, db.get(UserPreferences, user.id))


@router.put("/me/preferences", response_model=PreferencesOut)
def update_my_preferences(body: PreferencesUpdate, user: ContributorUser, db: DB) -> PreferencesOut:
    return _update_prefs(body, user, db)


# ---------- alert rules ----------


@router.get("/company/alert-rules", response_model=list[AlertRuleOut])
def list_alert_rules(user: MakerUser, db: DB) -> list[CompanyAlertRule]:
    return list(db.scalars(
        select(CompanyAlertRule).where(CompanyAlertRule.company_id == user.id).order_by(CompanyAlertRule.id)
    ))


@router.post("/company/alert-rules", response_model=AlertRuleOut, status_code=status.HTTP_201_CREATED)
def create_alert_rule(body: AlertRuleCreate, user: MakerUser, db: DB) -> CompanyAlertRule:
    threshold = Decimal(str(body.threshold)).quantize(Decimal("0.01"))
    if threshold <= 0:
        raise _bad_request("The value must be greater than 0.")
    if threshold >= Decimal("100000000"):
        raise _bad_request("The value is too large.")
    if body.rule_type == AlertRuleType.RESPONSE_PERCENT and threshold > 100:
        raise _bad_request("A percentage can't be more than 100.")
    count = db.scalar(select(func.count()).where(CompanyAlertRule.company_id == user.id))
    if count >= MAX_ALERT_RULES:
        raise _bad_request(f"You can have at most {MAX_ALERT_RULES} rules.")
    rule = CompanyAlertRule(company_id=user.id, rule_type=body.rule_type, threshold=threshold)
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/company/alert-rules/{rule_id}", response_model=Message)
def delete_alert_rule(rule_id: int, user: MakerUser, db: DB) -> Message:
    rule = db.get(CompanyAlertRule, rule_id)
    if rule is None or rule.company_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Rule not found.")
    db.delete(rule)
    db.commit()
    return Message(message="Rule deleted.")
