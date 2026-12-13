"""Phase 6 (agent: account-extras): support tickets."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.deps import DB, CurrentUser
from app.models import SupportTicket
from app.schemas.account import TicketCreate, TicketOut

router = APIRouter(tags=["support"])


def _ticket_out(ticket: SupportTicket) -> TicketOut:
    return TicketOut(
        id=ticket.id,
        code=f"TKT-{ticket.id}",
        topic=ticket.topic,
        message=ticket.message,
        status=ticket.status,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


@router.get("/support/tickets", response_model=list[TicketOut])
def list_tickets(user: CurrentUser, db: DB) -> list[TicketOut]:
    tickets = db.scalars(
        select(SupportTicket)
        .where(SupportTicket.user_id == user.id)
        .order_by(SupportTicket.created_at.desc(), SupportTicket.id.desc())
    )
    return [_ticket_out(t) for t in tickets]


@router.post("/support/tickets", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def create_ticket(body: TicketCreate, user: CurrentUser, db: DB) -> TicketOut:
    topic, message = body.topic.strip(), body.message.strip()
    if not topic:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Please choose a topic.")
    if not message:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Please describe your issue.")
    ticket = SupportTicket(user_id=user.id, topic=topic, message=message)
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return _ticket_out(ticket)
