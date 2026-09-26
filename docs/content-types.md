# Content types

A content type is one kind of lesson content: a lesson plan, a lesson note, a class test, a revision note, or a type a researcher registers.
Each type has a spec: what the content is, who reads it, and what it must do.

## Two engines

| Engine | Types | How content is made |
| --- | --- | --- |
| `builtin` | `lesson-plan`, `lesson-note`, `class-test`, `revision-note` | Each type has its own generator. |
| `mcp` | Every type registered through the API | The content engine builds it part by part through MCP tools. |

Every type is stored, listed, revised and approved the same way. A teacher approves content in the app before anyone else sees it.

A lesson plan has its own generator. To write a plan from a teacher's document, the app uses the same MCP tools as for an `mcp` type.

## Register a type

A researcher registers a type with its first spec. A teacher can generate it at once.

```bash
curl -X POST "$API/content/types" \
  -H "x-teacher-code: researcher" -H "content-type: application/json" \
  -d @worked-examples.json
```

`worked-examples.json`:

```json
{
  "type": "worked-examples",
  "label": "Worked examples",
  "audience": "learner",
  "spec": {
    "material": "worked examples for one step of the lesson",
    "audience": "{reader} revising at home",
    "levels": ["class"],
    "requirements": ["Show every step of the working."],
    "unit": "plan_step",
    "parts": [
      {"name": "title", "description": "A heading for the learner", "type": "text"},
      {"name": "examples", "description": "Worked examples, each solved step by step", "type": "items",
       "fields": [
         {"name": "problem", "description": "The problem", "type": "markdown"},
         {"name": "solution", "description": "The working and answer", "type": "markdown"}
       ]}
    ]
  }
}
```

| Spec field | Meaning |
| --- | --- |
| `unit` | What one part covers: `lesson`, `curriculum_objective`, `lesson_objective` or `plan_step`. The content has one part for each unit of the lesson. |
| `parts` | The fields of one part. |
| `lesson_parts` | Optional. The fields of one more part, written once for the whole lesson before the other parts. |
| `levels` | `["class"]`. Content drafted part by part is class level only. |
| `structure` | Optional. The app writes it from `parts` and `lesson_parts` when it is left out. |
| `skills` | Optional. The skills the content is written with, each as `{"skill": slug, "revision": n}`. |

| Field type | Holds |
| --- | --- |
| `text` | One line of text. `options` limits it to a list of values. |
| `tikz` | One `tikzpicture` environment. The app draws it with TeX before the draft is saved, and reports a drawing that does not draw as an issue. |
| `construction` | A ruler, compasses and set-square construction, as steps and the results it claims. The app runs the steps, checks the results and draws the construction. See [Constructions](#constructions). |
| `markdown` | Text with markdown and maths. |
| `whole_number` | A number such as minutes. |
| `yes_no` | `true` or `false`. |
| `list` | A list of text. |
| `group` | One object with `fields` of its own. |
| `items` | A list of objects with `fields` of their own. With `kinds` instead, each item is one of several shapes, named by its `kind`. |

A field is required unless it has `"required": false`. A `list` or `items` field holds one entry or more; `"min_items": 0` lets it be empty. Groups and items nest at most 4 deep.

- The API refuses a slug that is already used, and a spec with no `unit` and `parts`.
- The API refuses a spec that pins a skill revision the library does not hold.
- `POST /content/types/{type}/specs` adds the next spec revision. Content keeps the revision it was built with.

## Skills

A skill is know-how a writer applies, such as "show the working" or "state the content". Any type can use it. A skill is a `SKILL.md` file: front matter with its `name`, a `description` that says when to use it, and its `revision`, then the instructions.

- The app seeds the skills in `apps/backend/src/app/domains/content/skills/`, one folder each.
- A folder's `SKILL.md` holds the current revision. `revisions/<n>.md` holds each earlier revision unchanged, so a spec that pins it still builds on a new database.
- A spec pins each skill it uses at a revision. Content records the spec revision, so it records the skills too.
- `POST /content/skills` adds a skill's next revision. A spec adopts it in its next revision.
- The writer and the second reader get the pinned skills in the draft's brief.

```bash
curl "$API/content/skills" -H "x-teacher-code: researcher"
```

## Constructions

The writer gives a construction's steps and results. The app finds where each point falls, so the stored procedure and drawing always agree.

| Step | Example |
| --- | --- |
| Place a point | `{"say": "", "point": "A", "at": [0, 0]}` |
| Mark a point on a line | `{"say": "Mark C on AB.", "point": "C", "on": ["A", "B"]}` |
| Draw an arc | `{"say": "With centre C, draw an arc.", "arc": "a1", "centre": "C", "radius": 2}` |
| Find where two arcs or lines meet | `{"say": "", "point": "F", "meet": ["a2", "a3"], "side": "above"}` |
| Rule a line | `{"say": "Join CF.", "line": ["C", "F"]}` |
| Use a set square | `{"say": "", "parallel": "l", "to": ["A", "B"], "through": "P"}` |
| Construct an angle of 60°, 90° or 120° | `{"say": "Construct 60° at B.", "angle": 60, "arm": ["B", "A"], "point": "C", "side": "above"}` |
| Bisect an angle or a line | `{"say": "Bisect angle ABC.", "bisect": ["A", "B", "C"], "point": "F"}`, `{"bisect": ["A", "B"], "point": "M"}` |

The last two rows are constructions the class already knows, done in one step. The app draws all their arcs. A 30° angle, for example, is a 60° angle and then its bisection.

| Result | Example |
| --- | --- |
| An angle's size | `{"angle": ["F", "C", "B"], "is": 90}` |
| Equal lengths or equal angles | `{"equal": [["A", "M"], ["M", "B"]]}`, `{"equal": [["A", "B", "F"], ["F", "B", "C"]]}` |
| Parallel lines | `{"parallel": [["A", "B"], "l"]}` |

The app refuses a construction, with the reason, when:

- A step cannot be done, for example arcs that meet only at a point already there.
- A meeting can fall in two places and `side` does not pick one.
- A result is not true of the figure.
- A result names only points placed by hand.
- Two lines placed by hand make an angle of a set size, such as 60°, that the class constructs.

The `constructions` skill tells the writer how to use the field.

## How the engine builds content

1. `POST /content` with the type queues a generation job, as for every type.
2. The job opens a draft and reads the lesson: the plan fields and the approved lesson note.
3. The writer model adds one part for each unit, and the app checks each part against the spec.
4. When every unit has a part, the app draws each drawing to check it.
5. A second reader works each part through against the brief and the pinned skills, and lists real errors. The writer corrects them.
6. The writer runs again on the draft, at most three times, while units are missing or the second reader finds errors. A writer that runs out of turns is also run again.
7. The app submits the draft for the teacher's review.

A revision reopens the content as a draft with its parts. The writer changes the parts that the teacher's feedback is about. The content goes back to pending review.

## Connect an MCP client

The API serves MCP at `/mcp` over streamable HTTP. Sign in with an access code, the same as in the app: the `x-teacher-code` header, or `Authorization: Bearer <code>`.

| Tool | Does |
| --- | --- |
| `start_draft(type, plan_version_id or session_id, source?, content_id?)` | Opens a draft. A type made from a plan version takes `plan_version_id`. A lesson plan takes the lesson period's `session_id`. `source` is a document to write from. With `content_id`, the draft opens that content to revise it. Returns the brief, the units, the part schema for each kind of unit, and `lesson_uri`. |
| `add_part(draft_id, unit_id, part)` | Stores the part for a unit. Returns the units still missing. When no unit is missing, it also returns the issues that stop the draft being saved. |
| `revise_part(draft_id, unit_id, part)` | Replaces the part for a unit. Returns the same as `add_part`. |
| `read_draft(draft_id)` | Returns the draft, the units still missing and the issues. |
| `submit_draft(draft_id)` | Saves the draft for the teacher's review. Returns what it is saved as. |
| `show_draft(draft_id)` | Returns what the draft saves as so far. A host with MCP Apps shows it as a page. |
| `show_content(content_id)` | Returns the content. A host with MCP Apps shows it as a page (`ui://content/viewer.html`) drawn for its type: a plan's steps, a class test's questions and key, a note's sections, a revision note's practice with its answers. |

| Resource | Returns |
| --- | --- |
| `content-types://` | Every type, each with its spec. `?engine=mcp` lists the engine types only. |
| `content-type://{type}` | One type, its current spec and its part schemas. |
| `lesson://{plan_version_id}` | What a writer may read about a planned lesson. |
| `lesson-period://{session_id}` | A lesson period that has no plan yet: its subject, topic and curriculum objectives. |
| `content://{content_id}` | Content and its review status. |
| `skills://` | Every skill with its name and when to use it. `?search=` narrows the list. |
| `skill://{slug}` | One skill with its instructions. |

A teacher works only on the lessons of their own classes. A draft belongs to whoever started it.

## Import a lesson plan from a document

A teacher pastes their plan or sends the file (`.txt`, `.md`, `.docx` or `.pdf`) on the manual plan page. The app writes it into the lesson's plan and saves it as a draft for the teacher to approve.

```bash
curl -X POST "$API/plan-imports" -H "x-teacher-code: teacher-1" \
  -F session_id=<lesson_period_id> -F file=@plan.docx
```

The request queues a job and returns its `job_id`. The job's result names the new `plan_version_id`. Add `-F experiment_id=<id>` to make the plan the experiment's plan.

The job drafts the plan with the tools above: `start_draft("lesson-plan", session_id=..., source=...)`. The lesson plan's spec (revision 3) gives it two kinds of part:

| Unit | The part holds |
| --- | --- |
| `lesson` | The introduction and the evaluation steps, and the entry behaviour, materials, misconceptions, references and assessments. |
| Each `curriculum_objective` | The lesson objectives that teach it. Each has its core step and the questions that check it in the evaluation. An empty list means the lesson does not teach it. |

The app puts the parts together into the plan. Every ID, and every link from an objective to the steps that teach and check it, comes from where a part sits. The writer does not write an ID.

The issues are the same checks a teacher's own plan passes: the plan schema, the drafting rules, the lesson context and the plan model. Each issue names the part and the place in it, for example `the cur_obj01 part, at lesson_objectives.0.core_step`.

## Code

| Part | Path |
| --- | --- |
| Types and specs | `apps/backend/src/app/domains/content/` |
| The part schema | `apps/backend/src/app/domains/artefacts/core/domain/parts.py`, `part_fields.py`, `part_check.py` |
| Constructions | `apps/backend/src/app/domains/artefacts/core/domain/construction/` |
| Drafts and the engine | `apps/backend/src/app/domains/content_engine/` |
| The MCP server | `apps/backend/src/app/domains/content_engine/mcp/server.py` |
| Where a finished draft is saved | `apps/backend/src/app/domains/content_engine/application/content_destination.py`, `plan_destination.py` |
| A plan put together from its parts | `apps/backend/src/app/domains/artefacts/types/lesson_plan/domain/plan_sections.py` |
| Engine content in the app | `apps/frontend/src/features/content/components/EngineContentView.tsx` |
