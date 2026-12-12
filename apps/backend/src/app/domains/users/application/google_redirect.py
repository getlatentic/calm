"""One Google sign-in in flight: what the browser keeps while the visitor is at Google.

The browser holds the attempt in a cookie for the API's own host. Google's reply counts only
when its ``state`` matches the cookie, so a reply started in another browser is refused.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import json
import secrets
from dataclasses import asdict, dataclass

DEFAULT_NEXT = "/app"
_MAX_NEXT = 512
_MAX_COOKIE = 2048


@dataclass(frozen=True)
class SignInAttempt:
    state: str
    nonce: str
    # PKCE: Google is sent the hash, and the code is exchanged only with this.
    verifier: str
    # The frontend the visitor came from, and the page it opens after sign-in.
    origin: str
    next_path: str
    # A guest's one-time claim on their work, when a guest started the sign-in; else "".
    guest_claim: str = ""


def safe_next(path: str | None) -> str:
    """A page of the frontend to open after sign-in; never a link to another site."""
    if not path or len(path) > _MAX_NEXT or not path.startswith("/"):
        return DEFAULT_NEXT
    # "//host" and "/\host" are read by browsers as another site.
    if path[1:2] in {"/", "\\"} or any(ord(c) < 0x20 for c in path):
        return DEFAULT_NEXT
    return path


def new_attempt(
    origin: str, next_path: str | None, guest_claim: str | None = None
) -> SignInAttempt:
    return SignInAttempt(
        state=secrets.token_urlsafe(32),
        nonce=secrets.token_urlsafe(32),
        verifier=secrets.token_urlsafe(48),
        origin=origin,
        next_path=safe_next(next_path),
        guest_claim=guest_claim or "",
    )


def code_challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def to_cookie(attempt: SignInAttempt) -> str:
    return base64.urlsafe_b64encode(json.dumps(asdict(attempt)).encode()).decode("ascii")


def from_cookie(value: str | None) -> SignInAttempt | None:
    """The attempt a cookie holds, or None when it is missing or not one of ours."""
    if not value or len(value) > _MAX_COOKIE:
        return None
    try:
        fields = json.loads(base64.urlsafe_b64decode(value.encode("ascii")))
        attempt = SignInAttempt(**fields)
    except (ValueError, TypeError, binascii.Error, UnicodeError):
        return None
    required = asdict(attempt)
    claim = required.pop("guest_claim")
    if not isinstance(claim, str) or not all(isinstance(v, str) and v for v in required.values()):
        return None
    return attempt
