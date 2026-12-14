"""Sending email over SMTP, using only Python's standard library.

Configure SMTP_* in backend/.env (see .env.example). With no SMTP_HOST set, emails are
printed to the API's terminal instead, which is enough for local development.
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.config import get_settings

log = logging.getLogger(__name__)


def send_email(to: str, subject: str, body: str) -> bool:
    """Sends a plain-text email. Returns False (and logs why) if it couldn't be sent."""
    settings = get_settings()
    if not settings.smtp_host:
        # Development: show the email in the terminal running uvicorn.
        print(f"\n----- EMAIL (not sent: SMTP_HOST is not set) -----\nTo: {to}\nSubject: {subject}\n\n{body}\n"
              "--------------------------------------------------\n", flush=True)
        return False

    message = EmailMessage()
    message["From"] = settings.smtp_from or settings.smtp_user
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    context = ssl.create_default_context()
    try:
        if settings.smtp_use_ssl:
            server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, context=context, timeout=15)
        else:
            server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15)
            server.starttls(context=context)
        with server:
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password or "")
            server.send_message(message)
        return True
    except (OSError, smtplib.SMTPException):
        log.exception("Could not send email to %s", to)
        return False
