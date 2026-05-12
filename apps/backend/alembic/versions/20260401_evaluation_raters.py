"""Add evaluation raters and persisted packet ratings.

Revision ID: 20260401_evaluation_raters
Revises: 20260331_research_setup
Create Date: 2026-04-01
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20260401_evaluation_raters"
down_revision = "20260331_research_setup"
branch_labels = None
depends_on = None


def upgrade() -> None:
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    tables = set(inspector.get_table_names())

    if "evaluation_raters" not in tables:
        op.create_table(
            "evaluation_raters",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("rater_id", sa.String(length=64), nullable=False),
            sa.Column("display_name", sa.String(length=128), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
            sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        )

    rater_indexes = {index["name"] for index in inspector.get_indexes("evaluation_raters")}
    if "ix_evaluation_raters_rater_id" not in rater_indexes:
        op.create_index(
            "ix_evaluation_raters_rater_id",
            "evaluation_raters",
            ["rater_id"],
            unique=True,
        )
    if "ix_evaluation_raters_display_name" not in rater_indexes:
        op.create_index(
            "ix_evaluation_raters_display_name",
            "evaluation_raters",
            ["display_name"],
            unique=True,
        )

    if "evaluation_ratings" not in tables:
        op.create_table(
            "evaluation_ratings",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("rating_id", sa.String(length=64), nullable=False),
            sa.Column(
                "evaluation_packet_db_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("evaluation_packets.id"),
                nullable=False,
            ),
            sa.Column(
                "rater_db_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("evaluation_raters.id"),
                nullable=False,
            ),
            sa.Column("hypothesis", sa.String(length=8), nullable=False),
            sa.Column("overall_score", sa.Integer(), nullable=False),
            sa.Column(
                "rubric_scores_json",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=False,
            ),
            sa.Column(
                "notes_json",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=True,
            ),
            sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
            sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
            sa.Column("submitted_at", sa.DateTime(), nullable=True),
            sa.Column("archived_reason", sa.Text(), nullable=True),
            sa.UniqueConstraint(
                "evaluation_packet_db_id",
                "rater_db_id",
                name="uq_evaluation_ratings_packet_rater",
            ),
        )

    rating_indexes = {index["name"] for index in inspector.get_indexes("evaluation_ratings")}
    if "ix_evaluation_ratings_rating_id" not in rating_indexes:
        op.create_index(
            "ix_evaluation_ratings_rating_id",
            "evaluation_ratings",
            ["rating_id"],
            unique=True,
        )
    if "ix_evaluation_ratings_packet_db_id" not in rating_indexes:
        op.create_index(
            "ix_evaluation_ratings_packet_db_id",
            "evaluation_ratings",
            ["evaluation_packet_db_id"],
            unique=False,
        )
    if "ix_evaluation_ratings_rater_db_id" not in rating_indexes:
        op.create_index(
            "ix_evaluation_ratings_rater_db_id",
            "evaluation_ratings",
            ["rater_db_id"],
            unique=False,
        )
    if "ix_evaluation_ratings_hypothesis" not in rating_indexes:
        op.create_index(
            "ix_evaluation_ratings_hypothesis",
            "evaluation_ratings",
            ["hypothesis"],
            unique=False,
        )


def downgrade() -> None:
    op.drop_index("ix_evaluation_ratings_hypothesis", table_name="evaluation_ratings")
    op.drop_index("ix_evaluation_ratings_rater_db_id", table_name="evaluation_ratings")
    op.drop_index("ix_evaluation_ratings_packet_db_id", table_name="evaluation_ratings")
    op.drop_index("ix_evaluation_ratings_rating_id", table_name="evaluation_ratings")
    op.drop_table("evaluation_ratings")
    op.drop_index("ix_evaluation_raters_display_name", table_name="evaluation_raters")
    op.drop_index("ix_evaluation_raters_rater_id", table_name="evaluation_raters")
    op.drop_table("evaluation_raters")
