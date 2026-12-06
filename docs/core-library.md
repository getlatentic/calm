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

| Area                        | Holds                                                                                                                                   | Where                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Concepts                    | content specification and registry, parts and units, drafts, lesson units, approval and review status, provenance                       | `calm.specification`, `calm.drafts`, `calm.versions`                        |
| Lesson plan                 | the session-plan schema and view, objective sections, plan requirements                                                                 | `calm.lesson_plan`                                                          |
| Class materials             | lesson note, revision-note schemas and sections, generation policy                                                                      | `calm.lesson_note`, `calm.revision_note`                                    |
| Learners                    | learner state, bands per objective, building state from answers                                                                         | `calm.learners`                                                             |
| Checks                      | the rules per material kind, item checks, structural pack checks                                                                        | `calm.rules`                                                                |
| Generation (in `calm-dspy`) | the DSPy pipelines the study evaluated: generate a class note, personalise it, finalise it, draft a lesson note, generate a lesson plan | `calm_dspy.revision_note`, `calm_dspy.lesson_note`, `calm_dspy.lesson_plan` |
| Text                        | markup, rounding, LaTeX, TikZ to SVG                                                                                                    | `calm.text`                                                                 |
| Plugins                     | the plugin format and its loader, and the engine that fills a draft from a plugin                                                       | `calm.plugins`, `calm.engine`                                               |

## 3. Two ways to make a material

- **DSPy pipelines.** The lesson plan, the revision note and the lesson note are each a DSPy program, written as code. These are what the study evaluated.
- **The engine and a plugin.** The engine is one agent loop that fills a draft part by part. A plugin is data: `plugin.json`, a specification, skills, and `mcp.json`, which names the MCP servers the plugin uses. Everything that is particular to a material runs as a tool on one of those servers, so the core does not know a plugin by name.

A plugin uses its servers for three things:

| What                                                    | The spec names                  | Example                                                       |
| ------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------- |
| Checks                                                  | `checks: {server: [tool, ...]}` | `{"lpcg": ["check_class_test", "class_test_second_reading"]}` |
| Fields added when the draft is saved                    | the plugin's additions tool     | the slide deck's cover                                        |
| Where the finished draft is stored, when not as content | `saves: {server: [tool]}`       | `save_class_test` writes the items grading reads              |

A finished draft is stored as content unless its plugin names a saving tool. The lesson-plan schema is in the core because every other material is made from a plan; the lesson-plan plugin is how the engine drafts one.

In the app, the shipped plugins' `mcp.json` names one server, `lpcg`, the app's own `/mcp`. It serves every tool they name: the checks and additions from `calm-materials`, and the tools that read or write the product's data. Outside the app, `calm write` answers a plugin's tools from the `calm-materials` server, which serves the checks and additions that need no product data; a tool it does not have is listed as not run.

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

## 5. What keeps it true

- An import-linter contract: `calm` imports nothing from `app`, `sqlalchemy`, `fastapi` or `casbin`. It runs in `make quality`.
- The core has its own tests. They run with no database.
- A test runs `calm plan` and `calm materials` on one lesson from files, replaying a recording of a real model, so every prompt and parser runs. A changed prompt has no recording and fails. It runs on every change.
- `@calm/react` imports no router, query client or API client. A figure's URL is a prop.
