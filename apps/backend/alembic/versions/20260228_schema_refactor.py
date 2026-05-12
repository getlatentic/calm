"""Schema refactor: rename tables/columns, drop dead tables, add new tables, fix FKs.

Revision ID: 20260228_schema_refactor
Revises: 63a9db67c8d3
Create Date: 2026-02-28
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "20260228_schema_refactor"
down_revision = "63a9db67c8d3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── Step 1: Drop dead tables ──
    op.drop_table("assessments")
    op.drop_table("personalized_content")
    op.drop_table("delivery_lesson_plans")

    # ── Step 2: Rename tables ──
    op.rename_table("schemes_of_work", "term_class_subjects")
    op.rename_table("syllabus_weeks", "scheme_of_work")
    op.rename_table("syllabus_days", "lesson_periods")
    op.rename_table("lessons", "lesson_deliveries")
    op.rename_table("tutoring_packs", "study_packs")
    op.rename_table("diagnostic_results", "exit_ticket_submissions")
    op.rename_table("tutoring_programs", "personalization_programs")

    # ── Step 3: Rename columns ──
    # curriculum_subtopics: objectives → performance_objectives
    op.alter_column("curriculum_subtopics", "objectives", new_column_name="performance_objectives")

    # lesson_periods (was syllabus_days): sub_topic → subtopic_title
    op.alter_column("lesson_periods", "sub_topic", new_column_name="subtopic_title")

    # lesson_periods: day_number → period_number
    op.alter_column("lesson_periods", "day_number", new_column_name="period_number")

    # lesson_periods: week_id → scheme_of_work_id
    op.alter_column("lesson_periods", "week_id", new_column_name="scheme_of_work_id")

    # scheme_of_work (was syllabus_weeks): scheme_id → term_class_subject_id
    op.alter_column("scheme_of_work", "scheme_id", new_column_name="term_class_subject_id")

    # ── Step 4: Add columns on existing tables ──

    # 4a. Create curriculum_themes table (needed before theme_id FK)
    op.create_table(
        "curriculum_themes",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column("theme_key", sa.String(64), unique=True, nullable=False),
        sa.Column("title", sa.String(256), nullable=False),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    # 4b. curriculum_topics: add theme_id FK
    op.add_column("curriculum_topics", sa.Column("theme_id", UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_curriculum_topics_theme_id",
        "curriculum_topics",
        "curriculum_themes",
        ["theme_id"],
        ["id"],
    )

    # 4c. curriculum_subtopics: add NERDC fields
    op.add_column("curriculum_subtopics", sa.Column("teacher_activities", JSONB, nullable=True))
    op.add_column("curriculum_subtopics", sa.Column("student_activities", JSONB, nullable=True))
    op.add_column(
        "curriculum_subtopics", sa.Column("teaching_learning_materials", JSONB, nullable=True)
    )
    op.add_column("curriculum_subtopics", sa.Column("evaluation_guide", JSONB, nullable=True))

    # 4d. scheme_of_work: rename topic → title
    op.alter_column(
        "scheme_of_work",
        "topic",
        new_column_name="title",
    )

    # 4e. lesson_periods: add subtopic_id FK, drop subtopic_title & description
    op.add_column("lesson_periods", sa.Column("subtopic_id", sa.String(64), nullable=True))
    op.create_foreign_key(
        "fk_lesson_periods_subtopic_id",
        "lesson_periods",
        "curriculum_subtopics",
        ["subtopic_id"],
        ["subtopic_id"],
    )
    op.drop_column("lesson_periods", "subtopic_title")
    op.drop_column("lesson_periods", "description")

    # 4f. study_packs: add orphaned column
    op.add_column(
        "study_packs",
        sa.Column("orphaned", sa.Boolean, server_default=sa.text("false"), nullable=False),
    )

    # 4g. lesson_deliveries: add new columns
    op.add_column(
        "lesson_deliveries", sa.Column("lesson_period_id", UUID(as_uuid=True), nullable=True)
    )
    op.add_column("lesson_deliveries", sa.Column("plan_version_id", sa.String(64), nullable=True))
    op.add_column(
        "lesson_deliveries", sa.Column("teacher_workspace_id", UUID(as_uuid=True), nullable=True)
    )
    op.add_column("lesson_deliveries", sa.Column("delivered_on", sa.Date, nullable=True))
    op.add_column("lesson_deliveries", sa.Column("notes", sa.Text, nullable=True))

    # ── Step 5: Mark orphaned packs, fix FKs ──

    # 5a. Mark orphaned study packs
    op.execute("""
        UPDATE study_packs SET orphaned = true
        WHERE plan_version_id NOT IN (SELECT version_id FROM plan_versions)
    """)

    # 5b. Add FK constraints
    # study_packs.plan_version_id → plan_versions.version_id (partial: non-orphaned only)
    # Use NOT VALID + VALIDATE pattern for safety
    op.execute("""
        ALTER TABLE study_packs
        ADD CONSTRAINT fk_study_packs_plan_version_id
        FOREIGN KEY (plan_version_id)
        REFERENCES plan_versions(version_id)
        NOT VALID
    """)
    op.execute("""
        DELETE FROM study_packs WHERE orphaned = true
    """)
    op.execute("""
        ALTER TABLE study_packs VALIDATE CONSTRAINT fk_study_packs_plan_version_id
    """)

    # compiler_jobs.plan_version_id → plan_versions.version_id
    op.execute("""
        DELETE FROM compiler_jobs
        WHERE plan_version_id IS NOT NULL
          AND plan_version_id NOT IN (SELECT version_id FROM plan_versions)
    """)
    op.create_foreign_key(
        "fk_compiler_jobs_plan_version_id",
        "compiler_jobs",
        "plan_versions",
        ["plan_version_id"],
        ["version_id"],
    )

    # exit_ticket_submissions.plan_version_id → plan_versions.version_id
    op.execute("""
        DELETE FROM exit_ticket_submissions
        WHERE plan_version_id IS NOT NULL
          AND plan_version_id NOT IN (SELECT version_id FROM plan_versions)
    """)
    op.create_foreign_key(
        "fk_exit_ticket_submissions_plan_version_id",
        "exit_ticket_submissions",
        "plan_versions",
        ["plan_version_id"],
        ["version_id"],
    )

    # personalization_programs.plan_version_id → plan_versions.version_id
    op.execute("""
        DELETE FROM personalization_programs
        WHERE plan_version_id IS NOT NULL
          AND plan_version_id NOT IN (SELECT version_id FROM plan_versions)
    """)
    op.create_foreign_key(
        "fk_personalization_programs_plan_version_id",
        "personalization_programs",
        "plan_versions",
        ["plan_version_id"],
        ["version_id"],
    )

    # personalization_programs.student_id → student_profiles.student_id
    op.execute("""
        DELETE FROM personalization_programs
        WHERE student_id IS NOT NULL
          AND student_id NOT IN (SELECT student_id FROM student_profiles)
    """)
    op.create_foreign_key(
        "fk_personalization_programs_student_id",
        "personalization_programs",
        "student_profiles",
        ["student_id"],
        ["student_id"],
    )

    # terms.academic_year_id → academic_years.id
    op.create_foreign_key(
        "fk_terms_academic_year_id",
        "terms",
        "academic_years",
        ["academic_year_id"],
        ["id"],
    )

    # lesson_deliveries FKs
    op.create_foreign_key(
        "fk_lesson_deliveries_lesson_period_id",
        "lesson_deliveries",
        "lesson_periods",
        ["lesson_period_id"],
        ["id"],
    )
    op.create_foreign_key(
        "fk_lesson_deliveries_plan_version_id",
        "lesson_deliveries",
        "plan_versions",
        ["plan_version_id"],
        ["version_id"],
    )
    op.create_foreign_key(
        "fk_lesson_deliveries_teacher_workspace_id",
        "lesson_deliveries",
        "teacher_workspaces",
        ["teacher_workspace_id"],
        ["id"],
    )

    # ── Step 6: Create new tables ──

    op.create_table(
        "knowledge_components",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column("kc_code", sa.String(64), unique=True, nullable=False),
        sa.Column(
            "subtopic_id",
            sa.String(64),
            sa.ForeignKey("curriculum_subtopics.subtopic_id"),
            nullable=False,
        ),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("bloom_level", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    op.create_table(
        "lesson_notes",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column(
            "subtopic_id",
            sa.String(64),
            sa.ForeignKey("curriculum_subtopics.subtopic_id"),
            nullable=False,
        ),
        sa.Column(
            "plan_version_id",
            sa.String(64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=True,
        ),
        sa.Column("content_markdown", sa.Text, nullable=False),
        sa.Column("provenance", JSONB, nullable=True),
        sa.Column("teacher_additions", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    op.create_table(
        "textbook_sections",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column(
            "source_id",
            sa.String(64),
            sa.ForeignKey("reference_materials.source_id"),
            nullable=False,
        ),
        sa.Column("section_ref", sa.String(128), nullable=False),
        sa.Column("title", sa.Text, nullable=False),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("page_start", sa.Integer, nullable=True),
        sa.Column("page_end", sa.Integer, nullable=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    op.create_table(
        "subtopic_textbook_mappings",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column(
            "subtopic_id",
            sa.String(64),
            sa.ForeignKey("curriculum_subtopics.subtopic_id"),
            nullable=False,
        ),
        sa.Column(
            "section_id", UUID(as_uuid=True), sa.ForeignKey("textbook_sections.id"), nullable=False
        ),
        sa.Column("confidence", sa.Float, nullable=True),
        sa.Column("confirmed_by", sa.String(128), nullable=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    op.create_table(
        "exit_ticket_items",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column(
            "subtopic_id",
            sa.String(64),
            sa.ForeignKey("curriculum_subtopics.subtopic_id"),
            nullable=False,
        ),
        sa.Column(
            "knowledge_component_id",
            UUID(as_uuid=True),
            sa.ForeignKey("knowledge_components.id"),
            nullable=True,
        ),
        sa.Column(
            "plan_version_id",
            sa.String(64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=False,
        ),
        sa.Column("stem", sa.Text, nullable=False),
        sa.Column("correct_option", sa.String(16), nullable=False),
        sa.Column("options", JSONB, nullable=False),
        sa.Column("difficulty", sa.String(32), nullable=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    op.create_table(
        "student_item_responses",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column(
            "item_id", UUID(as_uuid=True), sa.ForeignKey("exit_ticket_items.id"), nullable=False
        ),
        sa.Column(
            "student_id",
            sa.String(64),
            sa.ForeignKey("student_profiles.student_id"),
            nullable=False,
        ),
        sa.Column(
            "lesson_delivery_id",
            UUID(as_uuid=True),
            sa.ForeignKey("lesson_deliveries.id"),
            nullable=True,
        ),
        sa.Column("choice", sa.String(16), nullable=False),
        sa.Column("is_correct", sa.Boolean, nullable=False),
        sa.Column("score", sa.Float, nullable=False),
        sa.Column("submitted_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    op.create_table(
        "subtopic_mastery_states",
        sa.Column(
            "id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")
        ),
        sa.Column(
            "student_id",
            sa.String(64),
            sa.ForeignKey("student_profiles.student_id"),
            nullable=False,
        ),
        sa.Column(
            "subtopic_id",
            sa.String(64),
            sa.ForeignKey("curriculum_subtopics.subtopic_id"),
            nullable=False,
        ),
        sa.Column(
            "plan_version_id",
            sa.String(64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=False,
        ),
        sa.Column("mastery_score", sa.Float, nullable=False),
        sa.Column("policy", sa.String(32), nullable=False),
        sa.Column("diagnosed_misconceptions", JSONB, nullable=True),
        sa.Column("item_count", sa.Integer, nullable=False),
        sa.Column("computed_at", sa.DateTime, server_default=sa.text("now()"), nullable=False),
    )

    # ── Step 7: Rename JSONB key in plan_versions ──
    op.execute("""
        UPDATE plan_versions
        SET plan_ir_json = plan_ir_json - 'misconceptions'
            || jsonb_build_object('anticipated_misconceptions',
                                  plan_ir_json->'misconceptions')
        WHERE plan_ir_json ? 'misconceptions'
    """)


def downgrade() -> None:
    # Reverse JSONB key rename
    op.execute("""
        UPDATE plan_versions
        SET plan_ir_json = plan_ir_json - 'anticipated_misconceptions'
            || jsonb_build_object('misconceptions',
                                  plan_ir_json->'anticipated_misconceptions')
        WHERE plan_ir_json ? 'anticipated_misconceptions'
    """)

    # Drop new tables (reverse order)
    op.drop_table("subtopic_mastery_states")
    op.drop_table("student_item_responses")
    op.drop_table("exit_ticket_items")
    op.drop_table("subtopic_textbook_mappings")
    op.drop_table("textbook_sections")
    op.drop_table("lesson_notes")
    op.drop_table("knowledge_components")

    # Drop FKs added in Step 5
    op.drop_constraint("fk_lesson_deliveries_teacher_workspace_id", "lesson_deliveries")
    op.drop_constraint("fk_lesson_deliveries_plan_version_id", "lesson_deliveries")
    op.drop_constraint("fk_lesson_deliveries_lesson_period_id", "lesson_deliveries")
    op.drop_constraint("fk_terms_academic_year_id", "terms")
    op.drop_constraint("fk_personalization_programs_student_id", "personalization_programs")
    op.drop_constraint("fk_personalization_programs_plan_version_id", "personalization_programs")
    op.drop_constraint("fk_exit_ticket_submissions_plan_version_id", "exit_ticket_submissions")
    op.drop_constraint("fk_compiler_jobs_plan_version_id", "compiler_jobs")
    op.drop_constraint("fk_study_packs_plan_version_id", "study_packs")

    # Drop columns added in Step 4
    op.drop_column("lesson_deliveries", "notes")
    op.drop_column("lesson_deliveries", "delivered_on")
    op.drop_column("lesson_deliveries", "teacher_workspace_id")
    op.drop_column("lesson_deliveries", "plan_version_id")
    op.drop_column("lesson_deliveries", "lesson_period_id")
    op.drop_column("study_packs", "orphaned")
    op.add_column("lesson_periods", sa.Column("description", sa.Text, nullable=True))
    op.add_column(
        "lesson_periods",
        sa.Column("subtopic_title", sa.String(255), nullable=False, server_default=sa.text("''")),
    )
    op.drop_constraint("fk_lesson_periods_subtopic_id", "lesson_periods")
    op.drop_column("lesson_periods", "subtopic_id")
    op.alter_column(
        "scheme_of_work",
        "title",
        new_column_name="topic",
    )
    op.drop_column("curriculum_subtopics", "evaluation_guide")
    op.drop_column("curriculum_subtopics", "teaching_learning_materials")
    op.drop_column("curriculum_subtopics", "student_activities")
    op.drop_column("curriculum_subtopics", "teacher_activities")
    op.drop_constraint("fk_curriculum_topics_theme_id", "curriculum_topics")
    op.drop_column("curriculum_topics", "theme_id")
    op.drop_table("curriculum_themes")

    # Reverse column renames
    op.alter_column("scheme_of_work", "term_class_subject_id", new_column_name="scheme_id")
    op.alter_column("lesson_periods", "scheme_of_work_id", new_column_name="week_id")
    op.alter_column("lesson_periods", "period_number", new_column_name="day_number")
    op.alter_column("lesson_periods", "subtopic_title", new_column_name="sub_topic")
    op.alter_column("curriculum_subtopics", "performance_objectives", new_column_name="objectives")

    # Reverse table renames
    op.rename_table("personalization_programs", "tutoring_programs")
    op.rename_table("exit_ticket_submissions", "diagnostic_results")
    op.rename_table("study_packs", "tutoring_packs")
    op.rename_table("lesson_deliveries", "lessons")
    op.rename_table("lesson_periods", "syllabus_days")
    op.rename_table("scheme_of_work", "syllabus_weeks")
    op.rename_table("term_class_subjects", "schemes_of_work")

    # Recreate dead tables
    op.create_table(
        "delivery_lesson_plans",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("lesson_id", UUID(as_uuid=True), sa.ForeignKey("lessons.id"), unique=True),
        sa.Column("content_json", JSONB),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()")),
    )
    op.create_table(
        "personalized_content",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("lesson_plan_id", UUID(as_uuid=True), sa.ForeignKey("delivery_lesson_plans.id")),
        sa.Column("student_id", sa.String(64)),
        sa.Column("content_json", JSONB),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()")),
    )
    op.create_table(
        "assessments",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("student_id", sa.String(64)),
        sa.Column("lesson_id", UUID(as_uuid=True), sa.ForeignKey("lessons.id")),
        sa.Column("score", sa.Float),
        sa.Column("mastery_level", sa.String(32)),
        sa.Column("struggle_map", JSONB, nullable=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("now()")),
    )
