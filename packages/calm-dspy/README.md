# calm-dspy

CALM's DSPy programs: the lesson plan, the lesson note and the revision note the study evaluated, and each learner's revision note adapted from the class's. Each program is given its language model; none reads one from global settings.

```bash
uv add ./packages/calm-dspy   # from a clone of this repository
```

From a shell, `calm plan`, `calm materials` and `calm notes` take a lesson from files to its plan, its class materials and each learner's note. The [root README](../../README.md#the-calm-command) has the commands.

`--model` takes a LiteLLM id, or a model `calm_dspy.models.records` knows, such as `deepseek-v4-flash` or `gpt-oss-120b`, which is then called through its own endpoint with its quirks applied; its key is read from the variable its host names (`DEEPSEEK_API_KEY`, `BEDROCK_MANTLE_API_KEY`). `tests/lesson/` holds one lesson's input files.

- `calm materials` writes `lesson-note.json`, then `revision-note.json` grounded in it (`--expert textbook` grounds it in the textbook alone). `--log calls.jsonl` writes every model call.
- `calm notes` grades each learner's answers against the class test, scores them by objective into the learner's state, and adapts the class revision note to it: `notes/<learner>.json`, with the learner's band per objective. `class-test.json` lists each item's objective, stem, options, correct option and the misconception each wrong option shows; `answers.csv` has the columns `student_id`, `item_id` and `selected_option`.
- A textbook is one JSON record per line, with a `record_id` and its text in `content` (or `prompt_text`). A plan cites a record as `"<title> (<record-id>)"`. The plan's staged pipeline reads a record by its `record_type`: `definition`, `exposition`, `summary` or `note` for concepts, `worked_example` for modelling, `exercise_block` or `exercise_item` for practice. `--grounding curriculum_only` drafts the plan in one call from the curriculum and the records.
- `calm write slide-deck plan.json --note materials/lesson-note.json --model deepseek-v4-flash --out slides.json` writes one material with the engine: the writer fills the draft one part per unit through the core's draft tools, a second reader checks each part, and the plugin's checks run on the installed materials' server. The types are the installed materials' plugins, or the folders given with `--plugin`. The file holds the content, and under `not_run` the plugin tools only the app serves, such as the class test's second reading.
- A command given a model the records know runs with that model's endpoint and output contract: DeepSeek on `/responses` with `JSONAdapter`.
- `calm draft concept-maps --describe "a concept map of each objective" --model openai/gpt-4o-mini` drafts a new material's plugin; the plugin loader reads every draft back and its problems go to the model again.

In Python:

```python
from pathlib import Path

import dspy
from calm.generation_log import GenerationLog, JsonLinesSink
from calm.lesson_plan.settings import LessonPlanSettings
from calm_dspy.lesson_plan.generation import LessonGenerationService
from calm_dspy.log_recorder import GenerationLogRecorder

recorder = GenerationLogRecorder(GenerationLog(JsonLinesSink(Path("calls.jsonl"))))
dspy.configure(callbacks=[recorder])
generator = LessonGenerationService(
    lm=dspy.LM("openai/gpt-4o-mini"),
    settings=LessonPlanSettings(diagnostics_dir=Path("logs")),
)
plan = await generator.generate(scope, curriculum, textbook_records)
```

To run a program with no provider, record its calls once and replay them. `ReplayLM` stands in for the LM it is given, with that LM's model name and capabilities, so the requests are the ones the real LM gets. A request has one answer, so byte-identical requests from concurrent work replay the same way they recorded. A call that failed while recording replays as `RecordedCallError`. A request the cassette has no answer for raises `UnrecordedCallError` and is written to `<cassette>.missed.json`:

```python
from calm_dspy.models.replay import Cassette, ReplayLM

real = dspy.LM("openai/gpt-4o-mini")
recorder = ReplayLM(real, Cassette(Path("calls.json"), recording=True))  # calls the model
replayer = ReplayLM(real, Cassette(Path("calls.json")))  # answers from calls.json
```

## How the programs use DSPy

Paths start at `packages/calm-dspy/src/calm_dspy/` (`calm_dspy/`) or `packages/calm-core/src/calm/` (`calm/`). The call path of a revision note, condition by condition, is in [generation-call-stack.md](../../apps/backend/docs/generation-call-stack.md).

- A step that code can do over structured data is Python in calm-core, not a DSPy module: the revision note's structural checks (`calm/revision_note/validation/structural.py`), the repair strategy (`calm/revision_note/revision/decisions.py`), the KC checks (`calm/lesson_plan/precompute/verification.py`) and curated planning. Orchestration is plain Python too: `GenerateBaseReviewPack`, `FinaliseReviewPack`, `PersonaliseReviewPack`.
- Each signature is a class-based `dspy.Signature` in `calm_dspy/revision_note/contracts/` or `calm_dspy/lesson_plan/signatures/`. The docstring and the field descriptions are the whole prompt text; a `forward` adds none. Each output field is typed, usually with a Pydantic model.
- When the instructions depend on data, `dspy.make_signature` builds the signature: `signature_for(policy)` for a condition's level and plan-field codebook, `composition_contract(base)` for tool-driven writing, `critique_contract` and `repair_contract` for one pipeline version's text. A condition's prompt differs only in the data it receives.
- Each module takes its LM in the constructor, calls under `dspy.settings.context(lm=self.lm)`, and returns a domain object. The application depends on the `Protocol`s in `calm/revision_note/section_generation.py`. `section_collaborators(lm, pipeline)` in `calm_dspy/revision_note/programs.py` builds the modules for one pipeline version.
- Both products retry in a bounded Python loop: a Python check finds the issues and the next call receives them (`_refine_attempts()` in `calm_dspy/lesson_plan/generation/service.py`, `FinaliseReviewPack.finalise()` in calm-core).
- `record_prompt` in `calm_dspy/revision_note/prompt_fingerprint.py` hashes each signature's instructions, fields and schema, and `capture_prompt_provenance()` in calm-core collects the hashes for each run.
- The no-linkage lesson-plan writer can load frozen GEPA-optimised instructions: [optimized/README.md](src/calm_dspy/lesson_plan/optimized/README.md).
- In the backend, `tests/snapshots/prompts/` holds each arm's rendered prompt; after an intended prompt change, run `uv run python -m scripts.prompt_snapshots` and commit the diff. `tests/snapshots/prompts/evaluated/` holds what the study sent and is never regenerated ([pipeline-versions.md](../../apps/backend/docs/pipeline-versions.md)).

## The lesson-plan planning cache

The staged lesson-plan pipeline plans each curriculum subtopic ahead of time and keeps the result in a file cache, not the database. `calm/lesson_plan/precompute/` does the planning and `calm/lesson_plan/precompute/cache.py` (`InfrastructureArtifactCache`) keeps the cache; the drafting runtime reads it. Curated planning on the manual-linkage path skips the cache.

The backend builds it with `scripts/maintenance/build_lesson_infrastructure.py` (`--help` lists the inputs; `--subtopic-id` plans one subtopic, no option plans all). It writes to `CONFIG.lesson_plan.generation.infrastructure_cache_dir`, `apps/backend/.cache/lesson-plan-infrastructure`, under the model the runtime uses, so the runtime reads what the script writes. Each run also writes `quality-report.txt` and `summary.json` at the cache root.

Each subtopic has one directory, `<cache root>/<slugified subtopic_id>/`:

```text
<subtopic>/
  metadata.json                  # the cache key
  atomic_objectives.json
  combined_kc_plan.json
  lesson_structure.json          # merged objectives, blueprints, KCs
  lesson_assessment_items.json
  step_evidence_plans.json
  ao-NN/                         # one per atomic objective
    kc_decomposition.json
    assessment_items.json
    verification.json            # violations for this objective
```

`InfrastructureArtifactCache.get()` returns an entry only when every required file is present and `metadata.json` matches on `subtopic_id`, `infrastructure_version`, `textbook_hash`, `curriculum_hash` and `model_name`. Bump `INFRASTRUCTURE_VERSION` in `cache.py` when a cached pass changes its output shape. `invalidate(subtopic_id)` deletes one entry; `invalidate_all()` deletes every entry.

The quality report lists each invalid subtopic by violation code:

| Code                           | Meaning                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| `zero_linked_textbook_records` | The subtopic has no linked textbook records. Nothing is planned for it. |
| `source_id_not_found`          | A KC cites a record id that is not in the textbook records.             |
| `bloom_coverage_gap`           | No taught KC reaches the Bloom level of the atomic objective.           |
| `type_inconsistency`           | A KC type does not agree with the support types of its records.         |
| `dag_cycle`                    | The prerequisite graph has a cycle.                                     |

Design: [docs/core-library.md](../../docs/core-library.md).
