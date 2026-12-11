"""The rules of a chat's to-do list."""

from __future__ import annotations

from app.domains.content_engine.application.chat_todo import (
    MAX_ITEM_CHARS,
    MAX_TODO,
    clean_todo,
    described,
)


def test_each_ask_is_kept_once_as_one_line_and_only_the_newest_past_the_cap() -> None:
    assert clean_todo(["Make  the\nslides", "make the slides", "", 3, "Note"]) == [
        "Make the slides",
        "Note",
    ]
    assert clean_todo("Make the slides") == []
    assert clean_todo([f"ask {n}" for n in range(MAX_TODO + 2)])[0] == "ask 2"
    assert len(clean_todo(["x" * (MAX_ITEM_CHARS + 50)])[0]) == MAX_ITEM_CHARS


def test_the_agent_is_told_the_list_and_nothing_when_it_is_empty() -> None:
    assert described([]) == ""
    assert described(["Make the slides"]).endswith("\n- Make the slides")
