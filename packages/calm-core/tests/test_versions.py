from datetime import datetime
from typing import cast
from unittest.mock import MagicMock

import pytest

from calm.versions import (
    BuildOn,
    MaterialVersion,
    MustChoose,
    NoSuchVersion,
    VersionHistory,
    base_for_change,
    base_for_turn,
    left_out,
    lineage,
)


def _v(number: int, based_on: int | None) -> MaterialVersion:
    return MaterialVersion(
        number=number, based_on=based_on, created_at=datetime(2026, 11, 21, number)
    )


ONLY_DRAFTS = [_v(1, None), _v(2, 1), _v(3, 2)]
#: v2 approved; v3 and v4 both made from it.
BRANCHED = [_v(1, None), _v(2, 1), _v(3, 2), _v(4, 2), _v(5, 3)]


def test_nothing_approved_builds_on_the_latest() -> None:
    assert base_for_change(ONLY_DRAFTS, approved=None) == BuildOn(3)


def test_an_approved_version_with_nothing_newer_is_built_on() -> None:
    assert base_for_change(ONLY_DRAFTS, approved=3) == BuildOn(3)


def test_an_approved_version_with_newer_drafts_is_hers_to_choose() -> None:
    assert base_for_change(BRANCHED, approved=2) == MustChoose(approved=2, drafts=(3, 4, 5))


def test_a_material_without_versions_is_refused() -> None:
    with pytest.raises(ValueError):
        base_for_change([], approved=None)


def test_a_version_s_line_runs_back_to_the_first() -> None:
    assert lineage(BRANCHED, 5) == [5, 3, 2, 1]
    assert lineage(BRANCHED, 4) == [4, 2, 1]


def test_versions_made_beside_one_are_what_it_leaves_out() -> None:
    assert left_out(BRANCHED, 4) == [3]
    assert left_out(BRANCHED, 5) == [4]
    assert left_out(ONLY_DRAFTS, 3) == []


def test_a_version_does_not_leave_out_the_versions_made_from_it() -> None:
    assert left_out(BRANCHED, 1) == []
    assert left_out(BRANCHED, 2) == []
    assert left_out(BRANCHED, 3) == [4]


def _made_in(number: int, based_on: int | None, chat: str | None) -> MaterialVersion:
    return MaterialVersion(number=number, based_on=based_on, created_at=None, chat_id=chat)


#: v1 approved; chat A made v2 from it.
SHARED = VersionHistory((_made_in(1, None, None), _made_in(2, 1, "a")), approved=1)


def test_a_named_version_is_changed_and_one_never_made_is_refused() -> None:
    assert base_for_turn(SHARED, asked=1, chat_id="b") == BuildOn(1)
    assert base_for_turn(SHARED, asked=9) == NoSuchVersion(9)


def test_a_chat_carries_on_from_the_newest_version_it_made() -> None:
    assert base_for_turn(SHARED, chat_id="a") == BuildOn(2)


def test_a_chat_that_made_nothing_follows_the_rule_for_a_change() -> None:
    assert base_for_turn(SHARED, chat_id="b") == MustChoose(approved=1, drafts=(2,))
    assert base_for_turn(SHARED) == MustChoose(approved=1, drafts=(2,))


def test_a_desk_that_restricts_bases_keeps_only_the_ones_the_teacher_chose() -> None:
    from calm.engine.drafting.service import DraftingService
    from calm.engine.server import Desk

    drafting = cast("DraftingService", MagicMock(spec=DraftingService))

    def desk(chosen: frozenset[tuple[str, int]] | None) -> Desk:
        return Desk(drafting=drafting, by="app", chosen=chosen)

    teacher = frozenset({("AT-1", 3)})
    assert desk(teacher).base_of("AT-1", 3) == 3
    assert desk(teacher).base_of("AT-1", 2) is None
    assert desk(teacher).base_of("AT-2", 3) is None
    assert desk(teacher).base_of("AT-1", None) is None
    assert desk(None).base_of("AT-1", 2) == 2
