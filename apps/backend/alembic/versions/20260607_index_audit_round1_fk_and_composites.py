"""Index audit round 1 — un-indexed FKs + four hot-path composite indexes.

Follow-up to the read-only DB-index audit (June 7 2026). Two classes of fix:

1. **Three un-indexed FKs on ``student_item_responses``** — ``item_id``,
   ``student_id``, ``lesson_delivery_id``. Baseline schema declared the FKs but
   never indexed the source columns; every diagnostic submission writes here,
   and the read sites that join on ``student_id`` / lookup by ``item_id``
   (``artefact_revision/application/diagnostic_executor.py``,
   ``experiments/infrastructure/repository.py::count_diagnostics_for_class_plan``)
   were doing a full scan. This is the textbook FK-without-index gap the
   audit-remediation doc flags as a Phase-1-style fix.

2. **Four composite indexes** matching the dominant read patterns:

   - ``artefacts (artefact_type, scope, plan_version_id, created_at DESC)`` —
     directly supports the recently-shipped N+1 collapse
     (``list_experiment_views`` -> ``latest_class_level_artefacts_per_plan_version``,
     commit ``a45f6c2``), plus ``get_latest_class_level_artefact``,
     ``list_pending_learner_artefacts``, and ``latest_compiled_artefact_ids``.
     Today three separate single-column indexes exist on ``artefact_type``,
     ``scope``, ``plan_version_id``; the planner has to bitmap-AND them on
     every query. The composite replaces that with one ordered scan that also
     serves the ``ORDER BY created_at DESC`` tail.

   - ``artefact_plans (artefact_type, scope, plan_version_id, created_at DESC)`` —
     same shape, mirrors ``ArtefactRepository.get_latest_plan``
     (``artefacts/core/infrastructure/repository.py``).

   - ``exit_ticket_submissions (student_id, plan_version_id, created_at DESC)`` —
     supports ``latest_diagnostic_for_learner`` and the
     ``DISTINCT ON (student_id) ... ORDER BY student_id, created_at DESC``
     batch in ``experiments/infrastructure/repository.py``, as well as the
     per-student lookup in ``post_class_review_pack/application/student_pack_service.py``.

   - ``revision_threads (artefact_type, subject_id)`` — every
     ``RevisionService.get_or_create_thread`` lookup filters by both columns
     together (``artefact_revision/application/service.py``). Today two
     single-col indexes; the composite is a strict win.

What this migration does NOT do
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

- **Does not drop** the existing single-column indexes those composites
  partially subsume (``ix_artefacts_artefact_type``,
  ``ix_artefacts_scope``, etc.). The audit's "probably dead" call needs
  ``pg_stat_user_indexes.idx_scan`` evidence from prod-ish workload before we
  drop anything. Tracked as a follow-up.

- **Does not make ``revision_threads (artefact_type, subject_id)`` UNIQUE**
  even though ``get_or_create_thread`` treats the pair as invariant. Adding
  UNIQUE is a behaviour change that needs the Phase-0 0-duplicate check the
  audit-remediation doc uses for FK promotions. Tracked separately.

- **Does not migrate the corresponding ``index=True`` / ``__table_args__``
  hints in the ORM models** — those are in the companion change to the model
  files in this same PR. The migration is authoritative; the ORM hints keep
  ``alembic --autogenerate`` from proposing to drop these indexes later.

Reversible: ``downgrade()`` drops every index created here.

Revision ID: 20260607_index_audit_round1_fk_and_composites
Revises: 20260606_p57b_b_curriculum_string_fks
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260607_index_audit_round1_fk_and_composites"
down_revision: str | None = "20260606_p57b_b_curriculum_string_fks"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


# Single-column FK indexes on student_item_responses.
# (index_name, table, column)
_FK_INDEXES: tuple[tuple[str, str, str], ...] = (
    ("ix_student_item_responses_item_id", "student_item_responses", "item_id"),
    ("ix_student_item_responses_student_id", "student_item_responses", "student_id"),
    (
        "ix_student_item_responses_lesson_delivery_id",
        "student_item_responses",
        "lesson_delivery_id",
    ),
)


# Composite indexes. ``sa.text("created_at DESC")`` is how we order the
# trailing column to match the ORDER BY clauses on the read side. The other
# columns are equality predicates so order matches selectivity
# (high-cardinality first).
#
# Naming follows the actual DB column names — ``artefacts`` and
# ``artefact_plans`` store the type column as ``artefact_kind`` (the ORM
# attribute is ``artefact_type``; see ``ARTEFACT_TYPE_DB_COLUMN_NAME``).
# (index_name, table, columns)
_COMPOSITE_INDEXES: tuple[tuple[str, str, tuple[str | sa.TextClause, ...]], ...] = (
    (
        "ix_artefacts_kind_scope_plan_version_created_at",
        "artefacts",
        ("artefact_kind", "scope", "plan_version_id", sa.text("created_at DESC")),
    ),
    (
        "ix_artefact_plans_kind_scope_plan_version_created_at",
        "artefact_plans",
        ("artefact_kind", "scope", "plan_version_id", sa.text("created_at DESC")),
    ),
    (
        "ix_exit_ticket_submissions_student_plan_version_created_at",
        "exit_ticket_submissions",
        ("student_id", "plan_version_id", sa.text("created_at DESC")),
    ),
    (
        "ix_revision_threads_type_subject",
        "revision_threads",
        ("artefact_type", "subject_id"),
    ),
)


def upgrade() -> None:
    for index_name, table, column in _FK_INDEXES:
        op.create_index(index_name, table, [column], unique=False)
    for index_name, table, columns in _COMPOSITE_INDEXES:
        op.create_index(index_name, table, list(columns), unique=False)


def downgrade() -> None:
    for index_name, _table, _columns in reversed(_COMPOSITE_INDEXES):
        op.drop_index(index_name)
    for index_name, _table, _column in reversed(_FK_INDEXES):
        op.drop_index(index_name)
