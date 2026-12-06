# Glossary

The terms of the app and where each one lives in the code. Tables: [data-model.md](data-model.md). The study's terms (hypotheses, conditions, rubrics): [calm-study](../packages/calm-study/README.md#study-design).

## Curriculum, planning and content

Detail: [curriculum-model.md](curriculum-model.md).

| Term                                         | Meaning                                                                                                                                                                                                | Code mapping                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| **Curriculum**                               | The NERDC curriculum: topics, subtopics and performance objectives. The binding constraint.                                                                                                            | `curriculum_topics`, `curriculum_subtopics`                 |
| **Scheme of work**                           | The term's teaching sequence. It places each subtopic in a lesson period.                                                                                                                              | `scheme_of_work`, `lesson_periods`                          |
| **Curriculum objective**                     | A performance objective of a subtopic. What the lesson must cover.                                                                                                                                     | `curriculum_performance_objectives.curriculum_objective_id` |
| **Atomic objective (AO)**                    | One teachable objective split from a curriculum objective. The unit of the textbook linkage.                                                                                                           | `ao_textbook_objective_links.ao_id`                         |
| **Lesson-plan objective**                    | The objective in the plan, keyed `lopNN`, with its `curriculum_objective_id`. The unit of learner state and rating.                                                                                    | `plan_version_objectives.lesson_objective_id`               |
| **Knowledge component (KC)**                 | One unit of knowledge under a subtopic.                                                                                                                                                                | `knowledge_components.kc_code`                              |
| **Lesson plan**                              | The teacher-confirmed specification for one lesson period. The content engine's agent drafts it from the curriculum or from the teacher's document, or the teacher enters it. The teacher approves it. | `lesson_plans`, `plan_versions`, kind `lesson_plan`         |
| **Session plan**                             | The validated payload of a lesson plan: objectives, steps, assessments, references, materials.                                                                                                         | `PlanVersion.session_plan`                                  |
| **Lesson note**                              | The teacher's note for each plan step. The default source evidence for a revision note.                                                                                                                | kind `lesson_note`                                          |
| **Class test**                               | The questions students answer after the lesson. The evidence for learner state.                                                                                                                        | kind `diagnostic`, `exit_ticket_items`                      |
| **Revision note**                            | The generated review material for learners.                                                                                                                                                            | kind `post_class_review_pack`, `PostClassReviewPack`        |
| **Class revision note** / **base pack**      | The revision note for the whole class. Each learner's note adapts it.                                                                                                                                  | `scope="class_level"`                                       |
| **Personal revision note**                   | One learner's adapted revision note.                                                                                                                                                                   | `scope="learner_level"`                                     |
| **Teaching content** / **learning material** | Content for the teacher (lesson plan, lesson note) and content for learners (class test, revision note).                                                                                               | `content.domain.types.Audience`                             |
| **Artefact**                                 | A stored piece of generated content.                                                                                                                                                                   | `artefacts`: `manifest`, `review_status`                    |
| **Teacher review**                           | The teacher approves, rejects or asks to regenerate a piece of content.                                                                                                                                | `artefacts.review_status`, `content_approvals`              |
| **Revision-note reader**                     | The student page that shows a learner their revision note.                                                                                                                                             | route `/learn/pack-runner`, `StudentReviewNotePage`         |
| **Content specification**                    | The versioned rules for one content kind.                                                                                                                                                              | `content_specifications`                                    |
| **Content engine**                           | The agent that writes content through the MCP server at `/mcp`. A checker checks each part.                                                                                                            | `content_engine/`                                           |
| **Content type**                             | One kind of material that the app can make.                                                                                                                                                            | `content_types`                                             |
| **Plugin**                                   | A folder that adds a content type and its generators.                                                                                                                                                  | `content_plugins`                                           |
| **Skill**                                    | Instructions that the agent loads for one task.                                                                                                                                                        | `content_skills`                                            |
| **Draft**                                    | The content the agent is writing, unit by unit, before it is saved.                                                                                                                                    | `content_drafts`                                            |
| **Chat**                                     | A conversation with the agent about one artefact. The teacher's comments go into it.                                                                                                                   | `revision_threads`, `chat_events`                           |

## Learner state and personalisation

Detail: [learner-model.md](learner-model.md).

| Term                                | Meaning                                                                                                                          | Code mapping                                                                                                                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Objective-indexed learner state** | One state record per lesson-plan objective. `LearnerStateService` derives it from the class-test submission. No table stores it. | `ObjectiveLearnerState` in `calm/learners/state.py`                                                                                 |
| **Band**                            | The instructional band of one objective: `remediate`, `reinforce` or `extend`, by mastery.                                       | `ObjectiveBand`, `_band_for_mastery`                                                                                                |
| **Misconception code**              | A short code for one error. A wrong option carries one. The study's classwork coding carries one.                                | `exit_ticket_items.option_misconceptions`, `ObjectiveLearnerState.misconception_code`, `study_classwork_answers.misconception_code` |
| **Learner-state snapshot**          | The frozen learner state that a personalised generation read.                                                                    | `learner_state_snapshot` on `experiment_focal_cases` and `artefact_plans`                                                           |

## Assessment

| Term                      | Meaning                                                                                                 | Code mapping                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Class-test item**       | One multiple-choice question for one lesson-plan objective, with a misconception code per wrong option. | `ExitTicketItem`                                                                  |
| **Class-test submission** | One student's answers and survey for one plan version.                                                  | `exit_ticket_submissions.results`                                                 |
| **Student response**      | The option a student chose. The chosen option names the misconception.                                  | `student_item_responses`                                                          |
| **Post-class survey**     | Confidence and perceived difficulty per objective, and interest and affect for the lesson, each 1–5.    | `ObjectiveLearnerState.confidence_score`, `difficulty_score`, `SessionSurvey`     |
| **Study classwork**       | The MSc study's constructed-response classwork: questions, marked scripts, coded answers.               | `study_classwork_questions`, `study_classwork_scripts`, `study_classwork_answers` |

## Textbook and grounding

Detail: [textbook-curriculum-linkage.md](textbook-curriculum-linkage.md).

| Term                    | Meaning                                                                                                             | Code mapping                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Textbook record**     | One passage, figure or exercise from a source textbook, with its heading path, text and asset refs.                 | `textbook_records`                                                                |
| **AO↔textbook linkage** | The curated map from atomic objectives to textbook records, with a role per record and an assessment per objective. | `ao_textbook_linkages`, `ao_textbook_objective_links`, `ao_textbook_record_links` |
| **Source evidence**     | The scoped excerpts a grounded generation may cite, each with a `source_ref`.                                       | `SourceEvidenceItem`                                                              |
| **Expert sources**      | What a revision note is grounded in: the lesson note (default), the plan's textbook references, or both.            | `ExpertSources`                                                                   |
| **Figure**              | A TikZ drawing in stored content. The server draws it once and serves it as SVG.                                    | `figures`, `/figures/<sha256>.svg`                                                |

## Generation

Detail: [revision-note-generation.md](revision-note-generation.md), [architecture.md](architecture.md).

| Term                    | Meaning                                                                                                           | Code mapping                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Generation policy**   | What a revision-note generation reads and runs: context, retrieval, validation, personalisation, execution.       | `ReviewPackGenerationPolicy` in `calm/revision_note/domain/generation_policy.py` |
| **Request builder**     | Turns the lesson plan, the policy and the learner state into the request the DSPy modules read.                   | `BaseReviewPackRequestBuilder`, `PersonalisedReviewPackRequestBuilder`           |
| **Generation pipeline** | A frozen, dated version of the generation code that wrote a note.                                                 | `calm/revision_note/domain/pipeline.py`                                          |
| **GEPA**                | A DSPy prompt optimiser. Its checkpoint drives the DSPy lesson-plan program. The content engine does not read it. | `calm_dspy/lesson_plan/optimized/` (calm-dspy)                                   |

## Code names that differ from the term

| Term                           | Code name                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Revision note                  | `post_class_review_pack`, `PostClassReviewPack`, `generated_pack`                                     |
| Class test                     | artefact kind `diagnostic`, tables `exit_ticket_items` and `exit_ticket_submissions`, `diagnostic_id` |
| Study                          | `investigations`, `Investigation`                                                                     |
| Learner                        | `student_profiles`, `LearnerProfile`, key `student_id`                                                |
| Researcher                     | DB role `research_manager`, Casbin role `researcher`                                                  |
| Artefact kind                  | ORM attribute `artefact_type`, column `artefact_kind`                                                 |
| Artefact reference on an event | ORM attribute `Event.artefact_id`, column `events.pack_id`                                            |

A record the app creates at run time has a business key of the form `<PREFIX>-<32 hex digits>`, made by `new_public_id` with a prefix from `PublicIdPrefix` (`apps/backend/src/app/shared/ids.py`). Routes take that id. Experiments and investigations also have a readable code for people to read.

## Words that name more than one thing

### Prototype and study

| Term                             | Meaning                                                                                                                                                                                                                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Prototype** / **everyday use** | The app that teachers and learners use. A teacher plans, writes, approves and teaches with it, and learners read what is approved. Its flow is the **teacher flow**: the teacher approves the class revision note, then each learner's note generates once that learner's evidence is complete. |
| **Study** / **research flow**    | What a researcher runs on top of the prototype: experiments, the study conditions, blinded packets and raters. Its flow is the **experiment flow**: one job generates every condition of an execution and exports blinded packets. Code: `research/`, `app/domains/experiments`, `scripts/`.    |

The two share code on purpose: everyday lesson plans are held to the lesson spec the study used, and the study and the app serve the same prompts.

### Harness and DSPy

| Word                   | What it is                                                                                                                                             | Code                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Experiment harness** | The code that runs a study.                                                                                                                            | `research/`                                                                                                                                                       |
| **Engine loop**        | The agent loop the content engine writes with: OpenCode (the default), DeepAgents, dsh, pi, or a loop of ours built on DSPy. All read the same plugin. | `EngineLoop` in `content_engine/infrastructure/harness/choice.py`. A run records it as `harness`.                                                                 |
| **Generator kind**     | What made a piece of content: `engine` (a plugin run by an engine loop) or `dspy-pipeline` (a fixed program).                                          | `GeneratorKind` in `content/domain/generators.py`. It is stored and sent as `harness`, in `content_type_generators.harness` and in a content record's provenance. |

"DSPy" also means two things:

- A **`dspy-pipeline` generator** is a fixed program, such as a revision-note pipeline version or a GEPA plan program. It carries its prompts in code and reads no plugin. The study used its prompts, so it stays runnable and can be pinned.
- The **DSPy engine loop** is one of the engine loops. It reads a plugin like the others and is not used for everyday writing.
