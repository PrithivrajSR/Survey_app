import enum
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, enum_column
from app.models.survey import Survey


class ResponseStatus(str, enum.Enum):
    IN_PROGRESS = "in_progress"  # started, progress saved, not submitted
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"  # reward paid
    REJECTED = "rejected"
    FLAGGED = "flagged"  # marked as suspicious (automatically or by the company)


class Response(TimestampMixin, Base):
    __tablename__ = "responses"
    __table_args__ = (
        # One response per person per survey.
        UniqueConstraint("survey_id", "contributor_id", name="uq_responses_survey_contributor"),
        Index("ix_responses_contributor_id_status", "contributor_id", "status"),
        Index("ix_responses_survey_id_status", "survey_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    survey_id: Mapped[int] = mapped_column(ForeignKey("surveys.id", ondelete="CASCADE"))
    contributor_id: Mapped[int] = mapped_column(
        ForeignKey("contributor_profiles.user_id", ondelete="CASCADE")
    )
    status: Mapped[ResponseStatus] = mapped_column(
        enum_column(ResponseStatus, "response_status"),
        server_default=ResponseStatus.IN_PROGRESS.value,
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.current_timestamp()
    )
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime)
    review_feedback: Mapped[str | None] = mapped_column(Text)

    survey: Mapped[Survey] = relationship()
    answers: Mapped[list["Answer"]] = relationship(
        back_populates="response", cascade="all, delete-orphan", passive_deletes=True
    )


class Answer(Base):
    """One answer to one question.

    single   -> option_id
    multiple -> one row per ticked option (option_id)
    rating   -> rating_value (1-5)
    text     -> text_value
    """

    __tablename__ = "answers"
    __table_args__ = (
        CheckConstraint(
            "rating_value IS NULL OR (rating_value BETWEEN 1 AND 5)",
            name="rating_range",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    response_id: Mapped[int] = mapped_column(
        ForeignKey("responses.id", ondelete="CASCADE"), index=True
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), index=True
    )
    option_id: Mapped[int | None] = mapped_column(
        ForeignKey("question_options.id", ondelete="CASCADE"), index=True
    )
    text_value: Mapped[str | None] = mapped_column(Text)
    rating_value: Mapped[int | None] = mapped_column(Integer)

    response: Mapped[Response] = relationship(back_populates="answers")
