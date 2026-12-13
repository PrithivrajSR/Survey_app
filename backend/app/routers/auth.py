import hashlib
import logging
import re
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select, update

from app.config import get_settings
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

RESET_TOKEN_MINUTES = 30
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


def _hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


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
def forgot_password(body: ForgotPasswordRequest, db: DB) -> Message:
    """Always gives the same answer, so nobody can use it to find out which emails have accounts."""
    reply = Message(message="If an account exists for this email, a reset link has been sent.")
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if user is None:
        return reply

    token = secrets.token_urlsafe(32)
    db.add(PasswordResetToken(
        user_id=user.id,
        token_hash=_hash_reset_token(token),
        expires_at=utcnow() + timedelta(minutes=RESET_TOKEN_MINUTES),
    ))
    db.commit()
    # Sending email comes later (phase 7). Until then, developers read the token from the server log.
    if not get_settings().is_production:
        log.warning("Password reset token for %s: %s", user.email, token)
    return reply


@router.post("/reset-password", response_model=Message)
def reset_password(body: ResetPasswordRequest, db: DB) -> Message:
    record = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == _hash_reset_token(body.token))
    )
    if record is None or record.used_at is not None or record.expires_at < utcnow():
        raise _bad_request("This reset link is invalid or has expired.")
    user = db.get(User, record.user_id)
    user.password_hash = hash_password(body.new_password)
    # Use up this token and any other outstanding ones for the same user.
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=utcnow())
    )
    db.commit()
    return Message(message="Password has been reset. You can now log in.")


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
