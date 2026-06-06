"""P5.6 Half B — drop the ``_json`` suffix from JSONB columns.

Audit finding §2.6 (``_json`` suffix applied by domain, not by rule) — the
``_json`` suffix on JSONB columns was added inconsistently across domains and
duplicates type information already carried by ``Mapped[dict]`` /
``JSONB``. This migration unifies the convention by dropping the suffix on
every persisted JSONB column. The ORM attribute and the underlying DB column
name are renamed in lockstep so the SQLAlchemy default name-from-attribute
mapping continues to apply without explicit ``name=`` overrides.

Special case: ``artefact_plans.plan_json`` is renamed to ``payload``
(not ``plan``) because ``plan_plans.plan`` would shadow the ``plan`` local
variable that the persistence layer routinely passes around when persisting a
plan record. ``payload`` is the canonical "this is what was stored" naming.

Reversible: ``downgrade()`` restores every original column name.

Audit-remediation P5.6 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p56c_drop_json_suffix
Revises: 20260606_p56b_exit_ticket_items_objective_fk
"""

from __future__ import annotations

from alembic import op

revision: str = "20260606_p56c_drop_json_suffix"
down_revision: str | None = "20260606_p56b_exit_ticket_items_objective_fk"
branch_labels: str | None = None
depends_on: str | None = None


# (table, old_column, new_column). 19 renames in total — the two ``notes_json``
# columns on different tables (evaluation_ratings + evaluation_audit_ratings)
# are listed separately.
_RENAMES: tuple[tuple[str, str, str], ...] = (
    ("artefact_plans", "plan_json", "payload"),
    ("artefact_plans", "learner_state_snapshot_json", "learner_state_snapshot"),
    ("artefacts", "manifest_json", "manifest"),
    ("exit_ticket_submissions", "results_json", "results"),
    ("experiments", "focal_learner_ids_json", "focal_learner_ids"),
    ("experiment_executions", "runtime_snapshot_json", "runtime_snapshot"),
    ("experiment_focal_cases", "learner_state_snapshot_json", "learner_state_snapshot"),
    ("experiment_focal_cases", "selection_metadata_json", "selection_metadata"),
    ("experiment_condition_runs", "condition_profile_json", "condition_profile"),
    ("experiment_condition_runs", "validation_result_json", "validation_result"),
    ("experiment_condition_runs", "generated_pack_json", "generated_pack"),
    ("revision_turns", "highlight_json", "highlight"),
    ("evaluation_ratings", "rubric_scores_json", "rubric_scores"),
    ("evaluation_ratings", "section_scores_json", "section_scores"),
    ("evaluation_ratings", "diagnostic_scores_json", "diagnostic_scores"),
    ("evaluation_ratings", "notes_json", "notes"),
    ("evaluation_audit_ratings", "notes_json", "notes"),
    ("evaluation_packets", "export_refs_json", "export_refs"),
    ("evaluation_packets", "condition_run_ids_json", "condition_run_ids"),
)


def upgrade() -> None:
    for table, old, new in _RENAMES:
        op.alter_column(table, old, new_column_name=new)


def downgrade() -> None:
    for table, old, new in reversed(_RENAMES):
        op.alter_column(table, new, new_column_name=old)
