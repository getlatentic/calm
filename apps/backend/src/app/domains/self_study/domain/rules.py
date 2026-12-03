"""What a public self-study guest may do: how a session stands, and the limits on each guest."""

from __future__ import annotations

import hashlib
from datetime import timedelta
from enum import StrEnum


class SessionStatus(StrEnum):
    #: The lesson has no class note yet, so one is being written from its plan.
    WRITING = "writing"
    READY = "ready"
    FAILED = "failed"


WINDOW = timedelta(hours=1)
#: New guests from one address per hour; a classroom behind one address fits well inside it.
GUESTS_PER_ADDRESS = 30
#: Notes one guest may open per hour.
SESSIONS_PER_GUEST = 6
#: Questions about notes one guest may ask per hour.
QUESTIONS_PER_GUEST = 40
MAX_QUESTION_CHARS = 500


def hash_secret(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()
