# Optimized programs (no-linkage / monolithic layer)

Committed DSPy program artifacts for the no-linkage (`curriculum_only`)
single-call drafter. These are **instruction-only** optimized prompts (no
few-shot demos) saved via `dspy.Module.save(...)` as JSON state, and loaded into
`WholeLessonGenerationModule.writer` (a `dspy.ChainOfThought` over
`DraftWholeLessonPlanSignature`) via `writer.load(path)`.

## Files

- `whole_lesson_gepa.json` — GEPA-optimized program (the bake-off winner
  monolithic/cot signature). Promoted from the experiment run
  `experiments/strategy_bakeoff/` (GEPA, `auto=light`, `reasoning=cot`).
- `whole_lesson_gepa.report.json` — provenance / before-after metrics for the
  run that produced the artifact above.

## How it is used

Controlled by `app/config.py` → `LessonPlanConfig`:

- `use_optimized_program: bool` — when `True`, the no-linkage module loads the
  artifact below in place of the default signature instructions.
- `optimized_program_path: str | None` — `None` uses the bundled
  `whole_lesson_gepa.json` next to the module; set a path to override.

## Why the default is `False`

GEPA improved **structural compliance** (OPT reward 0.667 → 1.0) but the
small-n **LLM-judge overall score regressed** (4.625 → 4.167) on the held-out
test subtopics. So "optimized" is not an automatic quality win — the choice is
deliberate and is confirmed by manual review + the expert-teacher evaluation
before flipping the default.
