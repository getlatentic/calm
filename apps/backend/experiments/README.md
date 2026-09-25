# Experiments

## Versioning runs

A harness run writes a folder of its own under its experiment's `runs/`, named
`<label>-<UTC start>`, and never writes into another. The folders are versioned by
[DVC](https://dvc.org), not git: git holds a small `<folder>.dvc` pointer per run (the
hash of every file in it), and the files themselves live in the DVC remote. The
`runs/.gitignore` beside them keeps the folders out of git. The two runs the study
reports, Part 1's `h1_condition_eval/runs/c0c3-prism-objective` and Part 2's
`h2_personalisation_eval/runs/h2-deepseek-clean`, stay in git: tests and the dataset
export read them.

After a run you mean to keep (an H2 run first passes the five checks in
`apps/backend/.gitignore`), from `apps/backend`:

```bash
uv run dvc add experiments/h1_condition_eval/runs/<folder>
uv run dvc push
git add experiments/h1_condition_eval/runs/<folder>.dvc
```

To bring a run back, `uv run dvc pull experiments/<experiment>/runs/<folder>.dvc`.
A run's files can be deleted locally at any time once pushed; the pointer at a given
commit always names exactly the files that commit relied on.

### Setting up a checkout

The remote and the cache are per machine, in `.dvc/config.local` (not committed). The
remote is the study's private data folder, which Google Drive syncs, so the store is
backed up with the thesis and never published with the dataset:

```bash
uv run dvc remote add -d --local thesis "$HOME/Documents/Unilag/Masters/Thesis/Dataset/private/experiment-runs"
uv run dvc cache dir --local "$HOME/.cache/dvc/plan-to-tutor"
```

The shared cache means every checkout and worktree reuses one copy; on APFS DVC
reflinks files out of it, so a pulled run takes no extra disk.
