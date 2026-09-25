# Backend

The Plan-to-Tutor API: FastAPI over MySQL, with generation run as background jobs.

```bash
uv run uvicorn app.main:app --reload   # the API, and the job runner inside it
uv run pytest                          # the tests (one run at a time: they share one test database)
```

## Where to look

**`app/` is the application.** Everything the API runs is in it.

| Path | What it is |
|---|---|
| `app/main.py` | The entry point: prepares the environment and builds the app. |
| `app/server.py` | The HTTP app: CORS, static files, error mapping, the router. |
| `app/router.py` | Every route, gathered from the domains in one list. |
| `app/lifespan.py` | Startup and shutdown: the schema check and the job runner. |
| `app/dspy_setup.py` | The model client and the callbacks on every model call. |
| `app/config.py` | Every tunable and path, in code. Only secrets come from the environment. |
| `app/domains/<domain>/` | One folder per domain: `api/` (routes), `application/` (use cases), `domain/` (rules), `infrastructure/` (database, model calls). |
| `app/infra/` | Shared plumbing: the job queue, progress events, model clients. |
| `app/db/` | Engine, sessions and the ORM model registry. |
| `app/shared/` | Small types and helpers the domains share. |

**Everything else supports the application:**

| Path | What it is |
|---|---|
| `tests/` | The test suite. |
| `alembic/` | Schema migrations (`uv run alembic upgrade head`). |
| `data_migrations/` | Data changes, each run separately from the schema migrations. |
| `scripts/` | One-off command-line tools: seeding, imports, builds. |
| `experiments/` | The research harnesses behind the thesis; their runs are versioned by DVC (`experiments/README.md`). |
| `docs/` | Design notes: boundaries, vocabulary, the generation call stack. |
| `static/` | Local copies of textbook figures, served at `/static`. |
