import enum
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy import text as sql_text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, TimestampMixin, enum_column

if TYPE_CHECKING:
    from app.models.user import Company


class SurveyStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    CLOSED = "closed"


class QuestionType(str, enum.Enum):
    SINGLE = "single"  # pick one option
    MULTIPLE = "multiple"  # tick any number of options
    RATING = "rating"  # 1 to 5 stars
    TEXT = "text"  # open-ended answer


class Category(CreatedAtMixin, Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    icon: Mapped[str | None] = mapped_column(String(16))


class Survey(TimestampMixin, Base):
    __tablename__ = "surveys"
    __table_args__ = (
        Index("ix_surveys_company_id_status", "company_id", "status"),
        CheckConstraint(
            "reward_per_response IS NULL OR reward_per_response >= 0",
            name="reward_not_negative",
        ),
        CheckConstraint(
            "target_responses IS NULL OR target_responses > 0",
            name="target_positive",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.user_id", ondelete="CASCADE")
    )
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="SET NULL"), index=True
    )
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[SurveyStatus] = mapped_column(
        enum_column(SurveyStatus, "survey_status"),
        server_default=SurveyStatus.DRAFT.value,
        index=True,
    )
    # Reward, target and end date can be empty while the survey is a draft;
    # publishing requires them.
    reward_per_response: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    target_responses: Mapped[int | None] = mapped_column(Integer)
    estimated_minutes: Mapped[int | None] = mapped_column(Integer)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime)
    published_at: Mapped[datetime | None] = mapped_column(DateTime)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime)
    share_slug: Mapped[str | None] = mapped_column(String(32), unique=True)
    draft_step: Mapped[int | None] = mapped_column(Integer)  # create-survey step to reopen at

    company: Mapped["Company"] = relationship(back_populates="surveys")
    category: Mapped[Category | None] = relationship()
    questions: Mapped[list["Question"]] = relationship(
        back_populates="survey",
        order_by="Question.position",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[int] = mapped_column(primary_key=True)
    survey_id: Mapped[int] = mapped_column(
        ForeignKey("surveys.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int] = mapped_column(Integer)
    type: Mapped[QuestionType] = mapped_column(enum_column(QuestionType, "question_type"))
    text: Mapped[str] = mapped_column(Text)
    is_required: Mapped[bool] = mapped_column(Boolean, server_default=sql_text("1"))

    survey: Mapped[Survey] = relationship(back_populates="questions")
    options: Mapped[list["QuestionOption"]] = relationship(
        back_populates="question",
        order_by="QuestionOption.position",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class QuestionOption(Base):
    __tablename__ = "question_options"

    id: Mapped[int] = mapped_column(primary_key=True)
    question_id: Mapped[int] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(String(300))

    question: Mapped[Question] = relationship(back_populates="options")
