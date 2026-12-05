"""The version a revision turn changes, by the rule every material follows."""

from __future__ import annotations

from calm.versions import MustChoose, NoSuchVersion, VersionHistory, base_for_turn

from app.domains.artefact_revision.application.errors import ArtefactRevisionError

#: The teacher must choose: an approved version has newer drafts and nothing says which.
CHOOSE_A_VERSION = "choose_a_version"


def base_of_turn(
    history: VersionHistory | None, *, asked: int | None, chat_id: str
) -> MustChoose | int | None:
    """The version number the turn changes, or the choice the teacher must make.

    None for a subject with no versions. A version never made is refused.
    """
    if history is None or not history.versions:
        return None
    choice = base_for_turn(history, asked=asked, chat_id=chat_id)
    if isinstance(choice, NoSuchVersion):
        raise ArtefactRevisionError(404, "content_version_not_found")
    if isinstance(choice, MustChoose):
        return choice
    return choice.number


def chosen_base(history: VersionHistory | None, *, asked: int | None, chat_id: str) -> int | None:
    """The version number the turn changes; a choice the teacher must make is refused (409)."""
    base = base_of_turn(history, asked=asked, chat_id=chat_id)
    if isinstance(base, MustChoose):
        raise ArtefactRevisionError(409, CHOOSE_A_VERSION)
    return base
