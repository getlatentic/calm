"""Appendix D results: the omnibus, the crossed mixed model, pack length, generation
variability, and the checks on the comparative judgements."""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from fractions import Fraction
from statistics import mean
from typing import Any

from scipy import stats

from .exact import signed_rank_two_sided
from .part1 import contrast, objective_scores
from .record import CARRIED, NOT_RECOMPUTED, Printed, Result
from .sources import Row, Sources

CONDITIONS = ("C0", "C1", "C2", "C3")
RAW = "10_P1_Raw"
DECODED = "26_P2_Decoded"
P2_RAW = "12_P2_Raw"
#: Sheet 44 under its archive name; the register reads the one figure it still carries.
ARCHIVED_STATISTICS = "44_Archive_Reported_Statistics"


def results(sources: Sources) -> list[Result]:
    ratings = [r for r in sources.sheet(RAW) if r["response_status"] == "answered"]
    return [
        *_omnibus(sources, ratings),
        *_mixed_model(sources),
        *_procedures(sources, ratings),
        *_length(sources, ratings),
        *_replicates(sources),
        *_consistency(sources),
        *_side(sources),
        *_allocation(sources),
    ]


def _row(**fields: Any) -> Result:
    return Result(part="Appendix D", **fields)


def _omnibus(sources: Sources, ratings: list[Row]) -> list[Result]:
    lessons = sorted({r["lesson_id"] for r in ratings})
    means = {
        (lesson, condition): Fraction(sum(scores), len(scores))
        for lesson in lessons
        for condition in CONDITIONS
        if (
            scores := [
                int(r["score"])
                for r in ratings
                if r["lesson_id"] == lesson and r["condition"] == condition
            ]
        )
    }
    friedman = stats.friedmanchisquare(
        *[[float(means[(lesson, c)]) for lesson in lessons] for c in CONDITIONS]
    )
    raw = [
        signed_rank_two_sided([means[(lesson, b)] - means[(lesson, a)] for lesson in lessons])
        for a, b in zip(CONDITIONS, CONDITIONS[1:], strict=False)
    ]
    holm = _holm(raw)
    common = {
        "question": "Omnibus and corrected family",
        "location": sources.where("app:omnibus"),
        "computed_from": RAW,
        "unit": "lesson (n = 6), secondary pooled measure",
    }
    return [
        _row(
            id="D-O1",
            quantity="Friedman chi-square across the four conditions",
            estimate=Printed("3.000", friedman.statistic),
            p=Printed(".392", friedman.pvalue),
            sidedness="omnibus",
            test="Friedman test",
            also=(("Kendall's W", Printed("0.167", friedman.statistic / (len(lessons) * 3))),),
            **common,
        ),
        _row(
            id="D-O2",
            quantity="Holm-adjusted p, three adjacent contrasts (largest raw p shown)",
            estimate=Printed("1.000", min(holm)),
            test="exact Wilcoxon signed-rank, Holm step-down",
            note="every adjusted p is " + ", ".join(f"{p:.3f}" for p in holm),
            **common,
        ),
        _row(
            id="D-O3",
            quantity="C3 − C0, pooled lesson-level mean difference",
            estimate=Printed(
                "+0.145",
                float(mean(means[(lesson, "C3")] - means[(lesson, "C0")] for lesson in lessons)),
            ),
            **common,
        ),
    ]


def _holm(raw: list[float]) -> list[float]:
    order = sorted(range(len(raw)), key=lambda index: raw[index])
    adjusted, running = [0.0] * len(raw), 0.0
    for rank, index in enumerate(order):
        running = max(running, min(1.0, (len(raw) - rank) * raw[index]))
        adjusted[index] = running
    return adjusted


#: What Appendix D prints for each fit, against the lines of the recorded model output.
MODEL_PRINTED = {
    "secondary": {
        "C1": ("+0.058", "-0.182", "+0.299", "0.634"),
        "C2": ("+0.104", "-0.137", "+0.345", "0.398"),
        "C3": ("+0.153", "-0.088", "+0.394", "0.213"),
    },
    "primary": {
        "C1": ("+0.072", "-0.257", "+0.401", ".669"),
        "C2": ("+0.250", "-0.080", "+0.580", ".138"),
        "C3": ("+0.308", "-0.021", "+0.637", ".067"),
    },
}
SHARES_PRINTED = {
    "secondary": (
        ("residual", "70.9%"),
        ("rater", "12.4%"),
        ("packet", "8.8%"),
        ("lesson", "4.4%"),
        ("rater_by_condition", "2.8%"),
        ("objective", "0.8%"),
    ),
    "primary": (
        ("residual", "76.8%"),
        ("rater", "7.5%"),
        ("rater_by_condition", "5.7%"),
        ("lesson", "4.4%"),
        ("packet", "3.1%"),
        ("objective", "2.5%"),
    ),
}


def _mixed_model(sources: Sources) -> list[Result]:
    text = sources.mixed_model_text()
    fits = {
        "secondary": _block(text, "secondary pooled measure"),
        "primary": _block(text, "primary endpoint"),
    }
    source = sources.mixed_model.name
    rows = []
    for fit, block in fits.items():
        table = "tab:mixed-model" if fit == "secondary" else "tab:mixed-model-primary"
        common = {
            "question": f"Crossed mixed model, {fit} measure",
            "status": CARRIED,
            "computed_from": source,
            "location": sources.where("app:mixed-model", table),
            "test": "crossed random effects, REML",
        }
        for condition, (effect, low, high, p) in MODEL_PRINTED[fit].items():
            found = re.search(
                rf"{condition} − C0 = ([+-][\d.]+)\s+95% CI "
                rf"\[([-+\d.]+), ([-+\d.]+)\]\s+p = ([\d.]+)",
                block,
            )
            values = [float(v) for v in found.groups()] if found else [None] * 4
            rows.append(
                _row(
                    id=f"D-M-{fit}-{condition}",
                    quantity=f"{condition} − C0",
                    estimate=Printed(effect, values[0]),
                    interval=(Printed(low, values[1]), Printed(high, values[2])),
                    p=Printed(p, values[3]),
                    sidedness="two-sided",
                    unit="rating (1,212)" if fit == "secondary" else "rating (405)",
                    **common,
                )
            )
        shares = tuple(
            (name, Printed(printed, _share(block, name))) for name, printed in SHARES_PRINTED[fit]
        )
        rows.append(
            _row(
                id=f"D-M-{fit}-variance",
                quantity="Share of variance by component",
                estimate=shares[0][1],
                also=shares[1:],
                unit="variance component",
                **common,
            )
        )
    primary = fits["primary"]
    rows.append(
        _row(
            id="D-M-mde",
            question="Crossed mixed model, primary endpoint",
            status=CARRIED,
            computed_from=source,
            location=sources.where("app:mixed-model"),
            quantity="Minimum detectable effect, 80% power, two-sided",
            estimate=Printed("0.47", _number(primary, r"minimum detectable effect ([\d.]+)")),
            also=(
                (
                    "standard error of C3 − C0",
                    Printed("0.168", _number(primary, r"SE of C3 − C0 ([\d.]+)")),
                ),
                (
                    "converged log-likelihood",
                    Printed("-443.22", _number(primary, r"log-likelihood (-[\d.]+)")),
                ),
            ),
            unit="scale point",
        )
    )
    rows.append(
        _row(
            id="D-M-refits",
            question="Crossed mixed model, secondary measure",
            status=NOT_RECOMPUTED,
            location=sources.where("app:mixed-model"),
            quantity="Refits without the boundary components; C3 − C0 without rater-by-condition",
            estimate=Printed("+0.153", None),
            interval=(Printed("-0.017", None), Printed("+0.325", None)),
            note="the recorded output holds only the reported fits",
        )
    )
    return rows


def _procedures(sources: Sources, ratings: list[Row]) -> list[Result]:
    """H1c under the analyses Appendix D sets beside the objective-level test."""
    scores, lesson_of = objective_scores(ratings)
    by_lesson: dict[str, list[Fraction]] = defaultdict(list)
    for objective, lesson in lesson_of.items():
        by_lesson[lesson].append(contrast(scores, objective, ("C3",)))
    lesson_weighted = mean(float(mean(values)) for values in by_lesson.values())
    bootstrap = next(
        r
        for r in sources.sheet(ARCHIVED_STATISTICS)
        if r["Contrast / quantity"] == "C3 − C0" and r["Method"] == "Packet cluster bootstrap"
    )
    common = {
        "question": "RQ1, H1c under other procedures",
        "location": sources.where("app:mixed-model"),
    }
    return [
        _row(
            id="D-H1c-lessons",
            quantity="C3 − C0 with lessons, not objectives, weighted equally",
            estimate=Printed("+0.299", lesson_weighted),
            unit="lesson (n = 6)",
            computed_from=RAW,
            **common,
        ),
        _row(
            id="D-H1c-bootstrap",
            quantity="C3 − C0 under the packet bootstrap",
            estimate=Printed("+0.283", float(bootstrap["Estimate"])),
            status=CARRIED,
            computed_from=f"{ARCHIVED_STATISTICS} (investigator-reported, 20,000 packet "
            "resamples; not rerun)",
            unit="packet",
            **common,
        ),
    ]


def _block(text: str, heading: str) -> str:
    """The lines under one fit's heading, up to the next heading."""
    start = text.index(heading)
    end = text.find("\n──", start)
    return text[start : end if end != -1 else len(text)]


def _share(block: str, name: str) -> float | None:
    found = re.search(rf"^\s+{name}\s+([\d.]+)%", block, re.MULTILINE)
    return float(found.group(1)) / 100 if found else None


def _number(block: str, pattern: str) -> float | None:
    found = re.search(pattern, block)
    return float(found.group(1)) if found else None


def _length(sources: Sources, ratings: list[Row]) -> list[Result]:
    generation = sources.sheet("18_Generation_Raw")
    chars = [mean(g["chars"] for g in generation if g["condition"] == c) for c in CONDITIONS]
    alignment: dict[tuple[str, str, int], list[int]] = defaultdict(list)
    for r in ratings:
        if r["criterion_id"] == "lesson_context_alignment":
            alignment[(r["lesson_id"], r["condition"], r["draw"])].append(int(r["score"]))
    lengths = [g["chars"] for g in generation]
    scores = [mean(alignment[(g["lesson"], g["condition"], g["repeat"])]) for g in generation]
    common = {"question": "Pack length", "location": sources.where("app:pack-length")}
    return [
        _row(
            id="D-L1",
            quantity="Mean pack length, C0 (characters)",
            estimate=Printed("8,422", chars[0]),
            also=tuple(
                (c, Printed(t, v))
                for c, t, v in zip(
                    CONDITIONS[1:], ("6,685", "6,587", "6,203"), chars[1:], strict=True
                )
            ),
            unit="pack (n = 72)",
            computed_from="18_Generation_Raw",
            **common,
        ),
        _row(
            id="D-L2",
            quantity="Length against mean lesson-context alignment",
            estimate=Printed("-0.05", stats.spearmanr(lengths, scores).statistic),
            test="Spearman rank correlation",
            unit="pack (n = 72)",
            computed_from=f"18_Generation_Raw; {RAW}",
            **common,
        ),
        _row(
            id="D-L3",
            quantity="C3 − C0 with pack length in the crossed model",
            estimate=Printed("+0.290", None),
            interval=(Printed("-0.067", None), Printed("+0.647", None)),
            p=Printed(".112", None),
            status=NOT_RECOMPUTED,
            also=(("length coefficient per thousand characters", Printed("-0.007", None)),),
            note="the recorded model output does not include the length-adjusted fit",
            **common,
        ),
    ]


REPLICATES = {
    ("t3-w02", "lo-t3w02-01"): ("6", "-174", "+857", "-0.67", "+0.83"),
    ("t3-w05", "lo-t3w05-02"): ("4", "-1306", "-856", "-1.00", "+0.17"),
    ("t2-w09", "lo-t2w09-01"): ("3", "-949", "-463", "-0.80", "-0.50"),
    ("t3-w02", "lo-t3w02-03"): ("3", "+99", "+2541", "+0.50", "+0.67"),
}


def _replicates(sources: Sources) -> list[Result]:
    sections: dict[tuple[str, str, str, str], list[Any]] = defaultdict(list)
    groups: dict[tuple[str, str], dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for case in sources.run()["cases"]:
        for section in case["sections"]:
            sections[
                (case["lesson"], case["student"], case["condition"], section["lesson_objective_id"])
            ].append(section)
        if case["condition"] == "P1":
            for objective, state in (case.get("learner_states") or {}).items():
                groups[(case["lesson"], objective)][json.dumps(state, sort_keys=True)].append(
                    case["student"]
                )
    cells: dict[tuple[str, str, str], list[int]] = defaultdict(list)
    for r in sources.sheet(DECODED):
        if r["Status"] == "answered":
            cells[(r["Lesson"], r["Learner"], r["Objective"])].append(
                int(r["Collapsed preference"])
            )
    preference = {key: mean(values) for key, values in cells.items()}
    rows = []
    for (lesson, objective), (learners, low, high, pref_low, pref_high) in REPLICATES.items():
        members = max(groups[(lesson, objective)].values(), key=len)
        documents = {
            json.dumps(sections[(lesson, s, "P1", objective)], sort_keys=True) for s in members
        }
        lengths = [
            _characters(sections[(lesson, s, "P1", objective)])
            - _characters(sections[(lesson, s, "P0", objective)])
            for s in members
        ]
        prefs = [
            preference[(lesson, s, objective)]
            for s in members
            if (lesson, s, objective) in preference
        ]
        matched = (min(lengths), max(lengths)) == (int(low), int(high))
        rows.append(
            _row(
                id=f"D-V-{lesson}-{objective[-2:]}",
                question="Generation from identical learner states",
                quantity=f"{lesson}, objective {int(objective[-2:])}: learners sharing one state",
                estimate=Printed(learners, str(len(members))),
                also=(
                    ("distinct documents", Printed(learners, str(len(documents)))),
                    ("length change, lowest", Printed(low, min(lengths) if matched else None)),
                    ("highest", Printed(high, max(lengths) if matched else None)),
                    ("preference, lowest", Printed(pref_low, min(prefs))),
                    ("highest", Printed(pref_high, max(prefs))),
                ),
                unit="learner",
                location=sources.where("app:generation-variability", "tab:replicates"),
                computed_from=f"run record; {DECODED}",
                note="preference is the mean of the -1/0/+1 direction over the panel's answered "
                "cells. "
                + (
                    ""
                    if matched
                    else f"length change recomputed as {min(lengths):+d} to {max(lengths):+d} "
                    "from the published run record's text fields; the printed range's "
                    "measure is not recorded"
                ),
            )
        )
    return rows


def _characters(value: Any) -> int:
    """Characters across every string field: the measure that reproduces the printed ranges."""
    if isinstance(value, str):
        return len(value)
    if isinstance(value, dict):
        return sum(_characters(v) for v in value.values())
    if isinstance(value, list):
        return sum(_characters(v) for v in value)
    return 0


CONSISTENCY = {
    "learner_evidence_alignment": ("32", "8", "14", "12", "6"),
    "adaptive_calibration": ("32", "8", "14", "7", "11"),
    "instructional_integrity": ("30", "8", "11", "16", "3"),
}


def _consistency(sources: Sources) -> list[Result]:
    panels: dict[tuple[str, str], list[int]] = defaultdict(list)
    for r in sources.sheet(DECODED):
        if r["Status"] == "answered":
            panels[(r["Criterion"], r["Panel"])].append(int(r["Signed preference"]))
    rows = []
    for criterion, (n, identical, agree, one_equal, opposite) in CONSISTENCY.items():
        pairs = [v for (c, _), v in panels.items() if c == criterion and len(v) == 2]
        signs = [(_sign(a), _sign(b)) for a, b in pairs]
        rows.append(
            _row(
                id=f"D-C-{criterion.split('_')[0]}",
                question="Checks on the comparative judgements",
                quantity=f"{criterion}: panels both raters answered",
                estimate=Printed(n, str(len(pairs))),
                also=(
                    ("identical", Printed(identical, str(sum(a == b for a, b in pairs)))),
                    ("same direction", Printed(agree, str(sum(x == y for x, y in signs)))),
                    (
                        "one judged equal",
                        Printed(one_equal, str(sum((x == 0) != (y == 0) for x, y in signs))),
                    ),
                    ("opposite", Printed(opposite, str(sum(x * y < 0 for x, y in signs)))),
                ),
                unit="doubly answered panel",
                computed_from=DECODED,
                location=sources.where("app:comparative-checks", "tab:comparative-consistency"),
            )
        )
    return rows


def _sign(value: int) -> int:
    return (value > 0) - (value < 0)


def _side(sources: Sources) -> list[Result]:
    decoded = {r["Judgement ID"]: r for r in sources.sheet(DECODED)}
    answered = [r for r in sources.sheet(P2_RAW) if r["response_status"] == "answered"]
    side = {r["judgement_id"]: "A" if r["condition_a"] == "P1" else "B" for r in answered}
    score = {k: int(decoded[k]["Signed preference"]) for k in side}
    by_side = {s: [score[k] for k, v in side.items() if v == s] for s in "AB"}
    copies: dict[tuple[str, str], list[str]] = defaultdict(list)
    for r in answered:
        copies[(r["rater_id"], r["case_id"])].append(r["judgement_id"])
    copy_means = {
        s: mean(mean(score[k] for k in ids) for ids in copies.values() if side[ids[0]] == s)
        for s in "AB"
    }
    return [
        _row(
            id="D-S1",
            question="Checks on the comparative judgements",
            quantity="Answered cells with P1 as Material A",
            estimate=Printed("101", str(len(by_side["A"]))),
            also=(("as Material B", Printed("98", str(len(by_side["B"])))),),
            unit="answered criterion cell",
            computed_from=P2_RAW,
            location=sources.where("app:comparative-checks"),
        ),
        _row(
            id="D-S2",
            question="Checks on the comparative judgements",
            quantity="Mean preference for P1 when shown as Material A",
            estimate=Printed("-0.119", mean(by_side["A"])),
            also=(
                ("as Material B", Printed("+0.214", mean(by_side["B"]))),
                ("averaging rated copies, as A", Printed("-0.212", copy_means["A"])),
                ("as B", Printed("+0.105", copy_means["B"])),
            ),
            unit="answered criterion cell; descriptive",
            computed_from=f"{P2_RAW}; {DECODED}",
            location=sources.where("app:comparative-checks"),
        ),
    ]


ALLOCATION = {
    "rater-1": ("4 (18)", "4 (18)", "5 (18)", "+0.296"),
    "rater-2": ("4 (15)", "3 (15)", "6 (24)", "-0.407"),
    "rater-3": ("5 (18)", "4 (18)", "4 (15)", "+0.431"),
    "rater-4": ("5 (17)", "5 (15)", "2 (8)", "-0.175"),
}


def _allocation(sources: Sources) -> list[Result]:
    group = {
        r["learner_id"]: r["reconstructed_attainment_group"]
        for r in sources.sheet("13_P2_Learners")
    }
    decoded = {
        r["Judgement ID"]: int(r["Signed preference"])
        for r in sources.sheet(DECODED)
        if r["Status"] == "answered"
    }
    cases: dict[tuple[str, str], set[str]] = defaultdict(set)
    cells: Counter[tuple[str, str]] = Counter()
    scores: dict[str, list[int]] = defaultdict(list)
    for r in sources.sheet(P2_RAW):
        if r["response_status"] == "answered":
            key = (r["rater_id"], group[r["learner_id"]])
            cases[key].add(r["case_id"])
            cells[key] += 1
            scores[r["rater_id"]].append(decoded[r["judgement_id"]])
    rows = []
    for rater, (lower, middle, top, lean) in ALLOCATION.items():
        cell = {
            g: f"{len(cases[(rater, g)])} ({cells[(rater, g)]})" for g in ("lower", "middle", "top")
        }
        rows.append(
            _row(
                id=f"D-A-{rater}",
                question="Checks on the comparative judgements",
                quantity=f"{rater}: cases (answered cells) judged, top attainment group",
                estimate=Printed(top, cell["top"]),
                also=(
                    ("lower", Printed(lower, cell["lower"])),
                    ("middle", Printed(middle, cell["middle"])),
                    ("mean preference for P1", Printed(lean, mean(scores[rater]))),
                ),
                unit="case; answered cell",
                computed_from=f"{P2_RAW}; 13_P2_Learners",
                location=sources.where("app:comparative-checks", "tab:comparative-allocation"),
            )
        )
    return rows
