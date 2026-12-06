# calm-study

The CALM study as a package: its design, the worksheets its raters read, and the two harnesses that replicate it from the published dataset.

- `calm_study.design`: the conditions (C0 to C4 for Part 1, P0 and P1 for Part 2), their profiles and policies, the hypotheses, the rubrics with the terms raters read, and the study's identity on rater materials
- `calm_study.analysis`: the agreement and effect statistics
- `calm_study.worksheets`: the H1 and H2 worksheets, the audit and delivery packs, as HTML and PDF
- `calm_study.h1_condition_eval`: Part 1, C0 to C3 over the frozen lesson set, and the judge
- `calm_study.h2_personalisation_eval`: Part 2, P0 and P1 for each transcribed learner
- `calm_study.human_rating`: the evaluation set each rater gets, and the results register built from what they returned
- `calm_study.dataset_export`: the four datasets, built for publication from the thesis folder

```bash
uv add ./packages/calm-study   # from a clone; the harness-comparison arms need the [frameworks] extra
```

The study's inputs are in the gated `ng-jss1-math-lesson-plans` and `ng-jss1-math-alignment-ratings` datasets on the Hugging Face Hub. The harnesses read them, and write each run, in `research/<harness>/` under the folder a run starts in; in this repository that is `apps/backend/research`, which `scripts/seeds/fetch_datasets.py --experiments` fills.

Two commands, one for each purpose:

```bash
cd apps/backend
uv run calm study reproduce h1     # the study's H1 run, again
uv run calm study reproduce h2     # the study's H2 run, again
```

`calm study reproduce` runs the study's reported run again: `c0c3-prism-objective` for H1, `h2-deepseek-clean` for H2. It takes the run's recorded settings and the pipeline version that generated it (`apps/backend/docs/pipeline-versions.md`). H1 refuses to start if any input the run fingerprinted differs under today's code. It accepts only options that choose where the reproduction is written and what part it reruns: `--label`, `--lessons`, and for H1 `--conditions` and `--repeats` (`calm study reproduce h1 --help`). The same prompts do not give the same notes: the provider is not deterministic at temperature 0. The study's own outputs are in the published run records.

```bash
uv run calm study run h1 --label pre          # today's code, from the runner's defaults
uv run calm study run h1 --harness langgraph  # H1 through another agent framework
```

`calm study run` runs the harnesses on today's code. It passes every option to the harness's runner; `calm study run h1 --help` lists them. No command here opens a database.

`--harness dspy` is the default and runs the arm the study reported (`compose-v2`). H1 also runs under `langgraph`, `google-adk`, `deepagents` and `deepseek-harness`, which need `calm-study[frameworks]`; H2 runs only under `dspy`. `--root <folder>` runs from a folder other than the current one.

Each run writes its own folder under `research/<harness>/runs/`; see `apps/backend/research/README.md`. The models each role runs are in `calm_dspy.models.records`.

`make quality` in this folder runs the package's lint, strict types, import contract and tests. The tests that read fetched data or the thesis folder skip without them; run them from `apps/backend`, where the data is.

`tests/test_replication.py` runs both harnesses' runners from `tests/replication/`: an invented lesson, its cleaned notes and two invented learners' marked classwork. H1 runs C0 to C3; H2 personalises the C3 notes H1 wrote (`--base-run`). The model is a recording of deepseek-v4-flash, so every prompt and parser runs with no provider; a changed prompt has no recorded answer and the test fails. The test's docstring says how to record again.

Design: [docs/core-library.md](../../docs/core-library.md).
