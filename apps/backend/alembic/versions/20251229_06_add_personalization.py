"""add personalization tables and pack linkage

Revision ID: 20251229_06
Revises: 20251229_05
Create Date: 2025-12-29
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20251229_06"
down_revision = "20251229_05"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("compiler_jobs", sa.Column("student_id", sa.String(length=64), nullable=True))
    op.add_column("compiler_jobs", sa.Column("program_id", sa.String(length=64), nullable=True))
    op.create_index("ix_compiler_jobs_student_id", "compiler_jobs", ["student_id"])

    op.add_column("tutoring_packs", sa.Column("student_id", sa.String(length=64), nullable=True))
    op.add_column("tutoring_packs", sa.Column("program_id", sa.String(length=64), nullable=True))
    op.create_index("ix_tutoring_packs_student_id", "tutoring_packs", ["student_id"])

    op.create_table(
        "student_profiles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("student_id", sa.String(length=64), nullable=False),
        sa.Column("full_name", sa.String(length=128), nullable=False),
        sa.Column("grade", sa.String(length=32), nullable=False),
        sa.Column("track", sa.String(length=64), nullable=False),
        sa.Column("class_id", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index(
        "ix_student_profiles_student_id",
        "student_profiles",
        ["student_id"],
        unique=True,
    )
    op.create_index("ix_student_profiles_grade", "student_profiles", ["grade"])
    op.create_index("ix_student_profiles_track", "student_profiles", ["track"])

    op.create_table(
        "diagnostic_results",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("diagnostic_id", sa.String(length=64), nullable=False),
        sa.Column("student_id", sa.String(length=64), nullable=False),
        sa.Column(
            "plan_version_id",
            sa.String(length=64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=False,
        ),
        sa.Column("results_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index(
        "ix_diagnostic_results_diagnostic_id",
        "diagnostic_results",
        ["diagnostic_id"],
        unique=True,
    )
    op.create_index("ix_diagnostic_results_student_id", "diagnostic_results", ["student_id"])
    op.create_index(
        "ix_diagnostic_results_plan_version_id",
        "diagnostic_results",
        ["plan_version_id"],
    )

    op.create_table(
        "tutoring_programs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("program_id", sa.String(length=64), nullable=False),
        sa.Column("student_id", sa.String(length=64), nullable=False),
        sa.Column(
            "plan_version_id",
            sa.String(length=64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=False,
        ),
        sa.Column("program_ir_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'draft'"), nullable=False
        ),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index(
        "ix_tutoring_programs_program_id",
        "tutoring_programs",
        ["program_id"],
        unique=True,
    )
    op.create_index("ix_tutoring_programs_student_id", "tutoring_programs", ["student_id"])
    op.create_index(
        "ix_tutoring_programs_plan_version_id",
        "tutoring_programs",
        ["plan_version_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_tutoring_programs_plan_version_id", table_name="tutoring_programs")
    op.drop_index("ix_tutoring_programs_student_id", table_name="tutoring_programs")
    op.drop_index("ix_tutoring_programs_program_id", table_name="tutoring_programs")
    op.drop_table("tutoring_programs")

    op.drop_index("ix_diagnostic_results_plan_version_id", table_name="diagnostic_results")
    op.drop_index("ix_diagnostic_results_student_id", table_name="diagnostic_results")
    op.drop_index("ix_diagnostic_results_diagnostic_id", table_name="diagnostic_results")
    op.drop_table("diagnostic_results")

    op.drop_index("ix_student_profiles_track", table_name="student_profiles")
    op.drop_index("ix_student_profiles_grade", table_name="student_profiles")
    op.drop_index("ix_student_profiles_student_id", table_name="student_profiles")
    op.drop_table("student_profiles")

    op.drop_index("ix_tutoring_packs_student_id", table_name="tutoring_packs")
    op.drop_column("tutoring_packs", "program_id")
    op.drop_column("tutoring_packs", "student_id")

    op.drop_index("ix_compiler_jobs_student_id", table_name="compiler_jobs")
    op.drop_column("compiler_jobs", "program_id")
    op.drop_column("compiler_jobs", "student_id")
