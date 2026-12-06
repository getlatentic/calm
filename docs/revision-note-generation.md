# Revision-Note Generation

How the app writes a revision note: the class revision note for a lesson, and a personalized revision note for each student. The code is the `post_class_review_pack` artefact type. Terms: [glossary.md](glossary.md). Learner state: [learner-model.md](learner-model.md).

## Place in the lesson

A lesson makes its content in this order. Teaching content is for the teacher. Learning material is for students.

| Order | Content               | Kind              | Level   | Made from                                                        | Gate before use                                 |
| ----- | --------------------- | ----------------- | ------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| 1     | Lesson plan           | teaching content  | class   | the curriculum subtopic                                          | teacher approves; the version freezes           |
| 2     | Lesson note           | teaching content  | class   | the approved plan, one section per step                          | teacher approves                                |
| 3     | Class revision note   | learning material | class   | the approved plan and the approved lesson note                   | teacher approves                                |
| 4     | Class test            | learning material | class   | the approved plan                                                | teacher approves; approval sends it to students |
| 5     | Student revision note | learning material | learner | the approved class revision note and the student's learner state | teacher approves; then the student can read it  |

Generation runs as background jobs ([architecture.md](architecture.md)). A student's job starts only when the teacher has approved the class revision note and the student has submitted the class test, and the survey where the lesson asks for one. Approval of the class revision note starts the job of each student who is waiting.

- The API names these types `lesson-plan`, `lesson-note`, `revision-note` and `class-test` (`/content`).
- The app stores a revision note as an artefact of kind `post_class_review_pack`, and a class test as kind `diagnostic`.
- A teacher can revise any content by instruction before approval (`POST /content/{id}/revisions`).

## The revision note

The specification (`content_specifications`, seeded from `calm/specification/shipped/seed.json` in calm-core) sets the structure:

- One section per lesson objective, in the plan's order.
- Each section has a title, explanation blocks, worked examples, and practice. The schema is in `calm/revision_note/domain/section/schemas.py` (calm-core).
- Each practice item carries the answer that the student checks against.
- The model writes only `explanation` and `worked_example` blocks.
- The generator attaches `visual` blocks from the lesson's own figures. It discards any visual block that the model writes.
- A visual block is an `image` (`url`, `caption`, `source_record_id`) or a `diagram_tikz` (`source_tikz`, `caption`).

## What a note is grounded in

A teacher chooses the expert sources for a class revision note (`ExpertSources`):

| Value                   | Evidence for each plan step                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `lesson-note` (default) | the step's section of the approved lesson note; the plan's references for a step without one |
| `textbook`              | the plan's references only                                                                   |
| `both`                  | the lesson note section and the plan's references                                            |

- A plan reference names a textbook record. The generator reads that record's text from `textbook_records`.
- Generation does no search. It reads only the lesson note and the records that the plan cites.
- The note records its grounding in its `artefact_refs`: the sources, the lesson note ID and version, the specification revision and the pipeline version.
- A student's revision note uses the grounding of the class revision note it adapts.

## Class revision note

```text
lesson plan + lesson note ─▶ request builder ─▶ write each section ─▶ checks + critic ─▶ repair ─▶ pending note
                             (one unit per       (concurrent model      (structural +        (up to 2
                              core plan step)     calls)                 prose)               retries)
```

1. The request builder makes one unit for each core step of the plan.
2. Each unit carries the step's objective, context and evidence (`BASE_REVIEW_PACK_POLICY`).
3. The generator writes all sections at the same time, with `ComposeSection` over `dspy.ReActV2`.
4. The generator attaches the step's figures to each section.
5. `FinaliseReviewPack` runs the checks and repairs the failed sections, up to `max_retries` times.
6. The note lands as `pending` until the teacher approves it.

## Student revision note

1. The personalizer reads the approved class revision note and the student's learner state.
2. It adapts each section to the state of the section's objective (`PERSONALISED_REVIEW_PACK_POLICY`).
3. It keeps the base section when the student has no state for that objective, or when fewer than two of their questions were marked for it (`thin_evidence`).
4. It runs its own checks, with one retry.
5. The note lands as `pending` until the teacher approves it.
6. It records the class note version it was made from (`artefact_refs.made_from`). A learner sees the note only while the class note stands approved at that version. When the teacher revises the class note, the learners' notes made from the old version are withheld, and approving the new version queues a new note for each of those learners.

The band rules and the model inputs are in [learner-model.md](learner-model.md).

## Checks

| Check                     | Meaning                                                        | Class | Student |
| ------------------------- | -------------------------------------------------------------- | ----- | ------- |
| `objective_coverage`      | every objective has a section                                  | yes   | no      |
| `scope_compliance`        | no section for an objective outside the plan                   | yes   | no      |
| `source_refs_present`     | each section cites a source                                    | yes   | no      |
| `source_refs_valid`       | each citation names evidence the section was given             | yes   | yes     |
| `practice_is_checkable`   | each section has practice, and each item has an answer         | yes   | no      |
| `explanation_present`     | each section's explanation blocks hold at least 300 characters | yes   | yes     |
| `objective_preservation`  | each section keeps its base objective                          | no    | yes     |
| `no_added_objectives`     | no section serves an objective the base note lacks             | no    | yes     |
| `content_grounding`       | the critic finds no claim outside the evidence                 | yes   | no      |
| `internal_consistency`    | the critic finds no contradiction                              | yes   | no      |
| `learner_facing_register` | the critic finds no text unfit for a student                   | yes   | yes     |

The first eight are structural checks in code. The last three come from a model critic (`SectionCritique`).

The policies that choose which checks run are in `calm/revision_note/domain/generation_policy.py` (calm-core).

## Pipeline versions

A pipeline version names a frozen version of the generation code. The specification is data and stays the same across versions. A student's note uses the version that wrote its class revision note. The versions: [pipeline-versions.md](../apps/backend/docs/pipeline-versions.md).

The trace from an API call to the model call, with the code at each step: [generation-call-stack.md](../apps/backend/docs/generation-call-stack.md). The study's conditions run the same pipeline: [calm-study](../packages/calm-study/README.md#study-design).
