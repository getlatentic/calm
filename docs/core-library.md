# The CALM core library

CALM is two things: a framework for curriculum-aligned learning material, and a product built on it. This document draws the line between them.

- **`calm-core`** (Python) and **`@calm/react`** (TypeScript) hold the framework. A researcher installs them and runs the framework with a model key and files. No database, server, sign-in or UI is needed.
- **The app** (`apps/backend`, `apps/frontend`) depends on the core like any other user. It adds what a product needs: storage, the HTTP API, sign-in, workspaces and invites, plugins per workspace, the study, the UI.

The core never imports the app. A product rule never moves into the core; a general capability the product needs is added to the core as a capability.

## 1. What the core holds

| Area | Holds | Comes from |
|---|---|---|
| Concepts | content specification and registry, parts and units, drafts, lesson units, approval and review status, provenance | `artefacts/core/domain`, `content_engine/domain` |
| Lesson plan | the session-plan schema and view, objective sections, plan requirements | `artefacts/types/lesson_plan/domain`, `drafting/schemas`, `shared/session_plan_view.py` |
| Class materials | lesson note, revision-note schemas and sections, generation policy | `artefacts/lesson_note/domain`, `post_class_review_pack/{schemas,domain}` |
| Learners | learner state, bands per objective, building state from answers | `learner_state` |
| Checks | the rules per material kind, item checks, structural pack checks | `content_engine/rules`, `assessments/domain/item_checks.py`, `post_class_review_pack/application/validation` |
| Generation | the DSPy pipelines the study evaluated: generate a class note, personalise it, finalise it, draft a lesson note, generate a lesson plan | `post_class_review_pack/infrastructure/dspy`, `generate_base.py`, `personalise.py`, `finalise_pack.py`, `lesson_note/application/draft.py`, `lesson_plan/drafting` |
| Text | markup, rounding, LaTeX, TikZ to SVG | the product-free half of `app/shared` |
| Plugins | the plugin format and its loader, and the engine that fills a draft from a plugin | `content/plugins`, `content_engine` |

## 2. Two ways to make a material

The core makes material in two ways.

- **DSPy pipelines.** The lesson plan, the revision note and the lesson note are each a DSPy program, written as code. These are what the study evaluated, and they are in the core.
- **The engine and a plugin.** The engine is one agent loop that fills a draft part by part. A plugin is data: `plugin.json`, a specification, skills, and `mcp.json`, which names the MCP servers the plugin uses. Everything that is particular to a material runs as a tool on one of those servers. So the core does not know a plugin by name, in the same way WordPress does not know its plugins.

| WordPress | CALM |
|---|---|
| WordPress core | `calm-core`: the engine, the plugin format and loader, specifications and parts, the lesson plan, the MCP client |
| A plugin folder | `plugin.json`, specification, skills, `mcp.json`; installed and turned on per workspace |
| A plugin's PHP | the plugin's MCP server. It runs outside the process, so a plugin can bring its own logic without running its code in ours |
| Bundled plugins | the class test, slide deck, lesson note and revision note, served by the bundled MCP server |

A plugin uses its server for three things:

| What | The spec names | Example |
|---|---|---|
| Checks | `checks: {server: [tool, ...]}` | `{"lpcg": ["check_class_test", "class_test_second_reading"]}` |
| Fields added when the draft is saved | the plugin's additions tool | the slide deck's cover |
| What happens after the draft is saved | `on_save: {server: tool}` | the class test writes its items for diagnostics |

A finished draft is saved the same way for every plugin; its `on_save` tool does the rest. The lesson plan is not a plugin: it is the framework's input.

The app draws the bundled kinds with their own React components. Any other plugin is drawn by its server's MCP App (`show_content`), or from its specification's parts when the server has no page for it.

## 3. What the core asks for

The core declares an interface for each thing it cannot do alone. None takes a database session.

| Interface | Does | Core default | App implementation |
|---|---|---|---|
| `LanguageModel` | the model each module calls; passed in, never read from global settings | a `dspy.LM` from a model id and key | the role map in `infra/llm_models.py` |
| `Sources` | textbook excerpts and figures for an objective | read from a folder of files | `expert_content` tables |
| `Drawings` | render a TikZ figure | local TeX | the `figures` table and cache |
| `Drafts` | keep a draft while it is written | in memory | `content_drafts` |
| `GenerationSink` | write each model call the log records | `JsonLinesSink` | `GenerationEventSink` (`generation_events`) |

## 4. How a researcher uses it

```python
from calm import Curriculum, LessonPlan, ClassMaterials, LearnerNotes, check

plan = LessonPlan.load("plan.json")
materials = ClassMaterials(lm).generate(plan, sources=Sources.folder("textbook/"))
notes = LearnerNotes(lm).personalise(materials.revision_note, answers="class-test.csv")
faults = check(materials, plan)
```

The package also installs a command:

```text
calm plan       curriculum + lesson scope   -> plan.json
calm materials  plan.json + sources/        -> materials/*.json
calm notes      materials/ + answers.csv    -> notes/<learner>.json
calm check      any of the above            -> faults, one per line
```

## 5. How the app uses it

```text
apps/backend   depends on calm-core (uv path dependency, editable)
               supplies: SQLAlchemy stores, FastAPI routes, Google sign-in, Casbin roles,
               workspaces, invites, plugins per workspace, jobs, the MCP server,
               the study and its evaluation
apps/frontend  depends on @calm/react
               supplies: router, API client, sign-in, the UI kit (shadcn on Base UI), pages
```

## 6. What keeps it true

- An import-linter contract: `calm` imports nothing from `app`, `sqlalchemy`, `fastapi` or `casbin`. It runs in `make quality`.
- The core has its own tests. They run with no database.
- A test runs `calm plan`, `calm materials`, `calm notes` and `calm check` on one lesson from files, with a scripted model. It runs on every change.
- `@calm/react` imports no router, query client or API client. A figure's URL is a prop.

## 7. Order of work

Each step is its own pull request. The app stays green after each one.

1. Done. Package and contract: `packages/calm-core`, the backend's dependency on it, the contract. The concepts, the learner state, the rules and the text helpers moved.
2. Done for the revision note and the lesson note. Their schemas, requests, sections, validation, finishing and DSPy modules moved; each module is given its model. The generation log is `calm.generation_log`: `log_context`, a DSPy recorder, and a sink. The core ships `JsonLinesSink`; the app writes `generation_events` through `GenerationEventSink`.
3. Done. The lesson-plan program is `calm.lesson_plan`: the generator, its precompute and cache, its DSPy modules, its validation, and the lesson grammar and schema. `LessonGenerationService` is given its model and `LessonPlanSettings`; the app passes its own model, folders and progress log.
4. Command, files and plugins. Add the file-backed `Sources` and `Drafts`, the plugin loader, the `calm` command, and the end-to-end test. Move the checks that belong to one material out of `calm.rules.RULES` onto the bundled MCP server, and turn the app's saves for the lesson note, revision note and class test into `on_save` tools. The shipped plugins become their own package, `calm-materials`.
5. The engine. Move the agent loop that fills a draft part by part, with its tools, behind `Drafts` and `Sources`. The MCP server, catalogue and auth stay in the app.
6. `@calm/react`. Move the renderers (rich text, figures, lesson note, slides, class test, revision note, section compare, the alignment thread) into `packages/calm-react`.
7. Product. Workspaces, invites, setup and plugins per workspace are built in the app, on the core.
