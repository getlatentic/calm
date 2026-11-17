# Experiments

The research harnesses of the Plan-to-Tutor study. Run each one from `apps/backend`, with the command in its module docstring.

| Package | Harness |
| --- | --- |
| `content_repair` | A `dspy.ReAct` agent that repairs lesson-step content, scored by a separate deterministic gate |
| `dataset_export` | Builds the four LPCG datasets for publication |
| `h1_condition_eval` | Runs C0 to C3 over the frozen lesson set: the study's Part 1 |
| `h2_personalisation_eval` | Runs P0 and P1 for each transcribed learner: the study's Part 2 |
| `human_rating` | Builds the evaluation set that each human rater gets |
| `lesson_note_engine` | Compares the lesson note's own generator with the content engine over a frozen lesson set, blinded for review |
| `p1_cot_v2_rules` | A `ChainOfThought` arm with the ReAct-v2 rules and no tool |
| `p1_evidence_prompt` | Compares the distilled learner-state card with an evidence-rich P1 input |
| `p1_prompt_eval` | Evaluates P1 prompt versions over a frozen set, one versioned run each |
| `p1_react_personaliser` | A `dspy.ReAct` personaliser that must read a source before it cites it |
| `sequencing_bakeoff` | Compares four ways to order source assets and LLM prose |
| `source_transclusion` | Compares a regenerated source table with a verbatim splice |
| `strategy_bakeoff` | Compares lesson-plan generation strategies under a pre-registered protocol |
| `study_import` | Imports the published study into the app as a concluded, read-only study |

[`run_folders.py`](run_folders.py) names the run folders.

## Fetched inputs

The lesson plans, the teacher's notes, the coding inputs, the frozen eval sets, the raters' delivered documents, the rater allocation workbooks and the generator request captures are not in git. They are in the `ng-jss1-math-lesson-plans` and `ng-jss1-math-alignment-ratings` datasets on the Hugging Face Hub, which are gated. `dataset/datasets.lock.json` pins their revisions and marks them `experiments`, so a fetch takes them only with `--experiments`. The app runs without them.

```bash
export HF_TOKEN=...   # a read token with access to the dataset
cd apps/backend && PYTHONPATH=. uv run python scripts/fetch_datasets.py --experiments
```

The command keeps each dataset in `dataset/hub/<name>/` as the Hub lays it out, and downloads only the files missing there or unlike their recorded SHA-256. The study import (`scripts/seed_msc_study.py`) reads that copy. The command then copies `h1_condition_eval/lessons/`, `notes-clean/`, `frozen/`, `eval_set.json`, `student_work.json`, `note_headings.json`, `selection_set.json`, `p1_prompt_eval/eval_set.json`, `human_rating/delivered/*.docx`, `human_rating/mapping/`, `h1_condition_eval/wire/`, the two study runs and the run reports in `h1_condition_eval/runs/`, except where an identical copy is already there. Git ignores them. The tests that read them skip when they are absent.

## Working records

The research notes, the harness bake-offs, the development runs' reports, the P1 prompt comparisons, the early ratings snapshot, the DVC pointers of the runs and the two workshop submissions are not in git. They are in the private `ng-jss1-math-working-records` dataset on the Hub, which no lock fetches. So are the inputs of three development harnesses: the lesson sets of `lesson_note_engine`, the eval set of `strategy_bakeoff`, and `human_rating/reported_results.csv` for the handoff. Each harness stops and names the file to copy back when it is missing ([`working_records.py`](working_records.py)). The scripts that write the notes and reports still write them here, and git ignores them.

## Runs

- Each run writes its own folder under `<package>/runs/`, named `<label>-<UTC start>`, for example `pre-20260925T183005Z`.
- `--resume <folder>` continues an interrupted run in its folder.
- DVC versions the run folders of `h1_condition_eval`, `h2_personalisation_eval`, `lesson_note_engine` and `p1_prompt_eval` in a private remote, and `runs/.gitignore` keeps them out of git.
- Each run's `<folder>.dvc` pointer names its exact files in the remote. The pointers are not in git: they are in `dvc/<package>/runs/` of the working-records dataset.
- Two study runs come from the Hub with the fetched inputs, because the tests read them:
  `h1_condition_eval/runs/c0c3-prism-objective` and `h2_personalisation_eval/runs/h2-deepseek-clean`.

### Set up a checkout

The remote and the cache are per machine, in `.dvc/config.local` at the repository root.
The remote is a folder in the private study data, which Google Drive syncs.

```bash
# From apps/backend
uv run dvc remote add -d --local thesis "$HOME/Documents/Unilag/Masters/Thesis/Dataset/private/experiment-runs"
uv run dvc cache dir --local "$HOME/.cache/dvc/plan-to-tutor"   # one cache for every checkout and worktree
uv run dvc status -q                                          # no output and exit 0: each run matches its pointer
```

### Keep a run

Check an H2 run against the five checks in [`apps/backend/.gitignore`](../.gitignore) first.

```bash
# From apps/backend
uv run dvc add experiments/h1_condition_eval/runs/<folder>
uv run dvc push
```

Then add `experiments/h1_condition_eval/runs/<folder>.dvc` to `dvc/h1_condition_eval/runs/` in the working-records dataset.

### Get a run back

Copy the run's pointer from `dvc/<package>/runs/<folder>.dvc` in the working-records dataset to the same path under `apps/backend/experiments/`, then:

```bash
# From apps/backend
uv run dvc pull experiments/<package>/runs/<folder>.dvc
```

After `dvc push`, you can delete the local files of a run and pull them again later.
