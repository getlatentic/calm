# calm-core

The CALM framework as a library: curriculum-aligned learning material, made from a lesson plan a teacher approves.

It holds the framework's concepts (content specifications, parts, drafts, learner state, the lesson plan), the rules each material is checked against, the generation of the revision note and the lesson note (DSPy modules that are each given their model), and a log of every model call. It needs no database, server or sign-in. The CALM app is built on it.

```bash
uv add calm-core
```

```python
from calm.rules import RULES

faults = RULES["check_lesson_note"]({"draft": {"type": "lesson-note", "sections": sections}})
```

Every model call can be logged to a file:

```python
import dspy
from pathlib import Path
from calm.generation_log import GenerationLog, GenerationLogRecorder, JsonLinesSink

recorder = GenerationLogRecorder(GenerationLog(JsonLinesSink(Path("calls.jsonl"))))
dspy.configure(lm=dspy.LM("openai/gpt-4o-mini"), callbacks=[recorder])
```

Design: [docs/core-library.md](../../docs/core-library.md).
