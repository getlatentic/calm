"""The tutor may refuse a question outside the section; a refusal is a reply, not a failure."""

from __future__ import annotations

import pytest

from app.domains.tutor.services.tutor_answer_service import parse_tutor_reply


def test_a_refusal_with_no_answer_is_read_with_its_reason() -> None:
    reply = parse_tutor_reply(
        '{"answer": "", "citations": [], "refusal": true, "reason": "Rhombus is not covered."}'
    )
    assert (reply.refusal, reply.shown) == (True, "Rhombus is not covered.")


def test_an_answer_is_shown_as_written() -> None:
    reply = parse_tutor_reply({"answer": "Four equal sides.", "refusal": False})
    assert reply.shown == "Four equal sides."


def test_an_empty_answer_without_a_refusal_is_invalid() -> None:
    with pytest.raises(ValueError, match="tutor_response_invalid"):
        parse_tutor_reply({"answer": " ", "citations": [], "refusal": False, "reason": None})
