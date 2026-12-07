"""One-shot database setup: migrate + run the full seed chain.

From ``apps/backend``:

    PYTHONPATH=. uv run python scripts/seeds/seed_all.py [--no-migrate] [--experiments]
                                                         [--dev-codes]

Steps run in order and the chain stops on the first failure. ``--no-migrate`` seeds only
(assumes the schema is already at head). ``--experiments`` also fetches the study's experiment
data and imports the MSc study from it; without it the app runs with no imported study.
``--dev-codes`` adds the personas that sign in with a fixed access code (``teacher-1``,
``admin``, ...), for a local or test database. A deployed instance never gets them: anyone
who reads this repository knows the codes.
"""

from __future__ import annotations

import os
import subprocess
import sys

from app.config import BACKEND_DIR

# The single definition of the seed chain — the Ansible deploy runs this script
# (--no-migrate). Order matters: the corpus is fetched first, then the curriculum + textbook
# corpus before the AO linkage that joins them; users (which bind to the seeded
# class/curriculum) come last.
SEED_STEPS = (
    "fetch_datasets",
    "seed_casbin_policies",
    "seed_content_specifications",
    "seed_jss1_curriculum",
    "seed_textbook_records",
    "seed_ao_textbook_linkage",
    "seed_curriculum_performance_objectives",
    "seed_minimal_users",
    "seed_workspace_members",
    "seed_msc_study",
    "seed_figures",
)
#: Steps that read the experiment data, run only with ``--experiments``.
EXPERIMENT_STEPS = frozenset({"seed_msc_study"})
#: Steps that make the fixed-code personas, run only with ``--dev-codes``.
DEV_CODE_STEPS = frozenset({"seed_minimal_users"})


def steps(*, experiments: bool, dev_codes: bool) -> list[list[str]]:
    """Each step's script and arguments, in order."""
    chosen = [
        step
        for step in SEED_STEPS
        if (experiments or step not in EXPERIMENT_STEPS)
        and (dev_codes or step not in DEV_CODE_STEPS)
    ]
    flags = {
        "fetch_datasets": ["--experiments"] if experiments else [],
        "seed_jss1_curriculum": ["--dev-codes"] if dev_codes else [],
    }
    return [[step, *flags.get(step, [])] for step in chosen]


def _run(label: str, argv: list[str], env: dict[str, str]) -> int:
    print(f"\n=== {label} ===", flush=True)
    result = subprocess.run(argv, cwd=BACKEND_DIR, env=env, check=False)
    if result.returncode != 0:
        print(f"!! step failed: {label} (exit {result.returncode})", file=sys.stderr)
    return result.returncode


def main() -> int:
    arguments = sys.argv[1:]
    experiments = "--experiments" in arguments
    dev_codes = "--dev-codes" in arguments
    env = {**os.environ, "PYTHONPATH": str(BACKEND_DIR)}

    if "--no-migrate" not in arguments:
        rc = _run("alembic upgrade head", [sys.executable, "-m", "alembic", "upgrade", "head"], env)
        if rc != 0:
            return rc

    for step, *flags in steps(experiments=experiments, dev_codes=dev_codes):
        script = str(BACKEND_DIR / "scripts" / "seeds" / f"{step}.py")
        rc = _run(f"seed: {' '.join([step, *flags])}", [sys.executable, script, *flags], env)
        if rc != 0:
            return rc

    if not experiments:
        print("\nThe MSc study was not imported: --experiments fetches its data and imports it.")
    print("\n✓ Database setup complete (migrate + seed).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
