# Backend application boundaries

The callable that HTTP, jobs, CLI scripts and tests invoke, who owns a transaction, the size
rules for packages, files, classes and functions, and the names this codebase uses for each
shape. The research and product terms are in [`docs/glossary.md`](../../../docs/glossary.md).

## The callable boundary

The reusable operation lives in `application/`. Each transport parses its own envelope, calls
the operation, and renders the result.

```text
HTTP request                     CLI arguments                    job row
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
HTTP response                    stdout/exit code                 recorded job outcome
```

- Give each public operation one immutable input and one explicit output.
- Name the operation for the business verb: `LaunchExecution`, `DraftLessonNote`,
  `PersonaliseReviewPack`. Add no `Service`, `Manager`, `Handler` or `Command` suffix.
- Write a function when the operation has no injected collaborators.
- Write a callable class when the operation needs an injected store, reader, adapter or other role.

```python
@dataclass(frozen=True)
class LaunchExecutionInput:
    experiment_id: str
    hypothesis: Hypothesis
    runtime_snapshot: JsonObject | None
    requested_by: str | None = None


@dataclass(frozen=True)
class LaunchExecutionOutput:
    execution_id: str
    status: ExecutionStatus
    ...


class LaunchExecution:
    def __init__(self, store: ExecutionLaunchStore) -> None:
        self._store = store

    async def __call__(self, request: LaunchExecutionInput) -> LaunchExecutionOutput: ...
```

Source: `src/app/domains/experiments/application/execution_launch.py`.

## Where each contract lives

| Contract | Owner | Examples |
| --- | --- | --- |
| HTTP request and response | `api/` | Pydantic body, query parameters, response model |
| CLI arguments and output | the script's `main()` | argparse options, terminal table, exit code |
| Job envelope | `src/app/infra/jobs/kinds.py` | job kind, handler path, number of runs |
| Use-case input and output | `application/` | frozen dataclass (an application record) |
| Business value or rule | `domain/` | `Hypothesis`, a status transition, a freeze policy |
| External mechanism | `infrastructure/` | SQLAlchemy store, DSPy module, file cache |

Two kinds of immutable record cross these seams:

| Record | Shape comes from | Returned by |
| --- | --- | --- |
| Application record | the operation's contract | a use case |
| Persistence-neutral record | what the read can produce | a store or a reader |

- Both are frozen dataclasses that name no SQLAlchemy, FastAPI or DSPy type.
- `types.py` holds both. "Internal typed record" names that file rule, not a third kind.
- One class may serve both roles when a use case returns a loaded record unchanged.
- An application output carries only plain values that every transport can use.
- A transport that needs more data calls a second application query. It never reads a repository.

### Read-side queries

- A query is a use case: one input, one output, collaborators bound at composition.
- Its output is an application record. `api/` maps that record to a response model.

- `application/` never imports `api/`.
- One exception: when `to_http_response` would copy field for field, use one type.
  That type lives in `application/`, and `api/` returns it or validates it.

### Errors

- A use case raises its domain's application error, for example `ExperimentApplicationError`
  in `experiments/application/errors.py`.
- `api/` maps the error to an HTTP status. A CLI maps it to a message and an exit code.
- `HTTPException` and exit codes stay in the transport.

## Dependency injection and composition

A composition root builds the use case with its collaborators. The transport receives the
finished callable and passes only the per-call input.

| Transport | Composition root |
| --- | --- |
| HTTP | `api/deps.py`, or the package's `deps.py` |
| Job | the handler that `src/app/infra/jobs/kinds.py` names, which builds through `infrastructure/wiring.py` or `experiments/infrastructure/execution_context.py` |
| CLI | the script's `main()` |
| Test | the test fixture |

```python
# api/deps.py
def launch_execution(
    store: ExecutionLaunchStore = Depends(execution_launch_store),
) -> LaunchExecution:
    return LaunchExecution(store)


# api/routes.py
@router.post("/{experiment_id}/executions")
async def create_experiment_execution(
    experiment_id: str,
    payload: ExperimentExecutionCreateRequest,
    launch: LaunchExecution = Depends(launch_execution),
    ...
) -> ExperimentExecutionResponse:
    execution = await launch(LaunchExecutionInput(experiment_id=experiment_id, ...))
```

- The use case constructs no SQLAlchemy, DSPy or HTTP object.
- Bind collaborators once. Per-call data travels in the input value.
- FastAPI dependency functions and job wiring are composition roots. Routes and job handlers
  receive finished readers and stores.

## Stores and readers

A use case receives persistence capabilities: readers and stores. It never receives an
`AsyncSession`.

```text
composition root (api/deps.py, a job's wiring)
  -> open a SQLAlchemy-backed store on one session
  -> pass a reader or the store to the use case
  -> the use case decides when the business transaction commits
  -> the store commits; on error, the store's context rolls back
```

A **store** is the unit of work: one object that owns one transaction and exposes the
capabilities that act inside it.

```python
rating = await store.ratings.find(...)
await store.ratings.stage(rating)
await store.commit()
```

- Only a store has `commit` and `rollback`. A protocol with either one must end in `Store`
  and have both (`test_transaction_capability_is_exposed_only_by_stores`).
- The use case decides when to commit. The store decides how.
- A store context rolls back on error and never commits on its own. If nobody calls `commit`,
  nothing persists.
- Opening a store opens the transaction. H1 opens two stores, so that minutes of model calls
  hold no transaction open.

- Scope a store to the transaction one workflow commits: `ExecutionLaunchStore`. A store scoped
  to a whole domain collects every method of that domain.
- A store is an application-layer protocol. One concrete adapter may satisfy more than one
  store protocol. No caller sees the concrete type.

- Call it `store`. Public application names never contain `uow`, `unitofwork` or
  `transaction` (`test_public_application_vocabulary_uses_store_not_transaction_jargon`).

A **reader** is the read-only counterpart. It serves **one operation**.

- Name a reader for the operation it serves: `PlanApprovalReader`, not `ExperimentReader`.
- Two operations with similar reads get two readers.

- A read that the write decision depends on must see the write's snapshot. Put it on a store
  capability.
- A read that only supplies reference data comes from a reader injected beside the store.
- A use case that commits is a command and gets a store. A use case that only reads is a query
  and gets readers.

- A reader carries the `Reader` suffix. A capability reached through a store has a bare name,
  and the property supplies the context: `store.jobs`, `store.ratings`.
- An application protocol has at most ten public members
  (`test_application_protocols_have_a_ten_member_ceiling`).

When three or more readers in one domain declare the same method, their operations share a
collaborator set. Merge the operations into a capability package with one
`<capability>_ports.py`. Do not merge the readers.

Stores and readers return persistence-neutral records, not ORM rows. A pure rule can then live
in `domain/`.

`uv run python -m scripts.code_vocabulary_census` prints the counts of each shape and of the
debt that `tests/test_code_vocabulary_census.py` holds to a ceiling, such as
`duplicated_reader_signatures` and `application_signatures_returning_orm`.

### Repositories, ports and adapters

- A repository is a concrete `infrastructure/` class that runs reads and stages writes. It never
  commits a transaction that a wider use case owns. In `store.ratings`, `ratings` is the
  repository and `store` is the transaction.
- A port describes one caller role. It never mirrors a table, an ORM repository or a domain
  directory. Name it for the role, with no `Port` suffix.
- Group the methods that change for the same use case. Write no protocol or class per method.
- An adapter is a concrete port implementation, named for its mechanism:
  `SqlAlchemyExecutionLaunchStore`. One adapter may satisfy many role protocols. Split it only
  when its persistence duties, read model or resource lifecycle differ.
- `AsyncSession`, SQLAlchemy statements, `commit`, `flush` and `rollback` stay in composition
  roots and `infrastructure/` adapters.
- Writes in two domains that must be atomic go through capabilities bound to one store and one
  session. A use case never passes the session across a domain boundary.

### Background jobs

A job is a row in the MySQL `jobs` table (`src/app/infra/jobs/models.py`).

- Queue a job in the same transaction as the change that asks for it: `store.jobs.add(...)`,
  or `JobQueue.add` on the request session. The job and the change commit together, or neither
  commits.
- Use `JobQueue.submit` only when the job is the whole transaction.
- Use `JobQueue.ensure` to follow an unfinished job of the same kind and subject.

## How a use case reaches domain and infrastructure

```text
transport adapter
  -> use case
       -> load persistence-neutral records through an injected reader or store
       -> construct domain values
       -> invoke pure domain rules and transitions
       -> stage the resulting state through the store
       -> commit at the business transaction boundary
       -> return an application output
  -> transport response
```

| Layer | Put here |
| --- | --- |
| `domain/` | invariants, allowed transitions, calculations, classifications, policies with no I/O, business values, persistence-neutral records |
| `application/` | which records to load, which rules run and in what order, authorization, transaction timing, coordination of domains and external capabilities, mapping to the output |
| `infrastructure/` | SQLAlchemy statements and ORM mapping, the transaction implementation, the job queue, files, network, DSPy and third-party calls, translation of external payloads |
| `validation/` | validation operations and typed results, when more than one flow uses them |

- Each layer means the same thing in every domain. A domain creates only the layers it needs.
- A subdomain has its own layers at any depth. `scripts/layer_paths.py` names the layers for
  every structural test.

Move a pure helper from `application/` to `domain/` when it names a stable business rule,
serves callers outside one use case, or protects an invariant. CRUD with no rules gets no
`domain/` layer.

## Package and file granularity

Organize by business domain first, then by layer inside the domain:

```text
domains/experiments/
  api/
  application/
  domain/
  infrastructure/
```

Inside a layer, organize by business capability. A flat directory is correct while its
siblings form one coherent set. Make a capability package when either condition is true:

- three or more modules repeat the same business prefix
- two or more public operations share collaborators, a transaction or a policy vocabulary
  that no other operation uses

A capability package has this shape:

```text
experiments/application/execution_launch/
  launch.py        # LaunchExecution input, output, and callable
  retry.py         # RetryCondition input, output, and callable
  policy.py        # launch-specific preconditions
  launch_ports.py  # ports shared by launch and retry only
```

- Do not create `services/`, `managers/` or `handlers/` directories.
- Declare a port in the module that uses it.

- Name a shared port module for its capability: `launch_ports.py`, `rating_ports.py`.
  `test_every_other_port_module_names_its_capability` enforces the suffix.
- A bare, domain-wide `ports.py` sorts unrelated roles into one bucket.
  `test_only_the_grandfathered_domain_wide_port_buckets_exist` allows only the two that exist
  in `artefacts/core/application/` and `artefacts/types/lesson_plan/application/`.

- No `application/` module or class name contains `helper`
  (`test_application_modules_and_classes_are_not_named_helper`).

### File and package names

| Name | Holds only |
| --- | --- |
| `models/`, `infrastructure/models.py` | SQLAlchemy ORM classes |
| `schemas/`, `schemas.py` | Pydantic contracts |
| `types.py` | internal typed records: dataclasses, `TypedDict`, `Protocol`, aliases |
| `deps.py`, `api/deps.py` | dependency wiring: a composition root |
| `infrastructure/wiring.py` | the composition root for jobs and other callers |
| `jobs.py` | job handlers that `src/app/infra/jobs/kinds.py` names |
| `application/errors.py` | the domain's application errors |

- Put no SQLAlchemy model in `schemas`. Put no Pydantic contract in `types.py`.
- Define each schema class once. Import it everywhere else.
- Name an artefact kind directly: `artefacts/<kind>/`, beside `artefacts/core/`.

### Files

- One file owns one public operation, or one tightly coupled family of operations.
- A protocol, its input and output records, the operation and its private helpers belong
  together.
- Split the file when its operations differ in actor, collaborators, transaction boundary,
  output or reason to change.
- File size is a signal, not the rule. A 70-line pass-through can be an empty layer.
  A 250-line policy table can have one reason to change.

### Classes

Create a class only for one of these reasons:

- it keeps injected collaborators or configuration
- it protects state or a lifecycle
- it is one implementation of a named strategy

Otherwise write a function or an immutable record. A class never groups unrelated methods.

### Functions

- The public function or `__call__` reads as orchestration.
- Each private function owns one decision, transformation or translation, and carries its name.

### Order inside a module

1. module docstring and imports
2. immutable input and output records
3. caller-owned role protocols
4. the public operation
5. private policies, transformations and mappers

Keep a constant beside the rule that gives it meaning. Move it to a shared module only when
sibling operations own the same contract. Before you extract a string into a constant, prefer a
typed model to raw dict access, then `Literal`, `StrEnum` or a schema field for a fixed set of
values. A `Final[str]` key constant is for a repeated key in a raw payload that cannot be typed.

## Standard names

Each name is a standard pattern. Search for the right column in the DDD, hexagonal or
clean-architecture literature.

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

| Not used | Use instead | Why |
| --- | --- | --- |
| `Service`, `ApplicationService` | the business verb: `LaunchExecution` | names a bucket, not an operation |
| "domain service", "orchestration service" | that domain's use case | `Service` is not a shape this codebase has |
| `Manager`, `Handler`, `Helper` | the business verb, or a named policy | says nothing about what the code does |
| `Command` / `Query` suffix | the business verb | the concepts are real; the suffixes are noise |
| `UnitOfWork`, `uow` | `Store` | names the mechanism rather than the role |
| `Transaction` (as a role name) | `Store` | describes only the commit half, not the capabilities |
| `Port` suffix | the role name: `SectionGenerator`, `PlanApprovalReader` | the role name already carries it |
| `Persistence` suffix | `Store` or `Reader` | says where data goes, not what the caller needs |
| `RepositoryPort` | the role name | a port named after the adapter it hides |
| `services/`, `controllers/` | capability packages beside their caller | sorting buckets, not boundaries |
| domain-wide `ports.py` | `<capability>_ports.py` beside its callers | a whole domain is not one caller's role set |
