"""How a user signs in, told without the credential: an access code is a secret."""

from __future__ import annotations

from typing import Literal

SignInMethod = Literal["google", "student_id", "access_code", "none", "other"]

_BY_PROVIDER: dict[str, SignInMethod] = {
    "google": "google",
    "learner": "student_id",
    "key": "access_code",
    # Named by its old code, which no longer signs in.
    "code": "none",
    # The imported study's teacher owns its record and has no way to sign in.
    "study": "none",
}


def sign_in_method(auth_id: str) -> tuple[SignInMethod, str | None]:
    """The method, and the student ID for a learner, whose ID is on their card and is no secret."""
    provider, _, value = auth_id.partition("|")
    method = _BY_PROVIDER.get(provider, "other")
    return method, (value or None) if method == "student_id" else None
