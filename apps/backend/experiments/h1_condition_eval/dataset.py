"""The frozen H1 eval set: the field lesson plans C0-C3 generate from.

One case per lesson in the study set. The plans are built outside this repo by
``Dataset/build_session_plan.py`` from the transcribed teacher pages, so this module
only *pins* them — it copies each into ``eval_set.json`` with a content hash, and the
runner reads that copy. A plan edited upstream therefore does not silently change what
a past run was measured against; re-freezing is a deliberate act that shows up as a
changed hash.

    uv run python -m experiments.h1_condition_eval.dataset
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

HERE = Path(__file__).parent
EVAL_SET_PATH = HERE / "eval_set.json"

THESIS = Path.home() / "Documents/Unilag/Masters/Thesis"

# `t3-w04` and `t3-w05` are both here and do not overlap. Her week-4 plan states four
# objectives and delivers two; the cleaning trims it to the two it delivers, and the two
# it does not — cylinders/spheres and volume — are `t3-w05`'s, which is where she taught
# them. Each lesson conditions on the objectives it actually delivered.
LESSONS: dict[str, Path] = {
    "t2-w09": THESIS / "Dataset/transcripts/t2-w09/session-plan.json",
    "t3-w02": THESIS / "Dataset/transcripts/t3-w02/session-plan.json",
    "t3-w04": THESIS / "Dataset/transcripts/t3-w04/session-plan.json",
    # Her week-5 Presentation and Note pages were captured in 2026-08 and supersede the
    # authored supplement this pointed at, whose Step I was written from Siyavula and
    # which carried no activities on either step.
    "t3-w05": THESIS / "Dataset/transcripts/t3-w05/session-plan.json",
    "t3-w06": THESIS / "Dataset/transcripts/t3-w06/session-plan.json",
    "t3-w09": THESIS / "Dataset/transcripts/t3-w09/session-plan.json",
}


def freeze() -> dict[str, list[dict]]:
    cases = []
    for lesson, path in LESSONS.items():
        if not path.exists():
            raise SystemExit(f"{lesson}: no session plan at {path}")
        raw = path.read_text(encoding="utf-8")
        plan = json.loads(raw)
        core = [step for step in plan["steps"] if step["step_kind"] == "core"]
        cases.append(
            {
                "lesson": lesson,
                "source_path": str(path),
                "plan_sha256": hashlib.sha256(raw.encode()).hexdigest()[:16],
                "objectives": len(plan["lesson_plan_objectives"]),
                "core_steps": len(core),
                "note_chars": sum(len(json.dumps(step.get("blocks") or [])) for step in core),
                "plan": plan,
            }
        )
    return {"cases": cases}


def main() -> int:
    payload = freeze()
    EVAL_SET_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"froze {len(payload['cases'])} lessons -> {EVAL_SET_PATH}")
    for case in payload["cases"]:
        print(
            f"  {case['lesson']:8s} {case['objectives']} objectives, "
            f"{case['core_steps']} core steps, plan {case['plan_sha256']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
