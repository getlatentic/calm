"""Access codes: the secret a study account, a plugin or the MCP server signs in with.

The server makes every code, so no code is a word someone could guess. Only its hash is
stored, and the code is shown once, when it is made.
"""

from __future__ import annotations

import secrets
from dataclasses import dataclass

from app.domains.users.application.session_tokens import hash_token

PREFIX = "calm_"


@dataclass(frozen=True)
class NewAccessCode:
    code: str
    hash: str


def new_access_code() -> NewAccessCode:
    """A fresh code (about 190 random bits) and the hash to store for it."""
    code = PREFIX + secrets.token_urlsafe(24)
    return NewAccessCode(code=code, hash=hash_access_code(code))


def hash_access_code(code: str) -> str:
    """The code as it is stored and looked up."""
    return hash_token(code.strip())


def login_name(email: str, *, has_access_code: bool) -> str:
    """The account's ``auth_id``: a name, never the secret it signs in with."""
    return f"{'code' if has_access_code else 'email'}|{email.strip().lower()}"


def persona_email(name: str) -> str:
    """The email of a seeded persona (``teacher-1`` ...), which names its account."""
    return f"{name}@seed.local"
