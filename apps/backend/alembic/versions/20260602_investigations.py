"""Add investigations + investigation_lessons (researcher multi-lesson study object).

An investigation scopes a workspace + multiple lessons (subtopics) so a researcher
can manage the whole corpus as one study and group the per-lesson experiments.

Revision ID: 20260602_investigations
Revises: 20260602_experiment_lifecycle
Create Date: 2026-06-02
"""

from alembic import op

revision = "20260602_investigations"
down_revision = "20260602_experiment_lifecycle"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Idempotent: the shared dev DB may already carry these from a parallel branch.
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS investigations (
            id UUID PRIMARY KEY,
            investigation_id VARCHAR(64) NOT NULL UNIQUE,
            investigation_code VARCHAR(128) NOT NULL UNIQUE,
            title VARCHAR(255) NOT NULL,
            teacher_workspace_id UUID NOT NULL REFERENCES teacher_workspaces(id),
            status VARCHAR(16) NOT NULL DEFAULT 'active',
            ended_at TIMESTAMP,
            ended_by VARCHAR(64),
            created_at TIMESTAMP NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_investigations_teacher_workspace_id "
        "ON investigations (teacher_workspace_id)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_investigations_status ON investigations (status)"
    )
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS investigation_lessons (
            id UUID PRIMARY KEY,
            investigation_db_id UUID NOT NULL REFERENCES investigations(id),
            lesson_period_id UUID NOT NULL REFERENCES lesson_periods(id),
            position INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMP NOT NULL DEFAULT now(),
            CONSTRAINT uq_investigation_lessons_lesson
                UNIQUE (investigation_db_id, lesson_period_id)
        )
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_investigation_lessons_investigation_db_id "
        "ON investigation_lessons (investigation_db_id)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS investigation_lessons")
    op.execute("DROP TABLE IF EXISTS investigations")
