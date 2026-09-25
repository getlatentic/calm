# Backend Code Vocabulary

The words this codebase uses for its own shapes, so the same thing has one name.

For research and product terms — H1/H2, condition codes, focal learner, evaluation packet —
see the thesis glossary at
[`docs/source-of-truth/glossary.md`](../../../docs/source-of-truth/glossary.md). This document
covers code shapes only. One word appears in both glossaries with genuinely different senses;
it is marked below and defined on both sides.

It defines terms and carries no rules. Each entry names the document that governs it, and
states the rule only where one clause is the whole of it — anything longer is linked, not
restated, so the rule keeps one home:

- [`domain-architecture-baseline.md`](domain-architecture-baseline.md) — layer meanings and
  folder layout
- [`application-boundaries.md`](application-boundaries.md) — the callable boundary, stores
  and readers, module granularity
- [`persistence-boundaries.md`](persistence-boundaries.md) — transaction ownership
- [`code-design-rules.md`](code-design-rules.md) — why a seam, a layer, or a constant is
  earned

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
artefact) and one package per artefact kind, and a kind may nest again for a phase of its own
life, as `lesson_plan/drafting/` does. It is not a folder created to shorten a long module
list; a subdomain has its own layers.

*Target versus tree.* A subdomain is named directly — `artefacts/lesson_plan/`. Today the
three kinds sit under `artefacts/types/`, a directory that sorts siblings by what they are
instead of naming what they do, which is the directory form of a `services/` bucket. The
`artefact_types_under_a_sorting_dir` census row tracks the three, and story `ART-003` closes
it; until then every path in these docs is the real one.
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

A Query is not a pass-through. It loads records through its Readers, constructs domain
values, invokes domain rules, and assembles an application output — as much logic as a
Command, minus the staged writes and the commit. If a Query has nothing but a forwarded call
in it, that logic did not vanish; it went up into `api/`, where the baseline forbids business
orchestration, or down into the repository, where `persistence-boundaries.md` forbids it.

*The lowercase word is overloaded, and only the use-case sense is a term here.* At the
persistence level a "query" is a SQL statement, so `store.ratings.find(...)` is a query in
that sense and not a Query in this one. These docs say **reads** and **writes** for the
persistence sense and reserve Query for the use case.
Governed by `application-boundaries.md`.

At the keyboard this is the whole decision: **if the use case commits, it gets a Store; if it
does not, it gets Readers.**

Command and Query answer *what a thing is*; Store and Reader answer *what it depends on*.
These are two axes, not one list, so a Command is never a kind of port — it **takes** one:

| | what it is | what it takes |
| --- | --- | --- |
| **Command** | a use case, in `application/` | a Store, and Readers for reference data |
| **Query** | a use case, in `application/` | Readers |

A Command takes Readers too, and the line between the two is **isolation, not tidiness**. A
read the write decision depends on must see the same snapshot as the write, so it goes through
a Store capability. A read that only supplies reference data — a catalogue, a label, a plan
version being inspected rather than decided on — has no such requirement and comes from a
Reader. Routing every read through the Store instead is how a store scoped to one workflow
grows into `ExperimentStore` at sixty-five methods.

The right-hand column runs wider than persistence: a use case also takes non-persistence ports
such as `Excerpts` or `LessonPlanGenerator`, and a Capability is a port reached through a
Store. Repository and Adapter are the concrete `infrastructure/` classes that satisfy any of
them. Which layer a thing lives in and which ports it depends on stay independent questions.

## What crosses a boundary

Two kinds of immutable record cross the seams, and the split is by reason to change, not by
shape. Both are frozen dataclasses naming no SQLAlchemy, FastAPI, Celery, or DSPy type.

**Application record** — a use case's input or output. Shaped by the operation's contract, it
changes when that contract changes. It is not an ORM row and not a Pydantic response model.
Governed by `application-boundaries.md`.

**Persistence-neutral record** — what a Store or Reader returns. Shaped by what the read can
produce, it changes when the read does. A use case that returns a loaded record unchanged may
use one class for both, but the two reasons to change stay distinct: a record that must follow
the read does not also get to define a use case's output.
Governed by `persistence-boundaries.md` and `application-boundaries.md`.

**Internal typed record** is not a third kind. It is the location rule for `types.py` — that
file holds these records, domain values, and protocols, and holds no Pydantic contract and no
ORM class.
Governed by `domain-architecture-baseline.md`.

## What an operation depends on

**Port**, and **role**, are one concept named from two sides. The *port* is the seam: an
interface a use case depends on and infrastructure satisfies. The *role* is what
the seam is called in the code, because a port appears under the job it does and never carries
a `Port` suffix — `Excerpts` and `LessonPlanGenerator` already say what they are. Write *port*
for the category and *role name* for the identifier; they are not two things. On the
persistence side the two roles are Reader and Store.
Governed by `application-boundaries.md`.

A port is declared in the module that uses it. The one shared-port module is named for its
capability — `launch_ports.py`, `rating_ports.py` — and only a **domain-wide** `ports.py` is
banned, because a module scoped to a whole domain sorts unrelated roles into one bucket. The
suffix is fine; the missing prefix is the problem. See
[`application-boundaries.md`](application-boundaries.md#package-and-file-granularity).

**Reader** — a port that only reads, scoped to **one** operation. Two operations needing
similar reads get two readers; a reader shared between callers accumulates their union of
methods and becomes a read-side mega-port. Name it for the operation it serves —
`PlanApprovalReader`, not `ExperimentReader`. One-per-operation buys proliferation rather than
a mega-port, and the ceiling on that is the capability package, not a shared reader; the
consolidation trigger is in
[`application-boundaries.md`](application-boundaries.md#stores-and-readers).
Governed by `application-boundaries.md`.

**Store** — this codebase's name for the **Unit of Work** pattern. It owns exactly one
transaction, exposes the capability groups that operate inside it, and is the only place
`commit` and `rollback` live. It is scoped to what one workflow commits, not to a business
domain: `ExecutionLaunchStore`, not `ExperimentStore`, because the latter invites everything
experiment-shaped and grows to sixty-five methods. `UnitOfWork` and `uow` are not used in
code — they name the mechanism rather than the role.
Governed by `persistence-boundaries.md` and `application-boundaries.md`.

**Capability** does two jobs, like *domain*, and both are correct.

The **role group** is one named set of related reads or writes reached through a Store, as a
property returning a narrow port: `store.ratings`, `store.executions`. It is not a layer of
its own, and it does not own a transaction — the Store does.

The **package** is a folder under `application/` grouping the operations of one business
capability — `application/execution_launch/`. It is earned, not assumed; the two conditions
that earn it are in
[`application-boundaries.md`](application-boundaries.md#package-and-file-granularity).

The two meet at one point: a capability package is where sibling operations may share a
`<capability>_ports.py`, and a role group is one of the ports such a module declares.
Governed by `application-boundaries.md`.

A Reader and a Store capability are the **same protocol shape**; only reachability separates
them. A Reader is injected into a Query directly and carries the suffix; a capability is
reached through a Store, so its name is bare and `store.ratings` supplies the context. Nothing
enforces this split today — see the census below.

**Repository** — a concrete class in `infrastructure/` that defines reads and staged writes
against the database. It is not a transaction owner: a repository that can commit is not a
repository. The nesting keeps the two apart — `store.ratings` is the repository, `store` is
the transaction.
Governed by `persistence-boundaries.md`.

**Adapter** — a concrete implementation of a port, living in `infrastructure/`, named for the
mechanism it uses: `SqlAlchemyExecutionLaunchStore`, `ExperimentRepository`. The `Adapter`
suffix is not used, and no adapter type appears in a transport signature or a use-case
contract.
Governed by `domain-architecture-baseline.md`.

**Policy** — *also a thesis term; the senses differ.* In code, a pure precondition that
answers a question without performing I/O, living in a capability's `policy.py` and executing
on plain values. In the thesis, a frozen serialisable config that *defines* an experimental
condition — `ContextPolicy`, `RetrievalPolicy`, `SectionPersonalisationPolicy`. A
`ConditionProfile` is the thesis sense; `execution_launch/policy.py` is this one. Neither
glossary owns the word; see
[`glossary.md` §I](../../../docs/source-of-truth/glossary.md#i-generation--optimisation).
Governed by `application-boundaries.md`.

## How they fit together

```text
transport            parses its own envelope, authenticates, maps to an input
  └─ use case        sequences the work and decides when to commit
       ├─ domain     answers what is allowed, on plain values
       └─ port       Reader for what it reads, Store for what it commits
            └─ adapter   SQLAlchemy, Celery, DSPy — chosen at the composition root
```

Each box below carries this codebase's name with the standard name beneath it, and the layer
folder it lives in on the left.

```mermaid
flowchart TD
    subgraph api ["api/"]
        T["<b>Transport</b><br/><i>controller, driving adapter</i>"]
    end
    subgraph app ["application/"]
        U["<b>Use case</b><br/><i>application service, interactor</i>"]
        C["<b>Command</b><br/><i>command handler</i>"]
        Q["<b>Query</b><br/><i>query handler</i>"]
        S["<b>Store</b><br/><i>unit of work</i>"]
        R["<b>Reader</b><br/><i>read-side port</i>"]
    end
    subgraph dom ["domain/"]
        D["<b>Domain layer</b><br/><i>domain model</i>"]
    end
    subgraph infra ["infrastructure/"]
        I["<b>Repository, adapter</b><br/><i>driven adapter</i>"]
    end

    T --> U
    U --> D
    U --> C
    U --> Q
    C --> S
    C -. "reference data" .-> R
    Q --> R
    S --> I
    R --> I

    classDef usecase fill:#ede9fe,stroke:#6d28d9,color:#4c1d95
    classDef port fill:#d1fae5,stroke:#047857,color:#064e3b
    classDef plain fill:#f3f4f6,stroke:#6b7280,color:#111827
    class U,C,Q usecase
    class S,R port
    class T,D,I plain
```

Three things the picture cannot say on its own:

**Store and Reader are ports, not a layer.** They sit below the use case because that is where
the dependency runs, but they are *declared* in `application/` beside their caller. Only their
implementations live in `infrastructure/`.

**A Command takes Readers too** — the dashed edge. The line is isolation: a read the write
decision depends on goes through a Store capability so it sees the same snapshot; reference
data comes from a Reader.

**The domain layer has no outgoing edge.** Every other box points inward at something. Nothing
leaves `domain/`: it knows its own values and records, and nothing above or beside it.

## If you know these by another name

Nothing here is invented. Each term is a standard pattern under a name chosen to read at the
keyboard, and this table is the way in for anyone arriving from the DDD, hexagonal, or
clean-architecture literature. The right column is what to search for; the left is what to
type.

| This codebase | Standard name |
| --- | --- |
| Business domain | bounded context |
| Subdomain | nested context, module |
| Transport | controller, driving adapter |
| Composition root | composition root, DI wiring |
| Use case | application service, interactor |
| Command | command handler |
| Query | query handler |
| Application record | DTO, request/response model |
| Persistence-neutral record | read model, domain DTO |
| Port | port, gateway |
| Store | unit of work |
| Reader | read-side repository, finder |
| Capability *(role group)* | repository on the unit of work |
| Capability *(package)* | vertical slice, feature module |
| Policy | specification, policy object |
| Repository | repository |
| Adapter | driven adapter |

## Names not used

These are the names people reach for out of habit. Each one has a term above that replaces it.

| Not used | Use instead | Why |
| --- | --- | --- |
| `Service`, `ApplicationService` | the business verb — `LaunchExecution` | names a bucket, not an operation |
| "domain service", "orchestration service" | that domain's use case | `Service` is not a shape this codebase has |
| `Manager`, `Handler`, `Helper` | the business verb, or a named policy | says nothing about what the code does |
| `Command` / `Query` suffix | the business verb | the concepts are real; the suffixes are noise |
| `UnitOfWork`, `uow` | `Store` | names the mechanism rather than the role |
| `Transaction` (as a role name) | `Store` | describes only the commit half, not the capabilities |
| `Port` suffix | the role name — `Excerpts`, `PlanApprovalReader` | the role name already carries it |
| `Persistence` suffix | `Store` or `Reader` | says where data goes, not what the caller needs |
| `RepositoryPort` | the role name | a port named after the adapter it hides |
| `services/`, `controllers/` | capability packages beside their caller | sorting buckets, not boundaries |
| domain-wide `ports.py` | `<capability>_ports.py` beside its callers | a whole domain is not one caller's role set |

Searching for a name in the left column should land you here.

## State of the code

The vocabulary above is the target. Where the code has not caught up, a story owns the gap.

Every number below is measured by
[`scripts/code_vocabulary_census.py`](../scripts/code_vocabulary_census.py) and keyed by the
first column. Refresh them with `uv run python -m scripts.code_vocabulary_census --write`. The
walk includes nested subdomains, because a subdomain has its own layers — counting only
top-level domains would leave every artefact type out of its own vocabulary.

The two groups are asserted differently, because they are not the same kind of number.
**Debt** trends to zero, so [`tests/test_code_vocabulary_census.py`](../tests/test_code_vocabulary_census.py)
holds each row to a ceiling it may not exceed and requires the ceiling be tightened in the
commit that earns it. **Population** grows with the product and has no target, so those rows
are regenerated and never asserted — a branch that adds a reader owes this table nothing.
Every row is one or the other; a row that is neither, or both, fails.

### The rule these tables follow

Three levels, one shape: **a measured number, a ceiling, and a named owner.** Copy it rather
than reinvent it.

| Level | Measured by | Owner it must name |
| --- | --- | --- |
| One import exemption | `test_import_contract_ceilings.py` | the story that deletes it, in a `pyproject.toml` comment |
| One debt row | this table | the story that deletes it, in the Gap column |
| One sprint | `census_rows_closed` in the backlog | the rows it drives to zero |

A number with no owner is reported forever, and reporting without ownership is how a metric
becomes decoration — so the owner is asserted, not merely encouraged. A sprint states which
rows it closes, which turns "are we done" into a query rather than a judgement. Both
directions are checked: every debt row names a story, and every story it names exists in the
backlog. Debt rows are ordered largest-first, and that order is generated — counts move, so a
hand-kept ranking goes wrong the moment one row shrinks past its neighbour.

**A row that reaches zero stays.** It is closed, not deleted: the story is done, the ceiling
is zero, and the row becomes the regression guard that stops the debt coming back. The
precedent is `ExperimentRepositoryPort`, gone from the tree for months and still asserted
absent by `test_application_protocol_architecture.py`. A zero row costs one line and one
assertion; deleting it trades that for a silent reintroduction. The table therefore grows a
tail of zeros over time, and that tail is the record of what this vocabulary has already won.
The generated ordering sinks them to the bottom on its own, so the live work stays at the
top without anyone maintaining the arrangement, and ties break by name so a long tail does
not churn the diff on unrelated commits.

Two consequences of keeping closed rows, both settled here rather than at the first failure:

- **A closed row still names its story, but that story need not still be plannable.** An open
  row names work someone can pick up, so the guard requires it to exist in the backlog. A row
  at zero names the story that closed it — history. Archiving that story must not fail CI on a
  table that is more correct than it was the day before, so the backlog check applies only
  while the count is above zero.
- **The ceiling goes to zero with the count.** That is what converts the row from a tally into
  the regression guard, and it is the same commit: the story that empties a row lowers its
  ceiling in the change that earns it.

Population — how much of each shape exists:

| Census key | Count | What it counts |
| --- | --- | --- |
| `store_protocols` | 12 | `*Store` protocols; `commit`/`rollback` restricted to these by test |
| `reader_protocols` | 46 | `*Reader` protocols |
| `bare_name_protocols` | 87 | application protocols carrying no role suffix |
| `port_modules` | 9 | modules ending `ports.py` |

Debt — what the vocabulary has not finished:

| Census key | Count | What it counts | Gap |
| --- | --- | --- | --- |
| `application_signatures_returning_orm` | 276 | public application callables naming an ORM type in their return annotation — a floor, not a total | `APP-003E` |
| `application_to_infrastructure_exemptions` | 114 | `application/` importing `infrastructure/` | `APP-003C` |
| `port_suffixed_references` | 67 | references to `Port`-suffixed names | `LANG-001` |
| `port_suffixed_files` | 25 | files holding those references | `LANG-001` |
| `duplicated_reader_signatures` | 15 | read signatures repeated across 3+ readers in one domain | `APP-003D` |
| `application_to_transport_exemptions` | 11 | `application/` importing `api/` | `APP-002H` |
| `port_suffixed_names` | 8 | classes still carrying the `Port` suffix | `LANG-001` |
| `artefact_types_under_a_sorting_dir` | 2 | artefact kinds filed under `artefacts/types/` rather than named directly | `ART-003` |
| `domain_wide_port_modules` | 2 | port modules named bare `ports.py` | `LANG-001` |
| `persistence_suffixed_protocols` | 1 | `UserOnboardingPersistence` | `LANG-001` |

Three rows need reading with care.

**`bare_name_protocols` is not a count of capabilities.** It is every application protocol
whose name carries no role suffix, and it mixes store-reached capabilities (`Assignments`,
`AuditItems`) with caller-owned roles reached some other way (`AssignmentViewData`,
`ConditionRetryContextFactory`). Because a Reader and a capability are the same protocol
shape, no mechanical rule separates those groups today, which is why this row is named for
what it measures rather than for what it is nearly about.

**The outward ORM crossing is the serious one, and it is open.** `api/` takes no runtime ORM
import, enforced file-by-file by
[`tests/test_api_does_not_import_models.py`](../tests/test_api_does_not_import_models.py) —
but that establishes only that transport does not *name* model classes. A use case may still
return an ORM row that a route consumes through attribute access without importing anything,
and 278 public application callables do exactly that. Treat the outward direction as
unenforced, not clean; the api-import test is a necessary check, not a sufficient one. The 114
inward exemptions are the contained direction, closed by `APP-003C`. Closing the outward
direction is `APP-003E`, which also adds the test that turns this row into a regression
guard.

**278 is a floor.** It counts the crossings a return annotation makes visible. Of 838 public
application callables every one is annotated, so nothing hides behind a bare `def`, but six
return a type containing `Any` and any of those may carry an ORM row the count cannot see.
Read the row as "at least 278", and never as a total that shrinking to zero would prove the
boundary closed.

**`duplicated_reader_signatures` measures only the literal copy** — same method name, same
return annotation, three or more readers, one domain. All 16 are in `experiments`, and every
duplicated return type is an ORM row, so this row and the 278 are the same debt seen twice.
Overlaps needing judgment are left to review rather than approximated by a guard.

`ExperimentRepositoryPort` is already gone; `test_application_protocol_architecture.py`
asserts its absence across `app/`, `tests/`, `scripts/` and `experiments/`.

What is mechanically enforced today is narrower than what is written here: `commit`/`rollback`
imply a `*Store` name, `uow`/`unitofwork`/`transaction` are banned from public names and
parameters, `Persistence` and `RepositoryPort` suffixes are banned in evaluation, `Helper` is
banned everywhere, protocols carry at most ten members and inherit no other protocol, and
every count in the table above is recomputed on each run. Nothing yet enforces the `Port`
suffix removal or the Reader-versus-capability distinction.
