from pydantic import BaseModel, EmailStr, Field

from app.models import UserRole
from app.schemas.common import APIModel

PasswordField = Field(min_length=6, max_length=72)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class UserOut(APIModel):
    id: int
    email: str
    phone: str | None
    role: UserRole
    name: str  # contributor's full name or the company name


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = PasswordField


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(max_length=20)
    new_password: str = PasswordField


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=72)
