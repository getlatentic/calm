# CALM: Curriculum-Aligned Learning Material

A research platform that makes revision material from a teacher's lesson plan.
Blinded expert raters then evaluate the material.

1. A teacher approves a lesson plan, a lesson note, and a class test.
2. The system writes a class revision note from them.
3. Each student takes the class test and gets a personal revision note.
4. A researcher runs the same generation as the H1 and H2 experiments.
5. Raters score the output blind.

Live: frontend <https://calm.getlatentic.com> · API <https://calm-api.getlatentic.com/api>

## Install

You need Node 20.19 or later (or Node 22.12 or later), [uv](https://docs.astral.sh/uv/), and MySQL 9.

```bash
mysql -uroot <<'SQL'
CREATE DATABASE lpcg CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
CREATE USER 'lpcg'@'localhost' IDENTIFIED BY 'lpcg';
GRANT ALL PRIVILEGES ON lpcg.* TO 'lpcg'@'localhost';
SQL
cp apps/backend/.env.example apps/backend/.env   # set BEDROCK_MANTLE_API_KEY and DEEPSEEK_API_KEY. The engine writes on DeepSeek.
npm install
export HF_TOKEN=...   # a Hugging Face read token with access to the gated tosinamuda/ng-jss1-math-* datasets
cd apps/backend && PYTHONPATH=. uv run python scripts/seeds/seed_all.py   # the schema, the corpus, then the seed data
```

The setup downloads the seed corpus into `apps/backend/dataset/processed/` at the versions `apps/backend/dataset/datasets.lock.json` pins, and checks every file. The folders it fills are ignored by git. The study's experiment data, such as the lesson plans, the eval sets and the raters' documents, is optional: `scripts/seeds/seed_all.py --experiments` also fetches it and imports the MSc study into the app. Without it the app runs and says the study is not loaded. [`apps/backend/dataset/README.md`](apps/backend/dataset/README.md) lists what the fetch downloads, where it goes, and what is never fetched.
The last line of the setup is `✓ Database setup complete (migrate + seed).`

## Run

```bash
npm run dev    # the frontend on :3000, the API on :8000
```

The API also runs the background jobs, so this is the whole system.

## Files

```
apps/frontend/     the web app (README inside)
apps/backend/      the API and its fetched datasets (README inside)
packages/          the framework the app is built on, one README each:
  calm-core/       concepts, plugins, the engine, the calm command
  calm-dspy/       the DSPy programs, the engine's writer, calm plan, materials, notes and write
  calm-materials/  the shipped plugins and the server for their checks
  calm-study/      the study's design, worksheets and harnesses
  calm-react/      @calm/react, the renderers of each material
integrations/      the Claude Code and Codex plugins for the MCP server
deploy/ansible/    the server setup and deploy (README inside)
docs/              how the system works
```

## Deploy

`main` deploys to staging. Production deploys a release tag.

- The API: [`deploy/ansible/README.md`](deploy/ansible/README.md).
- The frontend: Cloudflare Pages builds `apps/frontend` with `npm run build`.
  See [Frontend](deploy/ansible/README.md#frontend) for the branches and `VITE_API_BASE_URL`.
