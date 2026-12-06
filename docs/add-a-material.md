# Add a learning material

CALM writes any kind of learning material a plugin describes. The lesson plan, lesson note, class
test, revision note and slide deck are plugins too. A new material is a new plugin folder: no code
in the core, the app or another plugin changes.

This guide builds one, exit tickets, from an empty folder to a material a teacher can generate. The
full reference for every file and field is [artefact-plugins.md](artefact-plugins.md).

## How a plugin is used

A plugin says what the material is and how to write it well. The engine does the writing:

1. A teacher approves a lesson plan and asks for the material.
2. The engine's writer, an agent, reads the lesson: the plan and the approved lesson note.
3. It writes one part for each unit of the lesson, such as each objective, following the plugin's
   skill. The app checks each part against the plugin's spec.
4. A second reader checks each part against the requirements, and the writer fixes what it finds.
5. The teacher reviews the material and approves it.

So a plugin holds two things: a **spec** (the shape of one part and the rules it must meet) and a
**skill** (instructions for writing it well). It can also link MCP servers whose tools the writer
may use, or that check a draft by program.

## 1. Decide what one part is

Pick the unit the material is written per. Each unit gets one part:

| `unit`                 | One part per                   |
| ---------------------- | ------------------------------ |
| `lesson`               | lesson                         |
| `lesson_objective`     | objective of the lesson plan   |
| `curriculum_objective` | curriculum objective it covers |
| `plan_step`            | step of the lesson plan        |

An exit ticket checks one objective, so its unit is `lesson_objective`. Each part has a title and
two or three questions, each with the answer the teacher expects.

## 2. Make the folder

```bash
calm plugin new exit-tickets
```

This writes the folder with every field to fill in marked `TODO`:

```text
exit-tickets/
├── plugin.json                              # the name and a one-line description
├── com.getlatentic.calm/exit-tickets.json   # the material: its spec and its skills
└── skills/writing-exit-tickets/SKILL.md     # how to write it well
```

To start from a draft instead, describe the material and let a model fill the fields in. Read every
file it writes before you go on: a drafted spec and skill are a start, not a finished material.

```bash
calm draft exit-tickets --describe "two or three questions on each objective that a learner answers before leaving" --model deepseek-v4-flash
```

## 3. Write the spec

`com.getlatentic.calm/exit-tickets.json`:

```json
{
  "type": "exit-tickets",
  "label": "Exit tickets",
  "audience": "learner",
  "spec": {
    "material": "an exit ticket on one objective of the lesson: two or three short questions a learner answers before leaving",
    "audience": "{reader} at the end of this lesson",
    "levels": ["class_level"],
    "requirements": [
      "Each question checks the objective, and only what the lesson taught.",
      "A learner can answer each question in under a minute, without a calculator.",
      "The last question asks the learner to explain, not just to state an answer."
    ],
    "unit": "lesson_objective",
    "parts": [
      { "name": "title", "description": "The objective, in the learner's words", "type": "text" },
      {
        "name": "questions",
        "description": "Two or three questions, easiest first",
        "type": "items",
        "fields": [
          { "name": "question", "description": "The question", "type": "markdown" },
          { "name": "answer", "description": "The expected answer, for the teacher", "type": "markdown" }
        ]
      }
    ]
  },
  "skills": ["writing-exit-tickets"]
}
```

- `requirements` are the rules the second reader holds each part to. Write each as one checkable
  sentence.
- `parts` is the shape of one part. Field types include `text`, `markdown`, `maths`, `tikz` (a
  drawing the app renders and checks), `list`, `group` and `items`. The full list is in
  [content-types.md](content-types.md#register-a-type).
- A field's `description` is what the writer is told to put there. Make it specific.

## 4. Write the skill

`skills/writing-exit-tickets/SKILL.md`:

```markdown
---
name: writing-exit-tickets
description: "Use when writing an exit ticket for one objective of a lesson: short questions that show the teacher who met the objective."
---

An exit ticket tells the teacher, in two minutes, who met the objective and who did not.

- Start with a question most learners who followed the lesson can answer. End with one that asks why or how.
- Use the numbers, words and examples of the lesson, not new ones.
- Keep each question to one line where you can. A learner writes the answer on a slip of paper.
- Give the expected answer in full, so the teacher can mark quickly.
```

The requirements say what a part must meet; the skill says how a good writer gets there. Longer
guidance, such as worked examples of good and bad questions, goes in `references/` next to
`SKILL.md`, and the skill says when to read each file.

## 5. Check it

```bash
calm plugin validate exit-tickets
```

```text
exit-tickets: 1 material(s), ready to install
```

It checks the manifest against the Agent Plugins schema, the spec, the skills and any server and
tool lists, and prints each problem with the file it is in.

## 6. Try it without the app

`calm write` runs the same engine on files. Use a plan from `calm plan`; the sample lesson in
`packages/calm-dspy/tests/lesson/` has the inputs to make one:

```bash
calm write exit-tickets plan.json --plugin exit-tickets --model deepseek-v4-flash --out tickets.json
```

Read the result against your requirements. If the parts miss, sharpen the requirements, the field
descriptions or the skill, and run it again.

## 7. Add it to the app

A researcher opens **Plugins** (`/research/plugins`), chooses **Add a plugin** and picks the folder.
The page lists any problems; a folder that passes is installed at once. From the shell:

```bash
cd apps/backend
uv run python -m app.domains.content.plugins install /path/to/exit-tickets
```

The material then appears in the **Class materials** of every lesson home, once the lesson's plan is
approved. A teacher who does not want it hides it in **Settings › Preferences**.

To offer a material only to workspaces that choose it, put the folder in
`packages/calm-materials/src/calm_materials/library/`. A workspace owner then adds it in their
workspace's settings. `flashcards` works this way.

## 8. Change it later

Choose the folder again on the plugin's row in **Plugins** (or run `update`). Each change to the
spec or a skill becomes a new revision. Material already made keeps the revision it was written
with, so a change never alters what a teacher approved. **Remove** stops new material of the type;
what was made stays readable.

## Going further

- **Rules a program can check**, such as "at most five points on a slide", belong in a check tool on
  an MCP server, listed under `checks`. A draft with faults goes back to the writer and is not saved.
  See [check tools](artefact-plugins.md#check-tools).
- **Tools the writer may use**, such as a solver or a search, come from an MCP server in `mcp.json`,
  listed under `servers`. See [MCP servers](artefact-plugins.md#mcp-servers).
- **Fields the app knows**, such as a cover built from the lesson's title, come from a tool listed
  under `adds`. See [adding tools](artefact-plugins.md#adding-tools).
- **A downloadable file**, such as a PowerPoint deck, comes from a tool listed under `files`. See
  [file tools](artefact-plugins.md#file-tools).
- **A learner's own copy**, adapted to their class-test answers, needs `learner_level` and an
  `adaptable` list. See [a generator at learner level](content-types.md#a-generator-at-learner-level).
- **Another way to write a built-in material**, such as a different class test writer, is a
  generator: an artefact file with `implements` in place of `type`. See
  [generators](content-types.md#generators).

The shipped plugins in `packages/calm-materials/src/calm_materials/plugins/` are complete examples.
`slide-deck` uses check, adding and file tools.
