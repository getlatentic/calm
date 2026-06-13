"""P5.1 — retype 14 stringly-typed status columns as native PG enums.

Creates one ENUM type per distinct status vocabulary, alters each column to use
it (USING `col::text::<new_type>` so the existing lowercase string rows cast
cleanly), and drops the now-redundant CHECK constraints. Reversible: downgrade
alters the columns back to VARCHAR with the same lengths, restores the CHECK
constraints, and drops the ENUM types.

Audit-remediation P5.1 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p51_status_enums
Revises: 20260605_reconcile
Create Date: 2026-06-06
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p51_status_enums"
down_revision: str | None = "20260605_reconcile"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


# (table, column, enum_type_name, vocab, existing_length) — one row per column.
_STATUS_COLUMNS: tuple[tuple[str, str, str, tuple[str, ...], int], ...] = (
    # artefacts/lesson-plan
    ("plan_versions", "status", "plan_version_status", ("draft", "approved"), 16),
    ("artefact_plans", "status", "artefact_plan_status", ("draft", "approved"), 16),
    (
        "artefacts",
        "review_status",
        "artefact_review_status",
        ("approved", "pending", "rejected"),
        16,
    ),
    # experiments
    ("experiments", "lifecycle_status", "experiment_lifecycle_status", ("active", "ended"), 16),
    (
        "experiment_executions",
        "status",
        "execution_status",
        ("created", "queued", "running", "succeeded", "failed"),
        16,
    ),
    (
        "experiment_condition_runs",
        "status",
        "condition_run_status",
        ("succeeded", "needs_review"),
        16,
    ),
    ("investigations", "status", "investigation_status", ("active", "ended"), 16),
    # teaching
    ("lesson_deliveries", "status", "lesson_delivery_status", ("planned",), 32),
    # evaluation
    ("evaluation_audit_items", "status", "audit_item_status", ("ready",), 16),
    ("evaluation_packets", "status", "packet_status", ("created", "ready", "failed"), 16),
    # expert_content
    (
        "textbook_records",
        "link_status",
        "textbook_record_link_status",
        ("linked", "ambiguous", "unlinked"),
        32,
    ),
    (
        "textbook_seed_runs",
        "status",
        "textbook_seed_run_status",
        ("started", "failed", "completed"),
        32,
    ),
    (
        "ao_textbook_linkages",
        "status",
        "ao_textbook_linkage_status",
        ("mapped", "needs_review", "no_records"),
        32,
    ),
    (
        "ao_textbook_linkage_seed_runs",
        "status",
        "ao_textbook_linkage_seed_run_status",
        ("started", "failed", "completed"),
        32,
    ),
)

# CHECK constraints redundant once the column is enum-typed; drop on upgrade,
# recreate on downgrade. (table, name, predicate)
_REDUNDANT_CHECKS: tuple[tuple[str, str, str], ...] = (
    (
        "textbook_records",
        "ck_textbook_records_link_status",
        "link_status IN ('linked', 'ambiguous', 'unlinked')",
    ),
    (
        "textbook_seed_runs",
        "ck_textbook_seed_runs_status",
        "status IN ('started', 'failed', 'completed')",
    ),
    (
        "ao_textbook_linkages",
        "ck_ao_textbook_linkages_status",
        "status IN ('mapped', 'needs_review', 'no_records')",
    ),
    (
        "ao_textbook_linkage_seed_runs",
        "ck_ao_textbook_linkage_seed_runs_status",
        "status IN ('started', 'failed', 'completed')",
    ),
)


def upgrade() -> None:
    # Drop the redundant CHECKs first — the new enum type will enforce membership.
    for table, name, _predicate in _REDUNDANT_CHECKS:
        op.drop_constraint(name, table, type_="check")

    for table, column, type_name, vocab, _length in _STATUS_COLUMNS:
        # Create the PG enum type, then retype the column with a USING cast.
        labels = ", ".join(f"'{value}'" for value in vocab)
        op.execute(f"CREATE TYPE {type_name} AS ENUM ({labels})")
        # Drop the server default before the cast (PG can't auto-cast the default
        # literal to the new enum type), restore it afterwards if the column had one.
        op.execute(f"ALTER TABLE {table} ALTER COLUMN {column} DROP DEFAULT")
        op.execute(
            f"ALTER TABLE {table} ALTER COLUMN {column} "
            f"TYPE {type_name} USING {column}::text::{type_name}"
        )

    # Restore the server defaults on the columns that had one.
    op.execute(
        "ALTER TABLE plan_versions ALTER COLUMN status SET DEFAULT 'draft'::plan_version_status"
    )
    op.execute(
        "ALTER TABLE artefact_plans ALTER COLUMN status SET DEFAULT 'draft'::artefact_plan_status"
    )
    op.execute(
        "ALTER TABLE artefacts ALTER COLUMN review_status "
        "SET DEFAULT 'approved'::artefact_review_status"
    )
    op.execute(
        "ALTER TABLE experiments ALTER COLUMN lifecycle_status "
        "SET DEFAULT 'active'::experiment_lifecycle_status"
    )
    op.execute(
        "ALTER TABLE investigations ALTER COLUMN status SET DEFAULT 'active'::investigation_status"
    )
    op.execute(
        "ALTER TABLE lesson_deliveries ALTER COLUMN status "
        "SET DEFAULT 'planned'::lesson_delivery_status"
    )


def downgrade() -> None:
    # Reverse the column retype, then drop the PG enum types.
    for table, column, type_name, _vocab, length in _STATUS_COLUMNS:
        op.execute(f"ALTER TABLE {table} ALTER COLUMN {column} DROP DEFAULT")
        op.execute(
            f"ALTER TABLE {table} ALTER COLUMN {column} TYPE VARCHAR({length}) USING {column}::text"
        )
        op.execute(f"DROP TYPE {type_name}")

    # Restore server-side defaults as literal strings.
    op.execute("ALTER TABLE plan_versions ALTER COLUMN status SET DEFAULT 'draft'")
    op.execute("ALTER TABLE artefact_plans ALTER COLUMN status SET DEFAULT 'draft'")
    op.execute("ALTER TABLE artefacts ALTER COLUMN review_status SET DEFAULT 'approved'")
    op.execute("ALTER TABLE experiments ALTER COLUMN lifecycle_status SET DEFAULT 'active'")
    op.execute("ALTER TABLE investigations ALTER COLUMN status SET DEFAULT 'active'")
    op.execute("ALTER TABLE lesson_deliveries ALTER COLUMN status SET DEFAULT 'planned'")

    # Restore CHECK constraints that the enum type made redundant.
    for table, name, predicate in _REDUNDANT_CHECKS:
        op.create_check_constraint(name, table, predicate)
