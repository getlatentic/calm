# CALM: Curriculum-Aligned Learning Material

CALM is a framework for making curriculum-aligned learning material from a lesson plan a teacher
approves. It ships lesson notes, slides, class tests and revision notes, including a revision note
for each learner from their class-test answers, and any other material can be added as a plugin:
a folder that describes the material and how to write it, which CALM's agent then writes for every
lesson. Every material is written against the lesson's objectives and checked before a teacher
sees it.

It comes in three parts:

- **The framework and the `calm` command.** Python packages that generate a lesson plan and its
  materials from files, and make new material types as plugins. No database or server.
- **The CALM app.** A web app for teachers, learners, researchers and raters, built on the framework.
  Try it at <https://calm.getlatentic.com>.
- **The study.** The MSc study that evaluated the framework, reproducible with `calm study`.

## The `calm` command

You need [uv](https://docs.astral.sh/uv/). From a clone of this repository:

```bash
uv tool install ./packages/calm-core --with ./packages/calm-dspy --with ./packages/calm-materials --with ./packages/calm-study
calm --help
```

Make a new material type, and check it:

```bash
calm plugin new exit-tickets
calm plugin validate exit-tickets
```

[`docs/add-a-material.md`](docs/add-a-material.md) walks through a new material from the empty folder
to the app.

Generate a lesson from files. `packages/calm-dspy/tests/lesson/` holds one lesson's input files:

```bash
export DEEPSEEK_API_KEY=...
cd packages/calm-dspy/tests/lesson   # or a copy of it, so the outputs stay out of the repo
calm plan --lesson lesson.json --curriculum curriculum.json --textbook textbook.jsonl --model deepseek-v4-flash --out plan.json
calm materials plan.json --textbook textbook.jsonl --model deepseek-v4-flash --out materials/
calm notes plan.json materials/ --class-test class-test.json --answers answers.csv --textbook textbook.jsonl --model deepseek-v4-flash --out notes/
calm write slide-deck plan.json --note materials/lesson-note.json --model deepseek-v4-flash --out slides.json
```

`--model` takes a LiteLLM id, or a model the framework knows, such as `deepseek-v4-flash` or
`gpt-oss-120b`. [`packages/calm-dspy/README.md`](packages/calm-dspy/README.md) explains each command
and its files; [`docs/artefact-plugins.md`](docs/artefact-plugins.md) explains plugins.

The same plugins work in Claude Code, Codex and other agents, through the app's MCP server:
[`docs/agent-harnesses.md`](docs/agent-harnesses.md).

## The app

You need Node 20.19 or later (or 22.12 or later), uv, and MySQL 9.

```bash
mysql -uroot <<'SQL'
CREATE DATABASE calm CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
CREATE USER 'calm'@'localhost' IDENTIFIED BY 'calm';
GRANT ALL PRIVILEGES ON calm.* TO 'calm'@'localhost';
GRANT ALL PRIVILEGES ON `calm\_test%`.* TO 'calm'@'localhost';   -- the backend tests' databases
SQL
cp apps/backend/.env.example apps/backend/.env   # set DEEPSEEK_API_KEY (the engine) and BEDROCK_MANTLE_API_KEY
npm install
```

The app needs the curriculum and the textbook in its database. Both come from gated datasets on the
Hugging Face Hub, so request access to the
[CALM datasets](https://huggingface.co/collections/tosinamuda/calm-datasets-6aa829e086a8430172381585)
first, then seed:

```bash
export HF_TOKEN=...   # a read token for an account with access
(cd apps/backend && PYTHONPATH=. uv run python scripts/seeds/seed_all.py)
```

The seed creates the schema, downloads the datasets at the versions
[`datasets.lock.json`](apps/backend/dataset/datasets.lock.json) pins, checks every file, and loads them.
It ends with `✓ Database setup complete (migrate + seed).` Add `--experiments` to also load the MSc
study into the app; without it the app runs and says the study is not loaded.
[`apps/backend/dataset/README.md`](apps/backend/dataset/README.md) lists what is downloaded and where.

```bash
npm run dev    # the frontend on :3000, the API on :8000
```

The API also runs the background jobs, so this is the whole system.

## The study

`calm study reproduce` reruns the runs the study reports, from their records in the datasets. H1
refuses to start if today's code would send different prompts.

```bash
(cd apps/backend && PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py --experiments)
calm study reproduce h1 --root apps/backend --lessons t3-w05 --repeats 1
calm study run h1 --root apps/backend --harness langgraph   # a new run on today's code
```

[`apps/backend/research/README.md`](apps/backend/research/README.md) describes the runs and where
they are written.

## Files

```
packages/          the framework, one README each:
  calm-core/       concepts, plugins, the engine, the calm command
  calm-dspy/       the DSPy programs, and calm plan, materials, notes, write and draft
  calm-materials/  the shipped plugins and the server for their checks
  calm-study/      the study's design, harnesses, analysis and dataset export, and calm study
  calm-react/      @calm/react, the renderers of each material
  calm-attention/  @calm/attention, the attention helper of self-study
apps/frontend/     the web app (README inside)
apps/backend/      the API, its datasets lock and the study's data folder (README inside)
integrations/      the Claude Code and Codex plugins for the MCP server
deploy/ansible/    the server setup and deploy (README inside)
docs/              how the system works
```

## Deploy

`main` deploys to staging. Production deploys a release tag.

- The API: [`deploy/ansible/README.md`](deploy/ansible/README.md).
- The frontend: Cloudflare Pages builds `apps/frontend` with `npm run build`.
  See [Frontend](deploy/ansible/README.md#frontend) for the branches and `VITE_API_BASE_URL`.
