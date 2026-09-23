"""Part 1 results: the rating instrument, suitability, RQ1 and its rungs, and the model judge."""

from __future__ import annotations

from collections import defaultdict
from fractions import Fraction
from statistics import mean, stdev
from typing import Any

import krippendorff
import numpy as np
from scipy import stats

from .exact import cluster_sign_flip, icc_one_way, signed_rank
from .record import Printed, Result
from .sources import Row, Sources

LCA = "lesson_context_alignment"
QUALITY = "instructional_quality"
CURRICULUM = "curriculum_objective_alignment"
CONDITIONS = ("C0", "C1", "C2", "C3")
FAMILY = ("C1", "C2", "C3")
RAW = "10_P1_Raw"
PAIRS = "20_P1_Pairs"
GENERATION = "18_Generation_Raw"
JUDGE = "17_Judge_Raw"


def results(sources: Sources) -> list[Result]:
    ratings = [r for r in sources.sheet(RAW) if r["response_status"] == "answered"]
    pairs = [p for p in sources.sheet(PAIRS) if p["Answers"] == 2]
    return [
        *_instrument(sources, ratings, pairs),
        *_suitability(sources, ratings, pairs),
        *_alignment(sources, ratings),
        *_shares(sources, ratings, pairs),
        *_criterion_means(sources, ratings),
        *_rungs(sources, ratings),
        *_judge(sources),
    ]


def _row(**fields: Any) -> Result:
    return Result(part="Part 1", **fields)


def _share(count: int, total: int) -> str:
    return f"{count}/{total}"


def _instrument(sources: Sources, ratings: list[Row], pairs: list[Row]) -> list[Result]:
    scores = [int(r["score"]) for r in ratings]
    a = np.array([p["Score A"] for p in pairs], float)
    b = np.array([p["Score B"] for p in pairs], float)
    chance = float(sum(np.mean(a == k) * np.mean(b == k) for k in range(1, 6)))
    observed = float(np.mean(a == b))
    grid = _by_rater(pairs)
    per_criterion = {
        crit: krippendorff.alpha(reliability_data=grid[:, cols], level_of_measurement="ordinal")
        for crit, cols in _columns_by(pairs, "Criterion").items()
    }
    common = {
        "question": "Rating instrument",
        "location": sources.where("sec:the-human-instrument"),
    }
    cells = {"unit": "doubly rated cell (n = 600)", "computed_from": PAIRS, **common}
    return [
        _row(
            id="P1-I1",
            quantity="Share of the 1,212 scores at 5",
            estimate=Printed("61.2%", mean(s == 5 for s in scores)),
            also=(("at 4–5", Printed("90.8%", mean(s >= 4 for s in scores))),),
            unit="rating",
            computed_from=RAW,
            **common,
        ),
        _row(
            id="P1-I2",
            quantity="Mean score",
            estimate=Printed("4.507", mean(scores)),
            also=(("SD", Printed("0.697", stdev(scores))),),
            unit="rating",
            computed_from=RAW,
            **common,
        ),
        _row(
            id="P1-I3",
            quantity="Exact agreement",
            estimate=Printed("46.0%", observed),
            also=(("expected by chance", Printed("45.5%", chance)),),
            test="chance from each rater slot's marginal distribution",
            **cells,
        ),
        _row(
            id="P1-I4",
            quantity="Cohen's kappa",
            estimate=Printed("+0.009", (observed - chance) / (1 - chance)),
            test="Cohen's kappa, unweighted",
            **cells,
        ),
        _row(
            id="P1-I5",
            quantity="Intraclass correlation",
            estimate=Printed("+0.016", icc_one_way([list(x) for x in zip(a, b, strict=True)])),
            test="ICC(1), one-way random effects",
            **cells,
        ),
        _row(
            id="P1-I6",
            quantity="Krippendorff's alpha",
            estimate=Printed(
                "-0.003", krippendorff.alpha(reliability_data=grid, level_of_measurement="ordinal")
            ),
            test="Krippendorff's alpha, ordinal metric",
            note="per criterion "
            + ", ".join(f"{k} {v:+.3f}" for k, v in sorted(per_criterion.items())),
            **cells,
        ),
    ]


def _by_rater(pairs: list[Row]) -> np.ndarray:
    raters = sorted({p["Rater A"] for p in pairs} | {p["Rater B"] for p in pairs})
    grid = np.full((len(raters), len(pairs)), np.nan)
    for column, pair in enumerate(pairs):
        grid[raters.index(pair["Rater A"]), column] = pair["Score A"]
        grid[raters.index(pair["Rater B"]), column] = pair["Score B"]
    return grid


def _columns_by(pairs: list[Row], key: str) -> dict[str, list[int]]:
    columns: dict[str, list[int]] = defaultdict(list)
    for index, pair in enumerate(pairs):
        columns[pair[key]].append(index)
    return columns


def favourable(ratings: list[Row], criterion: str, conditions: tuple[str, ...]) -> tuple[int, int]:
    chosen = [r for r in ratings if r["criterion_id"] == criterion and r["condition"] in conditions]
    return sum(int(r["score"]) >= 4 for r in chosen), len(chosen)


def both_favourable(
    pairs: list[Row], criterion: str, conditions: tuple[str, ...]
) -> tuple[int, int]:
    chosen = [p for p in pairs if p["Criterion"] == criterion and p["Condition"] in conditions]
    return sum(p["Both 4–5"] for p in chosen), len(chosen)


def _suitability(sources: Sources, ratings: list[Row], pairs: list[Row]) -> list[Result]:
    count, rated = favourable(ratings, QUALITY, ("C3",))
    both, sections = both_favourable(pairs, QUALITY, ("C3",))
    c3 = [
        int(r["score"]) for r in ratings if r["criterion_id"] == QUALITY and r["condition"] == "C3"
    ]
    common = {"question": "Suitability check", "location": sources.where("sec:rq1-suitability")}
    return [
        _row(
            id="P1-S1",
            quantity="C3 instructional-quality ratings at 4–5",
            estimate=Printed("95/101", _share(count, rated)),
            also=(
                ("share", Printed("94.1%", count / rated)),
                ("at 1–2", Printed("0", sum(s <= 2 for s in c3))),
                ("raw mean", Printed("4.61", mean(c3))),
            ),
            unit="rating",
            computed_from=RAW,
            **common,
        ),
        _row(
            id="P1-S2",
            quantity="C3 sections both raters favourable",
            estimate=Printed("44/50", _share(both, sections)),
            also=(("share", Printed("88.0%", both / sections)),),
            unit="doubly rated section",
            computed_from=PAIRS,
            **common,
        ),
    ]


def objective_scores(ratings: list[Row]) -> tuple[dict[tuple[str, str], Fraction], dict[str, str]]:
    """Objective-by-condition lesson-context means: raters averaged within a draw, then draws."""
    cells: dict[tuple[str, str], dict[int, list[Fraction]]] = defaultdict(lambda: defaultdict(list))
    lesson_of: dict[str, str] = {}
    for r in ratings:
        if r["criterion_id"] == LCA:
            cells[(r["objective_id"], r["condition"])][r["draw"]].append(Fraction(int(r["score"])))
            lesson_of[r["objective_id"]] = r["lesson_id"]
    scores = {
        key: sum((sum(v, Fraction(0)) / len(v) for v in draws.values()), Fraction(0)) / len(draws)
        for key, draws in cells.items()
    }
    return scores, lesson_of


CONTRASTS = {
    "H1a": ("C1 − C0", ("C1",)),
    "H1b": ("plan-driven family (C1–C3) − C0", FAMILY),
    "H1c": ("C3 − C0", ("C3",)),
}
#: effect, objective-level p, cluster p, within-lesson ICC, t interval, and the objectives moved.
PRINTED = {
    "H1a": ("+0.098", ".2520", ".2188", "+.067", ("-0.13", "+0.33"), ("8", "9")),
    "H1b": ("+0.239", ".0350", ".0625", "-.162", ("+0.00", "+0.48"), None),
    "H1c": ("+0.333", ".0136", ".0313", "-.400", ("+0.07", "+0.60"), ("11", None)),
}


def contrast(
    scores: dict[tuple[str, str], Fraction], objective: str, arms: tuple[str, ...]
) -> Fraction:
    return (
        sum((scores[(objective, c)] for c in arms), Fraction(0)) / len(arms)
        - scores[(objective, "C0")]
    )


def _alignment(sources: Sources, ratings: list[Row]) -> list[Result]:
    scores, lesson_of = objective_scores(ratings)
    objectives = sorted(lesson_of)
    where = sources.where("sec:rq2-alignment", "tab:human-contrasts")
    means = [float(mean(scores[(o, c)] for o in objectives)) for c in CONDITIONS]
    rows = [
        _row(
            id="P1-A0",
            question="RQ1",
            quantity="Objective-level lesson-context mean, C0",
            estimate=Printed("4.245", means[0]),
            also=tuple(
                (c, Printed(t, m))
                for c, t, m in zip(FAMILY, ("4.343", "4.529", "4.578"), means[1:], strict=True)
            ),
            unit=f"objective (n = {len(objectives)})",
            location=where,
            computed_from=RAW,
        ),
    ]
    for name, (label, arms) in CONTRASTS.items():
        diffs = [contrast(scores, o, arms) for o in objectives]
        rows += _contrast(name, label, diffs, [lesson_of[o] for o in objectives], where)
    return rows


def _contrast(
    name: str, label: str, diffs: list[Fraction], lessons: list[str], where: str
) -> list[Result]:
    effect, p_obj, p_cluster, icc, (low, high), moved = PRINTED[name]
    p, n = signed_rank(diffs)
    by_lesson: dict[str, list[Fraction]] = defaultdict(list)
    for lesson, difference in zip(lessons, diffs, strict=True):
        by_lesson[lesson].append(difference)
    floats = [float(d) for d in diffs]
    low_t, high_t = stats.t.interval(
        0.95, len(floats) - 1, loc=mean(floats), scale=stats.sem(floats)
    )
    up, down = sum(d > 0 for d in diffs), sum(d < 0 for d in diffs)
    counts: tuple[tuple[str, Printed], ...] = ()
    if moved:
        counts = (("objectives up", Printed(moved[0], str(up))),) + (
            (("down", Printed(moved[1], str(down))),) if moved[1] else ()
        )
    common = {"question": f"RQ1, {name}", "location": where, "computed_from": RAW}
    estimate = Printed(effect, float(mean(diffs)))
    return [
        _row(
            id=f"P1-{name}",
            quantity=f"{label}, lesson-context alignment",
            estimate=estimate,
            p=Printed(p_obj, p),
            sidedness="one-sided",
            test="exact Wilcoxon signed-rank; zeros dropped, midranks, exact ties",
            unit=f"objective (n = {n} non-zero of {len(diffs)})",
            also=counts,
            note=f"two-sided {2 * p:.4f}",
            **common,
        ),
        _row(
            id=f"P1-{name}-cluster",
            quantity=f"{label}, lesson-cluster check",
            estimate=estimate,
            p=Printed(p_cluster, cluster_sign_flip(by_lesson)),
            sidedness="one-sided",
            test="sign-flip of every objective of a lesson together, 64 assignments",
            unit="lesson (n = 6)",
            **common,
        ),
        _row(
            id=f"P1-{name}-icc",
            quantity=f"{label}, within-lesson ICC of the differences",
            estimate=Printed(icc, icc_one_way([[float(x) for x in v] for v in by_lesson.values()])),
            test="ICC(1)",
            unit="objective within lesson",
            **common,
        ),
        _row(
            id=f"P1-{name}-t",
            quantity=f"{label}, 95% interval",
            estimate=estimate,
            interval=(Printed(low, low_t), Printed(high, high_t)),
            test="Student's t on the objective differences",
            unit=f"objective (n = {len(diffs)})",
            **common,
        ),
    ]


SHARES = {
    "C0": ("81/100", "33/49"),
    "C1": ("85/101", "36/50"),
    "C2": ("94/102", "43/51"),
    "C3": ("94/102", "44/51"),
}


def _shares(sources: Sources, ratings: list[Row], pairs: list[Row]) -> list[Result]:
    common = {
        "question": "RQ1, observed form",
        "location": sources.where("sec:rq2-alignment", "tab:favourable-shares"),
    }
    rows = []
    for condition, (ratings_text, sections_text) in SHARES.items():
        count, total = favourable(ratings, LCA, (condition,))
        both, sections = both_favourable(pairs, LCA, (condition,))
        rows.append(
            _row(
                id=f"P1-F-{condition}",
                quantity=f"{condition} lesson-context ratings at 4–5",
                estimate=Printed(ratings_text, _share(count, total)),
                also=(
                    ("sections both favourable", Printed(sections_text, _share(both, sections))),
                ),
                unit="rating; doubly rated section",
                computed_from=f"{RAW}; {PAIRS}",
                **common,
            )
        )
    for key, arms, ratings_p, sections_p, points in (
        ("C3", ("C3",), ".023", ".033", ("11.2", "18.9")),
        ("family", FAMILY, ".036", ".075", ("8.5", "13.6")),
    ):
        rows += [
            _fisher(
                f"P1-F-{key}-ratings",
                f"{key} − C0, favourable ratings (points)",
                points[0],
                ratings_p,
                favourable(ratings, LCA, arms),
                favourable(ratings, LCA, ("C0",)),
                "rating",
                RAW,
                common,
            ),
            _fisher(
                f"P1-F-{key}-sections",
                f"{key} − C0, sections both favourable (points)",
                points[1],
                sections_p,
                both_favourable(pairs, LCA, arms),
                both_favourable(pairs, LCA, ("C0",)),
                "doubly rated section",
                PAIRS,
                common,
            ),
        ]
    return rows + _lesson_shares(ratings, common)


def _fisher(
    id_: str,
    quantity: str,
    points: str,
    printed_p: str,
    arm: tuple[int, int],
    base: tuple[int, int],
    unit: str,
    source: str,
    common: dict[str, str],
) -> Result:
    (a, n), (b, m) = arm, base
    return _row(
        id=id_,
        quantity=quantity,
        estimate=Printed(points, (a / n - b / m) * 100),
        p=Printed(printed_p, stats.fisher_exact([[a, n - a], [b, m - b]]).pvalue),
        sidedness="two-sided",
        test="Fisher's exact test",
        unit=f"{unit}; descriptive, nominal p",
        computed_from=source,
        **common,
    )


def _lesson_shares(ratings: list[Row], common: dict[str, str]) -> list[Result]:
    tally: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    for r in ratings:
        if r["criterion_id"] == LCA:
            cell = tally[(r["lesson_id"], r["condition"])]
            cell[0] += int(r["score"]) >= 4
            cell[1] += 1
    lessons = sorted({lesson for lesson, _ in tally})
    share = {key: Fraction(*value) for key, value in tally.items()}
    rows = []
    for key, points, arms in (("C3", "8.6", ("C3",)), ("family", "6.3", FAMILY)):
        diffs = [
            sum((share[(lesson, c)] for c in arms), Fraction(0)) / len(arms) - share[(lesson, "C0")]
            for lesson in lessons
        ]
        p, n = signed_rank(diffs)
        rows.append(
            _row(
                id=f"P1-F-{key}-lessons",
                quantity=f"{key} − C0, favourable share with the lesson as unit (points)",
                estimate=Printed(points, float(mean(diffs)) * 100),
                p=Printed(".313", 2 * p),
                sidedness="two-sided",
                test="exact Wilcoxon signed-rank",
                unit=f"lesson (n = {n} non-zero of 6)",
                computed_from=RAW,
                **common,
            )
        )
    return rows


CRITERION_MEANS = {
    CURRICULUM: ("0.119", ("4.475", "4.495", "4.594", "4.574")),
    LCA: ("0.318", ("4.260", "4.337", "4.529", "4.578")),
    QUALITY: ("0.104", ("4.510", "4.584", "4.535", "4.614")),
    "all three pooled": ("0.174", ("4.415", "4.472", "4.553", "4.589")),
}


def _criterion_means(sources: Sources, ratings: list[Row]) -> list[Result]:
    where = sources.where("sec:rq2-alignment", "tab:criteria-means")
    rows = []
    for criterion, (spread, printed) in CRITERION_MEANS.items():
        chosen = [
            r for r in ratings if criterion.startswith("all") or r["criterion_id"] == criterion
        ]
        means = [mean(int(r["score"]) for r in chosen if r["condition"] == c) for c in CONDITIONS]
        rows.append(
            _row(
                id=f"P1-M-{criterion.split()[0]}",
                question="RQ1, every criterion",
                quantity=f"Range of condition means, {criterion}",
                estimate=Printed(spread, max(means) - min(means)),
                also=tuple(
                    (c, Printed(t, m)) for c, t, m in zip(CONDITIONS, printed, means, strict=True)
                ),
                unit="rating",
                location=where,
                computed_from=RAW,
            )
        )
    return rows


def _rungs(sources: Sources, ratings: list[Row]) -> list[Result]:
    scores, lesson_of = objective_scores(ratings)
    objectives = sorted(lesson_of)
    common = {
        "question": "Rung increments",
        "location": sources.where("sec:what-the-component-rungs-did-and-d"),
    }
    rows = [
        _row(
            id=f"P1-R{index}",
            quantity=f"{upper} − {lower}, objective level",
            estimate=Printed(
                printed, float(mean(scores[(o, upper)] - scores[(o, lower)] for o in objectives))
            ),
            test="none; not tested separately",
            unit="objective",
            computed_from=RAW,
            **common,
        )
        for index, (printed, upper, lower) in enumerate(
            (("+0.098", "C1", "C0"), ("+0.186", "C2", "C1"), ("+0.049", "C3", "C2")), start=1
        )
    ]
    generation = sources.sheet(GENERATION)
    references = {
        c: sum(g["blocks_with_source_refs"] for g in generation if g["condition"] == c)
        for c in ("C2", "C3")
    }
    c3 = [g for g in generation if g["condition"] == "C3"]
    rows += [
        _row(
            id="P1-R4",
            quantity="Blocks carrying an explicit source reference, C2",
            estimate=Printed("168", str(references["C2"])),
            also=(("C3", Printed("157", str(references["C3"]))),),
            unit="block",
            computed_from=GENERATION,
            **common,
        ),
        _row(
            id="P1-R5",
            quantity="C3 packs on which validation closed",
            estimate=Printed("6", str(sum(bool(g["passed"]) for g in c3))),
            unit=f"pack (of {len(c3)})",
            computed_from=GENERATION,
            **common,
        ),
    ]
    return rows


def _judge(sources: Sources) -> list[Result]:
    judge = sources.sheet(JUDGE)
    by_lesson: dict[tuple[str, str], list[int]] = defaultdict(list)
    for r in judge:
        if r["dimension"] == "taught_lesson_alignment":
            by_lesson[(r["lesson"], r["condition"])].append(int(r["score"]))
    lessons = sorted({lesson for lesson, _ in by_lesson})
    means = {key: Fraction(sum(v), len(v)) for key, v in by_lesson.items()}
    family = [
        sum((means[(lesson, c)] for c in FAMILY), Fraction(0)) / 3 - means[(lesson, "C0")]
        for lesson in lessons
    ]
    c3 = [means[(lesson, "C3")] - means[(lesson, "C0")] for lesson in lessons]
    passes: dict[tuple[str, str], dict[str, int]] = defaultdict(dict)
    for r in judge:
        passes[(r["candidate_id"], r["dimension"])][r["pass"]] = int(r["score"])
    paired = [v for v in passes.values() if {"a", "b"} <= v.keys()]
    common = {
        "question": "Model judge (supplementary)",
        "location": sources.where("sec:the-model-judge"),
        "computed_from": JUDGE,
    }
    lesson_test = {
        "sidedness": "two-sided",
        "test": "exact Wilcoxon signed-rank",
        "unit": "lesson (n = 6)",
    }
    return [
        _row(
            id="P1-J1",
            quantity="Family − C0, judge's lesson alignment",
            estimate=Printed("+0.750", float(mean(family))),
            p=Printed(".031", 2 * signed_rank(family)[0]),
            **lesson_test,
            **common,
        ),
        _row(
            id="P1-J2",
            quantity="C3 − C0, judge's lesson alignment",
            estimate=Printed("+0.750", float(mean(c3))),
            p=Printed(".063", 2 * signed_rank(c3)[0]),
            **lesson_test,
            **common,
        ),
        _row(
            id="P1-J3",
            quantity="Judge scores identical across the two passes",
            estimate=Printed("92.4%", mean(v["a"] == v["b"] for v in paired)),
            also=(
                (
                    "mean absolute movement",
                    Printed("0.076", mean(abs(v["a"] - v["b"]) for v in paired)),
                ),
            ),
            unit=f"paired score (n = {len(paired)})",
            **common,
        ),
    ]
