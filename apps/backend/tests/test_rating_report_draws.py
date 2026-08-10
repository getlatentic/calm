"""The blinded-rating report has to read every draw of a cell, not the last one.

``_scores`` keyed judgments by ``(lesson, condition)`` alone. The design generates three
repeats per cell, so judging all three and reporting them through this would have kept
whichever judgment happened to be read last and printed it as the cell's score — a run
judged on three draws would look exactly like a run judged on one, with no error and
nothing in the output to say so.
"""

from __future__ import annotations

import pytest

from experiments.h1_condition_eval.rating_report import DIMENSIONS, _margin, _mean, _scores


def _judgment(score: int) -> dict:
    return {d: {"score": score, "evidence": ["e"], "rationale": "r"} for d in DIMENSIONS}


def _fixture(scores: dict[tuple[str, int], int]) -> tuple[dict, dict]:
    """`scores` maps (condition, repeat) -> the score on every dimension."""
    key = {
        f"cand-{condition}{repeat}": {
            "candidate_id": f"cand-{condition}{repeat}",
            "lesson": "t3-w02",
            "condition": condition,
            "repeat": repeat,
        }
        for condition, repeat in scores
    }
    judged = {f"cand-{c}{r}": _judgment(score) for (c, r), score in scores.items()}
    return key, judged


def test_every_draw_of_a_cell_is_kept() -> None:
    key, judged = _fixture({("C0", 1): 2, ("C0", 2): 4, ("C0", 3): 3})
    by = _scores(judged, key)
    assert [j[DIMENSIONS[0]]["score"] for j in by[("t3-w02", "C0")]] == [2, 4, 3]


def test_draws_are_ordered_by_repeat_not_by_read_order() -> None:
    """The evidence section prints them as "draw 1/2/3"; the label has to be true."""
    key, judged = _fixture({("C0", 3): 3, ("C0", 1): 1, ("C0", 2): 2})
    by = _scores(judged, key)
    assert [j[DIMENSIONS[0]]["score"] for j in by[("t3-w02", "C0")]] == [1, 2, 3]


def test_a_cell_scores_as_the_mean_of_its_draws() -> None:
    key, judged = _fixture({("C0", 1): 2, ("C0", 2): 4, ("C0", 3): 3})
    assert _mean(_scores(judged, key), "t3-w02", "C0", DIMENSIONS[0]) == pytest.approx(3.0)


def test_the_margin_is_taken_between_the_two_means() -> None:
    """Not between two single draws — that is the noise the extra draws exist to average."""
    key, judged = _fixture(
        {("C0", 1): 2, ("C0", 2): 2, ("C0", 3): 2, ("C1", 1): 5, ("C1", 2): 3, ("C1", 3): 4}
    )
    assert _margin(_scores(judged, key), "t3-w02", DIMENSIONS[0]) == pytest.approx(2.0)


def test_a_single_draw_run_still_reports() -> None:
    """The two runs judged before this change have to keep reporting their own numbers."""
    key, judged = _fixture({("C0", 1): 3, ("C1", 1): 4})
    by = _scores(judged, key)
    assert len(by[("t3-w02", "C0")]) == 1
    assert _margin(by, "t3-w02", DIMENSIONS[0]) == pytest.approx(1.0)
