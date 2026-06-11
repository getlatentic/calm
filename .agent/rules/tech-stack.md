---
trigger: always_on
---

# Technical Stack

try lint seriously - not to be ignored, you must run lint
your code must be evident-based - use test, and browser tool and log to confirm if what you impelemented is working.

Avoid fallback that are hack rather than fixing the issue when a bug should be fixed, bugs should be fixed and optimize for deterministic code rather than quick hack fallback.

## Frontend rules (Vite + React)

Build from mini component up like an atom instead of having a bloated one file component

### 1) Rendering model

- **Vite + React SPA** — client-side rendering only; the production build is
  static files behind nginx with an `index.html` fallback for deep links.

### 2) Folder structure

- `src/routes/`

  - Contains the **react-router route table only** (thin files).
  - Each route entry must **only** map a path (+ params) onto a page module from:

    - `src/features/<feature-name>/pages/<page-name>.tsx`

Example:

- `src/routes/index.tsx` maps `/dashboard` onto `src/features/dashboard/pages/DashboardPage.tsx`

### 3) Feature boundaries

- All feature code must live under:

  - `src/features/<feature-name>/`

- Each feature may contain:

  - `components/`
  - `hooks/`
  - `pages/`
  - `api.ts` (feature API client layer)
  - `constants.ts`
  - `types.ts`

Rules:

- A feature can import from:

  - itself (`src/features/<feature-name>/**`)
  - `src/shared/**`

- Direct imports between features are not allowed.

  - If something must be reused, move it to `src/shared`.

- Components should be as small as possible. An atom is a component that does one thing. Build from atom up like an atom instead of having a bloated one file component.

### 4) Shared code

- `src/shared/` contains reusable code across features:

  - shared UI components
  - shared hooks/utilities
  - shared types/constants
  - shared API helpers (if truly cross-feature)

Rule:

- `shared` must not import from `features`.

### 5) Server state and API calls

- Use **React Query** for:

  - all backend API calls
  - caching, retries, invalidation
  - server state management

Rule:

- Do not store server state in React component state or global stores if React Query fits.

### 6) Forms and validation

- Use **react-hook-form** + **zod** for large forms.

Rules:

- No long prop-drilling chains for form state.
- Avoid “mega local state” for large forms.
- Use `FormProvider` / `useFormContext` for nested form components.
- Keep validation schemas colocated with the feature (typically in the feature folder).

### 7) Styling

- Use tailwind classes and don't add unecessary classes to global.css
- use % for sizes like width and height when possible avoid absolute sizes
- use rem instead of px if you have to do absolute size

---

## Backend rules (Python)

### 1) Environment and dependency management (uv mandatory)

All Python execution and dependency management must use `uv`.

Rules:

- Install dependencies with:

  - `uv add <package>`

- Sync environment with:

  - `uv sync`

- Run Python code with:

  - `uv run python <file>.py`
  - (do not use `.venv/bin/python ...`)

- Do not use:

  - `pip install ...`
  - `pip install -r requirements.txt` (unless explicitly required for legacy, and even then prefer uv workflows)

### 2) LLM framework

- Use **DSPy** for LLM calls.

Rule:

- LLM call logic must live in the domain structure (not scattered across unrelated modules).

### 3) Architecture: domain-based layout

Backend must be organized by domains.

Structure:

- `backend/app/domains/<domain-name>/`

  - `models/`
  - `schemas/`
  - `services/`
  - `controllers/`
  - `dspy/signatures/`
  - `dspy/modules/`

Rules:

- Domain modules should be cohesive and own their business logic.
- Cross-domain reuse goes into a dedicated shared/core area (if you introduce one), not direct domain-to-domain coupling unless explicitly justified.
