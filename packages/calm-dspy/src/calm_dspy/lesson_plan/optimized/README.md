# Optimized programs (no-linkage / monolithic layer)

Committed DSPy program artifacts for the no-linkage (`curriculum_only`)
single-call drafter. These are **instruction-only** optimized prompts (no
few-shot demos) saved via `dspy.Module.save(...)` as JSON state, and loaded into
`WholeLessonGenerationModule.writer` (a `dspy.ChainOfThought` over
`DraftWholeLessonPlanSignature`) via `writer.load(path)`.

## Files

- `whole_lesson_gepa.json` — RAW GEPA-optimized program (the bake-off winner
  monolithic/cot signature). Promoted from the experiment run
  `experiments/strategy_bakeoff/` (GEPA, `auto=light`, `reasoning=cot`). Kept
  for provenance; **not** the default (see below).
- `whole_lesson_gepa.report.json` — provenance / before-after metrics for the
  run that produced the artifact above.
- `whole_lesson_gepa_nolinkage.json` — **the bundled default** when
  `use_optimized_program=True`. Derived from the raw artifact by
  `scripts/research/build_nolinkage_optimized_program.py`: it neutralises a grounded
  worksheet demonstration GEPA had frozen into its instructions (which
  hallucinated "distribute a worksheet" on cold-start — confirmed by ablation)
  and appends an explicit no-linkage grounding rule. Re-run that script after
  any new GEPA optimization to refresh it.

## How it is used

`LessonPlanSettings` (`calm/lesson_plan/settings.py`) chooses the artifact:

- `use_optimized_program: bool`: when `True` (the default), the no-linkage module loads
  `whole_lesson_gepa_nolinkage.json` in place of the signature's own instructions.
- `optimized_program_path: str | None`: a path to another artifact.

## Why the default is the cleaned artifact

GEPA improved structural compliance (reward 0.667 to 1.0), but on the held-out
subtopics the small-n LLM-judge score fell (4.625 to 4.167). The cleaned artifact was
then reviewed by hand on the no-linkage JSS1 maths stratum (n=3): 3/3 clean against 2/3
for the baseline, with worked examples and gradual release on 3/3 against 1/3. Set
`use_optimized_program=False` to compare against the baseline.
