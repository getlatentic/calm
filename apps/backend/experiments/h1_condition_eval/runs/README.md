# Runs

One directory per run, named by its label and start time. `RUNS_DIR / label` is how the code addresses
them — nothing globs this directory, so a new name here is inert until something asks for
it by name.

## A label is not a draw

Generation is stochastic even at temperature zero. Two runs of one label, on one
fingerprint, return different documents: `c0c3-worksheet` was run three times on
2026-08-11 and 110 to 115 of its 147 files differ between each pair.

So every run gets a folder of its own, `<label>-<UTC start>`, and `--resume <folder>` is
the only way a run writes into one that exists. The older folders named by label alone
predate this; `c0c3-worksheet-2026-08-11T1538` and `…T1603` are two draws recovered from
working copies, beside the one `c0c3-worksheet` holds.

## What a run keeps, and where

Each run folder is versioned by DVC (see `experiments/README.md`): its `<label>.dvc`
pointer is committed, the folder's files live in the DVC remote. Only `c0c3-prism-objective`,
the study's Part 1 run, is committed to git itself, because tests and the dataset export
read it. A run holds `run.json`, `fingerprint.json`, the rating packets and worksheets, the
judge's `judgments.json` and `RATING-RESULTS.md`, and `traces.jsonl`.

Kept on the local machine only, by the repository root's `.gitignore` and `.dvcignore`: `workspace/` and
`sessions/` (agent scratch a run recreates, megabytes per draw),
`prompt-response-pairs/` and `blind-separability.json` (derived, regenerable from
`run.json` and the frozen eval set).
