# calm-materials

The learning materials that ship with CALM, as plugins: the class test, the slide deck, the lesson note, the revision note and the lesson plan. It also holds the checks those plugins list, and an MCP server that serves them. It adds itself to the `calm.materials` entry point group, so `calm write` finds its plugins and its server when it is installed.

```bash
uv add ./packages/calm-materials   # from a clone of this repository
calm-materials serve             # serve the checks over stdio
calm-materials serve --port 8100 # or over streamable HTTP
calm-materials check draft.json  # a draft's faults, one per line
```

```python
from calm_materials import SHIPPED_DIR
from calm_materials.checks import CHECKS
from calm.plugins.reader import read_plugins

plugins, problems = read_plugins(SHIPPED_DIR / "class-test")
faults = CHECKS["check_class_test"]({"draft": {"type": "class-test", "sections": sections}})
```

A check tool takes `{"draft", "source"}` and answers `{"faults": [...]}`; `source` is the lesson's approved note and objectives. An adding tool takes `{"plan"}` and answers `{"additions": {...}}`.

Design: [docs/core-library.md](../../docs/core-library.md).
