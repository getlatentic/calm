"""The address a request came from, as rate limits count it."""

from __future__ import annotations

from fastapi import Request

_LOCAL = {"127.0.0.1", "::1"}


def client_address(request: Request) -> str:
    """Nginx's X-Real-IP when the request came through it, else the peer's own address.

    The header is trusted only from localhost, where nginx is: from anyone else it is
    whatever they chose to send.
    """
    direct = request.client.host if request.client else ""
    forwarded = request.headers.get("x-real-ip", "")
    return forwarded if direct in _LOCAL and forwarded else direct
