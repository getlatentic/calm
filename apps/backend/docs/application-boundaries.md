# Backend Application Boundaries

This is the canonical rule for transport-facing use cases under `apps/backend/`.
It answers one question: **what is the stable callable that HTTP, CLI, workers, and tests
invoke?**

[`domain-architecture-baseline.md`](domain-architecture-baseline.md) defines layer meanings.
[`persistence-boundaries.md`](persistence-boundaries.md) defines transaction ownership.
[`code-vocabulary.md`](code-vocabulary.md) defines the terms both use. This
document defines the interface between a transport and one application use case, plus the
granularity rules inside `application/`, `domain/`, and `infrastructure/`.

## The callable boundary

The reusable operation lives in `application/`, not in `api/` or a CLI module.

```text
HTTP request                     CLI arguments                    worker message
     |                                |                                |
     +-------- transport-specific parsing and authentication ----------+
                                      |
                              ApplicationInput
                                      |
                         Use case: Input -> Output
                                      |
                              ApplicationOutput
                                      |
     +---------- transport-specific rendering and error mapping -------+
     |                                |                                |
HTTP response                    stdout/exit code                 acknowledgement
```

The use case is the common interface. HTTP and CLI inputs are not the common
interface: FastAPI/Pydantic and argparse/Typer are transport mechanisms and may change
independently.

### Contract shape

Use one immutable input and one explicit output for each public operation:

```python
@dataclass(frozen=True)
class LaunchExecutionInput:
    experiment_id: str
    hypothesis: Hypothesis
    runtime_snapshot: JsonObject | None


@dataclass(frozen=True)
class LaunchExecutionOutput:
    execution_id: str
    status: ExecutionStatus


class LaunchExecution:
    def __init__(self, store: ExecutionLaunchStore, clock: Clock) -> None:
        self._store = store
        self._clock = clock

    async def __call__(self, request: LaunchExecutionInput) -> LaunchExecutionOutput:
        ...
```

The exact operation name is the business verb. Do not add `Service`, `Manager`, `Handler`,
or `Command` when `LaunchExecution`, `AuthorExperimentPlan`, or `ListExperiments` names the
work directly.

Use a function when the operation is pure or has no injected collaborators. Use a callable
class when adapters, a store, a clock, an identifier source, or another application role
must be injected. Do not introduce a class merely to hold one stateless function.

## Where each contract lives

| Contract | Owner | Examples |
| --- | --- | --- |
| HTTP request/response | `api/` | Pydantic body, query parameters, HTTP response schema |
| CLI arguments/rendering | CLI adapter | argparse/Typer options, terminal table, exit code |
| Worker message envelope | worker adapter | Celery task arguments, acknowledgement policy |
| Use-case input/output | `application/` | frozen dataclass — an application record |
| Business value/rule | `domain/` | `Hypothesis`, status transition, freeze policy |
| External mechanism | `infrastructure/` | SQLAlchemy store, Celery publisher, DSPy adapter |

An application output is not an ORM row and not an HTTP response model. It contains the
information every transport may use. A transport may enrich its own response through a
separate application query, but it must not reach into a repository to do so.

Two kinds of immutable record cross these seams, and they are not interchangeable because
they change for different reasons. An **application record** is a use-case input or output;
it is shaped by the operation's contract and changes when the operation's contract changes.
A **persistence-neutral record** is what a store or reader returns; it is shaped by what the
read can produce and changes when the read does. One frequently feeds the other, and where
a use case returns a loaded record unchanged the same class may serve both — but the reason
to change still differs, so a record that must follow the read does not also get to define
the use case's output. Both are frozen dataclasses naming no SQLAlchemy, FastAPI, Celery, or
DSPy type, and both are what `types.py` means by *internal typed record*: that phrase is the
location rule for the file, not a third kind of record.

### Read-side queries

A query is a use case too: one input, one output, collaborators bound at
composition. Its output is an application record that `api/` maps to a response model —
`application/` does not import Pydantic schemas from `api/`.

One exception, for aggregate reads whose whole job is shaping. When a query assembles
several sources into one payload, its application record can mirror the response almost
exactly, and a separate type would be transcription. The test is the mapping function: if
`to_http_response` contains any conditional, the two types have different reasons to change
and earn their separation; if it is field-for-field, one type is enough — and that one type
lives in `application/`, with `api/` re-exporting or validating it.

Application failures use application/domain errors or explicit failure outcomes. The API
maps them to HTTP status codes; a CLI maps them to messages and exit codes. `HTTPException`
and CLI exit behavior do not cross into `application/`.

## Dependency injection and composition

Concrete infrastructure is selected at a composition root:

- FastAPI: `api/deps.py`
- CLI: `main()` or a dedicated CLI wiring module
- worker: task/worker wiring
- tests: the test fixture

The composition root constructs the use case with its collaborators. The
transport receives the finished callable and passes only the per-call input.

```python
def launch_execution(
    db: AsyncSession = Depends(get_db),
) -> LaunchExecution:
    return LaunchExecution(SqlAlchemyExecutionLaunchStore(db), utc_clock)


@router.post("/{experiment_id}/executions")
async def create_execution(
    payload: ExecutionRequest,
    launch: LaunchExecution = Depends(launch_execution),
) -> ExecutionResponse:
    result = await launch(to_application_input(payload))
    return to_http_response(result)
```

The route does not receive four repository roles and assemble the workflow itself. The
use case does not construct SQLAlchemy, Celery, Redis, DSPy, or HTTP objects.
Dependencies are bound once; per-call data travels through the input value.

## Stores and readers

A **store** is the unit of work: one object owning one transaction, exposing the capability
groups that operate inside it.

```python
rating = await store.ratings.find(...)
await store.ratings.stage(rating)
await store.commit()
```

Three things are true of a store, and each rules something out:

- **It owns exactly one transaction.** `commit` and `rollback` live on it and nowhere else.
  A repository that can commit is not a repository.
- **It is scoped to a transaction, not to a domain.** `ExperimentStore` invites everything
  experiment-shaped and grows to sixty-five methods. A store named for what one workflow
  commits holds two or three capabilities and cannot grow past them without someone noticing
  the workflow changed.
- **It is an application-layer protocol.** One concrete implementation may satisfy several
  transaction-specific protocols, but no caller sees the concrete type and none can reach a
  raw repository through it.

A store is not a repository: a repository defines queries, a store owns the boundary those
queries run inside. The nesting keeps them separate — `store.ratings` is the repository,
`store` is the transaction. It is not a service: it coordinates nothing and decides nothing.
It is not a session wrapper for its own sake; `AsyncSession` is itself a unit of work, and
wrapping one earns its place by hiding SQLAlchemy from the workflow and guaranteeing the
repositories share a session.

`UnitOfWork` and `uow` name the pattern rather than the role. `Transaction` describes only
the commit half. `store.ratings.stage(...)` reads as English without knowing either.

A **reader** is the read-only counterpart, and it is scoped to **one operation**. Two
operations needing similar reads get two readers, not a shared one: a reader that serves
several callers accumulates their union of methods and becomes the read-side mega-port.
Name it for the operation it serves, not the entity it reads — `PlanApprovalReader`, not
`ExperimentReader`.

A command takes readers as well as its store, and isolation draws the line. A read whose
result the write decision depends on must see the same snapshot as the write, so it belongs to
a store capability. A read that only supplies reference data has no such requirement and comes
from a reader injected alongside the store. Adding every read to the store instead is the
pressure that turns a workflow-scoped store back into a domain-scoped one.

A store is self-limiting: it is scoped to one transaction, so it cannot grow a method
without someone noticing the workflow changed. A reader has no such ceiling, and
one-per-operation trades the mega-port for unbounded proliferation. The pressure valve is
the capability package, not a shared reader. When three or more readers in one domain
declare the same method against the same records, the duplication is evidence that their
operations share a collaborator set — which is already the trigger for a capability package,
whose `<capability>_ports.py` those siblings may then share. Merging the *readers* while the
operations stay apart is the mega-port arriving under a new name; merging the *operations* is
the fix.

Stores and readers return persistence-neutral records, not ORM rows. That is what lets a
pure rule live in `domain/` instead of being stranded in `application/` by its parameter
types, and what lets an application output stop being a database row.

A reader and a store capability are the same protocol shape; only reachability separates
them. A reader is injected into a query directly and carries the `Reader` suffix. A
capability is reached through a store, so its name is bare and the property that returns it
supplies the context — `store.ratings`. Nothing mechanical enforces that split today, so
when a role could be reached either way, name it for how the caller actually gets it.

## How application logic reaches domain and infrastructure

The direction is deterministic:

```text
transport adapter
  -> use case
       -> load persistence-neutral records through an injected reader/store
       -> construct domain values
       -> invoke pure domain rules and transitions
       -> stage resulting state through the store
       -> commit at the business transaction boundary
       -> return an application output
  -> transport response
```

Use `domain/` when the code expresses business meaning and can execute with plain values:

- invariants and allowed state transitions
- calculations and classifications
- policies whose answer does not depend on performing I/O
- business values and persistence-neutral records

Use `application/` when the code expresses a use-case sequence:

- which records must be loaded
- which domain rules run and in what order
- authorization at the use-case boundary
- transaction timing
- coordination of multiple domain or external capabilities
- mapping the result into an application output

Use `infrastructure/` when the code performs an external mechanism:

- SQLAlchemy statements and ORM mapping
- database transaction implementation
- broker, filesystem, network, DSPy, or third-party calls
- translation between external payloads and application/domain records

A pure helper currently sitting in `application/` is not automatically worth moving. Move
it to `domain/` when it names a stable business rule, is reusable independently of the use
case, or protects an invariant. Do not create a domain layer for CRUD with no domain rules.

## Package and file granularity

Organize the repository by business domain first, then by layer inside that domain:

```text
domains/experiments/
  api/
  application/
  domain/
  infrastructure/
```

Within a layer, organize by business capability rather than framework mechanism. A flat
folder is acceptable while its siblings remain a coherent set. Introduce a capability
package when either condition is true:

- three or more modules repeat the same business prefix; or
- two or more public operations share a collaborator set, transaction boundary, or policy
  vocabulary that other operations do not share.

Example after the execution-launch capability earns a package:

```text
experiments/application/execution_launch/
  launch.py        # LaunchExecution input, output, and callable
  retry.py         # RetryCondition input, output, and callable
  policy.py        # launch-specific preconditions
  launch_ports.py  # ports shared by launch and retry only
```

Do not create `services/`, `managers/`, or `handlers/`. A port belongs beside its caller,
declared in the module that uses it.

The one shared-port module is named for its capability — `launch_ports.py`,
`rating_ports.py` — and is earned only when multiple sibling operations in that capability
genuinely share the port. What is banned is the bare domain-wide `ports.py`: a module whose
scope is a whole domain sorts unrelated caller roles into one bucket, which is the mega-port
with a directory instead of a class. The suffix is the same in both cases; the prefix is what
says whether a boundary or a filing cabinet is being named.

### File rule

One file owns one public operation or one tightly coupled operation family. Keeping a
protocol, its input/output records, the operation, and small private helpers together is
cohesive. Split the file when its public operations have different actors, collaborators,
transaction boundaries, outputs, or reasons to change.

File size is a signal, not the rule. A 70-line pass-through can still be an empty layer; a
250-line policy table may still have one reason to change.

### Class rule

Create a class for one of these reasons:

- injected collaborators or configuration must be retained;
- an object protects state or a lifecycle;
- multiple implementations vary behind a named strategy.

Otherwise prefer a function or immutable record. A class must not become a namespace for
unrelated methods.

### Function rule

The public application function or `__call__` reads as orchestration. Private functions own
one policy decision, transformation, or translation. Extracting every line into a helper is
not decomposition; helpers must make the public sequence easier to read and be named for
the decision they hide.

### Internal ordering

Use this default order when it fits:

1. module documentation and imports
2. immutable input/output records
3. caller-owned role protocols
4. public operation
5. private policies, transformations, and mappers

Constants stay near the rule that gives them meaning. Move them to a shared module only
when multiple sibling operations own the same contract.

## Review checklist

1. Can HTTP, CLI, a worker, and a unit test call the same use case?
2. Does the public operation accept one application input and return one explicit output?
3. Are collaborators injected at a composition root rather than passed as per-call data?
4. Are FastAPI, CLI, SQLAlchemy, Celery, and DSPy types absent from the application
   input/output contract?
5. Does the use case own sequencing and transaction timing?
6. Are pure invariants expressed as domain rules rather than persistence branches?
7. Does each file have one actor, collaborator set, transaction boundary, and reason to
   change?
8. Does every class justify its state, lifecycle, or strategy role?
9. Do package names describe business capabilities rather than framework categories?

If a caller must know which repository methods to invoke, when to commit, or how to combine
several roles, the application boundary is incomplete.
