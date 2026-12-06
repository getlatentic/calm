# Docs

How CALM works now.

## The system

| Doc                                                        | What it covers                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| [core-library.md](core-library.md)                         | The framework as a library (`calm-core`), and the app built on it          |
| [architecture.md](architecture.md)                         | The apps, the backend domains, the content engine, and the background jobs |
| [../deploy/ansible/README.md](../deploy/ansible/README.md) | How the app is deployed                                                    |
| [data-model.md](data-model.md)                             | Every table, its keys, and the identifier patterns                         |
| [glossary.md](glossary.md)                                 | The terms and codes, and where each one lives in the code                  |
| [ui-ux.md](ui-ux.md)                                       | The pages and flows for each role                                          |
| [design-system.html](design-system.html)                   | The visual design system                                                   |

## The teaching content

| Doc                                                              | What it covers                                                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| [curriculum-model.md](curriculum-model.md)                       | Topics, objectives, and knowledge components                         |
| [textbook-curriculum-linkage.md](textbook-curriculum-linkage.md) | How objectives link to textbook records                              |
| [content-types.md](content-types.md)                             | The content types, registering a new one, and the MCP content engine |
| [add-a-material.md](add-a-material.md)                           | How to add a new kind of learning material, step by step             |
| [artefact-plugins.md](artefact-plugins.md)                       | The plugin folder that adds a material type and its generators       |
| [agent-harnesses.md](agent-harnesses.md)                         | How to use CALM from Claude Code, Codex and other agents             |
| [revision-note-generation.md](revision-note-generation.md)       | How the class and student revision notes are made                    |
| [learner-model.md](learner-model.md)                             | The learner state that personalises a revision note                  |

## The backend code

The backend's own design notes are in [`apps/backend/docs/`](../apps/backend/docs/).
Start with [generation-call-stack.md](../apps/backend/docs/generation-call-stack.md) for how a request becomes a model call.
