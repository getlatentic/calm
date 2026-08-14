# Code design rules — abstraction, coupling, and avoiding fake structure

_Stack: FastAPI · Pydantic · SQLAlchemy · Alembic. Companion to
[`domain-architecture-baseline.md`](domain-architecture-baseline.md) (layer taxonomy) and
[`application-boundaries.md`](application-boundaries.md) (transport-neutral callable and
module granularity), and
[`audit-remediation-todo.md`](audit-remediation-todo.md) (findings + fixes; the `§N` finding
IDs cited below are defined in its Findings index)._

Those companion documents give the findings, the fixes, the layer taxonomy, and the
callable boundary. This one
states the laws underneath them. Each finding and each TODO item is an instance of
breaking, or keeping, one of nine rules. The rules are the shared reason the fixes are
worth doing, and the test you apply to new code before it earns a layer, a port, or a
constant.

There is one idea beneath all nine. Abstraction and decoupling are paid for in a single
currency, which is change. You abstract to absorb a variation you can name, or to invert
a dependency on something volatile. You decouple to keep a change in one place from
forcing edits everywhere else. Anything that buys neither is ceremony, and ceremony at
the call layer is code laundering, while ceremony at the schema layer is a duplicate or
convention-only model. The audit's headline (strong Python craft, structural debt) is
exactly this: the code obeys the small rules and breaks several of the load-bearing ones.

Each rule below is given in your idiom, then paired with where the tree already obeys it
(the precedent to copy), where it breaks (your own `file:line` evidence), and the
falsifiable check a reviewer can run without your explanation.

---

## Rule 1 — Abstract across a named axis, or not at all

A seam earns its place one of two ways: it hides a variation you can name, or it inverts
a dependency on something volatile. "We might swap it later" is banned, because it cannot
be falsified. In this stack the case people misjudge is the repository: a caller-owned
`typing.Protocol` beside an application operation with a single SQLAlchemy implementation
in `infrastructure/` is correct, not because you might replace the repository, which is
usually a wish, but because application and domain must not import infrastructure. That is
dependency inversion, a different and legitimate justification for a one-implementation
interface. Do not collect unrelated caller roles in a domain-wide `ports.py`.

The same rule governs the three-representation split the baseline mandates. `models/`
holds ORM, `schemas/` holds Pydantic, `types.py` holds internal records, and the split is
justified because the wire contract, the persistence shape, and the internal record vary
on three independent axes. Duplicating a Pydantic schema across packages is not a named
axis of variation, it is a copy, which is why the baseline forbids it and points every
caller at the canonical `session_plan.py`.

**Already right.** The experiment mega-port was replaced by caller-owned roles: each
operation declares only the capabilities it needs while one SQLAlchemy adapter may satisfy
several roles. `SessionPlanValidatorPort` remains a valid seam because it inverts a volatile
validator dependency. The audit also resists fake abstraction
where it should: cross-domain ORM joins inside a repository are graded MED and
"defensible" in §3, because the join genuinely needs the table and no port would add
meaning. Leaving that alone is the rule working, not failing.

**Antithesis in the tree.** The seam the rule asks for is nearly absent at scale: one
repository port (`lesson_plan`) against eleven concrete repositories, so 28 `application/`
files import `infrastructure/` directly and 49 constructor sites across 27 files default to
a concrete repo (P1.1, P1.2). Two further variants of the same failure:

- **An abstraction defined but not applied.** The status enums (`ExecutionStatus`,
  `PacketStatus`) already exist, yet columns are `Mapped[str]` and ~42 sites compare
  string literals (§6, HIGH). An abstraction that exists but is bypassed at the boundary
  is the mirror image of one invented without need. Type the columns as SQLAlchemy
  `Enum(...)` and migrate.
- **Indirection without a rule, at the schema.** Every table carries both a UUID PK and a
  `String(64)` business key, and where FKs exist they disagree on which to point at, so a
  row is reachable three ways and which is "right" depends on the authoring domain (§2.2,
  HIGH). Three reach paths with no single rule is the data-layer form of laundering. Pick
  one canonical rule (internal FKs on the UUID PK; the business key reserved for external
  or serialized contracts) and apply it everywhere.

```python
# the enum already exists — apply it at the boundary (Rule 1)
status: Mapped[ExecutionStatus] = mapped_column(
    Enum(ExecutionStatus, name="execution_status"), default=ExecutionStatus.DRAFT
)
```
```python
# Alembic: the migration that makes the contract real
execution_status = sa.Enum("draft", "running", "complete", name="execution_status")
execution_status.create(op.get_bind(), checkfirst=True)
op.alter_column("experiment_executions", "status",
                type_=execution_status, postgresql_using="status::execution_status")
```

**The check.** State the variation the seam hides, or the dependency it inverts, in one
sentence. If you can do neither, inline it. A port whose only justification is "cleaner"
fails; a port whose justification is "application must not import infrastructure" passes
even with one implementation.

---

## Rule 2 — Dependencies point toward stability, the graph is acyclic, and ORM rows do not cross boundaries

Coupling is not the enemy; coupling to volatile things is. Your domain core (rules, the
status enums, typed records) is the stable center and should be depended upon, while
infrastructure (SQLAlchemy, DSPy, litellm) is volatile and should depend inward, never the
reverse. Two mechanical corollaries follow. First, no cycles: if package A imports B and B
imports A, they are one module wearing two hats. Second, the shapes you do not control
(ORM rows, external payloads) stop at the boundary and are mapped into your own types,
because letting them travel inward couples you to a shape you did not choose.

`pylint`'s cyclic-import check is already in `make quality` and catches the cycle case.
It does not enforce *direction*, though, and direction is the part you already reason
about by hand. Codify it with `import-linter`, whose layered and forbidden contracts turn
"experiments may not import evaluation" into a build failure:

```ini
[importlinter:contract:experiments-evaluation]
name = experiments does not depend on evaluation
type = forbidden
source_modules = app.domains.experiments
forbidden_modules = app.domains.evaluation

[importlinter:contract:domain-purity]
name = domain layers do not import peer domains
type = independence
modules =
    app.domains.artefacts.core.domain
    app.domains.learner_state.domain
    app.domains.experiments.domain
```

**Already right.** The evaluation→experiments analysis in §1 is exemplary: evaluation is
genuinely downstream of experiments, the dependency points one way, there is no cycle, and
only transport and persistence were decoupled while the orchestration edge was kept and
named honestly. That is this rule applied with judgment rather than reflex.

**Antithesis in the tree.**

- **A former real cycle.** Production generation once crossed into experiment-owned
  generation before returning to the artefact manifest. The review-pack ownership
  refactor removed that back-edge; the product now imports no experiment module.
- **An import-time back-edge.** `teaching/models/__init__.py:1` re-exports a foreign ORM
  class (`artefacts…LessonNote`), which is what makes `teaching` depend on `artefacts` at
  import time (P0.2).
- **Wrong-direction edges.** `teaching/api/sequence_routes.py:12` imports `school` ORM
  (P0.3), and routes run raw queries (`expert_content/api/routes.py:64`, the 16
  `.repository.*` reach-throughs in `experiments/api/routes.py`), all of which point
  transport at persistence (P3.1, P3.2).
- **The innermost breach.** `artefacts/core/domain/base.py:9`, a pure-domain base, imports
  `learner_state.domain.models` (P4.3). The most stable layer should be the last to reach
  into a peer.
- **ORM rows crossing the boundary.** Route-local `_*_response` ORM mappers live in `api/`
  across six files, forcing routes to import SQLAlchemy models (P3.5). The §8 ANN
  suppression is the fingerprint of this exact leak: the reason those response builders
  cannot be annotated without importing cross-domain ORM is that ORM rows are flowing into
  transport. The fix is to stop passing rows across the seam (services return typed
  records), not to silence the gate.

**The check.** Draw the import graph. Are there cycles (pylint), and do the arrows point
from volatile toward stable (import-linter)? Can a layer be annotated without importing a
peer domain's ORM? If annotation forces a cross-domain ORM import, the boundary is leaking.

---

## Rule 3 — Every module owns a decision a verb other than "delegate" can describe

A module earns existence by making a choice the caller does not get to make: it enforces
an invariant, selects a strategy, owns a transaction boundary, translates between two
representations, or manages a resource's lifecycle. The signature of laundering is a body
that is one forwarding call. The baseline already encodes this rule twice over, in the
Module Quality Baseline questions and in the DSPy `.forward()` contract (build input, call,
translate output), where the module owns the translation rather than the plumbing.

**Already right.** The `H1/H2_CONDITION_PROFILES` data registry in
`experiments/review_pack_study/conditions/profiles.py`
owns the dispatch decision in one place, which is why the TODO repeatedly proposes
mirroring it (P3.6, P3.7, P3.8) to replace scattered `if hypothesis == H1` chains.

**Antithesis in the tree, both directions.**

- **Copies that own nothing (mostly resolved).** The coercer sprawl in §4 was the same
  trivial guard copy-pasted roughly thirty times; the session consolidated it into
  `app/shared/json_coerce.py` (six canonical helpers), with three `_string_list` definitions
  left to retire (P4.7). None of the copies owned a distinct decision — which is why
  consolidation, not abstraction, was the right fix.
- **Application code laundering the database's job.** `artefacts.orphaned`, a boolean, is a
  hand-rolled substitute for the referential integrity the schema lacks (§2.1). The
  rightful owner of a referential invariant is a foreign key, not a flag maintained by
  application code. The §7 plan already uses the correct owner:

  ```python
  op.create_foreign_key(
      "fk_artefacts_student_id", "artefacts", "student_profiles",
      ["student_id"], ["student_id"],
  )
  ```
- **One module owning far too much.** The experiments generic service has shrunk from 1,483
  to 498 lines, but it still spans creation, plan lifecycle, classwork, review-note launch,
  list, and get operations. The evaluation generic service has been deleted. The queued
  `backend-application-cleanup-10` sprint finishes the experiments split along
  reasons-to-change rather than treating the lower line count as completion.

**Guardrail on your own remediation.** P3.2 introduces `ExpertContentApplicationService`,
and P2.1/P3.1 introduce several narrow services. Each must *own* the read, the policy, the
shaping, or the mapping decision. If `ExpertContentApplicationService` becomes a one-line
wrapper around `db.execute(select(...))`, it has only relocated the query and laundered it
behind a method name, which is the antithesis arriving through the fix. Your P3.1
acceptance criteria already state the right test for the experiment services ("compute
readiness, run the text search, enforce the precondition"); hold the new content service to
the same bar. Make this a *post-split* gate, not a hope: after extracting a module, re-run the
verb test on it, and if its public method only loads-from-repo-and-returns you decomposed
nothing. The TODO now carries this as an explicit Accept line on every Phase-2 split and on
P3.1/P3.2.

**The check.** Describe each module's job in a sentence whose verb is not _calls_,
_forwards_, or _delegates_. Pass-throughs fail the sentence; god-services need more than one
sentence, which is the same failure inverted.

---

## Rule 4 — Collaborators are declared and injected, never reached for

Loose coupling is not interfaces everywhere; it is a module declaring what it needs and
receiving it, rather than constructing or importing its collaborators. In this stack
`Depends()` injects at the HTTP edge, constructor injection carries it below, and `deps.py`
holds the wiring. The composition-root convenience `self.x = x or ConcreteRepo()` is fine,
and P1.2 handles it exactly right: keep the default, change the annotation from the concrete
to the port. Volatile external libraries (litellm, dspy) belong behind an injected adapter,
which is also where the `ty` diagnostics from untyped third-party attribute access (182 at
audit time, 18 after the mypy burn-down) should be contained, at one mockable seam rather than
scattered through the services.

**Already right.** The baseline's "infrastructure serves the application layer" and the
`deps.py` rule are this principle; P1.2's annotate-the-port-keep-the-default pattern is the
correct mechanical form.

**Antithesis in the tree.**

- **Reaching for persistence.** Routes call `db.execute` directly and reach through
  `.repository.*` sixteen times (P3.1, P3.2): the collaborator is grabbed, not received.
- **Reaching past the interface into internals.** `experiments/api/routes.py` calls the
  private `service._workspace_name` and `service._baseline_version_label` (P3.1). Even with
  injection, reaching into privates re-couples to the implementation.
- **Collaborators tangled with data.** The former H2 runner took 13 positional arguments
  (§5). Its context-dataclass fix illustrates the distinction:
  separate the *ports* (injected once at construction) from the *per-call data* (the
  dataclass). A long argument list usually hides both, conflated.

**The check.** Can you instantiate the application service in a unit test with fake ports,
no DB session, no FastAPI, and no DSPy booted? If not, the coupling is hidden, not loose,
and the default in `or ConcreteRepo()` is doing real work it should not be.

---

## Rule 5 — Match unit count to responsibility count: no empty layers, no god functions

This rule runs both ways. On one side, do not add pass-through layers; the
Controller→Service→Manager→Processor→Helper staircase is laundering, and it is usually named
into being, which is why generic nouns (Manager, Processor, Helper) are the tell while
responsibility names are not. On the other side, do not collapse many decisions into one
mega-unit. Your gates already enforce the dense side: ruff `C901`/`PLR0912`/`PLR0915` at
`max-complexity = 10`, `xenon ≤ C`, `radon mi ≥ B`, and the 400-LOC trip-wire.

**Already right.** The tree names modules for their jobs, not their slots:
`objective_atomizer`, `kc_extractor`, `assessment_designer`. There is no generic
`Manager`/`Processor` in the structure. The P2.1 split is this rule as decomposition, with
each extracted module (`c4_base_pack`, `execution_lifecycle`, `packet_export_service`)
named for the single decision it owns. `build_session_context`, flagged in the audit as one
name over two responsibilities, was split exactly as this rule prescribes — an A(4) coordinator
over two path helpers (`_session_context_from_class_session`, `_session_context_from_lesson_period`)
— turning a former antithesis into a precedent.

**Antithesis in the tree.** `expert_content/.../manual_ao_textbook_linkage.py` is 800 LOC at
MI 0.38 (P2.4) — the CC-66 `validate_manual_linkage_row` inside it was since decomposed to
C(17), but the *module* is still a god-file; `experiments/api/routes.py` is 823 lines and
still spans several transport capabilities.
Twenty files exceeded 400 LOC and three sat at MI rank C at audit time.

**The rule with judgment.** P2.7 marks the frozen reportlab fallbacks (`h1_worksheet_pdf.py`
at 1023 LOC) "do not grow" and excludes them from the LOC trip-wire by intent. That is the
mature reading: size should track responsibility, and a frozen fallback's size is
acknowledged and fenced rather than mechanically refactored. The gate serves the rule; it is
not the rule.

**The check.** Can you name each layer for a responsibility rather than a position, and does
each unit stay under the complexity and LOC gates unless it is explicitly fenced with a
reason? An empty layer fails the first; a god function fails the second.

---

## Rule 6 — Fit the structure to each subdomain, not to the system

You do not pick one architecture for the codebase. Each subdomain gets the lightest
structure that holds its rules. The baseline taxonomy defines what each layer *means*, and
that meaning stays consistent across domains, but layer *presence* should vary with whether
the subdomain has invariants to protect. The baseline already speaks this way about
`validation/` ("when validation deserves its own package and is used by multiple application
flows"), which is conditional, not mandatory. Read the rest of the taxonomy the same way.

**The productive tension with your baseline.** "Use these meanings consistently across
domains," taken with the detailed per-folder baselines, can be misread as "every domain
instantiates every layer." Across your twelve-domain map that would over-architect the
reference domains. `users` (auth identity, email, role, profile) and much of `school` and
`curriculum` are reference and CRUD, and should stay thin, with a route, a repository, and
no domain layer where there are no rules. `artefacts` and `experiments` carry the lifecycle,
the condition runs, the focal cases, and the blinded packets, and earn the full machinery.
The reconciliation is consistent semantics with conditional presence.

**The backbone corollary.** The identity and reference domains are thin in *orchestration*
yet should be the *strictest in schema*, because everything else points at them. That is
precisely where the data debt concentrates in §2: convention-only joins, the dual-key
pattern, and a concept modelled twice. The clearest instance is learner-versus-student: one
table `student_profiles` whose class is `LearnerProfile` and whose key is `student_id`, while
`experiments` calls the identical value `learner_id` (§2.3). One concept needs one owner;
`learners` owns the identity and every other domain holds an FK to
`student_profiles.student_id`. Phase 2 of the FK plan correctly insists on deciding the
canonical name *before* adding constraints, so the inconsistency is not encoded into the
schema. The Alembic discipline that supports this rule is the §7 Phase 0 step: measure
orphans first, because a constraint the existing data cannot satisfy will fail to create.

**The check.** Count the genuine invariants and state transitions in the subdomain. Near
zero means CRUD over a repository with no domain layer. Several with real rules means a
domain model, ports, and possibly its own validation package. "Thin service, strict schema"
is the default for the backbone domains.

---

## Rule 7 — Read/write seam: view-services never write

The application layer has two distinct shapes that the audit pass made
visible. Mixing them quietly turns dashboard rendering into lifecycle
orchestration and back, with neither pattern recognisable. Pick one per
file.

**Write services** orchestrate one use-case-level mutation:
`ExperimentApplicationService.create_or_get_experiment`,
`end_experiment`, `update_focal_learners`. Each loads the row, mutates
it, persists. They DO read — to load — but their reason-to-change is "the
lifecycle of one aggregate".

**View services** assemble a DTO from many tables for one consumer
(`experiment_views.py`, `experiment_context_service.py`,
`experiment_statistics.py`, `export_service.py`, `results_summary_query.py`,
`experiment_story_service.py`, `packet_payloads.py`). Their
reason-to-change is "what the dashboard wants to show". They MUST NOT
write — no `repository.save_*` / `update_*` / `delete_*` / `set_*` calls,
no `db.add()` / `db.flush()` / `db.delete()` calls. The inverse — write
services not reading — isn't enforced; load-then-mutate is unavoidable
with an ORM.

**Already right.** Every view-service in `tests/test_read_write_seam.py`
already holds the rule with zero violations. The seam is implicit in the
current codebase; this rule is what we promise NOT to drift from.

**The check.** `tests/test_read_write_seam.py` is the executable form of
this rule. It parametrises over a `VIEW_SERVICE_FILES` allowlist and
asserts each file is write-call free. Adding a new view-style service
means appending its path; adding a write call to a listed file fails CI
loudly with the violating line. If a new operation legitimately needs to mutate state, it
is not a view query. Name the business operation directly and do not add it to the
allowlist.

---

## Rule 8 — api/ transport never directly imports peer domains or ORM models

The transport layer's job is to convert HTTP <-> application input/output records. It may shape
an ORM row into a response DTO inside a private `_summary` / `_response`
helper, but it must not reach sideways into another domain or reach
downward into an ORM class at runtime. Cross-domain interaction goes
through application services; ORM types appear only under
`if TYPE_CHECKING:`.

**Already enforced.** The audit found 5 pre-existing violations across 16
api/ directories: one peer-domain (`school/api/routes.py` →
`curriculum.domain.subject_offerings`, lifted into
`SchoolApplicationService.subject_offering_catalog`) and four runtime ORM
imports (`experiments/api/investigation_routes.py:Investigation`,
`artefact_revision/api/routes.py:RevisionTurn`,
`learners/api/routes.py:LearnerProfile`,
`post_class_review_pack/api/routes.py:Artefact`, each hoisted under
`if TYPE_CHECKING:`).

**The check.** Two layers:

- **`api ↛ peer-domain`** is an import-linter forbidden contract
  (`api transport does not directly import peer-domain code` in
  `pyproject.toml`). It accepts `allow_indirect_imports = true` — the
  application-service indirection that goes through peer-domain ORM types
  is what we WANT; only the direct route-to-peer-domain hop is the smell.

- **`api ↛ models (runtime)`** is `tests/test_api_does_not_import_models.py`.
  import-linter parses imports at the AST level and would flag legitimate
  `if TYPE_CHECKING:`-gated hoists; the test walks each api/ file's AST and
  counts only top-level imports, ignoring `if TYPE_CHECKING:` blocks.

When you add a new api/ file, both layers run automatically. A new direct
peer-domain import fails import-linter; a new top-level model import fails
the AST test with a line-precise message.

---

## Rule 9 — Paths name stories; symbols name operations

A flat directory forces filenames to carry hierarchy as repeated prefixes. When
`h1_condition_pack.py`, `h1_experiment.py`, and `h1_outcomes.py` appear as siblings,
the missing concept is not a naming convention but an `h1/` package. Introduce that
package, remove the repeated prefix, and let each filename name the responsibility that
remains: `h1/condition_pack.py`, `h1/experiment.py`, `h1/outcomes.py`.

The same discipline applies inside files. Framework roles and generic mechanisms do not
name domain work: avoid `Service`, `Manager`, `Program`, `Command`, and `Signature` when
the operation has an ordinary name such as `GenerateBaseReviewPack`, `PersonaliseReviewPack`,
or `CritiqueSections`. Framework terms may remain at the framework boundary, but they do
not leak into the public language of the subdomain.

Packages must also earn their hierarchy. Do not create `dspy/`, `handlers/`, or
`repositories/` merely to sort files by implementation shape. In conditioned study-pack
generation, `generation/` is already the volatile model boundary; its useful internal
groupings are `contracts/` (what the model must return) and `tools/` (what an agent may do).
The library used to implement those operations is not the story.

Finally, distinguish production subdomains from executable research harnesses. Code under
`app/domains/experiments/` is production behavior used by the API and workers. Code under
top-level `experiments/` is a reproducibility harness that may import production behavior,
but production must never import the harness. This one-way edge lets evaluation scripts
change without silently changing the deployed application.

**The check.** At each directory level, can a developer explain the visible siblings as
one coherent set? Do repeated filename prefixes duplicate their parent path? Can each
public class be named as the operation it performs without a framework suffix? Does the
research harness import production in one direction only? The study-pack architecture test
enforces the root-index, hierarchy, and one-way-import parts of this rule.

---

## Where your own documents are already in tension

You asked which findings are already the antithesis. The honest list of internal tensions
across the three documents, each with its resolution:

1. **ANN suppressed versus the leak it fingerprints.** Parking `ANN` in `per-file-ignores`
   unblocks the gate, which is pragmatically correct, but the antithesis (ORM rows in
   transport) survives until P3.5 lands. Resolution: treat each `ANN` ignore as a tracked
   debt tied to a P3.5 file, and delete the ignore as each route is de-leaked. The TODO
   already tracks P3.5 as a six-file checklist, so bind the two lists together.

2. **Uniform taxonomy versus conditional presence.** The baseline's "consistent across
   domains" can be read as "every layer in every domain." Resolution: consistent layer
   *semantics*, variable layer *presence*, using the baseline's own conditional language for
   `validation/` as the template for the rest.

3. **The composition-root default versus DIP.** `self.x = x or ConcreteRepo()` is fine and
   P1.2 keeps it, but the default silently re-couples in practice unless tests inject fakes
   and the annotation is the port. Resolution: the default points at a port-satisfying
   concrete, and the unit tests pass a fake, so the `or` branch is never the path under test.

4. **Innermost-layer cross-domain edges, treated inconsistently.** `artefacts/core/domain/
   base.py → learner_state.domain.models` (P4.3) is slated to fix, while `school/domain →
   curriculum.domain` via the re-export shim (P4.4) is logged as accepted. The baseline says
   `domain/` stays free of framework knowledge but is silent on peer-domain imports.
   Resolution: add a baseline rule that `domain/` imports no peer domain, promote the
   genuinely shared types to `app/shared/`, and make P4.4 a decision recorded against that
   rule rather than an open exception.

5. **The dual-key pattern as schema-level fake abstraction.** Three reach paths to one row
   (§2.2) is indirection without a named rule, the data-layer twin of the call-layer
   staircase. Resolution: one canonical-key rule, applied across the FK-hardening phases so
   constraints encode the rule rather than the inconsistency.

---

## The nine checks as a review gate

Before new code earns a layer, a port, or a constant, it should pass nine yes-or-no checks,
each one answerable without your narration: can you name the variation or the inverted
dependency behind the seam (Rule 1); does the import graph stay acyclic and inward-pointing
(Rule 2); can you describe the module's job with a verb that is not "delegate" (Rule 3); can
you unit-test the service with fake ports and no infrastructure (Rule 4); can you name each
layer for its responsibility while staying under the complexity and LOC gates unless
explicitly fenced (Rule 5); have you counted the subdomain's invariants before choosing its
shape (Rule 6); if this is a view-style service, does it stay write-free (Rule 7); and if
this lives in api/, does it touch only its own domain and only via DTOs/Pydantic (Rule 8)?

Several are already mechanized in `make quality`: ruff `C901`/`PLR0912`/`PLR0915` and the LOC
trip-wire enforce the dense side of Rule 5, `pylint` cyclic-import and the `import-linter`
forbidden contracts enforce Rule 2 and Rule 8's peer-domain half, `mypy`/`ty` confirm the
port annotations that Rules 1 and 4 depend on, `tests/test_read_write_seam.py` enforces
Rule 7, `tests/test_api_does_not_import_models.py` enforces Rule 8's runtime-models
half, and `tests/test_study_pack_architecture.py` enforces Rule 9's package boundaries.
The human parts are Rule 3's "name the verb," Rule 6's "count the invariants," and
Rule 9's judgment about which stories deserve hierarchy. The per-item
definition of done in the TODO already enforces much of this, so these rules are the reason
beneath that gate, not a second gate stacked on top of it.
