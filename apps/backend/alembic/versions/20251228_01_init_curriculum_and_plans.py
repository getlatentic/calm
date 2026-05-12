"""init curriculum and plans

Revision ID: 20251228_01
Revises:
Create Date: 2025-12-28
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20251228_01"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "curriculum_topics",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("topic_key", sa.String(length=64), nullable=False),
        sa.Column("subject", sa.String(length=128), nullable=False),
        sa.Column("track", sa.String(length=64), nullable=False),
        sa.Column("grade", sa.String(length=32), nullable=False),
        sa.Column("term", sa.String(length=32), nullable=False),
        sa.Column("week", sa.Integer(), nullable=False),
        sa.Column("topic", sa.String(length=256), nullable=False),
        sa.Column("general_objectives", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("topic_key", name="uq_curriculum_topics_topic_key"),
    )
    op.create_index("ix_curriculum_topics_subject", "curriculum_topics", ["subject"])
    op.create_index("ix_curriculum_topics_track", "curriculum_topics", ["track"])
    op.create_index("ix_curriculum_topics_grade", "curriculum_topics", ["grade"])
    op.create_index("ix_curriculum_topics_term", "curriculum_topics", ["term"])
    op.create_index("ix_curriculum_topics_week", "curriculum_topics", ["week"])

    op.create_table(
        "curriculum_subtopics",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("subtopic_id", sa.String(length=64), nullable=False),
        sa.Column("topic_key", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=256), nullable=False),
        sa.Column("objectives", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(
            ["topic_key"],
            ["curriculum_topics.topic_key"],
            name="fk_subtopics_topic_key",
        ),
        sa.UniqueConstraint("subtopic_id", name="uq_curriculum_subtopics_subtopic_id"),
    )
    op.create_index("ix_curriculum_subtopics_topic_key", "curriculum_subtopics", ["topic_key"])

    op.create_table(
        "class_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("session_id", sa.String(length=64), nullable=False),
        sa.Column("topic_key", sa.String(length=64), nullable=False),
        sa.Column("subtopic_id", sa.String(length=64), nullable=False),
        sa.Column("subject", sa.String(length=128), nullable=False),
        sa.Column("track", sa.String(length=64), nullable=False),
        sa.Column("grade", sa.String(length=32), nullable=False),
        sa.Column("term", sa.String(length=32), nullable=False),
        sa.Column("week", sa.Integer(), nullable=False),
        sa.Column("day_index", sa.Integer(), nullable=False),
        sa.Column("sequence_in_topic", sa.Integer(), nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column("session_objectives", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(
            ["topic_key"],
            ["curriculum_topics.topic_key"],
            name="fk_sessions_topic_key",
        ),
        sa.ForeignKeyConstraint(
            ["subtopic_id"],
            ["curriculum_subtopics.subtopic_id"],
            name="fk_sessions_subtopic_id",
        ),
        sa.UniqueConstraint("session_id", name="uq_class_sessions_session_id"),
    )
    op.create_index("ix_class_sessions_topic_key", "class_sessions", ["topic_key"])
    op.create_index("ix_class_sessions_subtopic_id", "class_sessions", ["subtopic_id"])
    op.create_index("ix_class_sessions_subject", "class_sessions", ["subject"])
    op.create_index("ix_class_sessions_track", "class_sessions", ["track"])
    op.create_index("ix_class_sessions_grade", "class_sessions", ["grade"])
    op.create_index("ix_class_sessions_term", "class_sessions", ["term"])
    op.create_index("ix_class_sessions_week", "class_sessions", ["week"])

    op.create_table(
        "reference_materials",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("source_id", sa.String(length=64), nullable=False),
        sa.Column("type", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=256), nullable=False),
        sa.Column("subject", sa.String(length=128), nullable=False),
        sa.Column("track", sa.String(length=64), nullable=False),
        sa.Column("grade", sa.String(length=32), nullable=False),
        sa.Column("license", sa.String(length=64), nullable=False),
        sa.Column("topics", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("chunk_refs", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.UniqueConstraint("source_id", name="uq_reference_materials_source_id"),
    )
    op.create_index("ix_reference_materials_subject", "reference_materials", ["subject"])
    op.create_index("ix_reference_materials_track", "reference_materials", ["track"])
    op.create_index("ix_reference_materials_grade", "reference_materials", ["grade"])

    op.create_table(
        "lesson_plans",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("plan_id", sa.String(length=64), nullable=False),
        sa.Column("session_id", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=256), nullable=False),
        sa.Column("subject", sa.String(length=128), nullable=False),
        sa.Column("track", sa.String(length=64), nullable=False),
        sa.Column("grade", sa.String(length=32), nullable=False),
        sa.Column("created_by", sa.String(length=128), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["session_id"],
            ["class_sessions.session_id"],
            name="fk_lesson_plans_session_id",
        ),
        sa.UniqueConstraint("plan_id", name="uq_lesson_plans_plan_id"),
    )
    op.create_index("ix_lesson_plans_session_id", "lesson_plans", ["session_id"])
    op.create_index("ix_lesson_plans_subject", "lesson_plans", ["subject"])
    op.create_index("ix_lesson_plans_track", "lesson_plans", ["track"])
    op.create_index("ix_lesson_plans_grade", "lesson_plans", ["grade"])

    op.create_table(
        "plan_versions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("version_id", sa.String(length=64), nullable=False),
        sa.Column("plan_id", sa.String(length=64), nullable=False),
        sa.Column("source_type", sa.String(length=32), nullable=False),
        sa.Column("parent_version_id", sa.String(length=64), nullable=True),
        sa.Column("lesson_plan_text_ref", sa.String(length=256), nullable=False),
        sa.Column("plan_ir_ref", sa.String(length=256), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["plan_id"], ["lesson_plans.plan_id"], name="fk_plan_versions_plan_id"
        ),
        sa.UniqueConstraint("version_id", name="uq_plan_versions_version_id"),
    )
    op.create_index("ix_plan_versions_plan_id", "plan_versions", ["plan_id"])


def downgrade() -> None:
    op.drop_index("ix_plan_versions_plan_id", table_name="plan_versions")
    op.drop_table("plan_versions")

    op.drop_index("ix_lesson_plans_grade", table_name="lesson_plans")
    op.drop_index("ix_lesson_plans_track", table_name="lesson_plans")
    op.drop_index("ix_lesson_plans_subject", table_name="lesson_plans")
    op.drop_index("ix_lesson_plans_session_id", table_name="lesson_plans")
    op.drop_table("lesson_plans")

    op.drop_index("ix_reference_materials_grade", table_name="reference_materials")
    op.drop_index("ix_reference_materials_track", table_name="reference_materials")
    op.drop_index("ix_reference_materials_subject", table_name="reference_materials")
    op.drop_table("reference_materials")

    op.drop_index("ix_class_sessions_week", table_name="class_sessions")
    op.drop_index("ix_class_sessions_term", table_name="class_sessions")
    op.drop_index("ix_class_sessions_grade", table_name="class_sessions")
    op.drop_index("ix_class_sessions_track", table_name="class_sessions")
    op.drop_index("ix_class_sessions_subject", table_name="class_sessions")
    op.drop_index("ix_class_sessions_subtopic_id", table_name="class_sessions")
    op.drop_index("ix_class_sessions_topic_key", table_name="class_sessions")
    op.drop_table("class_sessions")

    op.drop_index("ix_curriculum_subtopics_topic_key", table_name="curriculum_subtopics")
    op.drop_table("curriculum_subtopics")

    op.drop_index("ix_curriculum_topics_week", table_name="curriculum_topics")
    op.drop_index("ix_curriculum_topics_term", table_name="curriculum_topics")
    op.drop_index("ix_curriculum_topics_grade", table_name="curriculum_topics")
    op.drop_index("ix_curriculum_topics_track", table_name="curriculum_topics")
    op.drop_index("ix_curriculum_topics_subject", table_name="curriculum_topics")
    op.drop_table("curriculum_topics")
