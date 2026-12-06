# calm-dspy

CALM's DSPy programs: the lesson plan, the lesson note and the revision note the study evaluated, and each learner's revision note adapted from the class's. Each program is given its language model; none reads one from global settings.

```bash
uv add ./packages/calm-dspy   # from a clone of this repository
```

From a shell, a lesson goes from files to its plan, its class materials and each learner's note:

```bash
calm plan --lesson lesson.json --curriculum curriculum.json --textbook textbook.jsonl \
  --model openai/gpt-4o-mini --out plan.json
calm materials plan.json --textbook textbook.jsonl --model openai/gpt-4o-mini --out materials/
calm notes plan.json materials/ --class-test class-test.json --answers answers.csv \
  --textbook textbook.jsonl --model openai/gpt-4o-mini --out notes/
```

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

Design: [docs/core-library.md](../../docs/core-library.md).
