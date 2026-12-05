# Research

The data of the CALM study, and the retired harnesses that came before it. The study's own code is the `calm-study` package ([`packages/calm-study`](../../../packages/calm-study)): Part 1, Part 2, the rater instrument and the dataset export. It reads its inputs here and writes its runs here. Nothing in this folder writes the app's database; the study import is server code, in `src/app/domains/experiments/study_import`.

Run each harness from `apps/backend`, with the command in its module docstring.

| Folder | What it holds |
| --- | --- |
| `h1_condition_eval` | The inputs and runs of `calm_study.h1_condition_eval`, which runs C0 to C3 over the frozen lesson set: the study's Part 1 |
| `h2_personalisation_eval` | The runs of `calm_study.h2_personalisation_eval`, which runs P0 and P1 for each transcribed learner: the study's Part 2 |
| `human_rating` | The raters' delivered documents and allocation workbooks that `calm_study.human_rating` reads, and the builds it writes |
| `runners` | Commands that call the app for research: the pilot run, lesson infrastructure, synthetic students and ratings, generator evaluations, provider checks |
| `content_repair` | A `dspy.ReAct` agent that repairs lesson-step content, scored by a separate deterministic gate |
| `lesson_note_engine` | Compares the lesson note's own generator with the content engine over a frozen lesson set, blinded for review |
| `p1_cot_v2_rules` | A `ChainOfThought` arm with the ReAct-v2 rules and no tool |
| `p1_evidence_prompt` | Compares the distilled learner-state card with an evidence-rich P1 input |
| `p1_prompt_eval` | Evaluates P1 prompt versions over a frozen set, one versioned run each |
| `p1_react_personaliser` | A `dspy.ReAct` personaliser that must read a source before it cites it |
| `sequencing_bakeoff` | Compares four ways to order source assets and LLM prose |
| `source_transclusion` | Compares a regenerated source table with a verbatim splice |
| `strategy_bakeoff` | Compares lesson-plan generation strategies under a pre-registered protocol |

`calm_study.run_folders` names the run folders.

## Fetched inputs

The lesson plans, the teacher's notes, the coding inputs, the frozen eval sets, the raters' delivered documents, the rater allocation workbooks and the generator request captures are not in git. They are in the `ng-jss1-math-lesson-plans` and `ng-jss1-math-alignment-ratings` datasets on the Hugging Face Hub, which are gated. `dataset/datasets.lock.json` pins their revisions and marks them `experiments`, so a fetch takes them only with `--experiments`. The app runs without them.

```bash
export HF_TOKEN=...   # a read token with access to the dataset
cd apps/backend && PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py --experiments
```

The command keeps each dataset in `dataset/hub/<name>/` as the Hub lays it out, and downloads only the files missing there or unlike their recorded SHA-256. The study import (`scripts/seeds/seed_msc_study.py`) reads that copy. The command then copies `h1_condition_eval/lessons/`, `notes-clean/`, `frozen/`, `eval_set.json`, `student_work.json`, `note_headings.json`, `selection_set.json`, `p1_prompt_eval/eval_set.json`, `human_rating/delivered/*.docx`, `human_rating/mapping/`, `h1_condition_eval/wire/`, the two study runs and the run reports in `h1_condition_eval/runs/`, except where an identical copy is already there. Git ignores them. The tests that read them skip when they are absent.

## The thesis folder

The dataset export and the tools that read the private originals find them in the researcher's thesis folder: the study record, the transcripts, the report workbook and the dissertation's cross-references. Set its location once per machine, as one line in `~/.config/lpcg/thesis-folder`:

```bash
mkdir -p ~/.config/lpcg && echo "<path to the thesis folder>" > ~/.config/lpcg/thesis-folder
```

A tool that needs the folder stops and says so when the setting is missing (`calm_study.thesis_folder`). The app, the seed and the fetch do not read it, and the five tests that read the private originals skip without it.

## Working records

The research notes, the harness bake-offs, the development runs' reports, the P1 prompt comparisons, the early ratings snapshot, the kept run folders and the two workshop submissions are not in git. They are in the private `ng-jss1-math-working-records` dataset on the Hub, which no lock fetches. So are the inputs of three development harnesses: the lesson sets of `lesson_note_engine`, the eval set of `strategy_bakeoff`, and `human_rating/reported_results.csv` and `human_rating/analysis_as_run/` for the handoff. Each harness stops and names the file to copy back when it is missing ([`working_records.py`](../../../packages/calm-study/src/calm_study/working_records.py)). The scripts that write the notes and reports still write them here, and git ignores them.

## Runs

- Each run writes its own folder under `<package>/runs/`, named `<label>-<UTC start>`, for example `pre-20260925T183005Z`.
- `--resume <folder>` continues an interrupted run in its folder.
- Git ignores the run folders. The kept runs of `h1_condition_eval`, `h2_personalisation_eval`, `lesson_note_engine` and `p1_prompt_eval` are in `runs/<package>/<folder>/` of the working-records dataset. To get one back, copy it to `<package>/runs/<folder>/`.
- To keep a new run, upload its folder there. Check an H2 run against the five checks in [`apps/backend/.gitignore`](../.gitignore) first.
- Two study runs come from the Hub with the fetched inputs, because the tests read them:
  `h1_condition_eval/runs/c0c3-prism-objective` and `h2_personalisation_eval/runs/h2-deepseek-clean`.
