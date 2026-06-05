"""add C4 teacher-governance decision log

Revision ID: 20260605_c4gov
Revises: 20260604_role
Create Date: 2026-06-05
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20260605_c4gov"
down_revision = "20260604_role"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "c4_governance_decisions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("decision_id", sa.String(length=64), nullable=False),
        sa.Column("experiment_db_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("experiment_condition_run_id", sa.String(length=64), nullable=True),
        sa.Column("lesson_id", sa.String(length=64), nullable=True),
        sa.Column("c3_pack_id", sa.String(length=64), nullable=True),
        sa.Column("final_pack_id", sa.String(length=64), nullable=True),
        sa.Column("teacher_decision", sa.String(length=40), nullable=False),
        sa.Column(
            "regeneration_count", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column("issue_category", sa.String(length=48), nullable=True),
        sa.Column("teacher_comment", sa.Text(), nullable=True),
        sa.Column("changed", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("review_time_seconds", sa.Integer(), nullable=True),
        sa.Column("decided_by", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["experiment_db_id"], ["experiments.id"]),
        sa.UniqueConstraint("decision_id", name="uq_c4_governance_decisions_decision_id"),
    )
    op.create_index(
        "ix_c4_governance_decisions_decision_id",
        "c4_governance_decisions",
        ["decision_id"],
        unique=True,
    )
    op.create_index(
        "ix_c4_governance_decisions_experiment_db_id",
        "c4_governance_decisions",
        ["experiment_db_id"],
    )
    op.create_index(
        "ix_c4_governance_decisions_experiment_condition_run_id",
        "c4_governance_decisions",
        ["experiment_condition_run_id"],
    )
    op.create_index(
        "ix_c4_governance_decisions_teacher_decision",
        "c4_governance_decisions",
        ["teacher_decision"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_c4_governance_decisions_teacher_decision",
        table_name="c4_governance_decisions",
    )
    op.drop_index(
        "ix_c4_governance_decisions_experiment_condition_run_id",
        table_name="c4_governance_decisions",
    )
    op.drop_index(
        "ix_c4_governance_decisions_experiment_db_id",
        table_name="c4_governance_decisions",
    )
    op.drop_index(
        "ix_c4_governance_decisions_decision_id",
        table_name="c4_governance_decisions",
    )
    op.drop_table("c4_governance_decisions")
