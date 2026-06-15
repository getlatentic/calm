# LPCG — Lesson-Plan-Grounded, Personalized Content Generation

A research platform (MSc thesis) that generates curriculum-grounded,
learner-personalised study content from a teacher's lesson plan, and evaluates
it with blinded expert raters.

**Experiment flow:** researcher creates a study → teacher authors + approves the
lesson plan → the system generates content under H1 grounding conditions (C0–C3)
→ students take an exit diagnostic → learner state/band → the system generates
**class-level (base)** and **learner-level (personalised)** packs (H2: P0 vs P1),
grounded in real textbook excerpts → blinded expert rating → results
(statistics, charts, dataset export, Story/Compare reports).

**Live:** frontend <https://lpcg.pages.dev> · API <https://lpcg-api.tosinamuda.com/api>

## Stack

- **Frontend** — Vite + React (react-router) SPA, TypeScript, Tailwind. Static
  build, deployed to Cloudflare Pages.
- **Backend** — FastAPI + DSPy (LLM pipeline) + Celery, MySQL, Redis,
  Casbin RBAC. `uv` for Python deps. (The data layer is dialect-agnostic —
  Postgres also works by setting `DB_DIALECT=postgresql` / a `postgresql://`
  `DATABASE_URL`.)

## Repo layout

```
apps/frontend/      Vite/React SPA            (deploys to Cloudflare Pages)
apps/backend/       FastAPI + Celery + DSPy   (deploys to an Ubuntu server)
dataset/processed/  Seed corpus (curriculum, textbook, AO-linkage) — committed,
                    required by the seed chain. dataset/raw/ (source PDFs) is not.
deploy/ansible/     One-command server provisioning + deploy (see its README)
```

## Local development

Prerequisites: Node 20+, `uv`, and MySQL 8 + Redis. Bring those up natively
(`brew install mysql redis && brew services start mysql redis`), then create
the app database + user (case-sensitive collation, matching the app):

```bash
mysql -uroot <<'SQL'
CREATE DATABASE lpcg CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
CREATE USER 'lpcg'@'localhost' IDENTIFIED BY 'lpcg';
GRANT ALL PRIVILEGES ON lpcg.* TO 'lpcg'@'localhost';
SQL
```

Set `DATABASE_URL=mysql+pymysql://lpcg:lpcg@localhost:3306/lpcg` in
`apps/backend/.env`, then:

```bash
npm install
npm run dev           # frontend (:3000) + backend (:8000) + worker
```

First run on a fresh DB needs the schema + seed data — one command does the
whole setup (migrate + the full seed chain):

```bash
cd apps/backend
PYTHONPATH=. uv run python scripts/seed_all.py
```

On MySQL the dedicated database (`lpcg`) is the namespace — there is no
schema-within-a-database. (On Postgres the app instead lives in a private
schema set by `DB_SCHEMA`, default `lpcg`, never `public`; Alembic creates it
and every connection's `search_path` points there.)

## Deployment

- **Backend** — `deploy/ansible/` provisions an Ubuntu server end to end
  (MySQL, Redis, the API + Celery under systemd, nginx, TLS via certbot) and
  works on a **dedicated or a shared host**. Full instructions:
  [`deploy/ansible/README.md`](deploy/ansible/README.md).
- **Frontend** — Cloudflare Pages from this repo: build `npm run build`, output
  `dist`, root directory `apps/frontend`, env `VITE_API_BASE_URL=<api>/api` and
  `NODE_VERSION=22`. SPA deep links work via `apps/frontend/public/_redirects`.

The deploy is self-contained: a fresh clone has everything the seed chain needs.
You provide only your own secrets (DB password, OpenRouter key) and target host.
