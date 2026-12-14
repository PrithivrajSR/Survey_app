import hashlib
import hmac
import logging
import re
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile, status
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select, update

from app.config import get_settings
from app.emailer import send_email
from app.deps import DB, CurrentUser
from app.models import (
    Company,
    ContributorProfile,
    PasswordResetToken,
    User,
    UserPreferences,
    UserRole,
)
from app.schemas.auth import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserOut,
)
from app.schemas.common import Message, utcnow
from app.security import create_access_token, hash_password, verify_password
from app.uploads import DOCUMENT_TYPES, delete_upload, save_upload

router = APIRouter(prefix="/auth", tags=["auth"])
log = logging.getLogger(__name__)

RESET_CODE_MINUTES = 15
RESET_MAX_ATTEMPTS = 5  # wrong codes before the code stops working
RESET_RESEND_SECONDS = 60  # don't email a new code more often than this
_email_adapter = TypeAdapter(EmailStr)


def display_name(user: User) -> str:
    if user.role == UserRole.MAKER and user.company:
        return user.company.company_name
    if user.role == UserRole.CONTRIBUTOR and user.contributor_profile:
        return user.contributor_profile.full_name
    return user.email


def user_out(user: User) -> UserOut:
    return UserOut(id=user.id, email=user.email, phone=user.phone, role=user.role, name=display_name(user))


def token_response(user: User) -> TokenResponse:
    return TokenResponse(access_token=create_access_token(user.id, user.role.value), user=user_out(user))


def _bad_request(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


def _hash_reset_code(user_id: int, expires_at, code: str) -> str:
    """Keyed hash of the emailed code. The expiry time makes each code's hash unique."""
    message = f"{user_id}:{expires_at.isoformat()}:{code}".encode("utf-8")
    return hmac.new(get_settings().jwt_secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    db: DB,
    role: Annotated[UserRole, Form()],
    email: Annotated[str, Form()],
    phone: Annotated[str, Form()],
    password: Annotated[str, Form()],
    full_name: Annotated[str | None, Form()] = None,
    company_name: Annotated[str | None, Form()] = None,
    gst_file: Annotated[UploadFile | None, File()] = None,
) -> TokenResponse:
    """Multipart form, because a maker can attach a GST document (PDF or image)."""
    if role == UserRole.ADMIN:
        raise _bad_request("Admin accounts can't be created here.")
    try:
        email = _email_adapter.validate_python(email.strip()).lower()
    except ValidationError:
        raise _bad_request("Please enter a valid email address.")
    phone = phone.strip()
    if not re.fullmatch(r"\d{10}", phone):
        raise _bad_request("Phone number must be 10 digits.")
    if not 6 <= len(password) <= 72:
        raise _bad_request("Password must be 6 to 72 characters.")

    if role == UserRole.MAKER:
        company_name = (company_name or "").strip()
        if not company_name:
            raise _bad_request("Please enter your Company Name.")
    else:
        full_name = (full_name or "").strip()
        if not full_name:
            raise _bad_request("Please enter your Full Name.")

    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists.")

    gst_url = None
    if role == UserRole.MAKER and gst_file is not None and gst_file.filename:
        gst_url = save_upload(gst_file, "gst", DOCUMENT_TYPES)

    try:
        user = User(email=email, phone=phone, password_hash=hash_password(password), role=role)
        db.add(user)
        db.flush()
        if role == UserRole.MAKER:
            db.add(Company(user_id=user.id, company_name=company_name, gst_document_url=gst_url))
        else:
            db.add(ContributorProfile(user_id=user.id, full_name=full_name))
        db.add(UserPreferences(user_id=user.id))
        db.commit()
    except Exception:
        db.rollback()
        delete_upload(gst_url)
        raise
    db.refresh(user)
    return token_response(user)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: DB) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    # Same message whether the email or the password is wrong.
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account has been disabled.")
    return token_response(user)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return user_out(user)


@router.post("/change-password", response_model=Message)
def change_password(body: ChangePasswordRequest, user: CurrentUser, db: DB) -> Message:
    if not verify_password(body.current_password, user.password_hash):
        raise _bad_request("Current password is incorrect.")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return Message(message="Password changed successfully.")


@router.post("/forgot-password", response_model=Message)
def forgot_password(body: ForgotPasswordRequest, db: DB, background: BackgroundTasks) -> Message:
    """Emails a 6-digit code. Always gives the same answer, so nobody can use it to find out
    which emails have accounts."""
    reply = Message(message="If an account exists for this email, we've sent a 6-digit code to it.")
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if user is None:
        return reply

    now = utcnow()
    latest = db.scalar(
        select(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id)
        .order_by(PasswordResetToken.id.desc())
        .limit(1)
    )
    if latest and latest.created_at and (now - latest.created_at).total_seconds() < RESET_RESEND_SECONDS:
        return reply  # a code was just sent; don't flood their inbox

    # Only the newest code works.
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    code = f"{secrets.randbelow(1_000_000):06d}"
    expires_at = (now + timedelta(minutes=RESET_CODE_MINUTES)).replace(microsecond=0)
    db.add(PasswordResetToken(
        user_id=user.id,
        token_hash=_hash_reset_code(user.id, expires_at, code),
        expires_at=expires_at,
        created_at=now,
    ))
    db.commit()

    background.add_task(
        send_email,
        user.email,
        "Your BloomSurvey password reset code",
        f"Your BloomSurvey password reset code is: {code}\n\n"
        f"It expires in {RESET_CODE_MINUTES} minutes. If you didn't ask to reset your password, "
        "you can ignore this email.",
    )
    return reply


@router.post("/reset-password", response_model=Message)
def reset_password(body: ResetPasswordRequest, db: DB) -> Message:
    invalid = _bad_request("This code is invalid or has expired. Please request a new one.")
    code = body.code.strip()
    if not re.fullmatch(r"\d{6}", code):
        raise _bad_request("Please enter the 6-digit code from the email.")
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if user is None:
        raise invalid
    now = utcnow()
    record = db.scalar(
        select(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .order_by(PasswordResetToken.id.desc())
        .limit(1)
    )
    if record is None or record.expires_at < now:
        raise invalid

    expected = _hash_reset_code(user.id, record.expires_at, code)
    if not hmac.compare_digest(expected, record.token_hash):
        record.failed_attempts += 1
        left = RESET_MAX_ATTEMPTS - record.failed_attempts
        if left <= 0:
            record.used_at = now
        db.commit()
        if left <= 0:
            raise _bad_request("Too many wrong codes. Please request a new one.")
        raise _bad_request(f"That code is not correct. {left} attempt{'s' if left != 1 else ''} left.")

    user.password_hash = hash_password(body.new_password)
    record.used_at = now
    db.commit()
    return Message(message="Your password has been reset. You can now log in.")


@router.delete("/me", response_model=Message)
def delete_account(body: DeleteAccountRequest, user: CurrentUser, db: DB) -> Message:
    if not verify_password(body.password, user.password_hash):
        raise _bad_request("Password is incorrect.")
    files = [user.company.logo_url, user.company.gst_document_url] if user.company else []
    if user.contributor_profile:
        files.append(user.contributor_profile.avatar_url)
    db.delete(user)
    db.commit()
    for url in files:
        delete_upload(url)
    return Message(message="Your account has been deleted.")
