"""Operational and research scripts, one folder for each kind of job.

- ``seeds``: builds a database from nothing; ``seed_all`` runs the chain that Ansible drives.
- ``maintenance``: one-off backfills, repairs and exports against a live database.
- ``textbook``: builds, checks and seeds the linked textbook corpus.
- ``research``: evaluation and study runners that call the model providers.
- ``prompt_snapshots``: renders the prompts the tests compare.

Runnable two ways, and both stay working: ``PYTHONPATH=. uv run python scripts/seeds/seed_all.py``
for the seed chain, and ``uv run python -m scripts.prompt_snapshots`` for the modules that
import each other as ``scripts.<folder>.<name>``. The package marker is what makes the second form
unambiguous: without it mypy sees ``prompt_snapshots.arms`` and ``scripts.prompt_snapshots.arms``
as two modules for one file, and checks neither.
"""
