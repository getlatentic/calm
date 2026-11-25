"""What a self-study request can be refused for; the transport maps each to an HTTP status."""

from __future__ import annotations


class SelfStudyError(Exception):
    """A refused self-study request, named by a short machine-readable reason."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


NOT_OFFERED = "topic_not_offered"
NOT_FOUND = "session_not_found"
NOT_CHECKING = "quick_check_closed"
NOT_READY = "note_not_ready"
UNKNOWN_SECTION = "section_not_found"
TOO_MANY = "too_many_requests"
BAD_ANSWERS = "answers_do_not_match"
