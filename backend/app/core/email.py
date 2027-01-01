from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from email.utils import formataddr

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_email(
    to_email: str, subject: str, body: str, html_body: str | None = None
) -> bool:
    if not settings.smtp_host:
        return False

    message = EmailMessage()
    message['From'] = formataddr(
        (settings.smtp_from_name, settings.smtp_from_email)
    )
    message['To'] = to_email
    message['Subject'] = subject
    message.set_content(body)
    if html_body:
        message.add_alternative(html_body, subtype='html')

    try:
        with smtplib.SMTP(
            settings.smtp_host, settings.smtp_port, timeout=15
        ) as smtp:
            smtp.ehlo()
            if settings.smtp_use_tls:
                smtp.starttls()
                smtp.ehlo()
            if settings.smtp_username and settings.smtp_password:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
        return True
    except smtplib.SMTPAuthenticationError as exc:
        logger.warning(
            'SMTP auth failed for %s — check credentials or set EXPOSE_OTP_PREVIEW=true for dev. Error: %s',
            to_email,
            exc,
        )
        raise
    except Exception as exc:
        logger.warning('Failed to send email to %s: %s', to_email, exc)
        raise


def send_otp_email(to_email: str, otp_code: str) -> bool:
    plain = (
        f'Mã xác minh SkinSunny của bạn là: {otp_code}\n'
        f'Mã có hiệu lực trong {settings.otp_expire_minutes} phút.\n'
        'Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.'
    )
    html = f"""
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#FFF4F2;border-radius:16px">
      <h2 style="color:#000;margin-bottom:8px">Xác minh email SkinSunny</h2>
      <p style="color:rgba(0,0,0,0.6);margin-bottom:24px">Nhập mã sau để xác minh tài khoản của bạn:</p>
      <div style="background:#FF9494;color:#fff;font-size:32px;font-weight:bold;letter-spacing:8px;text-align:center;padding:16px 24px;border-radius:12px;margin-bottom:24px">
        {otp_code}
      </div>
      <p style="color:rgba(0,0,0,0.5);font-size:13px">Mã có hiệu lực trong <strong>{settings.otp_expire_minutes} phút</strong>.</p>
      <p style="color:rgba(0,0,0,0.5);font-size:13px">Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.</p>
    </div>
    """
    return send_email(to_email, 'SkinSunny — Mã xác minh email', plain, html)


def send_reset_password_email(to_email: str, reset_url: str) -> bool:
    plain = (
        'Chúng tôi nhận được yêu cầu đặt lại mật khẩu SkinSunny.\n'
        f'Nhấn vào nút đặt lại mật khẩu trong email này: {reset_url}'
    )
    html = f"""
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#FFF4F2;border-radius:16px">
      <h2 style="color:#000;margin-bottom:8px">Đặt lại mật khẩu SkinSunny</h2>
      <p style="color:rgba(0,0,0,0.6);margin-bottom:24px">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
      <a href="{reset_url}" style="display:block;background:#000;color:#fff;font-weight:bold;text-align:center;padding:14px 24px;border-radius:12px;text-decoration:none;margin-bottom:24px">
        Đặt lại mật khẩu
      </a>
    </div>
    """
    return send_email(to_email, 'SkinSunny — Đặt lại mật khẩu', plain, html)
