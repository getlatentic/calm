# calm-core

The CALM framework as a library: curriculum-aligned learning material, made from a lesson plan a teacher approves.

It holds the framework's concepts (content specifications, parts, drafts, learner state), the rules each material is checked against, and the text helpers they share. It needs no database, server or sign-in. The CALM app is built on it.

```bash
uv add calm-core
```

```python
from calm.rules import RULES

faults = RULES["check_lesson_note"]({"draft": {"type": "lesson-note", "sections": sections}})
```

Design: [docs/core-library.md](../../docs/core-library.md).
