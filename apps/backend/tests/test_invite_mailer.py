"""The invitation email is one Cloudflare Email Sending request; failing to send never fails it."""

from __future__ import annotations

import json
from datetime import UTC, datetime

import httpx
import pytest

from app.domains.school.application.workspace_ports import InviteEmail
from app.domains.school.infrastructure.invite_mailer import CloudflareInviteMailer

EMAIL = InviteEmail(
    to="bisi@example.org",
    workspace_name="Ada's <classes>",
    invited_by_name="Ada Obi",
    link="https://calm.getlatentic.com/invites/abc",
    expires_at=datetime(2026, 12, 3, tzinfo=UTC),
)


def _cloudflare(
    status: int, body: dict[str, object], seen: list[httpx.Request]
) -> httpx.MockTransport:
    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(status, json=body)

    return httpx.MockTransport(answer)


@pytest.mark.asyncio
async def test_the_invitation_is_sent_from_the_workspace_sender_with_its_link() -> None:
    seen: list[httpx.Request] = []
    mailer = CloudflareInviteMailer(
        token="t-123", transport=_cloudflare(200, {"success": True}, seen)
    )

    assert await mailer.send(EMAIL)

    [request] = seen
    sent = json.loads(request.content)
    assert request.url.path.endswith("/email/sending/send")
    assert request.headers["Authorization"] == "Bearer t-123"
    assert sent["to"] == "bisi@example.org"
    assert sent["from"] == {
        "address": "invites@notification.getlatentic.com",
        "name": "CALM",
    }
    assert EMAIL.link in sent["text"] and EMAIL.link in sent["html"]
    assert "&lt;classes&gt;" in sent["html"], "names are escaped in the HTML"


@pytest.mark.asyncio
async def test_a_refusal_or_no_token_answers_not_sent() -> None:
    seen: list[httpx.Request] = []
    refused = CloudflareInviteMailer(
        token="t-123", transport=_cloudflare(403, {"success": False, "errors": []}, seen)
    )
    untokened = CloudflareInviteMailer(
        token="", transport=_cloudflare(200, {"success": True}, seen)
    )

    assert not await refused.send(EMAIL)
    assert not await untokened.send(EMAIL)
    assert len(seen) == 1, "with no token nothing is sent"


@pytest.mark.asyncio
async def test_a_reply_that_is_not_json_is_not_sent() -> None:
    def html_page(_: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text="<html>gateway</html>")

    mailer = CloudflareInviteMailer(token="t-123", transport=httpx.MockTransport(html_page))

    assert not await mailer.send(EMAIL)


@pytest.mark.asyncio
async def test_a_name_with_line_breaks_stays_one_short_line_in_the_subject() -> None:
    seen: list[httpx.Request] = []
    mailer = CloudflareInviteMailer(
        token="t-123", transport=_cloudflare(200, {"success": True}, seen)
    )
    hostile = InviteEmail(
        to=EMAIL.to,
        workspace_name="Ada\r\nBcc: someone@example.org " + "x" * 300,
        invited_by_name="Ada\nObi",
        link=EMAIL.link,
        expires_at=EMAIL.expires_at,
    )

    assert await mailer.send(hostile)

    subject = json.loads(seen[0].content)["subject"]
    assert "\n" not in subject and "\r" not in subject
    assert len(subject) < 200
