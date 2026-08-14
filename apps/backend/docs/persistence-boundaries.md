# Backend Persistence Boundaries

This is the canonical rule for persistence-facing code under `apps/backend/`.

## Rule

Application use cases receive persistence **capabilities**, never a raw database mechanism.
An `AsyncSession` is created at a composition root, bound to SQLAlchemy adapters there, and
kept inside those adapters for the lifetime of one unit of work.

```text
API dependency or worker composition root
  -> open a SQLAlchemy-backed store
  -> pass a narrow reader port or the store to the use case
  -> use case names the business transaction boundary
  -> store commits explicitly; context rolls back on error
```

## Read and write contracts

### Read-only use cases receive narrow ports

A read-only operation receives the smallest role interface that describes the queries it
needs. It must not receive commit or rollback capability.

```python
class H1InputsReader(Protocol):
    async def experiment_for_execution(self, execution_id: str) -> ExperimentRecord | None: ...

    async def plan_version(self, plan_version_id: str) -> PlanVersionRecord | None: ...


async def load_h1_experiment(
    inputs: H1InputsReader,
    execution_id: str,
) -> H1ExperimentInput:
    ...
```

### Transactional use cases receive a store

An operation that must make several writes atomic receives a unit-of-work/store exposing
only the participating capabilities plus explicit `commit` and `rollback` operations.

```python
class ExecutionLaunchStore(Protocol):
    @property
    def executions(self) -> ExecutionLifecycle: ...

    @property
    def outbox(self) -> ExecutionOutbox: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
```

The application use case decides **when** its business transaction commits. The store owns
**how** that commit happens. Store context managers roll back on error and never auto-commit;
an omitted commit must not silently persist data.

## Repository and port size

Ports are role-specific, not mirrors of a database, ORM repository, table, or domain folder.

- Group methods that change for the same use case or business responsibility.
- Do not accumulate unrelated workspace, plan, execution, learner, packet, and artefact
  operations in one application port.
- Do not create one protocol or implementation class per method.
- One SQLAlchemy adapter may structurally satisfy several narrow protocols.
- Split the concrete adapter only when its persistence responsibilities, query model, or
  resource lifecycle genuinely differ.

File size is evidence to investigate, not the decision rule. The test is whether a caller
can name the single role it depends on without gaining unrelated capabilities.

## Boundary constraints

- `AsyncSession`, SQLAlchemy statements, `commit`, `flush`, and `rollback` implementation
  details stay in composition roots and infrastructure adapters.
- Application and domain signatures use internal records, identifiers, and domain values;
  new ORM-row crossings are forbidden.
- Repositories execute queries and stage changes. They do not independently commit a
  transaction owned by a wider use case.
- Cross-domain writes that must be atomic are exposed through capabilities bound to the same
  store/session; do not pass the session across a domain boundary.
- Queue publication coupled to a database state transition uses a transactional outbox;
  `commit()` followed by direct broker publication is not an atomic handoff.
- FastAPI dependency functions and worker wiring are composition roots. Routes and task use
  cases receive finished ports/stores rather than forwarding `AsyncSession` through the call
  chain.

## Review check

Before accepting persistence-related backend code, answer all of these:

1. Can the use case be tested with fake ports or a fake store and no SQLAlchemy session?
2. Does a read-only function lack commit capability?
3. Is one business transaction represented by one store, with an explicit commit?
4. Do ORM rows stop at the infrastructure boundary?
5. Does each port describe one caller role instead of reproducing a large repository API?
6. Can one existing adapter satisfy multiple role protocols without wrapper classes?
7. If database state triggers asynchronous work, can a crash between commit and publish be
   recovered from the outbox?

If any answer is no, the persistence boundary is incomplete even when a `Protocol` exists.
