"""Write the input/output trace for every lesson and condition.

uv run python -m experiments.h1_condition_eval.condition_trace [--run RUN] [--out DIR]
"""

from __future__ import annotations

import argparse
from pathlib import Path

from .assemble import build, load_outputs, load_plans
from .render import condition_html, to_pdf
from .summary import summary_html

HERE = Path(__file__).resolve().parent.parent
DEFAULT_RUN = HERE / "runs" / "clean-six" / "run.json"
DEFAULT_OUT = HERE / "input-output"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, default=DEFAULT_RUN)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--lesson", action="append", help="restrict to these lessons")
    args = parser.parse_args()

    plans = load_plans()
    outputs = load_outputs(args.run)
    wanted = args.lesson or sorted(plans)

    everything = []
    for lesson in wanted:
        plan = plans[lesson]
        title = f"{plan.topic or ''} — {plan.subtopic or ''}".strip(" —")
        for item in build(lesson, plan, outputs):
            path = args.out / f"{lesson}-{item.condition}.pdf"
            to_pdf(condition_html(item, title), path)
            print(f"  {path.relative_to(HERE)}")
            everything.append(item)

    analysis = args.out / "LAYER-ANALYSIS.pdf"
    to_pdf(summary_html(everything, len(wanted)), analysis)
    print(f"  {analysis.relative_to(HERE)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
