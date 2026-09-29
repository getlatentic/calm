"""Compare the engine's loops on runs the judges have scored, against a control run.

Run from ``apps/backend``, once each run's packets have verdicts (see ``judging.py``)::

    uv run python -m experiments.lesson_note_engine.compare_harnesses CONTROL RUN [RUN ...]

For each run it prints what finishing the drafts took (drafts finished, rounds, model calls,
billed tokens, cost, seconds) and how the judges scored and ranked its engine notes. Against
the control it counts, for each judge and step both runs have, whether the run's engine note
scored higher or lower (the mean of the five criteria), and gives the exact two-sided sign test
of that count. Two runs of the same loop measure the noise the other counts are read against.
"""

from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from math import comb
from pathlib import Path

from experiments.lesson_note_engine.judging import comparable

HERE = Path(__file__).parent
#: Bedrock's price for gpt-oss-120b, per token.
PROMPT_RATE = 0.15e-6
COMPLETION_RATE = 0.60e-6


@dataclass(frozen=True)
class Mark:
    """What one judge gave one engine note: the mean of its criteria, and its place of three."""

    score: float
    rank: int


#: The marks of a run, by judge, lesson and step.
Marks = dict[tuple[str, str, str], Mark]


@dataclass
class Finishing:
    """What finishing a run's drafts took, added up over its lessons."""

    lessons: int = 0
    failed: int = 0
    rounds: int = 0
    calls: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    seconds: float = 0.0

    @property
    def cost(self) -> float:
        return self.prompt_tokens * PROMPT_RATE + self.completion_tokens * COMPLETION_RATE


def finishing(folder: Path) -> Finishing:
    total = Finishing()
    for path in sorted(folder.glob("LPV-*.json")):
        made = json.loads(path.read_text(encoding="utf-8")).get("engine_run") or {}
        total.lessons += 1
        total.failed += bool(made.get("failure"))
        total.rounds += made.get("rounds", 0)
        total.calls += made.get("calls", 0)
        total.prompt_tokens += made.get("prompt_tokens", 0)
        total.completion_tokens += made.get("completion_tokens", 0)
        total.seconds += made.get("seconds", 0.0)
    return total


def engine_marks(folder: Path) -> Marks:
    """Each judge's score and rank for the engine's note at every step they judged."""
    keys = json.loads((folder / "judging-keys.json").read_text())
    ids = []
    for item in comparable(folder):
        found = item["id"]
        assert isinstance(found, list)
        ids.append((str(found[0]), str(found[1])))
    marks: Marks = {}
    for path in sorted((folder / "judging").glob("verdict-*.json")):
        judge = path.stem.split("-")[1]
        for verdict in json.loads(path.read_text())["items"]:
            number = str(verdict["item"])
            label = next(name for name, source in keys[judge][number].items() if source == "engine")
            criteria = list(verdict["scores"][label].values())
            lesson, step = ids[int(number) - 1]
            place = verdict["ranking"].index(label) + 1
            marks[(judge, lesson, step)] = Mark(sum(criteria) / len(criteria), place)
    return marks


def sign_test(higher: int, lower: int) -> float:
    """The exact two-sided p of ``higher`` against ``lower`` if each were as likely as the other."""
    counted = higher + lower
    if counted == 0:
        return 1.0
    tail = sum(comb(counted, k) for k in range(min(higher, lower) + 1)) / 2**counted
    return min(1.0, 2 * tail)


def against(control: Marks, run: Marks) -> tuple[int, int, int]:
    """How many judged steps the run's engine note scored higher, lower and the same."""
    higher = lower = same = 0
    for key in control.keys() & run.keys():
        difference = run[key].score - control[key].score
        higher += difference > 0
        lower += difference < 0
        same += difference == 0
    return higher, lower, same


def _line(name: str, made: Finishing, marks: Marks, control: Marks | None) -> str:
    judged = len(marks) or 1
    line = (
        f"{name}: finished {made.lessons - made.failed}/{made.lessons} drafts; "
        f"{made.rounds} rounds, {made.calls} calls, "
        f"{made.prompt_tokens:,}/{made.completion_tokens:,} tokens, ${made.cost:.2f}, "
        f"{made.seconds:.0f} s; judged {len(marks)}: "
        f"score {sum(m.score for m in marks.values()) / judged:.2f}, "
        f"rank {sum(m.rank for m in marks.values()) / judged:.2f}"
    )
    if control is not None:
        higher, lower, same = against(control, marks)
        line += f"; against the control {higher} higher, {lower} lower, {same} same, "
        line += f"p = {sign_test(higher, lower):.3f}"
    return line


def main(control: str, runs: list[str]) -> None:
    folders = {name: HERE / "runs" / name for name in [control, *runs]}
    marks = {name: engine_marks(folder) for name, folder in folders.items()}
    print(_line(control, finishing(folders[control]), marks[control], None))
    for name in runs:
        print(_line(name, finishing(folders[name]), marks[name], marks[control]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("control", help="The control run's folder under runs/")
    parser.add_argument("runs", nargs="+", help="The runs to compare against it")
    arguments = parser.parse_args()
    main(arguments.control, arguments.runs)
