"""Rater agreement as the CALM paper reports it: Gwet's AC1 and linear-weighted AC2.

Kappa-type indices collapse when nearly every score sits at 4 or 5, because the agreement they
expect by chance is then almost as high as the agreement observed. Gwet's coefficients take
chance from how spread the scores are across the categories, so they stay readable under that
ceiling (Gwet 2008). The paper prints both: the kappa family from :mod:`.instrument` and these.

Intervals resample notes, not pairs, because the two scores of a note share its rater pair and
its lesson. The seed is fixed so the printed interval is reproducible.
"""

from __future__ import annotations

import random
from collections import defaultdict
from collections.abc import Sequence
from typing import Any

from .part1 import PAIRS
from .record import Printed, Result
from .sources import Row, Sources

DECODED = "26_P2_Decoded"
SCALE = (1, 2, 3, 4, 5)
DIRECTIONS = (-1, 0, 1)
LESSON_CONTEXT = "lesson_context_alignment"
CURRICULUM = "curriculum_objective_alignment"
CALIBRATION = "adaptive_calibration"
RESAMPLES = 10_000
SEED = 20261121
LOCATION = "CALM paper, Section 5"

Pair = tuple[int, int]


def ac1(pairs: Sequence[Pair], categories: Sequence[int]) -> float:
    """Gwet's AC1 for two raters on nominal categories."""
    observed = sum(a == b for a, b in pairs) / len(pairs)
    chance = _spread(pairs, categories) / (len(categories) - 1)
    return (observed - chance) / (1 - chance)


def ac2_linear(pairs: Sequence[Pair], categories: Sequence[int]) -> float:
    """Gwet's AC2 with linear weights: a one-point disagreement counts as partial agreement."""
    span = categories[-1] - categories[0]

    def weight(a: int, b: int) -> float:
        return 1 - abs(a - b) / span

    q = len(categories)
    observed = sum(weight(a, b) for a, b in pairs) / len(pairs)
    total_weight = sum(weight(k, m) for k in categories for m in categories)
    chance = total_weight / (q * (q - 1)) * _spread(pairs, categories)
    return (observed - chance) / (1 - chance)


def _spread(pairs: Sequence[Pair], categories: Sequence[int]) -> float:
    """Sum of pi_k (1 - pi_k), where pi_k is the share of all scores in category k."""
    n = 2 * len(pairs)
    shares = [sum((a == k) + (b == k) for a, b in pairs) / n for k in categories]
    return sum(p * (1 - p) for p in shares)


def bootstrap_by_note(
    by_note: dict[str, list[Pair]], categories: Sequence[int]
) -> tuple[tuple[float, float], tuple[float, float]]:
    """95% percentile intervals for AC1 and AC2, resampling whole notes with replacement."""
    rng = random.Random(SEED)
    notes = sorted(by_note)
    first: list[float] = []
    second: list[float] = []
    for _ in range(RESAMPLES):
        drawn = [p for note in rng.choices(notes, k=len(notes)) for p in by_note[note]]
        first.append(ac1(drawn, categories))
        second.append(ac2_linear(drawn, categories))
    return _percentile_95(first), _percentile_95(second)


def _percentile_95(values: list[float]) -> tuple[float, float]:
    ordered = sorted(values)
    return ordered[int(0.025 * len(ordered))], ordered[int(0.975 * len(ordered)) - 1]


def results(sources: Sources) -> list[Result]:
    return [*_part1(sources), *_part2(sources)]


def _row(**fields: Any) -> Result:
    return Result(part="Paper", location=LOCATION, **fields)


def _part1(sources: Sources) -> list[Result]:
    doubly = [p for p in sources.sheet(PAIRS) if p["Answers"] == 2]
    printed = {
        "all three criteria": ("P1-AC-all", doubly, (".38", ".30", ".45"), ".72"),
        "lesson-context alignment": (
            "P1-AC-lesson",
            [p for p in doubly if p["Criterion"] == LESSON_CONTEXT],
            (".31", ".22", ".40"),
            ".67",
        ),
        "curriculum-objective alignment": (
            "P1-AC-curriculum",
            [p for p in doubly if p["Criterion"] == CURRICULUM],
            (".39", ".29", ".48"),
            ".73",
        ),
    }
    rows = []
    for label, (row_id, chosen, (point, low, high), weighted) in printed.items():
        by_note = _pairs_by_note(chosen)
        pairs = [p for note in by_note.values() for p in note]
        (ac1_low, ac1_high), _ = bootstrap_by_note(by_note, SCALE)
        rows.append(
            _row(
                id=row_id,
                question="Rating instrument",
                quantity=f"Gwet's AC1, {label}",
                estimate=Printed(point, ac1(pairs, SCALE)),
                interval=(Printed(low, ac1_low), Printed(high, ac1_high)),
                also=(("linear-weighted AC2", Printed(weighted, ac2_linear(pairs, SCALE))),),
                test=f"Gwet's AC1; 95% percentile bootstrap over notes, {RESAMPLES} resamples",
                unit=f"doubly rated section-criterion pair (n = {len(pairs)})",
                computed_from=PAIRS,
            )
        )
    return rows


def _pairs_by_note(pairs: list[Row]) -> dict[str, list[Pair]]:
    by_note: dict[str, list[Pair]] = defaultdict(list)
    for p in pairs:
        by_note[p["Packet"]].append((int(p["Score A"]), int(p["Score B"])))
    return by_note


def _part2(sources: Sources) -> list[Result]:
    panels = _direction_pairs(sources.sheet(DECODED))
    band = _bands(sources)
    calibration = {k: v for k, v in panels.items() if k[0] == CALIBRATION}
    needed = [v for k, v in calibration.items() if band[k[1]] in ("remediate", "reinforce")]
    extend = [v for k, v in calibration.items() if band[k[1]] == "extend"]
    printed = {
        "all criteria and states": ("P2-AC-all", list(panels.values()), "39/94", ".14"),
        "adaptive calibration, remediate and reinforce": ("P2-AC-needed", needed, "6/10", ".46"),
        "adaptive calibration, extend": ("P2-AC-extend", extend, "8/22", ".11"),
    }
    return [
        _row(
            id=row_id,
            question="Checks on the comparative judgements",
            quantity=f"Gwet's AC1 on direction of preference, {label}",
            estimate=Printed(point, ac1(pairs, DIRECTIONS)),
            also=(("same direction", Printed(same, _same_direction(pairs))),),
            test="Gwet's AC1 on P1 preferred / about the same / P0 preferred",
            unit="panel both raters answered",
            computed_from=DECODED,
        )
        for label, (row_id, pairs, same, point) in printed.items()
    ]


def _same_direction(pairs: Sequence[Pair]) -> str:
    return f"{sum(a == b for a, b in pairs)}/{len(pairs)}"


def _direction_pairs(decoded: list[Row]) -> dict[tuple[str, tuple[str, str, str]], Pair]:
    """Both raters' collapsed preference for each (criterion, state) answered twice."""
    answers: dict[tuple[str, tuple[str, str, str]], list[int]] = defaultdict(list)
    for r in decoded:
        if r["Status"] == "answered":
            state = (r["Lesson"], r["Learner"], r["Objective"])
            answers[(r["Criterion"], state)].append(int(r["Collapsed preference"]))
    return {k: (v[0], v[1]) for k, v in answers.items() if len(v) == 2}


def _bands(sources: Sources) -> dict[tuple[str, str, str], str]:
    return {
        (case["lesson"], case["student"], objective): state["mastery_band"]
        for case in sources.run()["cases"]
        for objective, state in (case.get("learner_states") or {}).items()
    }
