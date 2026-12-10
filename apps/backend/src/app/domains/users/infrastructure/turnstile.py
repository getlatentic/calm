"""Cloudflare Turnstile: the browser solved a challenge on our page, so a person is asking.

The browser gets a single-use token from the widget and sends it with its request; the server
redeems the token at Cloudflare's siteverify and acts only when Cloudflare says it was solved,
for this action, on this page's host. Any doubt refuses.
"""

from __future__ import annotations

import os
from collections.abc import Mapping

import httpx

from app.config import CONFIG

#: The environment variable the Turnstile secret is read from.
ENV_VAR = "TURNSTILE_SECRET"


class TurnstileNotSetUpError(Exception):
    """This server has no Turnstile secret, so it cannot check a token."""


class TurnstileUnavailableError(Exception):
    """Cloudflare did not give a readable answer in time."""


class TurnstileRefusedError(Exception):
    """The token was not solved, already used, or solved for another action or host."""


def _secret(environ: Mapping[str, str]) -> str:
    secret = environ.get(ENV_VAR, "").strip()
    if not secret:
        raise TurnstileNotSetUpError(f"{ENV_VAR} is not set")
    return secret


def _http() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=CONFIG.turnstile.timeout_seconds)


async def _siteverify(secret: str, token: str, address: str) -> dict[str, object]:
    form = {"secret": secret, "response": token, "remoteip": address}
    try:
        async with _http() as http:
            reply = await http.post(CONFIG.turnstile.siteverify_url, data=form)
            reply.raise_for_status()
            answer = reply.json()
    except (httpx.HTTPError, ValueError) as error:
        raise TurnstileUnavailableError(f"siteverify failed: {error}") from error
    if not isinstance(answer, dict):
        raise TurnstileUnavailableError("siteverify answered with something other than an object")
    return answer


async def verify_person(
    token: str,
    *,
    action: str,
    hostname: str,
    address: str,
    environ: Mapping[str, str] = os.environ,
) -> None:
    """Return when Cloudflare confirms ``token`` was solved for ``action`` on ``hostname``."""
    secret = _secret(environ)
    answer = await _siteverify(secret, token, address)
    if answer.get("success") is not True:
        raise TurnstileRefusedError(f"not solved: {answer.get('error-codes')}")
    if answer.get("action") != action or answer.get("hostname") != hostname:
        raise TurnstileRefusedError(
            f"solved for {answer.get('action')} on {answer.get('hostname')}, "
            f"not {action} on {hostname}"
        )
