"""A lesson chat's to-do list: what the teacher asked for in the chat that is not done yet.

The agent writes the list with ``set_todo`` when it cannot do all she asked in one turn. Each
message to the agent carries the list.
"""

from __future__ import annotations

from collections.abc import Sequence

MAX_TODO = 8
MAX_ITEM_CHARS = 200


def clean_todo(items: object) -> list[str]:
    """Each item once, as one line of at most MAX_ITEM_CHARS; past MAX_TODO the newest are kept."""
    if not isinstance(items, list):
        return []
    lines = (" ".join(item.split())[:MAX_ITEM_CHARS] for item in items if isinstance(item, str))
    kept: dict[str, str] = {}
    for line in lines:
        if line:
            kept.setdefault(line.casefold(), line)
    return list(kept.values())[-MAX_TODO:]


def described(todo: Sequence[str]) -> str:
    """The list as the agent is told it with each message; empty when nothing waits."""
    if not todo:
        return ""
    listed = "\n".join(f"- {item}" for item in todo)
    return f"Asked earlier in this chat and not done yet, in her words:\n{listed}"
