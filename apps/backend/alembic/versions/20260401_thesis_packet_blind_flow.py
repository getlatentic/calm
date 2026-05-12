"""Make evaluation packets thesis-faithful scoring units.

Revision ID: 20260401_packet_flow
Revises: 20260401_evaluation_raters
Create Date: 2026-04-01
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20260401_packet_flow"
down_revision = "20260401_evaluation_raters"
branch_labels = None
depends_on = None


def _table_names(inspector: sa.Inspector) -> set[str]:
    return set(inspector.get_table_names())


def _column_names(inspector: sa.Inspector, table_name: str) -> set[str]:
    return {column["name"] for column in inspector.get_columns(table_name)}


def _index_names(inspector: sa.Inspector, table_name: str) -> set[str]:
    return {
        index_name
        for index in inspector.get_indexes(table_name)
        if (index_name := index["name"]) is not None
    }


def upgrade() -> None:
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    tables = _table_names(inspector)

    if "evaluation_packets" not in tables:
        op.create_table(
            "evaluation_packets",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("evaluation_packet_id", sa.String(length=64), nullable=False),
            sa.Column(
                "execution_db_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("experiment_executions.id"),
                nullable=False,
            ),
            sa.Column("packet_code", sa.String(length=64), nullable=False),
            sa.Column("hypothesis", sa.String(length=8), nullable=False),
            sa.Column("status", sa.String(length=16), nullable=False),
            sa.Column("primary_condition_run_id", sa.String(length=64), nullable=False),
            sa.Column("experiment_focal_case_id", sa.String(length=64), nullable=True),
            sa.Column(
                "export_refs_json",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=True,
            ),
            sa.Column(
                "condition_run_ids_json",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=False,
            ),
            sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
            sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        )
        inspector = sa.inspect(connection)
        tables = _table_names(inspector)

    if "evaluation_packets" in tables:
        packet_columns = _column_names(inspector, "evaluation_packets")
        if "primary_condition_run_id" not in packet_columns:
            op.add_column(
                "evaluation_packets",
                sa.Column("primary_condition_run_id", sa.String(length=64), nullable=True),
            )
            connection.execute(
                sa.text(
                    """
                    UPDATE evaluation_packets
                    SET primary_condition_run_id = condition_run_ids_json ->> 0
                    WHERE primary_condition_run_id IS NULL
                    """
                )
            )
            missing_primary_count = connection.execute(
                sa.text(
                    """
                    SELECT count(*)
                    FROM evaluation_packets
                    WHERE primary_condition_run_id IS NULL
                    """
                )
            ).scalar_one()
            if missing_primary_count:
                raise RuntimeError(
                    "evaluation_packets contains rows that cannot be converted to "
                    "packet-scoped primary condition runs"
                )
            op.alter_column(
                "evaluation_packets",
                "primary_condition_run_id",
                existing_type=sa.String(length=64),
                nullable=False,
            )

        if "experiment_focal_case_id" not in packet_columns:
            op.add_column(
                "evaluation_packets",
                sa.Column("experiment_focal_case_id", sa.String(length=64), nullable=True),
            )

        inspector = sa.inspect(connection)
        packet_indexes = _index_names(inspector, "evaluation_packets")
        if "ix_evaluation_packets_evaluation_packet_id" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_evaluation_packet_id",
                "evaluation_packets",
                ["evaluation_packet_id"],
                unique=True,
            )
        if "ix_evaluation_packets_execution_db_id" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_execution_db_id",
                "evaluation_packets",
                ["execution_db_id"],
                unique=False,
            )
        if "ix_evaluation_packets_packet_code" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_packet_code",
                "evaluation_packets",
                ["packet_code"],
                unique=True,
            )
        if "ix_evaluation_packets_hypothesis" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_hypothesis",
                "evaluation_packets",
                ["hypothesis"],
                unique=False,
            )
        if "ix_evaluation_packets_status" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_status",
                "evaluation_packets",
                ["status"],
                unique=False,
            )
        if "ix_evaluation_packets_primary_condition_run_id" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_primary_condition_run_id",
                "evaluation_packets",
                ["primary_condition_run_id"],
                unique=False,
            )
        if "ix_evaluation_packets_experiment_focal_case_id" not in packet_indexes:
            op.create_index(
                "ix_evaluation_packets_experiment_focal_case_id",
                "evaluation_packets",
                ["experiment_focal_case_id"],
                unique=False,
            )

    if "evaluation_ratings" not in tables:
        return

    rating_columns = _column_names(inspector, "evaluation_ratings")
    if "section_scores_json" not in rating_columns:
        op.add_column(
            "evaluation_ratings",
            sa.Column(
                "section_scores_json",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=True,
            ),
        )
    if "diagnostic_scores_json" not in rating_columns:
        op.add_column(
            "evaluation_ratings",
            sa.Column(
                "diagnostic_scores_json",
                postgresql.JSONB(astext_type=sa.Text()),
                nullable=True,
            ),
        )
    op.alter_column(
        "evaluation_ratings",
        "overall_score",
        existing_type=sa.Integer(),
        type_=sa.Float(),
        existing_nullable=False,
    )


def downgrade() -> None:
    connection = op.get_bind()
    inspector = sa.inspect(connection)
    tables = _table_names(inspector)

    if "evaluation_ratings" in tables:
        rating_columns = _column_names(inspector, "evaluation_ratings")
        if "diagnostic_scores_json" in rating_columns:
            op.drop_column("evaluation_ratings", "diagnostic_scores_json")
        if "section_scores_json" in rating_columns:
            op.drop_column("evaluation_ratings", "section_scores_json")
        op.alter_column(
            "evaluation_ratings",
            "overall_score",
            existing_type=sa.Float(),
            type_=sa.Integer(),
            existing_nullable=False,
        )

    inspector = sa.inspect(connection)
    if "evaluation_packets" not in _table_names(inspector):
        return

    packet_indexes = _index_names(inspector, "evaluation_packets")
    if "ix_evaluation_packets_experiment_focal_case_id" in packet_indexes:
        op.drop_index(
            "ix_evaluation_packets_experiment_focal_case_id",
            table_name="evaluation_packets",
        )
    if "ix_evaluation_packets_primary_condition_run_id" in packet_indexes:
        op.drop_index(
            "ix_evaluation_packets_primary_condition_run_id",
            table_name="evaluation_packets",
        )

    packet_columns = _column_names(inspector, "evaluation_packets")
    if "experiment_focal_case_id" in packet_columns:
        op.drop_column("evaluation_packets", "experiment_focal_case_id")
    if "primary_condition_run_id" in packet_columns:
        op.drop_column("evaluation_packets", "primary_condition_run_id")
