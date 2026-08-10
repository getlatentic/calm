"""Turn the blinded judgments into a readable, de-anonymised report.

Blinding runs one way: the judge saw an opaque id and nothing else, and the mapping back
to a condition is applied only here, after every judgment is fixed. So the report can name
conditions without the ratings ever having been made in sight of one.

    uv run python -m experiments.h1_condition_eval.rating_report <run-label>
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from app.domains.evaluation.application.constants import H1_RUBRIC

HERE = Path(__file__).parent
DIMENSIONS = tuple(str(c["criterion_id"]) for c in H1_RUBRIC)
LABELS = {str(c["criterion_id"]): str(c["label"]) for c in H1_RUBRIC}


def _load(run_label: str) -> tuple[dict, dict, dict]:
    rating = HERE / "runs" / run_label / "rating"
    key = {r["candidate_id"]: r for r in json.loads((rating / "_key.json").read_text())}
    data = json.loads((rating / "judgments.json").read_text())
    judged = {j["candidate_id"]: j for j in data["judgments"]}
    return key, judged, data


def _scores(judged: dict, key: dict) -> dict[tuple[str, str], list[dict]]:
    """Every judgment for a cell, draw-ordered — not the last one to be read.

    Keyed by (lesson, condition) alone this silently kept whichever draw came last, so a
    run judged on all three repeats reported one of them and looked like a run judged on
    one. The repeat is in the key file; it belongs in the ordering.
    """
    cells: dict[tuple[str, str], list[tuple[int, dict]]] = {}
    for cid, judgment in judged.items():
        row = key[cid]
        cells.setdefault((row["lesson"], row["condition"]), []).append((row["repeat"], judgment))
    return {cell: [j for _, j in sorted(draws)] for cell, draws in cells.items()}


def _mean(by: dict, lesson: str, condition: str, dimension: str) -> float:
    draws = by[(lesson, condition)]
    return sum(j[dimension]["score"] for j in draws) / len(draws)


def _comparison(by: dict, lessons: list[str]) -> list[str]:
    drawn = len(by[(lessons[0], "C0")])
    lines = [
        "## Scores\n",
        f"Each cell is C0 -> C1, averaged over {drawn} generation draw(s) of that arm.\n",
        "| lesson | " + " | ".join(LABELS[d] for d in DIMENSIONS) + " |",
        "| --- | " + " | ".join("---" for _ in DIMENSIONS) + " |",
    ]
    tally = {d: [0, 0, 0] for d in DIMENSIONS}
    for lesson in lessons:
        cells = []
        for dimension in DIMENSIONS:
            a = _mean(by, lesson, "C0", dimension)
            b = _mean(by, lesson, "C1", dimension)
            tally[dimension][0 if b > a else 1 if b == a else 2] += 1
            cells.append(f"{a:.2f} -> {b:.2f} ({b - a:+.2f})")
        lines.append(f"| {lesson} | " + " | ".join(cells) + " |")
    lines += ["", "| dimension | C1 higher | tied | C1 lower |", "| --- | ---: | ---: | ---: |"]
    for dimension in DIMENSIONS:
        higher, tied, lower = tally[dimension]
        lines.append(f"| {LABELS[dimension]} | {higher} | {tied} | {lower} |")
    return lines + [""] + (_spread(by, lessons) if drawn > 1 else [])


def _spread(by: dict, lessons: list[str]) -> list[str]:
    """How far one arm's own draws disagree, which bounds how small a margin can be read.

    The same arm, the same inputs, three generations: whatever range that produces is the
    floor. A margin inside it is the draw, not the treatment.
    """
    lines = [
        "### Spread within an arm\n",
        "Range across the draws of one arm, averaged over the six lessons. A C1-C0 margin",
        "smaller than this is not distinguishable from re-running the same condition.\n",
        "| dimension | C0 | C1 |",
        "| --- | ---: | ---: |",
    ]
    for dimension in DIMENSIONS:
        cols = []
        for condition in ("C0", "C1"):
            ranges = [
                max(j[dimension]["score"] for j in by[(lesson, condition)])
                - min(j[dimension]["score"] for j in by[(lesson, condition)])
                for lesson in lessons
            ]
            cols.append(f"{sum(ranges) / len(ranges):.2f}")
        lines.append(f"| {LABELS[dimension]} | {cols[0]} | {cols[1]} |")
    return lines + [""]


def _against(by: dict, baseline: dict, label: str, lessons: list[str]) -> list[str]:
    """Both runs' C1-C0 margins side by side, when an input change separates them.

    A margin that moves under a payload change is the thing to look at; a margin that
    holds is the thing to report. Neither is readable from two separate files.
    """
    lines = [
        f"## Against `{label}`\n",
        "Each cell is that run's C1-C0 margin, then this one's.\n",
        "| lesson | " + " | ".join(LABELS[d] for d in DIMENSIONS) + " |",
        "| --- | " + " | ".join("---" for _ in DIMENSIONS) + " |",
    ]
    for lesson in lessons:
        cells = []
        for dimension in DIMENSIONS:
            was = _margin(baseline, lesson, dimension)
            now = _margin(by, lesson, dimension)
            moved = "" if was == now else "  **moved**"
            cells.append(f"{was:+.2f} -> {now:+.2f}{moved}")
        lines.append(f"| {lesson} | " + " | ".join(cells) + " |")
    lines += ["", "| dimension | mean margin there | mean margin here |", "| --- | ---: | ---: |"]
    for dimension in DIMENSIONS:
        there = [_margin(baseline, lesson, dimension) for lesson in lessons]
        here = [_margin(by, lesson, dimension) for lesson in lessons]
        was, now = sum(there) / len(there), sum(here) / len(here)
        lines.append(f"| {LABELS[dimension]} | {was:+.2f} | {now:+.2f} |")
    return lines + [""] + _how_much_moves_anyway(by, baseline, lessons)


def _how_much_moves_anyway(by: dict, baseline: dict, lessons: list[str]) -> list[str]:
    """How far each ARM moved between the runs, which bounds how far a margin can be read.

    An arm whose payload barely changed still moves, and that movement is the floor: a
    margin that shifts by less than it is not a finding.
    """
    lines = [
        "### How much moves anyway\n",
        "Each arm's own scores, between the two runs. Where an arm's inputs barely changed,",
        "what moved is the draw and the judge, not the treatment.\n",
        "| arm | scores that moved | of | mean size of a move |",
        "| --- | ---: | ---: | ---: |",
    ]
    for condition in ("C0", "C1"):
        moves = [
            abs(_mean(by, lesson, condition, d) - _mean(baseline, lesson, condition, d))
            for lesson in lessons
            for d in DIMENSIONS
        ]
        shifted = [m for m in moves if m]
        mean = sum(shifted) / len(shifted) if shifted else 0.0
        lines.append(f"| {condition} | {len(shifted)} | {len(moves)} | {mean:.2f} |")
    return lines + [""]


def _margin(by: dict, lesson: str, dimension: str) -> float:
    return _mean(by, lesson, "C1", dimension) - _mean(by, lesson, "C0", dimension)


def _judgment(lesson: str, condition: str, judgments: list[dict], cids: list[str]) -> list[str]:
    lines = []
    for draw, (judgment, cid) in enumerate(zip(judgments, cids, strict=True), start=1):
        lines.append(f"### {lesson} — {condition}, draw {draw}  `{cid}`\n")
        for dimension in DIMENSIONS:
            entry = judgment[dimension]
            lines.append(f"**{LABELS[dimension]} — {entry['score']}/5**\n")
            lines += [f"- {item}" for item in entry.get("evidence", [])]
            lines.append(f"\n> {entry['rationale']}\n")
    return lines


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run_label")
    parser.add_argument("--against", help="an earlier run's label, to show both C1-C0 margins")
    args = parser.parse_args()

    key, judged, data = _load(args.run_label)
    by = _scores(judged, key)
    by_id: dict[tuple[str, str], list[str]] = {}
    for cid in judged:
        row = key[cid]
        by_id.setdefault((row["lesson"], row["condition"]), []).append(cid)
    for cids in by_id.values():
        cids.sort(key=lambda cid: key[cid]["repeat"])
    lessons = sorted({lesson for lesson, _ in by})

    lines = [
        f"# Blinded rating — run `{args.run_label}`\n",
        "A manipulation check, not the study's endpoint: it asks whether the lesson-plan",
        "information C1 receives is *visible* to a reader who is given the teacher's plan and",
        "one anonymous pack. It does not establish that C1 is better; that is the expert",
        "raters' question.\n",
        f"- **Judge.** {data['judge_model']}",
        f"- **Judgments per candidate.** {data['judges_per_candidate']}",
        f"- **Generation draw.** {data['generation_draw']}",
        f"- **Rubric.** the frozen H1 rubric, unchanged: {', '.join(LABELS.values())}\n",
        "Every judge saw one packet under an opaque id, with no mention of conditions, of",
        "lesson plans as a treatment, or that an experiment exists. Candidates were rated",
        "independently and the C0/C1 difference taken afterwards.\n",
        "---\n",
    ]
    lines += _comparison(by, lessons)
    if args.against:
        baseline_key, baseline_judged, _ = _load(args.against)
        lines += ["---\n"] + _against(
            by, _scores(baseline_judged, baseline_key), args.against, lessons
        )
    lines += ["---\n", "## Every judgment, with its evidence\n"]
    for lesson in lessons:
        for condition in ("C0", "C1"):
            cell = (lesson, condition)
            lines += _judgment(lesson, condition, by[cell], by_id[cell])

    out = HERE / "runs" / args.run_label / "rating" / "RATING-RESULTS.md"
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {out} — {len(out.read_text()):,} chars")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
