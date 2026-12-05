# Datasets

The backend's data is not in git. [`datasets.lock.json`](datasets.lock.json) pins each dataset to a commit on the Hugging Face Hub. [`scripts/seeds/fetch_datasets.py`](../scripts/seeds/fetch_datasets.py) downloads it and checks every file against the dataset's `PROVENANCE.json`. Run it from `apps/backend`:

```bash
export HF_TOKEN=...   # a read token with access to the gated datasets
PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py                 # the seed corpus
PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py --experiments   # and the study's data
```

`scripts/seeds/seed_all.py` runs the same fetch as its first step.

## What the fetch downloads

The fetch keeps each dataset in `hub/<name>/`, laid out as on the Hub. It then copies the folders that the lock's `places` name to where the code reads them. All paths are relative to `apps/backend/`.

| Dataset | Fetched | Copied to |
| --- | --- | --- |
| `ng-jss1-math-curriculum` | always | `dataset/processed/curriculum/`, `dataset/processed/scheme-of-work/` |
| `ng-jss1-math-textbook-linkage` | always | `dataset/processed/textbook/` (with the textbook's images in `images/`), `dataset/processed/ao_textbook_linkage/manual/` |
| `ng-jss1-math-lesson-plans` | with `--experiments` | `research/h1_condition_eval/` |
| `ng-jss1-math-alignment-ratings` | with `--experiments` | `research/h1_condition_eval/`, `research/h2_personalisation_eval/runs/`, `research/p1_prompt_eval/`, `research/human_rating/` |

The seed corpus is all the app needs. The study import (`scripts/seeds/seed_msc_study.py`) reads the two experiment datasets from `hub/`. Without them the app runs and says that the study is not loaded.

## What is never fetched

| Data | Where it is | How to get it |
| --- | --- | --- |
| The working records: research notes, development runs, bake-offs, submissions | the private `ng-jss1-math-working-records` dataset on the Hub | Copy a file back by hand. A harness that needs one stops and names it ([`working_records.py`](../../../packages/calm-study/src/calm_study/working_records.py)). |
| The export sources: the private study record, transcripts and workbooks that the four datasets are built from | the researcher's thesis folder | Only `calm_study.dataset_export` reads them ([`thesis_folder.py`](../../../packages/calm-study/src/calm_study/thesis_folder.py)). |
| The raw source documents that the curriculum and scheme-of-work data were converted from | `raw/` of the private working-records dataset | Copy them to `dataset/raw/` by hand. They are copyrighted. Nothing at deploy or in the tests reads them. |
