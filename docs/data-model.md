# Data model

The MySQL schema, as trees of the main relations. The columns are in the ORM models, which [`apps/backend/src/app/db/metadata.py`](../apps/backend/src/app/db/metadata.py) imports from each domain. The migrations are in [`apps/backend/migrations/schema/versions/`](../apps/backend/migrations/schema/versions/). The Casbin adapter owns `casbin_rule`. Terms: [glossary.md](glossary.md).

## 1. Conventions

- Each entity has a UUID primary key `id`, stored as `CHAR(32)`.
- Most entities also have a unique business key, such as `plan_versions.version_id` or `student_profiles.student_id`.
- Cross-table foreign keys target the business key. Every `student_id` foreign key targets `student_profiles.student_id`.
- Versioned payloads use MySQL `JSON` columns: `session_plan`, `manifest`, `payload`, `condition_profile`, `generated_pack`.
- Three ORM attributes differ from their column: `artefact_type` is `artefact_kind` on `artefacts` and `artefact_plans`. `Event.artefact_id` is `events.pack_id`.
- Tokens, codes and passwords are stored only as hashes.

`plan_versions.concluded_at` marks a lesson as concluded. A flush that changes a concluded lesson's rows fails with `ConcludedLessonError`, and the API returns 409.

In the trees, `─<` is one-to-many and `─>` is a foreign key.

## 2. Tables

### School

```text
School ─< Class
GradeLevel ─< Class
Subject ─< Course (courses_curriculum)
GradeLevel ─< Course
Course ─< TermClassSubject
Class ─< TermClassSubject
AcademicYear ─< Term
```

### Curriculum

```text
CurriculumTheme ─< CurriculumTopic ─< CurriculumSubtopic ─< CurriculumPerformanceObjective
                                                         ─< KnowledgeComponent
                                                         ─< ClassSession
```

`curriculum_topics`, `class_sessions` and `reference_materials` name their `subject`, `track`, `grade` and `term` by foreign key to four lookup tables.

### Teaching

```text
TermClassSubject ─< SchemeOfWork ─< LessonPeriod ─> CurriculumSubtopic
TermClassSubject ─< TeacherWorkspace ─> User
TeacherWorkspace ─< LessonDelivery ─> (LessonPeriod, PlanVersion)
School ─< SchoolMember ─> User
School ─< SchoolInvite
School ─< WorkspacePluginRecord
```

A school is a **workspace** in the interface; a `TeacherWorkspace` is a teacher's class. A teacher reaches a class through their `TeacherWorkspace` only while they are a member of the school that holds the class (`app.shared.teaching_access.still_teaches`), so a teacher removed from a workspace keeps their history and reaches none of it.

The owner sets up a class from a curriculum (`app.domains.school.application.class_setup`). The class gets a copy of the template school's scheme of work, one `TermClassSubject` for each term, and every member gets a `TeacherWorkspace` for each. The owner's workspace for the current term is their primary class.

### Learners and the class test

```text
Class ─< LearnerProfile ─> User
PlanVersion ─< ExitTicketItem ─> (CurriculumSubtopic, KnowledgeComponent)
PlanVersion ─< ExitTicketSubmission ─> LearnerProfile
ExitTicketItem ─< StudentItemResponse ─> (LearnerProfile, LessonDelivery)
```

`exit_ticket_submissions.results` holds the answers and the survey. `calm.learners` derives the per-objective learner state from it. No table stores that state. Snapshots of it live on `artefact_plans` and `experiment_focal_cases`.

### Lesson plans and content

```text
LessonPeriod ─< LessonPlan ─< PlanVersion ─< PlanVersionObjective ─> CurriculumPerformanceObjective
PlanVersion ─< ArtefactPlan ─> LearnerProfile
PlanVersion ─< Artefact ─> (LearnerProfile, ExperimentConditionRun)
Artefact ─< ContentApproval
Artefact ─< ContentVersion
RevisionThread ─< RevisionTurn
RevisionThread ─< ChatEvent
```

The content engine's registry (`content_specifications`, `content_types`, `content_type_generators`, `content_plugins`, `content_skills`) is described in [content-types.md](content-types.md).

### Expert content

```text
TextbookPacket ─< TextbookRecord ─< TextbookRecordSubtopic ─> CurriculumSubtopic
AoTextbookLinkage (one per subtopic) ─< AoTextbookObjectiveLink ─< AoTextbookRecordLink ─> TextbookRecord
```

### Experiments

```text
Investigation ─< Experiment ─> (TeacherWorkspace, LessonPeriod, PlanVersion)
Experiment ─< ExperimentExecution ─< ExperimentFocalCase ─> LearnerProfile
ExperimentExecution ─< ExperimentConditionRun ─> (ExperimentFocalCase, ArtefactPlan)
Experiment ─< C4GovernanceDecision ─> ExperimentConditionRun
```

No code writes `c4_governance_decisions`. The teacher's C4 decision is the `review_status` of the C4 artefact.

### Evaluation

```text
User ─< EvaluationRater ─< RaterAssignment ─> Experiment
ExperimentExecution ─< EvaluationPacket ─> ExperimentConditionRun (primary)
EvaluationPacket ─< EvaluationRating ─> EvaluationRater
ExperimentExecution ─< EvaluationAuditItem ─< EvaluationAuditRating ─> EvaluationRater
```

### Study record

The `study_*` tables hold the MSc field study, imported from its published release. Once a lesson concludes, the concluded-lesson guard refuses changes to its rows.

### Self-study

The `self_study_*` tables back the public page at `/try`. A guest has no account: the browser keeps a token and the table keeps only its hash.

## 3. Dual-key identifier pattern

`scripts/seeds/seed_jss1_curriculum.py` builds the curriculum keys from `apps/backend/dataset/processed/`.

| Entity                           | Business key              | Example                                                                                   |
| -------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------- |
| `CurriculumTopic`                | `topic_key`               | `jss1-math-addition-and-subtraction`                                                      |
| `CurriculumSubtopic`             | `subtopic_id`             | `jss1-math-addition-and-subtraction-addition-and-subtraction-of-numbers-and-place-values` |
| `CurriculumPerformanceObjective` | `curriculum_objective_id` | `<subtopic_id>-po01`                                                                      |
| `ClassSession`                   | `session_id`              | `session-<subtopic_id>`                                                                   |
| `KnowledgeComponent`             | `kc_code`                 | `JSS1-GMATH-3DF-001`                                                                      |
| Lesson-plan objective            | `lesson_objective_id`     | `lop01`                                                                                   |

`session_plan` payloads, API URLs, seed scripts and logs use the business key.
