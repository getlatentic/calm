"""Remove session_id FK from LessonPlan

Revision ID: acc454e0f566
Revises: b8c2bf01aad1
Create Date: 2025-12-31 01:08:16.102190

"""

from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "acc454e0f566"
down_revision: Union[str, None] = "b8c2bf01aad1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint(op.f("lesson_plans_session_id_fkey"), "lesson_plans", type_="foreignkey")


def downgrade() -> None:
    op.create_foreign_key(
        op.f("lesson_plans_session_id_fkey"),
        "lesson_plans",
        "class_sessions",
        ["session_id"],
        ["session_id"],
    )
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
