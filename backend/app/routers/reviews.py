"""Phase 5 (agent: rewards): company response review, approve/reject/flag, CSV export.

A maker only sees responses to their own company's surveys; anything else is a 404.
"""

from typing import Annotated

from fastapi import APIRouter, Body, Query
from fastapi.responses import Response as HTTPResponse

from app.deps import DB, MakerUser
from app.models import ResponseStatus
from app.schemas.rewards import CompanyResponseDetail, CompanyResponseItem, RejectRequest, ReviewRequest
from app.services import reviews

router = APIRouter(tags=["company-responses"])


@router.get("/company/responses", response_model=list[CompanyResponseItem])
def list_responses(
    user: MakerUser,
    db: DB,
    survey_id: int | None = None,
    status: ResponseStatus | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
) -> list[CompanyResponseItem]:
    return reviews.list_responses(db, user.id, survey_id, status, q)


# Declared before /{response_id} so "export.csv" isn't read as an id.
@router.get("/company/responses/export.csv", response_class=HTTPResponse)
def export_responses(user: MakerUser, db: DB, survey_id: int | None = None) -> HTTPResponse:
    content = reviews.export_csv(db, user.id, survey_id)
    filename = f"responses-survey-{survey_id}.csv" if survey_id else "responses.csv"
    return HTTPResponse(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/company/responses/{response_id}", response_model=CompanyResponseDetail)
def get_response(response_id: int, user: MakerUser, db: DB) -> CompanyResponseDetail:
    return reviews.detail(db, user.id, response_id)


@router.post("/company/responses/{response_id}/approve", response_model=CompanyResponseDetail)
def approve_response(
    response_id: int, user: MakerUser, db: DB, body: Annotated[ReviewRequest | None, Body()] = None
) -> CompanyResponseDetail:
    reviews.approve(db, user.id, response_id, body.feedback if body else None)
    return reviews.detail(db, user.id, response_id)


@router.post("/company/responses/{response_id}/reject", response_model=CompanyResponseDetail)
def reject_response(response_id: int, body: RejectRequest, user: MakerUser, db: DB) -> CompanyResponseDetail:
    reviews.reject(db, user.id, response_id, body.feedback)
    return reviews.detail(db, user.id, response_id)


@router.post("/company/responses/{response_id}/flag", response_model=CompanyResponseDetail)
def flag_response(
    response_id: int, user: MakerUser, db: DB, body: Annotated[ReviewRequest | None, Body()] = None
) -> CompanyResponseDetail:
    reviews.flag(db, user.id, response_id, body.feedback if body else None)
    return reviews.detail(db, user.id, response_id)
