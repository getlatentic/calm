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
| Generation | the DSPy modules and contracts, and the orchestration that is already free of storage: generate a class note, personalise it, finalise it, draft a lesson note, generate a lesson plan | `post_class_review_pack/infrastructure/dspy`, `generate_base.py`, `personalise.py`, `finalise_pack.py`, `lesson_note/application/draft.py`, `lesson_plan/drafting` |
| Text | markup, rounding, LaTeX, TikZ to SVG | the product-free half of `app/shared` |
| Material kinds | the shipped specifications and plugin definitions as data | `artefacts/specifications`, `apps/backend/plugins` |

## 2. What the core asks for

The core declares an interface for each thing it cannot do alone. None takes a database session.

| Interface | Does | Core default | App implementation |
|---|---|---|---|
| `LanguageModel` | the model each module calls; passed in, never read from global settings | a `dspy.LM` from a model id and key | the role map in `infra/llm_models.py` |
| `Sources` | textbook excerpts and figures for an objective | read from a folder of files | `expert_content` tables |
| `Drawings` | render a TikZ figure | local TeX | the `figures` table and cache |
| `Drafts` | keep a draft while it is written | in memory | `content_drafts` |
| `GenerationSink` | write each model call the log records | `JsonLinesSink` | `GenerationEventSink` (`generation_events`) |

## 3. How a researcher uses it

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

## 4. How the app uses it

```text
apps/backend   depends on calm-core (uv path dependency, editable)
               supplies: SQLAlchemy stores, FastAPI routes, Google sign-in, Casbin roles,
               workspaces, invites, plugins per workspace, jobs, the MCP server,
               the study and its evaluation
apps/frontend  depends on @calm/react
               supplies: router, API client, sign-in, the UI kit (shadcn on Base UI), pages
```

## 5. What keeps it true

- An import-linter contract: `calm` imports nothing from `app`, `sqlalchemy`, `fastapi` or `casbin`. It runs in `make quality`.
- The core has its own tests. They run with no database.
- A test runs `calm plan`, `calm materials`, `calm notes` and `calm check` on one lesson from files, with a scripted model. It runs on every change.
- `@calm/react` imports no router, query client or API client. A figure's URL is a prop.

## 6. Order of work

Each step is its own pull request. The app stays green after each one.

1. Done. Package and contract: `packages/calm-core`, the backend's dependency on it, the contract. The concepts, the learner state, the rules and the text helpers moved.
2. Done for the revision note and the lesson note. Their schemas, requests, sections, validation, finishing and DSPy modules moved; each module is given its model. The generation log is `calm.generation_log`: `log_context`, a DSPy recorder, and a sink. The core ships `JsonLinesSink`; the app writes `generation_events` through `GenerationEventSink`.
3. Lesson plan generation. Move the DSPy lesson-plan program; pass it the model and its settings instead of reading `dspy.settings` and the app config.
4. Command and files. Add the file-backed `Sources` and `Drafts`, the `calm` command, and the end-to-end test.
5. The engine. Move the agent loop that fills a draft part by part, with its tools, behind `Drafts` and `Sources`. The MCP server, catalogue and auth stay in the app.
6. `@calm/react`. Move the renderers (rich text, figures, lesson note, slides, class test, revision note, section compare, the alignment thread) into `packages/calm-react`.
7. Product. Workspaces, invites, setup and plugins per workspace are built in the app, on the core.
