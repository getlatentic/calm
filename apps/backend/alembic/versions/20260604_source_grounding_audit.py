"""add source-grounding audit tables

Revision ID: 20260604_audit
Revises: 20260603_ground_billions
Create Date: 2026-06-04
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20260604_audit"
down_revision = "20260603_ground_billions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "evaluation_audit_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("audit_item_id", sa.String(length=64), nullable=False),
        sa.Column("execution_db_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("condition_run_id", sa.String(length=64), nullable=False),
        sa.Column("condition_code", sa.String(length=8), nullable=False),
        sa.Column("lesson_id", sa.String(length=64), nullable=True),
        sa.Column("lesson_objective_id", sa.String(length=64), nullable=True),
        sa.Column("objective_text", sa.Text(), nullable=True),
        sa.Column("generated_excerpt", sa.Text(), nullable=False),
        sa.Column("source_ref", sa.String(length=64), nullable=True),
        sa.Column("source_record_id", sa.String(length=128), nullable=True),
        sa.Column("source_excerpt", sa.Text(), nullable=True),
        sa.Column("scope_boundary", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["execution_db_id"], ["experiment_executions.id"]),
        sa.UniqueConstraint("audit_item_id", name="uq_evaluation_audit_items_audit_item_id"),
    )
    op.create_index(
        "ix_evaluation_audit_items_audit_item_id",
        "evaluation_audit_items",
        ["audit_item_id"],
    )
    op.create_index(
        "ix_evaluation_audit_items_execution_db_id",
        "evaluation_audit_items",
        ["execution_db_id"],
    )
    op.create_index(
        "ix_evaluation_audit_items_condition_run_id",
        "evaluation_audit_items",
        ["condition_run_id"],
    )
    op.create_index(
        "ix_evaluation_audit_items_condition_code",
        "evaluation_audit_items",
        ["condition_code"],
    )
    op.create_index(
        "ix_evaluation_audit_items_status",
        "evaluation_audit_items",
        ["status"],
    )

    op.create_table(
        "evaluation_audit_ratings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("rating_id", sa.String(length=64), nullable=False),
        sa.Column("audit_item_db_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rater_db_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_relevance", sa.SmallInteger(), nullable=False),
        sa.Column("support_sufficiency", sa.SmallInteger(), nullable=False),
        sa.Column("faithfulness", sa.SmallInteger(), nullable=False),
        sa.Column("scope_correctness", sa.SmallInteger(), nullable=False),
        sa.Column("source_grounding_score", sa.Float(), nullable=False),
        sa.Column("notes_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.Column("submitted_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["audit_item_db_id"], ["evaluation_audit_items.id"]),
        sa.ForeignKeyConstraint(["rater_db_id"], ["evaluation_raters.id"]),
        sa.UniqueConstraint("rating_id", name="uq_evaluation_audit_ratings_rating_id"),
        sa.UniqueConstraint(
            "audit_item_db_id",
            "rater_db_id",
            name="uq_evaluation_audit_ratings_item_rater",
        ),
    )
    op.create_index(
        "ix_evaluation_audit_ratings_rating_id",
        "evaluation_audit_ratings",
        ["rating_id"],
    )
    op.create_index(
        "ix_evaluation_audit_ratings_audit_item_db_id",
        "evaluation_audit_ratings",
        ["audit_item_db_id"],
    )
    op.create_index(
        "ix_evaluation_audit_ratings_rater_db_id",
        "evaluation_audit_ratings",
        ["rater_db_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_evaluation_audit_ratings_rater_db_id", table_name="evaluation_audit_ratings")
    op.drop_index(
        "ix_evaluation_audit_ratings_audit_item_db_id", table_name="evaluation_audit_ratings"
    )
    op.drop_index("ix_evaluation_audit_ratings_rating_id", table_name="evaluation_audit_ratings")
    op.drop_table("evaluation_audit_ratings")
    op.drop_index("ix_evaluation_audit_items_status", table_name="evaluation_audit_items")
    op.drop_index("ix_evaluation_audit_items_condition_code", table_name="evaluation_audit_items")
    op.drop_index(
        "ix_evaluation_audit_items_condition_run_id", table_name="evaluation_audit_items"
    )
    op.drop_index(
        "ix_evaluation_audit_items_execution_db_id", table_name="evaluation_audit_items"
    )
    op.drop_index("ix_evaluation_audit_items_audit_item_id", table_name="evaluation_audit_items")
    op.drop_table("evaluation_audit_items")
