"""A material's versions: which one a change builds on, and what a version leaves out.

Every change to a material makes a new version, based on the version it started from. The
approved version is the one learners see; versions after it are drafts until one is approved.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class MaterialVersion:
    number: int
    #: The version this one was made from; none for the first.
    based_on: int | None
    created_at: datetime | None
    created_by: str | None = None
    #: The chat whose message made it; none when it was made outside a chat.
    chat_id: str | None = None
    #: What changed, in a line.
    summary: str | None = None


@dataclass(frozen=True)
class VersionHistory:
    """A material's versions, oldest first, and the one learners see when one is approved."""

    versions: tuple[MaterialVersion, ...]
    approved: int | None


@dataclass(frozen=True)
class BuildOn:
    """The version a change builds on."""

    number: int


@dataclass(frozen=True)
class MustChoose:
    """An approved version and newer drafts both exist: the teacher says which to change."""

    approved: int
    drafts: tuple[int, ...]


def base_for_change(
    versions: Sequence[MaterialVersion], approved: int | None
) -> BuildOn | MustChoose:
    """The version a change builds on when the teacher did not name one.

    The approved version when there is one and nothing newer; the latest when nothing is
    approved; and when an approved version has newer drafts, nobody guesses.
    """
    if not versions:
        raise ValueError("a material has at least one version")
    latest = max(version.number for version in versions)
    if approved is None:
        return BuildOn(latest)
    drafts = tuple(sorted(v.number for v in versions if v.number > approved))
    return MustChoose(approved, drafts) if drafts else BuildOn(approved)


@dataclass(frozen=True)
class NoSuchVersion:
    """The version asked for was never made."""

    number: int


def base_for_turn(
    history: VersionHistory, *, asked: int | None = None, chat_id: str | None = None
) -> BuildOn | MustChoose | NoSuchVersion:
    """The version a chat's message changes.

    The version the teacher named, when she named one. Otherwise a chat that has made versions
    carries on from the newest it made, so one choice holds for the rest of the chat; and a
    chat that has made none follows ``base_for_change``.
    """
    numbers = {version.number for version in history.versions}
    if asked is not None:
        return BuildOn(asked) if asked in numbers else NoSuchVersion(asked)
    made_here = [v.number for v in history.versions if chat_id and v.chat_id == chat_id]
    if made_here:
        return BuildOn(max(made_here))
    return base_for_change(history.versions, history.approved)


def lineage(versions: Sequence[MaterialVersion], number: int) -> list[int]:
    """The version and every version it was made from, newest first."""
    by_number = {version.number: version for version in versions}
    chain: list[int] = []
    current: int | None = number
    while current is not None and current in by_number and current not in chain:
        chain.append(current)
        current = by_number[current].based_on
    return chain


def left_out(versions: Sequence[MaterialVersion], number: int) -> list[int]:
    """The changes this version does not include: versions made beside it, from its own line.

    v3 and v4 both made from v2 leave each other out; a version made from v3 is part of v3's
    change, so only v3 is named. A version made from this one builds on it, so is not named.
    """
    line = set(lineage(versions, number))
    return sorted(
        version.number
        for version in versions
        if version.number not in line
        and version.based_on in line
        and number not in lineage(versions, version.number)
    )
