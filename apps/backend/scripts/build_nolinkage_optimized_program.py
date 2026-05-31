"""Derive a no-linkage-safe variant of the GEPA-optimized monolithic program.

GEPA was optimized on GROUNDED subtopics, so its instructions froze a
grounded-context demonstration —

    teacher_activities: ["Distribute worksheet containing exercises
                          ch05-b015-i02 & ch05-b015-i03", ...]

— that references real textbook record IDs. Carried into the production
monolithic path (which only ever serves NO-LINKAGE / cold-start subtopics with
no records), the model imitates that sentence and hallucinates "distribute a
worksheet" with nothing behind it. A controlled ablation confirmed this single
sentence is the cause: removing it yields a clean plan.

This script derives `whole_lesson_gepa_nolinkage.json` from the raw
`whole_lesson_gepa.json` by:
  1. neutralising the grounded worksheet demonstration, and
  2. appending an explicit no-linkage grounding rule.

Re-run after any new GEPA optimization to refresh the no-linkage artifact:
    uv run python scripts/build_nolinkage_optimized_program.py
"""

from __future__ import annotations

import json
from pathlib import Path

OPTIMIZED_DIR = Path(
    "app/domains/artefacts/types/lesson_plan/drafting/infrastructure/dspy/optimized"
)
RAW = OPTIMIZED_DIR / "whole_lesson_gepa.json"
OUT = OPTIMIZED_DIR / "whole_lesson_gepa_nolinkage.json"

# The exact grounded demonstration that misfires on no-linkage (verified by ablation).
WORKSHEET_DEMO = "Distribute worksheet containing exercises ch05-b015-i02 & ch05-b015-i03"
NEUTRAL = "Facilitate the assessment and monitor student responses"

NO_LINKAGE_RULE = (
    "\n\n### NO-LINKAGE GROUNDING (curriculum-only / cold-start lessons)\n"
    "This lesson has NO textbook records to ground on. Therefore:\n"
    "- Do NOT mention, distribute, or refer to worksheets, answer keys, response "
    "cards, or 'attached' materials in ANY step. A review study pack is "
    "self-contained — such artefacts do not exist.\n"
    "- The practice and assessment blocks you generate ARE the assessment. Refer "
    "to them as 'the questions/tasks below', never as an external worksheet or "
    "handout.\n"
    "- Use ONLY the instructional_materials listed in the curriculum input. Do not "
    "invent additional materials, page numbers, or textbook record IDs."
)


def main() -> int:
    data = json.loads(RAW.read_text(encoding="utf-8"))
    instructions = data["predict"]["signature"]["instructions"]

    demo_count = instructions.count(WORKSHEET_DEMO)
    if demo_count != 1:
        raise SystemExit(
            f"expected exactly 1 worksheet demonstration, found {demo_count}; "
            "the raw artifact changed — update WORKSHEET_DEMO."
        )

    cleaned = instructions.replace(WORKSHEET_DEMO, NEUTRAL) + NO_LINKAGE_RULE
    data["predict"]["signature"]["instructions"] = cleaned
    # Mark provenance so the artifact is self-describing.
    data.setdefault("metadata", {})["derived_from"] = "whole_lesson_gepa.json"
    data["metadata"]["derivation"] = "neutralise grounded worksheet demo + no-linkage rule"

    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {OUT}")
    print(f"  worksheet demo neutralised: {demo_count} occurrence")
    print(f"  instructions length: {len(instructions)} -> {len(cleaned)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
