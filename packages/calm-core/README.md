# calm-core

The CALM framework as a library: curriculum-aligned learning material, made from a lesson plan a teacher approves.

It holds the framework's concepts and needs no model framework, database or sign-in:

- content specifications, parts and drafts, and the plugin format and loader (`calm.plugins`)
- the lesson plan's schema, grammar and planning support
- learner state, and the grading and scoring of a class test's answers (`calm.learners`)
- the checks any material can use (`calm.rules`) and the text helpers
- the textbook a lesson is grounded in (`calm.sources`), and a log of every model call (`calm.generation_log`)
- the engine (`calm.engine`): the drafting service and its ports, the MCP tools a writer fills a draft with (`calm.engine.server`), and the loop that runs a writer until the draft is complete and checked; drafts and content can be kept in memory (`calm.engine.drafting.memory`)

The model-backed programs are in [`calm-dspy`](../calm-dspy); the shipped materials in [`calm-materials`](../calm-materials). The CALM app is built on all three.

```bash
uv add ./packages/calm-core   # from a clone of this repository
```

```python
from pathlib import Path
from calm.plugins.reader import read_plugins

plugins, problems = read_plugins(Path("concept-maps"))
```

A new material is a plugin folder. The `calm` command writes one with every field to fill in marked, and checks one:

```bash
calm plugin new concept-maps
calm plugin validate concept-maps
```

With `calm-dspy` installed, `calm` also runs a lesson from files (`calm plan`, `calm materials`, `calm notes`) and drafts a plugin from a description (`calm draft`). See [docs/artefact-plugins.md](../../docs/artefact-plugins.md).

Design: [docs/core-library.md](../../docs/core-library.md).
