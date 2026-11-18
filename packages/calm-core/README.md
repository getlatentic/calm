# calm-core

The CALM framework as a library: curriculum-aligned learning material, made from a lesson plan a teacher approves.

It holds the framework's concepts (content specifications, parts, drafts, learner state, the lesson plan), the rules each material is checked against, the generation of the lesson plan, the revision note and the lesson note (DSPy programs that are each given their model), and a log of every model call. It needs no database, server or sign-in. The CALM app is built on it.

```bash
uv add calm-core
```

```python
from calm.rules import RULES

faults = RULES["check_lesson_note"]({"draft": {"type": "lesson-note", "sections": sections}})
```

From a shell, a lesson goes from files to its plan and its class materials:

```bash
calm plan --lesson lesson.json --curriculum curriculum.json --textbook textbook.jsonl \
  --model openai/gpt-4o-mini --out plan.json
calm materials plan.json --textbook textbook.jsonl --model openai/gpt-4o-mini --out materials/
calm notes plan.json materials/ --class-test class-test.json --answers answers.csv \
  --textbook textbook.jsonl --model openai/gpt-4o-mini --out notes/
```

`calm notes` grades each learner's answers against the class test, scores them by objective into the learner's state, and adapts the class revision note to it: `notes/<learner>.json`, with the learner's band per objective. `class-test.json` lists each item's objective, stem, options, correct option and the misconception each wrong option shows; `answers.csv` has the columns `student_id`, `item_id` and `selected_option`.

`calm materials` writes `lesson-note.json`, then `revision-note.json` grounded in it (`--expert textbook` grounds it in the textbook alone). `--log calls.jsonl` writes every model call. `packages/calm-core/tests/lesson/` holds one lesson's three input files.

A textbook is one JSON record per line, with a `record_id` and its text in `content` (or `prompt_text`). A plan cites a record as `"<title> (<record-id>)"`. The plan's staged pipeline reads a record by its `record_type`: `definition`, `exposition`, `summary` or `note` for concepts, `worked_example` for modelling, `exercise_block` or `exercise_item` for practice. `--grounding curriculum_only` drafts the plan in one call from the curriculum and the records.

A lesson plan is generated from the lesson's scope, its curriculum (with the objectives) and textbook records:

```python
from pathlib import Path

import dspy
from calm.lesson_plan.generation import LessonGenerationService
from calm.lesson_plan.settings import LessonPlanSettings

generator = LessonGenerationService(
    lm=dspy.LM("openai/gpt-4o-mini"),
    settings=LessonPlanSettings(diagnostics_dir=Path("logs")),
)
plan = await generator.generate(scope, curriculum, textbook_records)
```

Every model call can be logged to a file:

```python
import dspy
from pathlib import Path
from calm.generation_log import GenerationLog, GenerationLogRecorder, JsonLinesSink

recorder = GenerationLogRecorder(GenerationLog(JsonLinesSink(Path("calls.jsonl"))))
dspy.configure(lm=dspy.LM("openai/gpt-4o-mini"), callbacks=[recorder])
```

A new material is a plugin folder. The `calm` command writes one, with every field to fill in marked, or drafts it from a description with a model:

```bash
calm plugin new concept-maps
calm plugin new concept-maps --describe "a concept map of each objective" --model openai/gpt-4o-mini
calm plugin validate concept-maps
```

See [docs/artefact-plugins.md](../../docs/artefact-plugins.md).

Design: [docs/core-library.md](../../docs/core-library.md).
