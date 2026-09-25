# Content types

A content type is one kind of lesson content: a lesson plan, a lesson note, a class test, a revision note, or a type a researcher registers.
Each type has a spec: what the content is, who reads it, and what it must do.

## Two engines

| Engine | Types | How content is made |
| --- | --- | --- |
| `builtin` | `lesson-plan`, `lesson-note`, `class-test`, `revision-note` | Each type has its own generator. |
| `mcp` | Every type registered through the API | The content engine builds it part by part through MCP tools. |

Every type is stored, listed, revised and approved the same way. A teacher approves content in the app before anyone else sees it.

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
| `unit` | What one part covers: `lesson`, `lesson_objective` or `plan_step`. The content has one part for each unit of the lesson. |
| `parts` | The fields of one part. A field type is `text`, `markdown`, `list` or `items`. An `items` field has fields of its own. |
| `levels` | `["class"]`. The engine builds class-level content only. |
| `structure` | Optional. The app writes it from `parts` when it is left out. |

- The API refuses a slug that is already used, and a spec with no `unit` and `parts`.
- `POST /content/types/{type}/specs` adds the next spec revision. Content keeps the revision it was built with.

## How the engine builds content

1. `POST /content` with the type queues a generation job, as for every type.
2. The job opens a draft and reads the lesson: the plan fields and the approved lesson note.
3. The writer model adds one part for each unit, and the app checks each part against the spec.
4. When every unit has a part, the app submits the draft for the teacher's review.

A revision reopens the content as a draft with its parts. The writer changes the parts that the teacher's feedback is about. The content goes back to pending review.

## Connect an MCP client

The API serves MCP at `/mcp` over streamable HTTP. Sign in with an access code, the same as in the app: the `x-teacher-code` header, or `Authorization: Bearer <code>`.

| Tool | Does |
| --- | --- |
| `start_draft(type, plan_version_id, content_id?)` | Opens a draft. Returns the brief, the units and the part schema. With `content_id`, it opens that content to revise it. |
| `add_part(draft_id, unit_id, part)` | Stores the part for a unit. |
| `revise_part(draft_id, unit_id, part)` | Replaces the part for a unit. |
| `read_draft(draft_id)` | Returns the draft and the units still without a part. |
| `submit_draft(draft_id)` | Stores the content, pending review. |
| `show_content(content_id)` | Returns the content. A host with MCP Apps shows it as a page (`ui://content/viewer.html`) drawn for its type: a plan's steps, a class test's questions and key, a note's sections, a revision note's practice with its answers. |

| Resource | Returns |
| --- | --- |
| `content-types://?engine=mcp` | The types the engine builds, each with its spec. |
| `content-type://{type}` | One type, its current spec and its part schema. |
| `lesson://{plan_version_id}` | What a writer may read about a lesson. |
| `content://{content_id}` | Content and its review status. |

A teacher works only on the plan versions of their own classes. A draft belongs to whoever started it.

## Import a lesson plan from a document

A teacher pastes their plan or sends the file (`.txt`, `.md`, `.docx` or `.pdf`) on the manual plan page. The app writes it into the lesson's plan and saves it as a draft for the teacher to approve.

```bash
curl -X POST "$API/plan-imports" -H "x-teacher-code: teacher-1" \
  -F session_id=<lesson_period_id> -F file=@plan.docx
```

The request queues a job and returns its `job_id`. The job's result names the new `plan_version_id`. Add `-F experiment_id=<id>` to make the plan the experiment's plan.

The writer works on the plan as one JSON document, like a file:

| Tool | Does |
| --- | --- |
| `start_plan_import(session_id, document)` | Opens an empty plan. Returns the lesson, its curriculum objectives, the rules, the plan's JSON Schema and the document. |
| `write_plan_draft(draft_id, plan)` | Replaces the whole plan. Returns the issues that still stop it being saved. |
| `edit_plan_draft(draft_id, path, value)` | Sets one place, named by a JSON pointer such as `/steps/2/content`. `/-` adds to a list. |
| `read_plan_draft(draft_id)` | Returns the plan, the brief and the issues. |
| `submit_plan_draft(draft_id)` | Saves the plan as a draft plan version when it has no issues. |
| `show_plan_draft(draft_id)` | Shows the plan so far as a lesson plan in an MCP App host. |

The issues are the same checks a teacher's own plan passes: curriculum mapping, the plan schema, the drafting rules, the lesson context and the plan model.

## Code

| Part | Path |
| --- | --- |
| Types and specs | `apps/backend/src/app/domains/content/` |
| The part schema | `apps/backend/src/app/domains/artefacts/core/domain/parts.py` |
| Drafts and the engine | `apps/backend/src/app/domains/content_engine/` |
| The MCP server | `apps/backend/src/app/domains/content_engine/mcp/server.py` |
| Plan import | `apps/backend/src/app/domains/content_engine/mcp/plan_tools.py`, `application/plan_importing.py` |
| Engine content in the app | `apps/frontend/src/features/content/components/EngineContentView.tsx` |
