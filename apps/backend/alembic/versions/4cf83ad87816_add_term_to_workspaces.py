"""add_term_to_workspaces

Revision ID: 4cf83ad87816
Revises: 5e31d10995af
Create Date: 2025-12-30 22:54:50.945788

"""

from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "4cf83ad87816"
down_revision: Union[str, None] = "5e31d10995af"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("teacher_workspaces", sa.Column("term", sa.String(length=64), nullable=True))


def downgrade() -> None:
    op.drop_column("teacher_workspaces", "term")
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
