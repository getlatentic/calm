# Lesson Plan Infrastructure Cache

This document explains how to generate the lesson-planning cache ahead of time.

The cache is built in two layers:

1. single subtopic generation
2. batch generation across many subtopics

The single-subtopic path is the real unit of work. Batch mode is just a loop over that unit.

## What Gets Cached

For each subtopic, the planner computes and stores:

- atomized curriculum objectives
- KC decomposition per atomic objective
- verification results per atomic objective
- assessment items per atomic objective
- merged lesson structure
- lesson-level assessment mapping
- step evidence plans

The cache is file-backed. It is not stored in the database.

Default cache root:

`apps/backend/.cache/lesson-plan-infrastructure`

## Inputs

The script reads:

- `--topics`: enriched curriculum topics JSON
- `--scheme`: scheme-of-work JSON
- `--records`: linked textbook records JSONL

The defaults point at the processed curriculum and linked-record datasets already used by the backend scripts.

## Single Subtopic

Generate infrastructure for one subtopic first:

```bash
cd apps/backend
uv run python scripts/build_lesson_infrastructure.py --subtopic-id <subtopic_id>
```

Useful when:

- validating a new curriculum subtopic
- regenerating one cache entry after textbook-link updates
- debugging KC decomposition quality

Outputs:

- cache artifacts under `.cache/lesson-plan-infrastructure/<subtopic>/`
- `quality-report.txt`
- `summary.json`

## Batch Run

Generate infrastructure for every curriculum subtopic:

```bash
cd apps/backend
uv run python scripts/build_lesson_infrastructure.py
```

Or point to alternate datasets:

```bash
cd apps/backend
uv run python scripts/build_lesson_infrastructure.py \
  --topics dataset/processed/curriculum/jss1_topics_enriched.json \
  --scheme dataset/processed/scheme-of-work/jss1_scheme.json \
  --records dataset/processed/textbook-corpus/linked_records.jsonl
```

## Cache Validity

A cached entry is reused only when these inputs still match:

- `subtopic_id`
- `topic_key`
- textbook payload hash
- curriculum payload hash
- infrastructure version

If textbook records or curriculum context changes, the planner recomputes that subtopic.

## Quality Signals

The batch script reports invalid rows instead of silently skipping them.

Examples:

- zero linked textbook records
- missing supporting record ids
- Bloom coverage gaps
- KC type inconsistency
- prerequisite graph cycles

`quality-report.txt` is the readable summary. `summary.json` is the machine-readable output.

## Code Paths

Main script:

- `scripts/build_lesson_infrastructure.py`

Single-subtopic builder:

- `build_subtopic_infrastructure(...)`

Planning package:

- `app/domains/artefacts/types/lesson_plan/drafting/application/precompute/`

The lesson-plan drafting runtime loads this cached infrastructure and drafts
lessons from the saved evidence plans instead of redoing request-time selection.
