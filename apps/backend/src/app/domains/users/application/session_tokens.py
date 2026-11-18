"""How a session token is stored."""

from __future__ import annotations

import hashlib


def hash_token(token: str) -> str:
    """A session token as it is stored: hashed, so the table alone cannot sign anyone in."""
    return hashlib.sha256(token.encode()).hexdigest()
