"""Fix the mislabeled section heading on two binary-subtraction records.

ch08-b010 and ch08-b012 carry binary *subtraction* content ("When we subtract binary
numbers..."; borrowing in groups of 2) and sit below the "## 8.2 Subtraction" heading in the
source markdown (lines 599/671, heading at 597). But their ``heading_path -> h2`` was extracted
as "8.1 Addition" — a flip-flopping section-boundary glitch: the records immediately around
them (ch08-b011, ch08-b013) are correctly tagged "8.2 Subtraction". Both records self-declare
the correct subtraction subtopic, so *grounding* is unaffected (it keys on subtopic_ids); this
only corrects the section label a figure/section would display. Re-tag the two records to the
section they actually live in.

Revision ID: 20260603_fix_ch08_heading
Revises: 20260603_reground_millions
Create Date: 2026-06-03
"""

from __future__ import annotations

from alembic import op

revision = "20260603_fix_ch08_heading"
down_revision = "20260603_reground_millions"
branch_labels = None
depends_on = None

_RECORDS = ("ch08-b010", "ch08-b012")


def _retag(old_h2: str, new_h2: str) -> None:
    import json

    import sqlalchemy as sa

    in_list = ", ".join(f"'{record}'" for record in _RECORDS)
    # CAST(:new_h2 AS jsonb) — not ":new_h2::jsonb" — so the bind param is not glued to the
    # cast operator (psycopg3 mis-parses the ``::`` form). new_h2 is JSON-encoded to a valid
    # jsonb string scalar; old_h2 stays plain text for the ``->>`` comparison.
    op.get_bind().execute(
        sa.text(
            "UPDATE textbook_records "
            "SET heading_path = jsonb_set(heading_path, '{h2}', CAST(:new_h2 AS jsonb), false) "
            f"WHERE record_id IN ({in_list}) AND heading_path->>'h2' = :old_h2"
        ),
        {"new_h2": json.dumps(new_h2), "old_h2": old_h2},
    )


def upgrade() -> None:
    _retag(old_h2="8.1 Addition", new_h2="8.2 Subtraction")


def downgrade() -> None:
    _retag(old_h2="8.2 Subtraction", new_h2="8.1 Addition")
