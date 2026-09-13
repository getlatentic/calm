# Runs

One directory per run, named by its label. `RUNS_DIR / label` is how the code addresses
them — nothing globs this directory, so a new name here is inert until something asks for
it by name.

## A label is not a draw

Generation is stochastic even at temperature zero. Two runs of one label, on one
fingerprint, return different documents: `c0c3-worksheet` was run three times on
2026-08-11 and 110 to 115 of its 147 files differ between each pair.

Because a directory is named by label, **a rerun writes over the run before it**. The
`builds/` and `ratings/` series under `human_rating/` avoid this by dating every folder;
this directory does not.

So: before rerunning a label that already exists here, move the existing one aside under
its own date — `c0c3-worksheet-2026-08-11T1603` — or the earlier draw is gone. The two
dated siblings of `c0c3-worksheet` are there for exactly that reason: they were recovered
from working copies that had never been committed, and each is a distinct draw of the run
that `c0c3-worksheet` holds one version of.

## What is committed and what is not

Committed: `run.json`, `fingerprint.json`, the rating packets and worksheets, the judge's
`judgments.json` and `RATING-RESULTS.md`, and `traces.jsonl`.

Not committed, and excluded in the repository root's `.gitignore`: `workspace/` and
`sessions/` (agent scratch a run recreates, megabytes per draw),
`prompt-response-pairs/` and `blind-separability.json` (derived, regenerable from
`run.json` and the frozen eval set).
