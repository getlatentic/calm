# The CALM core library

CALM is two things: a framework for curriculum-aligned learning material, and a product built on it. This document draws the line between them.

- **The framework** is four Python packages and one TypeScript package (section 1). A researcher installs the ones they need and runs the framework with a model key and files. No database, server, sign-in or UI is needed.
- **The app** (`apps/backend`, `apps/frontend`) depends on the core like any other user. It adds what a product needs: storage, the HTTP API, sign-in, workspaces and invites, plugins per workspace, the study, the UI.

The core never imports the app. A product rule never moves into the core; a general capability the product needs is added to the core as a capability.

## 1. The packages

| Package          | Holds                                                                                                                                                                                    | Depends on                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `calm-core`      | specifications and parts, drafts, the lesson-plan schema and grammar, rules any material can use, text, learner state, the generation log, the plugin format and loader, the engine loop | pydantic, lxml, jsonschema |
| `calm-dspy`      | the DSPy programs the study evaluated (lesson plan, revision note, lesson note), the engine's DSPy writer, the DSPy log recorder                                                         | `calm-core`, dspy          |
| `calm-materials` | the shipped plugins, and the MCP server for their checks that need no product data                                                                                                       | `calm-core`                |
| `calm-study`     | the study: conditions C0 to C4, the rubrics, the judge, runs, analysis, the rater instrument and the dataset export, read from the published dataset files                               | `calm-dspy`                |
| `@calm/react`    | the renderers for each material                                                                                                                                                          | React                      |

A researcher who uses plugins installs `calm-core` and `calm-materials`. A researcher who replicates the study installs `calm-study`. The app depends on all of them.

## 2. What the core holds

| Area                        | Holds                                                                                                                                   | Comes from                                                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Concepts                    | content specification and registry, parts and units, drafts, lesson units, approval and review status, provenance                       | `artefacts/core/domain`, `content_engine/domain`                                                                                                                   |
| Lesson plan                 | the session-plan schema and view, objective sections, plan requirements                                                                 | `artefacts/types/lesson_plan/domain`, `drafting/schemas`, `shared/session_plan_view.py`                                                                            |
| Class materials             | lesson note, revision-note schemas and sections, generation policy                                                                      | `artefacts/lesson_note/domain`, `post_class_review_pack/{schemas,domain}`                                                                                          |
| Learners                    | learner state, bands per objective, building state from answers                                                                         | `learner_state`                                                                                                                                                    |
| Checks                      | the rules per material kind, item checks, structural pack checks                                                                        | `content_engine/rules`, `assessments/domain/item_checks.py`, `post_class_review_pack/application/validation`                                                       |
| Generation (in `calm-dspy`) | the DSPy pipelines the study evaluated: generate a class note, personalise it, finalise it, draft a lesson note, generate a lesson plan | `post_class_review_pack/infrastructure/dspy`, `generate_base.py`, `personalise.py`, `finalise_pack.py`, `lesson_note/application/draft.py`, `lesson_plan/drafting` |
| Text                        | markup, rounding, LaTeX, TikZ to SVG                                                                                                    | the product-free half of `app/shared`                                                                                                                              |
| Plugins                     | the plugin format and its loader, and the engine that fills a draft from a plugin                                                       | `content/plugins`, `content_engine`                                                                                                                                |

## 3. Two ways to make a material

The core makes material in two ways.

- **DSPy pipelines.** The lesson plan, the revision note and the lesson note are each a DSPy program, written as code. These are what the study evaluated, and they are in the core.
- **The engine and a plugin.** The engine is one agent loop that fills a draft part by part. A plugin is data: `plugin.json`, a specification, skills, and `mcp.json`, which names the MCP servers the plugin uses. Everything that is particular to a material runs as a tool on one of those servers. So the core does not know a plugin by name, in the same way WordPress does not know its plugins.

| WordPress       | CALM                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| WordPress core  | `calm-core`: the engine, the plugin format and loader, specifications and parts, the lesson plan, the MCP client           |
| A plugin folder | `plugin.json`, specification, skills, `mcp.json`; installed and turned on per workspace                                    |
| A plugin's PHP  | the plugin's MCP server. It runs outside the process, so a plugin can bring its own logic without running its code in ours |
| Bundled plugins | `calm-materials`: the class test, slide deck, lesson note, revision note and lesson plan                                   |

A plugin uses its server for three things:

| What                                                    | The spec names                  | Example                                                       |
| ------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------- |
| Checks                                                  | `checks: {server: [tool, ...]}` | `{"lpcg": ["check_class_test", "class_test_second_reading"]}` |
| Fields added when the draft is saved                    | the plugin's additions tool     | the slide deck's cover                                        |
| Where the finished draft is stored, when not as content | `saves: {server: [tool]}`       | `save_class_test` writes the items grading reads              |

A finished draft is stored as content unless its plugin names a saving tool. The lesson-plan schema is in the core because every other material is made from a plan; the lesson-plan plugin is how the engine drafts one.

A tool that only reads the draft and the plan runs on the `calm-materials` server. A tool that reads or writes the product's data is served by the app's own `/mcp`, and a plugin names both servers in its `mcp.json`:

| Tool                                                                                                          | Server                             | Why                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------ |
| `check_class_test`, `check_lesson_note`, `check_revision_note`, `check_slide_deck`                            | `calm-materials`                   | read only the draft                                                                  |
| `class_test_second_reading`                                                                                   | `calm-materials`, with a model key | asks a model to answer each item                                                     |
| `check_lesson_plan`                                                                                           | the app                            | reads the lesson's planning data                                                     |
| `check_revision_note_pack`, `check_learner_revision_note`                                                     | the app                            | read the revision-note pack and the learner's marked work                            |
| `save_lesson_plan`, `save_lesson_note`, `save_revision_note`, `save_learner_revision_note`, `save_class_test` | the app                            | write plan versions, `lesson_notes`, the revision-note pack and the class-test items |

The app draws the bundled kinds with their own React components. Any other plugin is drawn by its server's MCP App (`show_content`), or from its specification's parts when the server has no page for it.

## 4. What the core asks for

The core declares an interface for each thing it cannot do alone. None takes a database session.

| Interface        | Does                                                                    | Core default                        | App implementation                            |
| ---------------- | ----------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------- |
| `LanguageModel`  | the model each module calls; passed in, never read from global settings | a `dspy.LM` from a model id and key | the role map in `calm_dspy/models/records.py` |
| `Sources`        | textbook excerpts and figures for an objective                          | read from a folder of files         | `expert_content` tables                       |
| `Drawings`       | render a TikZ figure                                                    | local TeX                           | the `figures` table and cache                 |
| `Drafts`         | keep a draft while it is written                                        | in memory                           | `content_drafts`                              |
| `GenerationSink` | write each model call the log records                                   | `JsonLinesSink`                     | `GenerationEventSink` (`generation_events`)   |

## 5. How a researcher uses it

```python
from calm import Curriculum, LessonPlan, ClassMaterials, LearnerNotes, check

plan = LessonPlan.load("plan.json")
materials = ClassMaterials(lm).generate(plan, sources=Sources.folder("textbook/"))
notes = LearnerNotes(lm).personalise(materials.revision_note, answers="class-test.csv")
faults = check(materials, plan)
```

The package also installs a command:

```text
calm plan             lesson scope + curriculum + textbook  -> plan.json
calm materials        plan.json + textbook                  -> lesson-note.json, revision-note.json
calm notes            plan + materials/ + class test + answers  -> notes/<learner>.json
calm-materials check  a draft                               -> faults, one per line
```

## 6. How the app uses it

```text
apps/backend   depends on calm-core (uv path dependency, editable)
               supplies: SQLAlchemy stores, FastAPI routes, Google sign-in, Casbin roles,
               workspaces, invites, plugins per workspace, jobs, the MCP server,
               the study and its evaluation
apps/frontend  depends on @calm/react
               supplies: router, API client, sign-in, the UI kit (shadcn on Base UI), pages
```

## 7. What keeps it true

- An import-linter contract: `calm` imports nothing from `app`, `sqlalchemy`, `fastapi` or `casbin`. It runs in `make quality`.
- The core has its own tests. They run with no database.
- A test runs `calm plan` and `calm materials` on one lesson from files, replaying a recording of a real model, so every prompt and parser runs. A changed prompt has no recording and fails. It runs on every change.
- `@calm/react` imports no router, query client or API client. A figure's URL is a prop.

## 8. Order of work

Each step is its own pull request. The app stays green after each one.

1. Done. Package and contract: `packages/calm-core`, the backend's dependency on it, the contract. The concepts, the learner state, the rules and the text helpers moved.
2. Done for the revision note and the lesson note. Their schemas, requests, sections, validation, finishing and DSPy modules moved; each module is given its model. The generation log is `calm.generation_log`: `log_context`, a DSPy recorder, and a sink. The core ships `JsonLinesSink`; the app writes `generation_events` through `GenerationEventSink`.
3. Done. The lesson-plan program is `calm.lesson_plan`: the generator, its precompute and cache, its DSPy modules, its validation, and the lesson grammar and schema. `LessonGenerationService` is given its model and `LessonPlanSettings`; the app passes its own model, folders and progress log.
4. Command, files and plugins, in three pull requests.
   - Done: `calm-materials`. The shipped plugins and the library plugin, the four material checks, the slide-deck cover and an MCP server that serves them (`calm-materials`, over stdio or HTTP). The plugin format and loader are `calm.plugins` in the core; `calm.rules` keeps the checks any material can use. Every check tool is given `{draft_id, draft, source}` and every adding tool `{draft_id, plan}`, so a server outside the app can check a draft. The namespace is `com.getlatentic.calm`. `calm plugin new` writes a new material's folder, by hand or drafted by a model from a description, and `calm plugin validate` checks one.
   - Done: saving tools. A plugin names the tool that stores its finished drafts in `saves`; the app's `/mcp` serves `save_lesson_plan`, `save_lesson_note`, `save_revision_note`, `save_learner_revision_note` and `save_class_test`, and the drafting service keeps no map by kind. The two reviews that read app data are check tools.
   - Done: command and files. `calm.sources` reads a textbook from JSON Lines and answers the passage a plan cites; the revision note's pipeline is composed in `calm_dspy.revision_note.programs`; `calm plan` and `calm materials` run a lesson from files; `calm-materials check` runs a draft's checks. A test runs one lesson from files through both commands on a recording of a real model.
   - Done: `calm notes`. `calm.learners.answers` grades a class test's answers against its items, `calm.learners.scoring` scores them by objective, and `learner_inputs_from` turns the learner state into what the personaliser reads; the app keeps only the database reads around them. `calm notes` writes each learner's revision note, grounded as the class note was. The end-to-end test runs both learners of the fixture.
5. Done. `calm-dspy` holds the DSPy programs (lesson plan, lesson note, revision note and the learner's note), the agent loop, the DSPy log recorder and the plugin drafter, and adds `calm plan`, `calm materials`, `calm notes` and `calm draft` to the core's `calm` through the `calm.commands` entry point group. `calm-core` depends on no model framework; its import contract forbids `dspy`, `litellm` and `calm_dspy`. DSPy-free modules that sat in `dspy` packages stay in the core: `calm.lesson_plan.planning`, `calm.lesson_plan.generated`, `calm.revision_note.tools`, `calm.revision_note.tracing` and `calm.revision_note.contracts`.
6. `calm-study`, in four pull requests.
   - Done: model setup. `calm_dspy.models` holds the model records (how each model is called and what it cannot be sent), its hosts and keys, the role map, and `lm_for(model)`, which builds an LM with those applied; the app, its jobs, the harnesses and the `calm` commands all build their models there. `calm plan --model deepseek-v4-flash` calls DeepSeek's own endpoint with its quirks applied.
   - Done: the study. `calm-study` holds the study design (`calm_study.design`: conditions, hypotheses, rubrics and the study's identity), the statistics, the rater worksheets and the H1 and H2 harnesses, with their own strict types, contract (`app`, `sqlalchemy`, `fastapi`, `casbin`, `starlette` and `calm_materials` are forbidden) and tests. The harnesses read and write `research/<harness>/` under the folder a run starts in, which in this repository is `apps/backend`. `calm_dspy.models.recording` is the LM that records what a program sends, for the checks on both sides.
   - Done: replication test. `calm-study`'s `tests/test_replication.py` runs the H1 and H2 commands on one invented lesson and two invented learners, from files, on a recording of deepseek-v4-flash. H2 takes the H1 run it personalises (`--base-run`) and its lessons (`--lessons`). The replaying LM is `calm_dspy.models.replay`; it stands in for the LM it replaces, with that LM's capabilities, so the requests are the real ones. Recording it found two faults on DeepSeek, now fixed in the model records: litellm 1.110 refused the `reasoning_effort` that ReActV2's `next_thought` adds (`takes_reasoning_effort`), and DeepSeek's thinking mode refused the forced `submit` that ends a loop at `max_iters` (`forced_tool_choice_needs_thinking_off`). DeepSeek now serves the `deepseek-v4-flash` id as DeepSeek-V4.1-Flash, so the recording pins the prompts and parsers, not the study's model.
   - Done: one home for the study. `calm-study` also holds the rater instrument (`calm_study.design.instrument`), `calm_study.human_rating` with its results register, `calm_study.dataset_export` and `calm_study.working_records`. No package imports `app` or writes a database. The study import, which writes the concluded study into the app's database, is server code (`app.domains.experiments.study_import`), and the dataset lock is `app.infra.datasets`. `apps/backend/research` keeps the study's data, the retired harnesses and `runners/`, the research commands that call the app.
7. The engine, in three pull requests. Move the agent loop that fills a draft part by part, with its tools, behind `Drafts` (in memory in the core) and `Sources`. The catalogue and auth stay in the app.
   - Done: ports without a session. No drafting port takes a database session: each adapter is given its session when it is made, and the app builds the drafting service, the check and adding tools and the saving tools over one session per call. The catalogue is the `ContentTypes` port, whose lookups raise `DraftError`; the draft store is `DraftStore`, which commits.
   - Done: the engine into the core. `calm.engine.drafting` holds the drafting service, its ports and the destinations that need only ports; `calm.engine.server` serves the draft tools over MCP, each call opening a `Desk` (the service, who calls, and what they may do); `calm.engine.loop` runs a writer until the draft is complete and checked, inside an `Acting` context the app sets to `as_the_app`. Drafts and content can be kept in memory. The DSPy writer and checker are `calm_dspy.engine`. The app keeps the catalogue, sign-in and permissions, its database adapters and destinations, discovery, comments, files and the external agent harnesses.
   - Done: `calm write`. `calm.engine.from_files` serves the draft tools over the plugins (`PluginTypes`), one lesson (`PlanLessons`) and drafts in memory; a plugin's own tools are answered by the servers of the installed materials (`LocalTools`), found under the `calm.materials` entry point group, and a tool none has is listed as not run. The built-in types are data in the core (`built_in_types`). `calm write` in `calm-dspy` runs the engine with the DSPy writer and checker; a test writes a slide deck on a recording of deepseek-v4-flash. Each command runs with its model's record transport, and a forced tool call turns DeepSeek's thinking off as its endpoint requires.
8. Done. `@calm/react` (`packages/calm-react`) holds the renderers: rich text and maths, figures, the lesson note, slides, the class test, the exam questions, the revision note, the section compare and the alignment thread. It takes what it shows as props, imports no router, query client or app (ESLint refuses one), and is told where figures are served by `FigureSourcesProvider`. The app links it as `file:../../packages/calm-react` and resolves its peer dependencies with `resolve.dedupe`, so Cloudflare Pages, which installs only `apps/frontend`, builds it. The app keeps the wrappers that fetch: `ContentView`, `LessonNoteSection` and `DiagnosticItemList`, which gives `ClassTestItems` the plan's objectives.
9. Product, built in the app on the core.
   - Done: workspaces and invitations. Each school is a workspace with members (`school_members`): its owner and its teachers. The owner invites a teacher by email; the invitation is a link only that person can accept, signed in with Google, and Cloudflare Email Sending sends it when `CLOUDFLARE_EMAIL_API_TOKEN` is set. A member reaches the workspace's classes; a removed member reaches none. The first Google sign-in owns its personal workspace.
   - Done: class setup. The first Google sign-in makes an empty personal workspace that the teacher owns. A teacher with no class is sent to set one up: they pick a curriculum, name the class and pick the term they teach now. The class gets the curriculum's scheme of work for every term, and it opens on the current term. A curriculum is offered only when the template school's scheme of work covers every term. The class list shows every class the teacher teaches.
   - Done: plugins per workspace. The owner adds and removes library plugins for their workspace (`workspace_plugins`); a class makes a library material only when its workspace added it. A teacher cannot add one for everyone. Built-in and shipped materials are in every workspace.
   - Done: the UI kit on shadcn and Base UI. Every control of the app comes from `apps/frontend/src/shared/components/ui/`, styled with the graspy tokens. `@calm/react` keeps its own plain HTML, as it depends on nothing of the app.
   - Done: subjects and who teaches them. A class can take several curricula of its grade. The owner assigns each member the subjects they teach (`teacher_workspaces.assigned`, checked by `still_teaches`); a new member teaches nothing until assigned.
   - Done: learner sign-in. A teacher of a class adds a learner with their first name and surname; the learner gets a student ID (`OBI-4821`) and starts with their surname as the password, which they must change at the first sign-in (`learner_sign_ins`, `POST /auth/learner`). Wrong passwords in a row lock the sign-in for a while. A teacher of the class prints the class's sign-in cards and resets a password back to the surname.
   - Done: staff on Google. An admin adds a researcher, rater or admin by email and role, with no code; Google sign-in opens that account in its role. Access codes stay for study accounts, seeded accounts, plugins and the MCP server.
   - Done: Google sign-in without Firebase. The API is the OpenID Connect client: `GET /auth/oidc/google/start` sends the browser to Google with PKCE, a nonce and a state kept in a host-only cookie; `/callback` checks the ID token and sends the browser to the frontend with a code that `POST /auth/oidc/handoff` trades once, within two minutes, for a session (`sign_in_handoffs`). An account made through Firebase, or added by email, is linked to the Google account at its next sign-in. The client secret is `GOOGLE_OAUTH_CLIENT_SECRET`; without it Google sign-in is off. `GOOGLE_OIDC_ISSUER` points the API at a test provider, and the API refuses to start unless that provider is on localhost. `cypress/e2e/sign_in.cy.ts` signs in through such a provider (`cypress/mock-google/compose.yaml`).
