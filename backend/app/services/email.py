import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.core.config import settings

logger = logging.getLogger(__name__)


def send_email(to: str, subject: str, body_html: str) -> bool:
    """Send an email via SMTP. Returns True on success, False on failure.
    If SMTP_HOST is not configured, logs the message instead (dev mode).
    """
    if not settings.SMTP_HOST:
        logger.info(
            f"[EMAIL - no SMTP configured] To: {to} | Subject: {subject}\n{body_html}"
        )
        return False

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to
        msg.attach(MIMEText(body_html, "html"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM, to, msg.as_string())

        logger.info(f"Email sent to {to}: {subject}")
        return True
    except Exception as e:
        logger.error(f"Failed to send email to {to}: {e}")
        return False


def send_password_reset_email(to: str, reset_token: str) -> bool:
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={reset_token}"
    subject = "RepairStock — Password Reset Request"
    body = f"""
    <html><body>
    <p>You requested a password reset for your RepairStock account.</p>
    <p>Click the link below to reset your password. This link expires in <strong>1 hour</strong>.</p>
    <p><a href="{reset_url}">{reset_url}</a></p>
    <p>If you did not request this, you can safely ignore this email.</p>
    </body></html>
    """
    return send_email(to, subject, body)
