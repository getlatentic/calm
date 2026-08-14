# Backend Code Vocabulary

The words this codebase uses for its own shapes, so the same thing has one name.

For research and product terms — H1/H2, condition codes, focal learner, evaluation packet —
see the thesis glossary at
[`docs/source-of-truth/glossary.md`](../../../docs/source-of-truth/glossary.md). This document
covers code shapes only.

It defines terms and carries no rules; each entry names the document that governs it:

- [`domain-architecture-baseline.md`](domain-architecture-baseline.md) — layer meanings and
  folder layout
- [`application-boundaries.md`](application-boundaries.md) — the callable boundary, stores
  and readers, module granularity
- [`persistence-boundaries.md`](persistence-boundaries.md) — transaction ownership

## Where code lives

**Domain** does two jobs in this tree, and both are correct.

The **business boundary** is a top-level folder under `app/domains/` — `experiments`,
`evaluation`, `curriculum`. It owns one area of the product and everything it needs:
transport, use cases, business rules, persistence.

The **layer** is `domain/` inside one of those — `experiments/domain/`. It holds business
meaning that executes on plain values: invariants, transitions, classifications,
persistence-neutral records.

So `app/domains/experiments/domain/` reads as "the domain layer of the experiments domain".
When the sense is not obvious from context, write *business domain* or *domain layer*.
Governed by `domain-architecture-baseline.md`.

**Subdomain** — a business boundary nested inside another because it is a variant of it
rather than a peer. `artefacts/` splits into `artefacts/core/` (what is true of every
artefact) and `artefacts/types/<type>/` (one artefact kind), and a type may nest again for a
phase of its own life, as `lesson_plan/drafting/` does. It is not a folder created to shorten
a long module list; a subdomain has its own layers.
Governed by `domain-architecture-baseline.md`.

**Transport** — a mechanism that carries a request in and a response out: HTTP, a Celery
message, CLI arguments. It parses and authenticates its own envelope, invokes one use case,
and renders the result. It is not where a use case is sequenced, and it never decides when to
commit.
Governed by `application-boundaries.md`.

**Composition root** — the one place a transport's concrete collaborators are constructed and
handed to a use case: `api/deps.py` for HTTP, worker wiring for Celery, `main()` for a CLI, a
fixture for tests. It is not a service locator, and nothing below it selects an
implementation.
Governed by `application-boundaries.md`.

## What an operation is

**Use case** — one business operation, living in `application/`, taking one immutable input
and returning one explicit output, with its collaborators bound when it was constructed. It
is not a bag of related methods, and it is named for the business verb: `LaunchExecution`.
Governed by `application-boundaries.md`.

**Command** — a use case that changes state and commits. It takes a Store. The word is a
concept, not a suffix: the class is `LaunchExecution`, never `LaunchExecutionCommand`.
Governed by `application-boundaries.md` and `persistence-boundaries.md`.

**Query** — a use case that only reads. It takes one or more Readers and never sees a Store,
because it has nothing to commit. Also a concept rather than a suffix.
Governed by `application-boundaries.md`.

At the keyboard this is the whole decision: **if the operation commits, it gets a Store; if it
does not, it gets Readers.**

**Application record** — an immutable value crossing the boundary between a use case and
anything else: its input, its output, or a row a Store returns. It is not an ORM row and not
a Pydantic response model, so it names no SQLAlchemy, FastAPI, Celery or DSPy type.
Governed by `application-boundaries.md`.

## What an operation depends on

**Port** — an interface an application operation depends on and infrastructure satisfies.
It is the category, not a name: ports appear under the role they play, and never carry a
`Port` suffix, because `Excerpts` and `LessonPlanGenerator` already say what they are. On the
persistence side the two roles are Reader and Store.
Governed by `application-boundaries.md`.

**Reader** — a port that only reads, scoped to **one** operation. Two operations needing
similar reads get two readers; a reader shared between callers accumulates their union of
methods and becomes a read-side mega-port. Name it for the operation it serves —
`PlanApprovalReader`, not `ExperimentReader`.
Governed by `application-boundaries.md`.

**Store** — this codebase's name for the **Unit of Work** pattern. It owns exactly one
transaction, exposes the capability groups that operate inside it, and is the only place
`commit` and `rollback` live. It is scoped to what one workflow commits, not to a business
domain: `ExecutionLaunchStore`, not `ExperimentStore`, because the latter invites everything
experiment-shaped and grows to sixty-five methods. `UnitOfWork` and `uow` are not used in
code — they name the mechanism rather than the role.
Governed by `persistence-boundaries.md` and `application-boundaries.md`.

**Capability** — one named group of related reads or writes reached through a Store, as a
property returning a narrow port: `store.ratings`, `store.executions`. It is not a layer of
its own, and it does not own a transaction — the Store does.
Governed by `application-boundaries.md`.

**Repository** — a concrete class in `infrastructure/` that defines queries and staged writes
against the database. It is not a transaction owner: a repository that can commit is not a
repository. The nesting keeps the two apart — `store.ratings` is the repository, `store` is
the transaction.
Governed by `persistence-boundaries.md`.

**Adapter** — a concrete implementation of a port, living in `infrastructure/`, named for the
mechanism it uses: `SqlAlchemyExecutionLaunchStore`, `ExperimentRepository`. The `Adapter`
suffix is not used, and no adapter type appears in a transport signature or a use-case
contract.
Governed by `domain-architecture-baseline.md`.

## How they fit together

```text
transport            parses its own envelope, authenticates, maps to an input
  └─ use case        sequences the work and decides when to commit
       ├─ domain     answers what is allowed, on plain values
       └─ port       Reader for what it reads, Store for what it commits
            └─ adapter   SQLAlchemy, Celery, DSPy — chosen at the composition root
```

Each arrow points inward. A transport never reaches past its use case; a use case never names
an adapter; the domain layer names nothing at all.

## Names not used

These are the names people reach for out of habit. Each one has a term above that replaces it.

| Not used | Use instead | Why |
| --- | --- | --- |
| `Service`, `ApplicationService` | the business verb — `LaunchExecution` | names a bucket, not an operation |
| `Manager`, `Handler`, `Helper` | the business verb, or a named policy | says nothing about what the code does |
| `Command` / `Query` suffix | the business verb | the concepts are real; the suffixes are noise |
| `UnitOfWork`, `uow` | `Store` | names the mechanism rather than the role |
| `Transaction` (as a role name) | `Store` | describes only the commit half, not the capabilities |
| `Port` suffix | the role name — `Excerpts`, `PlanApprovalReader` | the role name already carries it |
| `Persistence` suffix | `Store` or `Reader` | says where data goes, not what the caller needs |
| `RepositoryPort` | the role name | a port named after the adapter it hides |
| `services/`, `controllers/`, domain-wide `ports.py` | capability modules beside their caller | sorting buckets, not boundaries |

Searching for a name in the left column should land you here.

## State of the code

The vocabulary above is the target. Where the code has not caught up, a story owns the gap.

| Term | Live now | Gap |
| --- | --- | --- |
| Store | 11 protocols; `commit`/`rollback` restricted to `*Store` by test | none |
| Reader | 41 `*Reader` protocols | none |
| Capability | 62 bare role names (`Assignments`, `AuditItems`) | none |
| Port | 8 names still carry the suffix, 67 references in 31 files | rename pending |
| Persistence | 1 survivor, `UserOnboardingPersistence` | the ban is written evaluation-only |
| Application record | 55 application files use frozen dataclasses; 114 exemptions still let ORM rows cross | sprints 10 and 11 |
| domain-wide `ports.py` | 2 of 9 port modules are the banned bucket | split to callers |

`ExperimentRepositoryPort` is already gone; `test_application_protocol_architecture.py`
asserts its absence across `app/`, `tests/`, `scripts/` and `experiments/`.

What is mechanically enforced today is narrower than what is written here: `commit`/`rollback`
imply a `*Store` name, `uow`/`unitofwork`/`transaction` are banned from public names and
parameters, `Persistence` and `RepositoryPort` suffixes are banned in evaluation, `Helper` is
banned everywhere, protocols carry at most ten members and inherit no other protocol. Nothing
yet enforces the `Port` suffix removal or the Reader-versus-capability distinction.
