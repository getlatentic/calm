"""A lesson's study results are described faithfully: means by condition, choices counted."""

from __future__ import annotations

from app.domains.evaluation.application.study_results import (
    ChoiceCount,
    ConditionMean,
    objective_means,
    part_1_means,
    part_2_counts,
)


def test_each_condition_and_criterion_is_averaged_over_its_own_scores() -> None:
    means = part_1_means(
        [("C3", "quality", 5), ("C3", "quality", 4), ("C0", "quality", 2), ("C3", "fit", 3)]
    )

    assert means == [
        ConditionMean("C0", "quality", 2.0, 1),
        ConditionMean("C3", "fit", 3.0, 1),
        ConditionMean("C3", "quality", 4.5, 2),
    ]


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
