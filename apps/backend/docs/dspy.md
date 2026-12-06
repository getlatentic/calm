# DSPy in this codebase

This document lists the DSPy practices the backend applies, with the files that show each one.
For the full call path of a revision pack, see [`generation-call-stack.md`](generation-call-stack.md).

The DSPy programs are in `calm-dspy`; the plain-Python steps around them are in `calm-core`. Four abbreviations:

- `calm_dspy/` is `packages/calm-dspy/src/calm_dspy/`.
- `calm/` is `packages/calm-core/src/calm/`.
- `review_pack/` is `apps/backend/src/app/domains/artefacts/types/post_class_review_pack/`, the app's wiring.
- `tests/` and `scripts/` are under `apps/backend/`.

## Model steps and code steps

A step that code can do as a function over structured data is Python, not a DSPy module.

| Step | Runs as | Where |
| --- | --- | --- |
| Review-pack structural checks | Python | `calm/revision_note/validation/structural.py` |
| Repair strategy choice | Python | `calm/revision_note/revision/decisions.py` (`select_repair_strategy`) |
| KC checks: source ids, Bloom coverage, KC type, prerequisite cycles | Python | `calm/lesson_plan/precompute/verification.py` |
| Planning on the manual-linkage path | Python | `calm/lesson_plan/precompute/curated_planning.py` |
| Section writing, critique, repair, personalisation | DSPy | `calm_dspy/revision_note/` |
| KC decomposition and lesson drafting | DSPy | `calm_dspy/lesson_plan/` |

## Signatures

- Each signature is a class-based `dspy.Signature` in `calm_dspy/revision_note/contracts/` or `calm_dspy/lesson_plan/signatures/`.
- The docstring is the instruction text, and each field `desc` is part of the prompt.
- All prompt text is in the signature. A `forward` or `aforward` method adds none.
- Each output field has a type, usually a Pydantic model such as `DraftSection` or `list[ContentFinding]`.

When the instructions depend on data, the code builds the signature with `dspy.make_signature`:

| Builder | What varies | Where |
| --- | --- | --- |
| `signature_for(policy)` | The level and the plan-field codebook of a condition | `calm_dspy/revision_note/contracts/write_section.py` |
| `composition_contract(base)` | A `done` flag in place of the `section` output, plus composition instructions | `calm_dspy/revision_note/compose_section.py` |
| `critique_contract(pipeline)`, `repair_contract(pipeline)` | The text of one pipeline version | `calm_dspy/revision_note/contracts/` |

- `_leveled_signature` is cached on a frozen key, so one condition always gets the same signature object.
- A condition's prompt differs only in the data it receives. The tests in [`generation-call-stack.md`](generation-call-stack.md#6-where-to-look) enforce this.

## Modules

Each model-backed role is one `dspy.Module` in `calm_dspy/revision_note/`:

| Module | Role |
| --- | --- |
| `ComposeSection` | Writes a section through tools (production generator) |
| `GenerateSection` | Writes a section in one call (harness arm `packed`) |
| `CritiqueSections` | Reviews each section against its evidence |
| `RepairGeneratedSection` | Repairs a flagged section |
| `EditSection` | Edits a flagged section (harness only) |
| `PersonaliseSection` | Adapts a base section to one learner |
| `ReviseReviewPack` | Applies the teacher's feedback to a pack |

Each module follows these rules:

- It takes its LM in the constructor and calls under `dspy.settings.context(lm=self.lm)`.
- It prepares the inputs, makes the call and returns a domain object such as `ReviewPackSection`. See `GenerateSection.prepared_call()` and `section_from_draft()`.
- The application layer depends on a `Protocol` (`SectionGenerator`, `SectionCritic`, `SectionRepairer`, `SectionPersonaliser`) in `calm/revision_note/section_generation.py`.

`section_collaborators(lm, pipeline)` in `calm_dspy/revision_note/programs.py` builds the DSPy
modules for one pipeline version. `review_pack/infrastructure/generation_wiring.py` is the only app
module that joins them to the operations that use them.

Orchestration is plain Python, not a `dspy.Module`: `GenerateBaseReviewPack`, `FinaliseReviewPack`,
`PersonaliseReviewPack` and `InfrastructurePlanningPipeline`.

Built-in modules in use:

| Module | Use | Where |
| --- | --- | --- |
| `dspy.ChainOfThought` | Most single calls | the modules above, and `calm_dspy/lesson_plan/modules/` |
| `dspy.ReActV2` | Section composition through native tool calls | `ComposeSection`, wired in `generation_wiring.py` |
| `dspy.Predict` | The lesson-plan final writer when `final_writer_mode="predict"` | `calm_dspy/lesson_plan/modules/generator.py` |
| `dspy.ReAct` | Harness arms `compose`, `compose-read`, `agentic`, `agentic-file`, `agentic-notebook` | `calm_study.h1_condition_eval.generator_arms` |

## LM, adapter and callbacks

LM:

- `build_dspy_lm()` in `calm_dspy/models/lm.py` builds every LM, with a 300 s request timeout and 8 rate-limit retries.
- `ROLES` in `calm_dspy/models/records.py` assigns a model to each role, and the records there say how each model is called. The environment holds secrets and an optional override. The override is `<ROLE>_MODEL` together with `<ROLE>_PROVIDER`.

Process setup:

| Process | Setup | Callbacks |
| --- | --- | --- |
| API | `configure_dspy()` in `apps/backend/src/app/dspy_setup.py` | `DspyStatusLogger`, `GenerationLogRecorder`, each behind its `CONFIG` flag |
| Job | `_prepare_process()` in `apps/backend/src/app/infra/jobs/process.py` | `GenerationLogRecorder` when `CONFIG.log_model_calls` is true (default false) |

Adapter:

- The app sets no adapter, so DSPy uses `ChatAdapter`. `calm_dspy/revision_note/prepared_call.py` renders the same format.
- The harnesses call `transport_for(model)` in `calm_dspy/models/lm.py`. It returns `JSONAdapter` for a model on `/responses`, else `ChatAdapter`.

## Prompt records

Fingerprints:

- `record_prompt(component, signature)` in `calm_dspy/revision_note/prompt_fingerprint.py` hashes the instructions, field descriptions and schema of a signature.
- `capture_prompt_provenance()` in `calm/revision_note/prompt_provenance.py` collects the hashes. Each condition run stores them in `prompt_provenance`.

Snapshots:

- `tests/snapshots/prompts/` holds the rendered prompt of each condition arm. `tests/test_rendered_prompt_snapshots.py` compares a fresh render with it.
- After an intended prompt change, run `uv run python -m scripts.prompt_snapshots` and commit the diff with it.
- `tests/snapshots/prompts/evaluated/` holds the prompts that the study sent. Never regenerate them. See [`pipeline-versions.md`](pipeline-versions.md).

## Retry loops

Both products use a bounded loop in Python. A Python check finds the issues, and the next model call receives them.

| Product | Loop | Bound |
| --- | --- | --- |
| Lesson plan | `_refine_attempts()` in `calm_dspy/lesson_plan/generation/service.py` | `CONFIG.lesson_plan.max_refine_attempts` (3) |
| Revision pack | `FinaliseReviewPack.finalise()` in `calm/revision_note/revision/finalise_pack.py` | `policy.validation.max_retries` |

## Optimisation

The no-linkage lesson-plan writer loads frozen GEPA-optimized instructions:
`WholeLessonGenerationModule` calls `self.writer.load(path)` when
`CONFIG.lesson_plan.use_optimized_program` is true. The files, how they were made and where
that code is in git history are in
[`optimized/README.md`](../../../packages/calm-dspy/src/calm_dspy/lesson_plan/optimized/README.md).

## Tests without a model

- `EchoModel` in `tests/condition_leakage_support.py` implements the section-generator protocol with no provider.
- `section_collaborators(lm, pipeline)` takes any LM. The snapshot scripts pass a recording LM and capture the real prompt.
- `tests/test_rendered_prompt_matches_the_wire.py` checks that the rendered prompt is the prompt on the wire.
- Validators and decisions are plain Python and have plain unit tests, for example `tests/test_study_pack_decisions.py`.
