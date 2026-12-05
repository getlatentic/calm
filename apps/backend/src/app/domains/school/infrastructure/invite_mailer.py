"""The invitation email, sent through Cloudflare Email Sending's REST API."""

from __future__ import annotations

import html
import logging
import os

import httpx

from app.config import CONFIG, InviteConfig
from app.domains.school.application.workspace_ports import InviteEmail

log = logging.getLogger(__name__)

#: The API token, which may send email for the account. A secret, so it is the environment's.
CREDENTIAL_VARIABLE = "CLOUDFLARE_EMAIL_API_TOKEN"


_NAME_LIMIT = 80


def _one_line(name: str) -> str:
    """A name a person typed, as one short line: no line breaks or control characters."""
    cleaned = " ".join("".join(c if c.isprintable() else " " for c in name).split())
    return cleaned[:_NAME_LIMIT]


def _bodies(email: InviteEmail) -> tuple[str, str, str]:
    """The subject, the plain text and the HTML of the invitation."""
    inviter = _one_line(email.invited_by_name or "") or "A teacher"
    workspace_name = _one_line(email.workspace_name) or "a workspace"
    subject = f"{inviter} invited you to {workspace_name} on CALM"
    expires = email.expires_at.strftime("%d %B %Y")
    text = (
        f"{inviter} invited you to plan and make lesson materials "
        f"together in {workspace_name} on CALM.\n\n"
        f"Accept the invitation: {email.link}\n\n"
        f"Sign in with the Google account for {email.to}. The invitation lasts until {expires}."
    )
    name, workspace, link = (html.escape(v) for v in (inviter, workspace_name, email.link))
    body = (
        f"<p>{name} invited you to plan and make lesson materials together in "
        f"<strong>{workspace}</strong> on CALM.</p>"
        f'<p><a href="{link}">Accept the invitation</a></p>'
        f"<p>Sign in with the Google account for {html.escape(email.to)}. "
        f"The invitation lasts until {expires}.</p>"
    )
    return subject, text, body


class CloudflareInviteMailer:
    def __init__(
        self,
        config: InviteConfig = CONFIG.invites,
        token: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        """``transport`` stands in for the network in a test."""
        self._config = config
        self._token = token if token is not None else os.environ.get(CREDENTIAL_VARIABLE, "")
        self._transport = transport

    async def send(self, email: InviteEmail) -> bool:
        if not self._token:
            log.info(
                "no %s set: the invitation to %s was not emailed", CREDENTIAL_VARIABLE, email.to
            )
            return False
        subject, text, body = _bodies(email)
        payload = {
            "to": email.to,
            "from": {"address": self._config.sender_address, "name": self._config.sender_name},
            "subject": subject,
            "text": text,
            "html": body,
        }
        url = (
            "https://api.cloudflare.com/client/v4/accounts/"
            f"{self._config.cloudflare_account_id}/email/sending/send"
        )
        try:
            async with httpx.AsyncClient(
                timeout=self._config.send_timeout_seconds, transport=self._transport
            ) as client:
                response = await client.post(
                    url, json=payload, headers={"Authorization": f"Bearer {self._token}"}
                )
        except httpx.HTTPError as error:
            log.warning("the invitation to %s was not sent: %s", email.to, error)
            return False
        if response.status_code >= 400 or not _accepted(response):
            log.warning(
                "Cloudflare refused the invitation to %s: %s", email.to, response.text[:200]
            )
            return False
        return True


def _accepted(response: httpx.Response) -> bool:
    """Whether Cloudflare's reply says it took the message; a reply that is not JSON does not."""
    try:
        body = response.json()
    except ValueError:
        return False
    return isinstance(body, dict) and body.get("success") is True
