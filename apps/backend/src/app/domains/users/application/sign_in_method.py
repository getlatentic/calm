"""How a user signs in, told without the credential: an access code is a secret."""

from __future__ import annotations

from typing import Literal

SignInMethod = Literal["google", "student_id", "access_code", "none", "other"]

_BY_PROVIDER: dict[str, SignInMethod] = {
    "google": "google",
    "learner": "student_id",
    "code": "access_code",
    # The imported study's teacher, and the seeded workspaces' teacher on a deployed instance,
    # own their records and have no way to sign in.
    "study": "none",
    "seed": "none",
}


def sign_in_method(auth_id: str) -> tuple[SignInMethod, str | None]:
    """The method, and the student ID for a learner, whose ID is on their card and is no secret."""
    provider, _, value = auth_id.partition("|")
    method = _BY_PROVIDER.get(provider, "other")
    return method, (value or None) if method == "student_id" else None
