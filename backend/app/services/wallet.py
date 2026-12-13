"""Wallet money movements. Every change adds a ledger row and updates the cached balance.

Both functions lock the contributor_profiles row (SELECT ... FOR UPDATE) so two requests
can't race each other, and neither commits: the caller commits the whole change at once.
"""

from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ContributorProfile, TransactionType, WalletTransaction


def lock_wallet(db: Session, user_id: int) -> ContributorProfile:
    """Lock and reload the contributor's profile row (fresh balance from the database)."""
    profile = db.scalar(
        select(ContributorProfile)
        .where(ContributorProfile.user_id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Contributor not found.")
    return profile


def _record(db: Session, profile: ContributorProfile, amount: Decimal, type: TransactionType,
            description: str, reference: tuple[str, int] | None) -> WalletTransaction:
    new_balance = (profile.wallet_balance or Decimal("0")) + amount
    if new_balance < 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You don't have enough balance for this.")
    profile.wallet_balance = new_balance
    reference_type, reference_id = reference or (None, None)
    row = WalletTransaction(
        user_id=profile.user_id,
        type=type,
        amount=amount,
        description=description[:255],
        reference_type=reference_type,
        reference_id=reference_id,
    )
    db.add(row)
    return row


def credit(db: Session, user_id: int, amount: Decimal, type: TransactionType, description: str,
           reference: tuple[str, int] | None = None) -> WalletTransaction:
    """Add money (amount > 0)."""
    if amount <= 0:
        raise ValueError("credit amount must be positive")
    return _record(db, lock_wallet(db, user_id), Decimal(amount), type, description, reference)


def debit(db: Session, user_id: int, amount: Decimal, type: TransactionType, description: str,
          reference: tuple[str, int] | None = None) -> WalletTransaction:
    """Take money out (amount > 0; stored as a negative row). 400 if the balance is too low."""
    if amount <= 0:
        raise ValueError("debit amount must be positive")
    return _record(db, lock_wallet(db, user_id), -Decimal(amount), type, description, reference)
