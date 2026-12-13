from decimal import Decimal

from sqlalchemy import func, inspect, select

from app.database import SessionLocal, engine, get_db
from app.models import (
    Base,
    ContributorProfile,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
    User,
    UserRole,
    WalletTransaction,
)
from app.security import hash_password, verify_password


def test_health_ok(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "database": "ok"}


def test_health_reports_unreachable_database(client):
    from app.main import app

    class BrokenSession:
        def execute(self, *_args, **_kwargs):
            raise RuntimeError("connection refused: secret-host:3306")

    app.dependency_overrides[get_db] = lambda: BrokenSession()
    try:
        res = client.get("/api/v1/health")
    finally:
        app.dependency_overrides.clear()

    assert res.status_code == 503
    assert res.json() == {"status": "error", "database": "unreachable"}
    assert "secret-host" not in res.text  # error details stay out of the response


def test_migration_matches_models(migrated_db):
    """Every table in the models exists after `alembic upgrade head`."""
    tables = set(inspect(engine).get_table_names())
    assert set(Base.metadata.tables) <= tables


def test_password_hashing():
    hashed = hash_password("Password123")
    assert hashed != "Password123"
    assert verify_password("Password123", hashed)
    assert not verify_password("wrong", hashed)


def test_seed_loads_sample_data_once(migrated_db, capsys):
    from scripts import seed

    assert seed.main() == 0
    assert seed.main() == 0  # second run does nothing
    assert "already loaded" in capsys.readouterr().out

    with SessionLocal() as db:
        seeded_makers = db.scalars(
            select(User.email).where(User.email.in_(["admin@abcfoods.com", "research@bloomsample.in"]))
        ).all()
        assert len(seeded_makers) == 2
        assert all(u.role == UserRole.MAKER for u in db.scalars(select(User).where(User.email.in_(seeded_makers))))

        jane = db.scalar(
            select(ContributorProfile).join(User).where(User.email == "jane.doe@example.com")
        )
        ledger_total = db.scalar(
            select(func.sum(WalletTransaction.amount)).where(WalletTransaction.user_id == jane.user_id)
        )
        # Balance shown on UserRewardsScreen, and it matches the ledger.
        assert jane.wallet_balance == Decimal("1250.00")
        assert ledger_total == jane.wallet_balance

        statuses = set(
            db.scalars(select(Response.status).where(Response.contributor_id == jane.user_id))
        )
        assert statuses == {
            ResponseStatus.APPROVED,
            ResponseStatus.UNDER_REVIEW,
            ResponseStatus.IN_PROGRESS,
            ResponseStatus.REJECTED,
        }

        shopping = db.scalar(select(Survey).where(Survey.title == "Shopping Preferences 2026"))
        assert shopping.status == SurveyStatus.ACTIVE
        assert [q.type.value for q in shopping.questions] == ["single", "multiple", "rating", "text", "single"]
        assert [o.text for o in shopping.questions[0].options][:2] == ["Daily", "Weekly"]

        abc = db.scalar(select(User).where(User.email == "admin@abcfoods.com"))
        drafts = db.scalar(
            select(func.count()).select_from(Survey)
            .where(Survey.status == SurveyStatus.DRAFT, Survey.company_id == abc.id)
        )
        assert drafts == 4

        login = db.scalar(select(User).where(User.email == "admin@abcfoods.com"))
        assert verify_password("Password123", login.password_hash)
