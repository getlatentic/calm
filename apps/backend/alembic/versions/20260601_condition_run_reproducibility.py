"""Add reproducibility columns to experiment_condition_runs (eval-plan §23).

Persists the exact condition profile, validation outcome, generated pack, and
model/prompt provenance per condition run — the evidence that C0-C3 were real
executable differences, not labels.

Revision ID: 20260601_condition_run_reproducibility
Revises: 20260601_generation_events_replay_log
Create Date: 2026-06-01
"""

from alembic import op

revision = "20260601_condition_run_reproducibility"
down_revision = "20260601_generation_events_replay_log"
branch_labels = None
depends_on = None

# Idempotent: some of these columns may already exist on a shared dev DB.
_ADD = (
    "ALTER TABLE experiment_condition_runs "
    "ADD COLUMN IF NOT EXISTS condition_profile_json JSONB",
    "ALTER TABLE experiment_condition_runs "
    "ADD COLUMN IF NOT EXISTS validation_result_json JSONB",
    "ALTER TABLE experiment_condition_runs "
    "ADD COLUMN IF NOT EXISTS generated_pack_json JSONB",
    "ALTER TABLE experiment_condition_runs "
    "ADD COLUMN IF NOT EXISTS model_name VARCHAR(200)",
    "ALTER TABLE experiment_condition_runs "
    "ADD COLUMN IF NOT EXISTS prompt_version VARCHAR(64)",
)
_DROP = (
    "ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS prompt_version",
    "ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS model_name",
    "ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS generated_pack_json",
    "ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS validation_result_json",
    "ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS condition_profile_json",
)


def upgrade() -> None:
    for statement in _ADD:
        op.execute(statement)


def downgrade() -> None:
    for statement in _DROP:
        op.execute(statement)
