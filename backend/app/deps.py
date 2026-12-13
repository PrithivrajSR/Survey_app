"""Shared FastAPI dependencies: the logged-in user and role checks.

Usage in a router:

    from app.deps import CurrentUser, MakerUser, ContributorUser, DB

    @router.get("/company/surveys")
    def list_surveys(user: MakerUser, db: DB): ...

`MakerUser` and `ContributorUser` reject other roles with 403.
For a maker, the company row is `user.company`; for a contributor, the profile is
`user.contributor_profile`. Their primary keys equal `user.id`.
"""

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserRole
from app.security import decode_access_token

DB = Annotated[Session, Depends(get_db)]

_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    db: DB,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not logged in, or your session has expired.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    user_id = decode_access_token(credentials.credentials)
    if user_id is None:
        raise unauthorized
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(*roles: UserRole):
    def checker(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account type can't do this.",
            )
        return user

    return checker


MakerUser = Annotated[User, Depends(require_role(UserRole.MAKER))]
ContributorUser = Annotated[User, Depends(require_role(UserRole.CONTRIBUTOR))]
AdminUser = Annotated[User, Depends(require_role(UserRole.ADMIN))]
