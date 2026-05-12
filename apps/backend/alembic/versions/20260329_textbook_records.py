"""Add record-level textbook tables and remove obsolete section tables.

Revision ID: 20260329_textbook_records
Revises: 20260301_session_plan
Create Date: 2026-03-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "20260329_textbook_records"
down_revision = "20260301_session_plan"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "textbook_packets",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("packet_id", sa.String(length=64), nullable=False),
        sa.Column("source_response_path", sa.Text(), nullable=False),
        sa.Column("source_packet_manifest", sa.Text(), nullable=True),
        sa.Column("record_count", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("packet_id", name="uq_textbook_packets_packet_id"),
    )

    op.create_table(
        "textbook_records",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("record_id", sa.String(length=128), nullable=False),
        sa.Column("packet_id", sa.String(length=64), nullable=False),
        sa.Column("record_type", sa.String(length=64), nullable=False),
        sa.Column("parent_block_id", sa.String(length=128), nullable=True),
        sa.Column("chapter_id", sa.String(length=64), nullable=True),
        sa.Column("chapter_title", sa.Text(), nullable=True),
        sa.Column("heading_path", JSONB, nullable=True),
        sa.Column("source_html_path", sa.Text(), nullable=True),
        sa.Column("source_anchor_id", sa.String(length=128), nullable=True),
        sa.Column("source_type_guess", sa.String(length=64), nullable=True),
        sa.Column("raw_html", sa.Text(), nullable=True),
        sa.Column("prompt_text", sa.Text(), nullable=True),
        sa.Column("answer_text", sa.Text(), nullable=True),
        sa.Column("content_text", sa.Text(), nullable=True),
        sa.Column("retrieval_text", sa.Text(), nullable=False),
        sa.Column("visibility_default", sa.String(length=32), nullable=True),
        sa.Column("asset_refs", JSONB, nullable=True),
        sa.Column("llm_review_status", sa.String(length=64), nullable=True),
        sa.Column("llm_review_notes", JSONB, nullable=True),
        sa.Column("primary_subtopic_id", sa.String(length=200), nullable=False),
        sa.Column("link_status", sa.String(length=32), nullable=False),
        sa.Column("link_notes", JSONB, nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "link_status IN ('linked', 'ambiguous', 'unlinked')",
            name="ck_textbook_records_link_status",
        ),
        sa.CheckConstraint(
            "visibility_default IS NULL OR visibility_default IN ('visible', 'hidden', 'none')",
            name="ck_textbook_records_visibility_default",
        ),
        sa.ForeignKeyConstraint(
            ["packet_id"],
            ["textbook_packets.packet_id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["primary_subtopic_id"],
            ["curriculum_subtopics.subtopic_id"],
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint("record_id", name="uq_textbook_records_record_id"),
    )

    op.create_table(
        "textbook_record_subtopics",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("record_id", sa.String(length=128), nullable=False),
        sa.Column("subtopic_id", sa.String(length=200), nullable=False),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(
            ["record_id"],
            ["textbook_records.record_id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["subtopic_id"],
            ["curriculum_subtopics.subtopic_id"],
            ondelete="RESTRICT",
        ),
        sa.UniqueConstraint(
            "record_id",
            "subtopic_id",
            name="uq_textbook_record_subtopics_record_subtopic",
        ),
    )

    op.create_table(
        "textbook_seed_runs",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("seed_name", sa.String(length=128), nullable=False),
        sa.Column("source_manifest_path", sa.Text(), nullable=False),
        sa.Column("source_record_count", sa.Integer(), nullable=False),
        sa.Column(
            "inserted_packet_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "inserted_record_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "inserted_link_count",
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
            name="ck_textbook_seed_runs_status",
        ),
    )

    op.create_index(
        "ix_textbook_records_packet_id", "textbook_records", ["packet_id"], unique=False
    )
    op.create_index(
        "ix_textbook_records_record_type",
        "textbook_records",
        ["record_type"],
        unique=False,
    )
    op.create_index(
        "ix_textbook_records_primary_subtopic_id",
        "textbook_records",
        ["primary_subtopic_id"],
        unique=False,
    )
    op.create_index(
        "ix_textbook_record_subtopics_record_id",
        "textbook_record_subtopics",
        ["record_id"],
        unique=False,
    )
    op.create_index(
        "ix_textbook_record_subtopics_subtopic_id",
        "textbook_record_subtopics",
        ["subtopic_id"],
        unique=False,
    )
    op.create_index(
        "ix_textbook_record_subtopics_subtopic_primary",
        "textbook_record_subtopics",
        ["subtopic_id", "is_primary"],
        unique=False,
    )

    op.drop_table("subtopic_textbook_mappings")
    op.drop_table("textbook_sections")


def downgrade() -> None:
    op.create_table(
        "textbook_sections",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("source_id", sa.String(length=64), nullable=False),
        sa.Column("section_ref", sa.String(length=128), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("page_start", sa.Integer(), nullable=True),
        sa.Column("page_end", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["source_id"], ["reference_materials.source_id"]),
    )

    op.create_table(
        "subtopic_textbook_mappings",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            primary_key=True,
            nullable=False,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("subtopic_id", sa.String(length=64), nullable=False),
        sa.Column("section_id", UUID(as_uuid=True), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("confirmed_by", sa.String(length=128), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["section_id"], ["textbook_sections.id"]),
        sa.ForeignKeyConstraint(["subtopic_id"], ["curriculum_subtopics.subtopic_id"]),
    )

    op.drop_index(
        "ix_textbook_record_subtopics_subtopic_primary", table_name="textbook_record_subtopics"
    )
    op.drop_index(
        "ix_textbook_record_subtopics_subtopic_id", table_name="textbook_record_subtopics"
    )
    op.drop_index("ix_textbook_record_subtopics_record_id", table_name="textbook_record_subtopics")
    op.drop_index("ix_textbook_records_primary_subtopic_id", table_name="textbook_records")
    op.drop_index("ix_textbook_records_record_type", table_name="textbook_records")
    op.drop_index("ix_textbook_records_packet_id", table_name="textbook_records")

    op.drop_table("textbook_seed_runs")
    op.drop_table("textbook_record_subtopics")
    op.drop_table("textbook_records")
    op.drop_table("textbook_packets")
