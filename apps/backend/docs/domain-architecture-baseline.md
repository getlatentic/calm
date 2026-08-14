# Backend Domain Architecture Baseline

This document is the baseline for backend organization after the
artefacts-first refactor. New code should follow these rules unless there is an
explicit architectural reason not to.

## Vocabulary canon — where each kind of term lives

Two glossaries cover this codebase, and they answer different questions. Use
the right one:

| Question | Where to look |
| --- | --- |
| **"What does this research / domain term mean?"** — H1/H2, C0–C4, P0–P1, condition codes, focal learner, condition run, evaluation packet, exit ticket, plan version, post-class review pack, identifier conventions (`subtopic_id`, `kc_code`, `session_id`), the dual-key pattern, naming divergences vs the current code | [`@../../../docs/source-of-truth/glossary.md`](../../../docs/source-of-truth/glossary.md) — the **canonical** thesis-level glossary (~14 sections, last realigned to the June-5 settled design). |
| **"What does this code-shape / architecture term mean?"** — `api/` / `application/` / `domain/` / `infrastructure/` / `models/` / `schemas/` / `types.py`, application input/output, the read/write seam, batched `IN(...)` reads, port vs adapter, `ExperimentListFilters`, structural patterns | [`code-vocabulary.md`](./code-vocabulary.md) defines each term in one line and names its governing document. THIS document. Layer Taxonomy + Naming Taxonomy + [`application-boundaries.md`](./application-boundaries.md) + [`code-design-rules.md`](./code-design-rules.md) are authoritative. |

If you can't decide which a term belongs to, the heuristic: **does the term
appear in the thesis or the dashboard the researcher sees?** That's the
canonical glossary. **Does the term appear only in a file path, a class
name suffix, or a code review rule?** That's this doc.

**Some terms answer yes to both, and the heuristic does not break the tie —
the two senses do.** `Policy` is the standing case: the thesis names a
research input (`ContextPolicy`, `RetrievalPolicy`,
`SectionPersonalisationPolicy` — a frozen, serialisable config that *defines*
a condition), while the code names a code shape (`policy.py` — a pure
precondition that answers a question without I/O). These are different
concepts wearing one word, not one concept documented twice. A term like this
is defined in **both** glossaries, each entry stating its own sense and naming
the other, and neither claims the word outright. Do not resolve the collision
by deleting one entry; a reader arriving from the thesis and a reader arriving
from a route both need to land somewhere correct.

[`docs/project/DOMAIN-GLOSSARY.md`](../../../docs/project/DOMAIN-GLOSSARY.md)
is an older domain glossary, **superseded** by `docs/source-of-truth/glossary.md`
(the canonical glossary's "Naming divergences" section explicitly notes the
older one carries stale terms like `TutoringPack`). Do not cite it for new
work.

## Design Goals

The mandatory unit-of-work, repository, port, and ORM rules are defined in
[`persistence-boundaries.md`](persistence-boundaries.md). This baseline defines the layer
taxonomy; the persistence rule defines how data access crosses those layers.
The transport-neutral callable contract and module-granularity rules are defined in
[`application-boundaries.md`](application-boundaries.md).

- Keep HTTP transport separate from business orchestration.
- Keep persistence separate from use-case orchestration.
- Keep SQLAlchemy, Pydantic, and internal typed records distinct.
- Make precompute and request-time generation boundaries explicit.
- Keep modules narrow enough that the main public method reads as orchestration,
  not low-level parsing.

## Layer Taxonomy

Use these meanings consistently across domains.

### `api/`

HTTP-only transport code.

Allowed responsibilities:

- FastAPI routes
- request parsing
- response mapping
- status codes
- dependency injection wiring for HTTP entrypoints
- mapping HTTP request/response schemas to and from application input/output records

Not allowed:

- business workflow orchestration
- persistence reads and writes
- DSPy calls

### `application/`

Use-case orchestration.

Allowed responsibilities:

- expose a transport-neutral operation with one explicit input and output
- run a business workflow from validated application inputs
- call ports, repositories, validators, and other domains' use cases
- coordinate transactions and side effects at the use-case level

Not allowed:

- FastAPI request/response concerns
- raw SQLAlchemy model definitions
- schema duplication
- transport-specific errors, exit codes, or message envelopes

### `domain/`

Pure business concepts and transformations.

Allowed responsibilities:

- business rules
- normalization helpers
- typed input preparation
- pure helpers that describe domain meaning

Prefer this layer to stay free of HTTP, database, and framework-specific
knowledge where possible.

### `infrastructure/`

Adapters to external mechanisms.

Allowed responsibilities:

- SQLAlchemy repositories and ORM models
- DSPy modules and signatures
- filesystem cache adapters
- adapters around external libraries

Infrastructure should serve the application layer, not own the use-case.

### `validation/`

Validation operations and typed validation results.

Use this when validation deserves its own package and is used by multiple
application flows. Keep validation behavior separate from HTTP and separate from
Pydantic request/response contracts.

## Naming Taxonomy

These names are strict.

- `models/`: SQLAlchemy ORM classes only
- `schemas/`: Pydantic contracts only
- `types.py`: internal typed records only (`TypedDict`, `Protocol`, dataclass,
  aliases)
- `deps.py`: dependency wiring only

Do not put SQLAlchemy models in `schemas`.
Do not put Pydantic request/response contracts in `types.py`.
Do not create duplicate schema classes in multiple packages.

## Canonical Lesson Chain

(Audit-remediation P5.7 — see `audit-remediation-todo.md`.)

There are two parallel hierarchies in the schema that both look like
"sessions" / "lessons." This is the canonical mapping between them, and the
canonical attach-point for `lesson_plan` and downstream artefacts.

```text
curriculum
  -> theme
    -> topic                              (curriculum_topics)
      -> subtopic                         (curriculum_subtopics)
        -> learning_objective             (planned; today inside
                                           plan_versions.session_plan JSONB;
                                           promotion to a real table is P5.6's
                                           direction. See that entry.)
        -> class_session                  (curriculum reference data only —
                                           NERDC-published "in week N day M of
                                           subject X, do this subtopic with
                                           this duration". NOT the execution
                                           entity. Could be renamed
                                           `curriculum_session` in a follow-up
                                           for clarity.)

school + teaching (execution side)
  -> teacher_workspace                    (teacher × class)
    -> term_class_subject                 (workspace × term × class × subject)
      -> scheme_of_work                   (the teacher's per-term plan for that
                                           term_class_subject — distribution
                                           layer)
        -> lesson_period                  (the executable teaching unit produced
                                           from the scheme of work; references
                                           subtopic_id; period_number orders
                                           them within the scheme. THIS is
                                           where lesson_plan attaches.)
          -> lesson_plan                  (lesson_plan.session_id ->
                                           lesson_period.id — see P5.7 below)
            -> plan_version               (a draft + revisions of the plan)
              -> artefact (Post-class
                 review pack, etc.)
          -> lesson_delivery              (workspace × lesson_period × actual
                                           date — the event when the lesson
                                           was actually taught)
```

Key points:

- `lesson_period` is the **executable teaching unit** produced from
  `scheme_of_work`, not just a generic timetable slot. It is the canonical
  attach-point for `lesson_plan` and everything downstream.
- `class_session` is **curriculum reference data**. The spec pipeline may
  consult it (e.g., the recommended subtopic for week N day M) but
  `lesson_plan.session_id` does NOT FK to it.
- Subject / grade / term are deliberately modelled **twice — on different
  sides, for different purposes**:
  - **School side** (`subjects`, `classes`, `terms`, `term_class_subjects`)
    encodes what a school *offers* in a given academic year (institutional
    choice). Standard relational catalogs with surrogate-PK FKs.
  - **Curriculum side** (`curriculum_subjects`, `curriculum_tracks`,
    `curriculum_grades`, `curriculum_terms`, all owned by the curriculum
    domain — P5.7 step b) encodes what the *NERDC-published curriculum
    carries* (curriculum identity). The denormalised `subject`/`track`/
    `grade`/`term` columns on `curriculum_topics`, `class_sessions`, and
    `reference_materials` FK into these catalogs via the catalogs' `name`
    UNIQUE column (canonical-key rule): existing `WHERE subject = 'Mathematics'`
    queries keep working unchanged; the FK just enforces every value is a
    catalog row.
  - The two sides are **not joined**. Curriculum's `track` dimension and
    its track-qualified `Mathematics (Further)` / `Mathematics (General)`
    subjects have no school-side counterparts; the school's per-year offering
    decisions don't constrain what curriculum cells exist. Cross-side joins
    still go through `subtopic_id` (which IS FK'd) plus matching strings.

### P5.7 FK: `lesson_plan.session_id -> lesson_period.id`

Today `lesson_plans.session_id` is `String(64)` and polymorphically holds
either a `class_sessions.session_id` (5/19 rows in current data) or a
stringified `lesson_periods.id` (14/19 rows). The canonical column will
hold the `lesson_period.id` UUID and FK to it. The 5 outlier rows are
migrated by creating (or finding) the matching `lesson_period` for the
class_session's subtopic in the teacher's scheme_of_work, then re-pointing
the `lesson_plan`.

## Canonical Identity / Key Rules

(Audit-remediation P5.3 + P5.4 — see `audit-remediation-todo.md`.)

### Student identity is `student_id`

The `learners` domain owns student identity. The canonical column name across
every other domain is **`student_id`**, referring to `student_profiles.student_id`.
`learner_id` is **not** a valid column name for the student identity (it was a
legacy artefact from the experiments domain and was renamed to `student_id` in
P5.3). New tables that reference a student MUST use `student_id`; new FKs MUST
target `student_profiles.student_id`.

External (HTTP / serialised) contracts MAY keep a `learner_id` field name where
backwards compatibility matters. The mapping happens at the view-builder seam:
`response.learner_id = orm.student_id`.

### Canonical-key rule for FKs

Every persisted entity carries two identifiers:

- a UUID primary key (`id: Mapped[uuid.UUID]`) — internal surrogate
- a `String(64)` business key (`artefact_id`, `experiment_condition_run_id`,
  `student_id`, etc.) — the external/serialised contract

Within-table FKs are unambiguous (they target the PK by default). Cross-table
FKs SHOULD target the business key on the parent — the existing pattern in this
codebase — and the parent must keep a UNIQUE index on that column. P5.2's
phase-1+2 FKs follow this rule (12 FKs across the student / artefact /
condition-run / evaluation graph). New FKs that introduce a new reference column
SHOULD follow the same shape (`<entity>_<business_key>`) and name the
constraint `fk_<source_table>_<source_column>` for grep-ability.

## Canonical Shared Contracts

`artefacts/types/lesson_plan/drafting/schemas/session_plan.py` is the canonical
lesson-plan contract.

Examples that must come from this file instead of local duplicates:

- `SessionPlan`
- `SessionPlanContent`
- `CurriculumObjectiveRef`
- `SessionPlan` nested structures

If another package needs the lesson-plan shape, import the canonical schema.
Do not recreate a structurally similar local copy.

## Domain Boundaries

## Canonical Domain Map

Use this domain map for new backend work.

- `users`: authentication identity, email, role membership, basic profile data
- `school`: academic year, term, class/cohort structure, roster membership, and
  who teaches what in a given term
- `curriculum`: canonical syllabus structure and subject-offering policy only
- `teaching`: teacher workspace, scheme of work, lesson periods, deliveries,
  and class-teaching workflow context
- `learners`: stable learner profile data used for personalization
- `learner_state`: changing evidence and inferred learner state
- `assessments`: item authoring, submissions, and scoring artifacts
- `expert_content`: textbook packets, textbook records, and retrieval metadata
- `artefacts`: the artefact kernel plus concrete artefact types, generated
  artefact plans, rendered artefacts, and build jobs
- `experiments`: lesson-scoped research containers, executions, condition runs,
  focal cases, and blinded evaluation packets

Ownership and artefact-kind are separate axes. A domain may own an artefact kind
without the entire artefact runtime owning the authoring workflow.

## Artefact Taxonomy

`artefact` is the generic layer.

Current first-class artefact kinds:

- `lesson_plan`: authored teaching artefact, owned by
  `artefacts/types/lesson_plan`
- `lesson_note`: authored teaching artefact, owned by
  `artefacts/types/lesson_note`
- `post_class_review_pack`: derived adaptive artefact, owned by
  `artefacts/types/post_class_review_pack`

Do not use `review` as the generic abstraction. Review packs are one artefact
kind among several possible kinds.

### `artefacts`

**Target layout.** An artefact kind is a subdomain and is named directly:
`artefacts/lesson_plan/`, `artefacts/lesson_note/`,
`artefacts/post_class_review_pack/`, beside `artefacts/core/`. There is no
`types/` level. A directory earns its place by naming a boundary; `types/`
sorts siblings by what they are rather than what they do, which is the
directory form of the `services/` bucket banned in
[`application-boundaries.md`](application-boundaries.md#package-and-file-granularity),
and it duplicates in the path what each package's own name already says.

**Current tree.** The three kinds still sit under `artefacts/types/`. Every
path written in these documents is the real one, and stays real until
`ART-003` moves them — see
[`refactor-backlog.md` §16](refactor-backlog.md#16-drop-the-artefact-types-sorting-level).
The `artefact_types_under_a_sorting_dir` census row holds the count at three
and fails if a fourth kind is added under it.

Owns:

- `core/`: shared artefact lifecycle vocabulary, registry, build jobs,
  persistence, export/download orchestration
- one package per concrete artefact kind
- artefact type taxonomy
- shared artefact lifecycle vocabulary
- rendered artefact persistence
- artefact build-job orchestration
- export and download behavior

Does not own:

- every artefact type's drafting logic
- teaching workflow concerns
- curriculum ownership
- experiment orchestration

### `experiments`

Owns:

- lesson-scoped experiment containers keyed by workspace and plan version
- H1 and H2 execution orchestration
- condition-profile definitions
- focal-case selection and learner-state snapshot capture
- blinded evaluation packet exports

Does not own:

- generic artefact taxonomy
- teaching workspace authoring
- later-stage rubric scoring or statistical analysis

### `artefacts/types/lesson_plan`

Owns:

- lesson-plan HTTP endpoints
- lesson-plan generate/approve/list/get workflows
- lesson-plan persistence and versioning
- lesson-plan drafting subsystem under `drafting/`

### `artefacts/types/post_class_review_pack`

Owns:

- learner-level review-pack plan creation
- review-pack batch plan creation
- review-pack rendering
- review-pack-specific validation and drafting helpers

### Cross-domain interaction

Cross-domain calls should go through an application-facing port or another domain's
use case, not route imports and not direct coupling to another domain's transport
layer.

`artefacts/types/lesson_plan/application` talks to
`artefacts/types/lesson_plan/drafting/application` through explicit ports.

## `artefacts/types/lesson_plan/drafting` Folder Baseline

```
artefacts/types/lesson_plan/drafting/
  application/
    precompute/
    runtime/
  domain/
  infrastructure/
    dspy/
      modules/
      signatures/
  schemas/
  validation/
  deps.py
```

### `application/precompute/`

Ahead-of-time infrastructure building only.

Put these concerns here:

- objective-context assembly
- cache read/write
- infrastructure planning pipeline
- quality reporting
- verification of decomposition quality

This flow is keyed by subtopic and is designed for offline reuse.

### `application/runtime/`

Per-request lesson drafting only.

Put these concerns here:

- load prepared generation inputs
- read cached planning infrastructure
- assemble runtime drafting artifacts
- semantic validation and diagnostics for a drafted lesson

Runtime should reuse precomputed artifacts instead of redoing broad evidence
selection or KC planning work.

### `infrastructure/dspy/signatures/`

One signature module per task.

Current examples:

- objective atomization
- KC extraction
- assessment design
- core-step drafting
- global-step drafting

### `infrastructure/dspy/modules/`

One module class per task.

The public `.forward()` should read like:

1. build prompt input
2. call DSPy
3. translate output into domain/schema objects

Low-level parsing, fallback behavior, and identifier construction should live in
private helpers or dedicated typed helper records, not inline inside a long
`.forward()`.

## `artefacts/types/lesson_plan` Folder Baseline

```
artefacts/types/lesson_plan/
  api/
  application/
  domain/
  infrastructure/
    models/
```

### `api/`

Routes and HTTP schemas only.

### `application/`

Use cases and the role protocols they depend on.

### `domain/`

Plan-specific internal typed records and plan-specific business helpers.

### `infrastructure/`

Repositories, ORM models, and adapters.

## Module Quality Baseline

These are the default review questions for any new file or refactor.
The binding package/file/class/function rules live in
[`application-boundaries.md`](application-boundaries.md#package-and-file-granularity).

- Does this file have one clear reason to change?
- Does the main class know only what it needs to know?
- Does `.forward()` or the main public method read as intent, not plumbing?
- Are parsing and coercion details hidden behind small helpers?
- Are identifiers and fallback rules built in one place instead of repeated?
- Is the file small enough that a reader can hold it in working memory?

If the answer is no, split the file or move the lower-level detail down a
layer.

## Persistence and Cache Rules

- Database-backed persistence belongs in infrastructure repositories.
- Precompute lesson infrastructure is file-backed cache, not plan DB
  persistence.
- Request-time generation may read cached planning artifacts but should not
  rebuild the full infrastructure unless explicitly running the precompute path.

## Shared Typing Rules

Use `app/shared/json_types.py` for shared JSON aliases.

When stronger types are available, prefer them over raw JSON payloads. Use
`Any` only as a last resort.

## String Literal Policy

Do not default to extracting every repeated string into a constant. That creates
indirection without adding meaning.

Use this order of preference:

1. Replace raw dict access with a typed model or typed record.
2. If a raw payload is unavoidable, extract the repeated key into a local
   constant only when it is used enough times to represent real coupling.
3. If the repeated value is one of a fixed set of domain states or kinds, prefer
   `Literal`, `StrEnum`, or a schema field over a plain constant.

### When to extract a key constant

Extract a constant when at least one of these is true:

- the same key is used repeatedly in one module and the key names encode a local
  contract
- the key is shared across multiple files in the same domain
- a typo would create a silent bug
- the key belongs to an external persisted or serialized contract

Do not extract a constant when:

- the key is used once or twice in a tiny local transformation
- the constant name would be less readable than the string itself
- the real problem is that the data should be typed instead of passed around as
  raw `dict`

### Placement rules

- function-local or file-local payload contract: module-level constant in that
  module
- subdomain-local contract reused by nearby modules: `types.py` or
  `constants.py` inside that package
- domain-wide contract: domain-level `constants.py` or canonical schema module
- cross-domain contract: only promote to `app/shared/` when multiple domains
  truly share the same contract

Keep constants as close as possible to the owner of the contract.

### Preferred forms

- finite domain values: `Literal` or `StrEnum`
- repeated JSON object keys: `Final[str]` constants
- structured payloads: `TypedDict`, dataclass, or Pydantic schema

Example:

- good candidate: repeated manifest keys like `lesson_plan_objectives`,
  `curriculum_objectives`, `step_id`
- bad candidate: one-off keys in a short serializer

The best fix for repeated keys is usually to stop passing loose dictionaries in
the first place.

## Route Vocabulary Hard-Cut

The old compatibility route families are removed from the live app:

| Removed route family | Canonical replacement |
| --- | --- |
| `/plans/*` | `/artefacts/lesson-plans/*` |
| `/compiler/*` | `/artefacts/post-class-review-packs/jobs`, `/artefacts/post-class-review-packs` |
| `/personalization/*` | `/artefacts/post-class-review-packs/plans`, `/artefacts/post-class-review-packs/plans/batches` |
| `/teachers/workspaces` | `/teaching/workspaces` |
| `/students/*` | `/learners/*` |
| `/classes` | `/school/classes` |
| `/subjects` | `/school/subject-offerings` |
| `/curriculum/term-class-subjects/*` | `/teaching/term-class-subjects/*` |
| `/curriculum/scheme-of-work/*` | `/teaching/scheme-of-work/*` |
| `/curriculum/lesson-periods/*` | `/teaching/lesson-periods/*` |

Canonical public identifiers:

- `artefact_build_job_id`
- `artefact_plan_id`
- `artefact_id`
- `artefact_type`
- `scope`

Do not reintroduce `program_id`, `pack_id`, `study-pack`, or `compiler job`
into new HTTP contracts.

## Current Reference Modules

Do not copy a current `service.py` merely because it exists. For new application entrypoints,
use the input-to-output shape in [`application-boundaries.md`](application-boundaries.md).
For DSPy infrastructure, the task-specific modules under
`artefacts/types/lesson_plan/drafting/infrastructure/dspy/modules/` remain the reference for
build-input, invoke-model, translate-output flow.
