"""A learner's password as it is stored: salted scrypt, checked in constant time."""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets

from app.config import CONFIG

_SCHEME = "scrypt"


def _derive(password: str, salt: bytes, n: int, r: int, p: int) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=n, r=r, p=p, maxmem=64 * 1024 * 1024)


def hash_password(password: str) -> str:
    """``scrypt$n$r$p$salt$hash``: the parameters travel with the hash, so they can change."""
    config = CONFIG.learner_sign_in
    n, r, p = config.scrypt_n, config.scrypt_r, config.scrypt_p
    salt = secrets.token_bytes(16)
    key = _derive(password, salt, n, r, p)
    encoded = (base64.b64encode(part).decode() for part in (salt, key))
    return "$".join([_SCHEME, str(n), str(r), str(p), *encoded])


def password_matches(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, key = stored.split("$")
    except ValueError:
        return False
    if scheme != _SCHEME:
        return False
    found = _derive(password, base64.b64decode(salt), int(n), int(r), int(p))
    return hmac.compare_digest(found, base64.b64decode(key))
