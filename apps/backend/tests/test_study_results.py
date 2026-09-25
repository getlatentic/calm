"""A lesson's study results are described faithfully: means by condition, choices counted."""

from __future__ import annotations

from app.domains.evaluation.application.study_results import (
    ChoiceCount,
    ConditionMean,
    RatedScore,
    objective_means,
    part_1_means,
    part_2_counts,
)


def _score(condition: str, criterion: str, score: int, note: str = "n1", rater: str = "r1"):
    return RatedScore(condition, criterion, score, (note, "lo1"), rater)


def test_each_condition_and_criterion_is_described_over_its_own_scores() -> None:
    means = part_1_means(
        [
            _score("C3", "quality", 5),
            _score("C3", "quality", 4, note="n2"),
            _score("C0", "quality", 2),
            _score("C3", "fit", 3),
        ]
    )

    assert [(m.condition, m.criterion_id, m.mean, m.n, m.score_counts) for m in means] == [
        ("C0", "quality", 2.0, 1, [0, 1, 0, 0, 0]),
        ("C3", "fit", 3.0, 1, [0, 0, 1, 0, 0]),
        ("C3", "quality", 4.5, 2, [0, 0, 0, 1, 1]),
    ]


def test_a_cell_is_favourable_for_both_raters_only_when_each_scored_it_four_or_more() -> None:
    (mean,) = part_1_means(
        [
            _score("C3", "fit", 5, note="n1", rater="r1"),
            _score("C3", "fit", 4, note="n1", rater="r2"),
            _score("C3", "fit", 5, note="n2", rater="r1"),
            _score("C3", "fit", 3, note="n2", rater="r2"),
            _score("C3", "fit", 5, note="n3", rater="r1"),
        ]
    )

    assert (mean.double_rated, mean.both_favourable) == (2, 1)
    assert mean == ConditionMean(
        "C3", "fit", 4.4, 5, [0, 0, 1, 1, 3], double_rated=2, both_favourable=1
    )


def test_each_comparison_is_counted_by_the_note_favoured_and_how_strongly() -> None:
    counts = part_2_counts(
        [
            ("calibration", "B clearly better", "P1"),
            ("calibration", "A clearly better", "P1"),
            ("calibration", "A slightly better", "P0"),
            ("calibration", "About the same", "neither"),
        ]
    )

    assert counts == [
        ChoiceCount("calibration", "P0", "slightly", 1),
        ChoiceCount("calibration", "P1", "clearly", 2),
        ChoiceCount("calibration", "neither", None, 1),
    ]


def test_each_objective_is_one_data_point_per_condition() -> None:
    means = objective_means(
        [
            ("study-t3-w05", "lo1", "C0", 3),
            ("study-t3-w05", "lo1", "C0", 5),
            ("study-t3-w05", "lo1", "C3", 5),
            ("study-t3-w06", "lo1", "C0", 2),
        ],
        {"lo1": "identify properties"},
    )

    assert [(m.lesson, m.objective_id, m.condition, m.mean, m.n) for m in means] == [
        ("study-t3-w05", "lo1", "C0", 4.0, 2),
        ("study-t3-w05", "lo1", "C3", 5.0, 1),
        ("study-t3-w06", "lo1", "C0", 2.0, 1),
    ]
    assert means[0].objective_text == "identify properties"
