"""Add AO-level textbook linkage tables.

Stores the manual atomic-objective -> textbook-record linkage (roles,
step blueprints, reused assessments) so the lesson-plan pipeline can ground
on expert-validated links instead of BM25 retrieval.

Revision ID: 20260530_ao_textbook_linkage
Revises: 20260401_plan_payload_repairs
Create Date: 2026-05-30
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "20260530_ao_textbook_linkage"
down_revision = "20260401_plan_payload_repairs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ao_textbook_linkages",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("subtopic_id", sa.String(length=200), nullable=False),
        sa.Column("subtopic_title", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("status_reasons", JSONB, nullable=True),
        sa.Column("review_categories", JSONB, nullable=True),
        sa.Column("shared_foundation_record_ids", JSONB, nullable=True),
        sa.Column("source_set", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "status IN ('mapped', 'needs_review', 'no_records')",
            name="ck_ao_textbook_linkages_status",
        ),
        sa.ForeignKeyConstraint(
            ["subtopic_id"],
            ["curriculum_subtopics.subtopic_id"],
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint("subtopic_id", name="uq_ao_textbook_linkages_subtopic_id"),
    )

    op.create_table(
        "ao_textbook_objective_links",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("subtopic_id", sa.String(length=200), nullable=False),
        sa.Column("ao_id", sa.String(length=200), nullable=False),
        sa.Column("ao_order", sa.Integer(), nullable=False),
        sa.Column("curriculum_objective_id", sa.String(length=200), nullable=False),
        sa.Column("curriculum_objective_text", sa.Text(), nullable=False),
        sa.Column("objective_text", sa.Text(), nullable=False),
        sa.Column("bloom_verb", sa.String(length=64), nullable=False),
        sa.Column("bloom_level", sa.String(length=32), nullable=False),
        sa.Column("evidence_classification", sa.String(length=32), nullable=True),
        sa.Column("step_blueprint", JSONB, nullable=True),
        sa.Column("practice_record_ids", JSONB, nullable=True),
        sa.Column("assessment", JSONB, nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(
            ["subtopic_id"],
            ["ao_textbook_linkages.subtopic_id"],
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint(
            "subtopic_id",
            "ao_id",
            name="uq_ao_textbook_objective_links_subtopic_ao",
        ),
    )

    op.create_table(
        "ao_textbook_record_links",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("subtopic_id", sa.String(length=200), nullable=False),
        sa.Column("ao_id", sa.String(length=200), nullable=False),
        sa.Column("record_id", sa.String(length=128), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("method", sa.String(length=32), nullable=False),
        sa.Column("rationale", sa.Text(), nullable=True),
        sa.Column("link_order", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "role IN ('foundation', 'instruction', 'worked_example', 'exercise')",
            name="ck_ao_textbook_record_links_role",
        ),
        sa.CheckConstraint(
            "method IN ('rule_type', 'rule_heading', 'judgment')",
            name="ck_ao_textbook_record_links_method",
        ),
        sa.ForeignKeyConstraint(
            ["subtopic_id", "ao_id"],
            [
                "ao_textbook_objective_links.subtopic_id",
                "ao_textbook_objective_links.ao_id",
            ],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["record_id"],
            ["textbook_records.record_id"],
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint(
            "subtopic_id",
            "ao_id",
            "record_id",
            name="uq_ao_textbook_record_links_subtopic_ao_record",
        ),
    )

    op.create_table(
        "ao_textbook_linkage_seed_runs",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("seed_name", sa.String(length=128), nullable=False),
        sa.Column("source_dir", sa.Text(), nullable=False),
        sa.Column("source_row_count", sa.Integer(), nullable=False),
        sa.Column(
            "inserted_linkage_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "inserted_objective_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "inserted_record_link_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "skipped_row_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.CheckConstraint(
            "status IN ('started', 'failed', 'completed')",
            name="ck_ao_textbook_linkage_seed_runs_status",
        ),
    )

    op.create_index(
        "ix_ao_textbook_objective_links_subtopic_id",
        "ao_textbook_objective_links",
        ["subtopic_id"],
        unique=False,
    )
    op.create_index(
        "ix_ao_textbook_record_links_subtopic_ao",
        "ao_textbook_record_links",
        ["subtopic_id", "ao_id"],
        unique=False,
    )
    op.create_index(
        "ix_ao_textbook_record_links_record_id",
        "ao_textbook_record_links",
        ["record_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_ao_textbook_record_links_record_id",
        table_name="ao_textbook_record_links",
    )
    op.drop_index(
        "ix_ao_textbook_record_links_subtopic_ao",
        table_name="ao_textbook_record_links",
    )
    op.drop_index(
        "ix_ao_textbook_objective_links_subtopic_id",
        table_name="ao_textbook_objective_links",
    )
    op.drop_table("ao_textbook_linkage_seed_runs")
    op.drop_table("ao_textbook_record_links")
    op.drop_table("ao_textbook_objective_links")
    op.drop_table("ao_textbook_linkages")
