"""fk_student_class_id

Revision ID: 63a9db67c8d3
Revises: 3cd09a4a1bc0
Create Date: 2026-01-05 13:32:57.164216

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "63a9db67c8d3"
down_revision: Union[str, None] = "3cd09a4a1bc0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Explicitly convert String to UUID using PostgreSQL cast
    op.alter_column(
        "student_profiles",
        "class_id",
        existing_type=sa.VARCHAR(length=64),
        type_=sa.UUID(),
        existing_nullable=True,
        postgresql_using="class_id::uuid",
    )

    op.create_index(
        op.f("ix_student_profiles_class_id"), "student_profiles", ["class_id"], unique=False
    )
    op.create_foreign_key(None, "student_profiles", "classes", ["class_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("student_profiles_class_id_fkey", "student_profiles", type_="foreignkey")
    op.drop_index(op.f("ix_student_profiles_class_id"), table_name="student_profiles")
    op.alter_column(
        "student_profiles",
        "class_id",
        existing_type=sa.UUID(),
        type_=sa.VARCHAR(length=64),
        existing_nullable=True,
    )
