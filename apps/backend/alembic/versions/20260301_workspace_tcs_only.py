"""Replace course_id+term on teacher_workspaces with term_class_subject_id.

Revision ID: 20260301_workspace_tcs
Revises: 20260228_schema_refactor
Create Date: 2026-03-01
"""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "20260301_workspace_tcs"
down_revision = "20260228_schema_refactor"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Add term_class_subject_id column (nullable initially)
    op.add_column(
        "teacher_workspaces",
        sa.Column("term_class_subject_id", UUID(as_uuid=True), nullable=True),
    )

    # 2. Insert missing TCS rows for workspace (course_id, term) combos
    op.execute("""
        INSERT INTO term_class_subjects (id, course_id, term, year)
        SELECT gen_random_uuid(), tw.course_id, tw.term, '2024/2025'
        FROM teacher_workspaces tw
        WHERE tw.course_id IS NOT NULL AND tw.term IS NOT NULL
          AND NOT EXISTS (
              SELECT 1 FROM term_class_subjects tcs
              WHERE tcs.course_id = tw.course_id AND tcs.term = tw.term
          )
        GROUP BY tw.course_id, tw.term
    """)

    # 3. Backfill term_class_subject_id from matching TCS rows
    op.execute("""
        UPDATE teacher_workspaces tw
        SET term_class_subject_id = tcs.id
        FROM term_class_subjects tcs
        WHERE tw.course_id = tcs.course_id AND tw.term = tcs.term
          AND tw.term_class_subject_id IS NULL
    """)

    # 4. Delete workspaces that still can't be linked
    op.execute("""
        DELETE FROM teacher_workspaces
        WHERE term_class_subject_id IS NULL
    """)

    # 5. Make column NOT NULL
    op.alter_column("teacher_workspaces", "term_class_subject_id", nullable=False)

    # 6. Add FK constraint + index
    op.create_index(
        "ix_teacher_workspaces_term_class_subject_id",
        "teacher_workspaces",
        ["term_class_subject_id"],
    )
    op.create_foreign_key(
        "fk_teacher_workspaces_tcs_id",
        "teacher_workspaces",
        "term_class_subjects",
        ["term_class_subject_id"],
        ["id"],
    )

    # 7. Drop old course_id FK (if exists)
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.table_constraints
                WHERE constraint_name = 'teacher_workspaces_course_id_fkey'
                  AND table_name = 'teacher_workspaces'
            ) THEN
                ALTER TABLE teacher_workspaces
                    DROP CONSTRAINT teacher_workspaces_course_id_fkey;
            END IF;
        END $$;
    """)

    # 8. Drop course_id and term columns
    op.drop_index(
        "ix_teacher_workspaces_course_id",
        "teacher_workspaces",
        if_exists=True,
    )
    op.drop_column("teacher_workspaces", "course_id")
    op.drop_column("teacher_workspaces", "term")


def downgrade() -> None:
    # Re-add course_id and term columns
    op.add_column(
        "teacher_workspaces",
        sa.Column("course_id", UUID(as_uuid=True), nullable=True),
    )
    op.add_column(
        "teacher_workspaces",
        sa.Column("term", sa.String(64), nullable=True),
    )

    # Backfill from TCS join
    op.execute("""
        UPDATE teacher_workspaces tw
        SET course_id = tcs.course_id, term = tcs.term
        FROM term_class_subjects tcs
        WHERE tw.term_class_subject_id = tcs.id
    """)

    op.create_index(
        "ix_teacher_workspaces_course_id",
        "teacher_workspaces",
        ["course_id"],
    )
    op.create_foreign_key(
        "teacher_workspaces_course_id_fkey",
        "teacher_workspaces",
        "courses_curriculum",
        ["course_id"],
        ["id"],
    )

    # Drop term_class_subject_id FK, index, and column
    op.drop_constraint("fk_teacher_workspaces_tcs_id", "teacher_workspaces")
    op.drop_index(
        "ix_teacher_workspaces_term_class_subject_id", "teacher_workspaces"
    )
    op.drop_column("teacher_workspaces", "term_class_subject_id")
