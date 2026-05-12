"""remove_class_id_from_workspaces

Revision ID: 5e31d10995af
Revises: d4ef49a02252
Create Date: 2025-12-30 22:47:25.035468

"""

from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "5e31d10995af"
down_revision: Union[str, None] = "d4ef49a02252"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_index(op.f("ix_courses_teacher_id"), table_name="teacher_workspaces")
    op.drop_index(op.f("ix_teacher_workspaces_class_id"), table_name="teacher_workspaces")
    op.drop_constraint(
        op.f("teacher_workspaces_class_id_fkey"), "teacher_workspaces", type_="foreignkey"
    )
    op.drop_column("teacher_workspaces", "grade_level")
    op.drop_column("teacher_workspaces", "name")
    op.drop_column("teacher_workspaces", "subject")
    op.drop_column("teacher_workspaces", "track")
    op.drop_column("teacher_workspaces", "class_id")


def downgrade() -> None:
    op.add_column(
        "teacher_workspaces", sa.Column("class_id", sa.UUID(), autoincrement=False, nullable=True)
    )
    op.add_column(
        "teacher_workspaces",
        sa.Column("track", sa.VARCHAR(length=64), autoincrement=False, nullable=True),
    )
    op.add_column(
        "teacher_workspaces",
        sa.Column("subject", sa.VARCHAR(length=64), autoincrement=False, nullable=True),
    )
    op.add_column(
        "teacher_workspaces",
        sa.Column("name", sa.VARCHAR(length=128), autoincrement=False, nullable=False),
    )
    op.add_column(
        "teacher_workspaces",
        sa.Column("grade_level", sa.VARCHAR(length=32), autoincrement=False, nullable=True),
    )
    op.create_foreign_key(
        op.f("teacher_workspaces_class_id_fkey"),
        "teacher_workspaces",
        "classes",
        ["class_id"],
        ["id"],
    )
    op.create_index(
        op.f("ix_teacher_workspaces_class_id"), "teacher_workspaces", ["class_id"], unique=False
    )
    op.create_index(
        op.f("ix_courses_teacher_id"), "teacher_workspaces", ["teacher_id"], unique=False
    )
    op.alter_column(
        "lesson_plans",
        "content_json",
        existing_type=postgresql.JSONB(astext_type=sa.Text()),
        nullable=True,
    )
    op.alter_column("lesson_plans", "lesson_id", existing_type=sa.UUID(), nullable=True)
    op.drop_index(op.f("ix_curriculum_topics_topic_key"), table_name="curriculum_topics")
    op.create_unique_constraint(
        op.f("uq_curriculum_topics_topic_key"),
        "curriculum_topics",
        ["topic_key"],
        postgresql_nulls_not_distinct=False,
    )
    op.drop_index(op.f("ix_curriculum_subtopics_subtopic_id"), table_name="curriculum_subtopics")
    op.create_unique_constraint(
        op.f("uq_curriculum_subtopics_subtopic_id"),
        "curriculum_subtopics",
        ["subtopic_id"],
        postgresql_nulls_not_distinct=False,
    )
