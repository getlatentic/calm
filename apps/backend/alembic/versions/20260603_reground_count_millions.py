"""Re-ground the count-millions objective on the 'counting up to one million' section.

The curated instruction link for the "count in millions" objective pointed at ch01-b035,
which is in the *"Counting up to one billion"* section and carries the billion-scale counting
charts (10,000,000 -> 1,000,000,000). So a counting-in-millions lesson rendered billion charts
and the writer had to explain "although the chart starts above a million...". The matching
million-scale exposition is ch01-b029 ("The number 1,000,000 is named one million" + the
10,000 -> 1,000,000 chart). Re-point the instruction link there.

Revision ID: 20260603_reground_millions
Revises: 20260603_figure_captions
Create Date: 2026-06-03
"""

from __future__ import annotations

from alembic import op

revision = "20260603_reground_millions"
down_revision = "20260603_figure_captions"
branch_labels = None
depends_on = None

_SUBTOPIC = "jss1-math-whole-numbers-millions-and-billions"
_AO = "millions-and-billions-ao-count-millions"
_UPDATE = (
    "UPDATE ao_textbook_record_links SET record_id = :new_record "
    "WHERE subtopic_id = :subtopic AND ao_id = :ao AND role = 'instruction' "
    "AND record_id = :old_record"
)


def _reground(old_record: str, new_record: str) -> None:
    import sqlalchemy as sa

    op.get_bind().execute(
        sa.text(_UPDATE),
        {"subtopic": _SUBTOPIC, "ao": _AO, "old_record": old_record, "new_record": new_record},
    )


def upgrade() -> None:
    _reground(old_record="ch01-b035", new_record="ch01-b029")


def downgrade() -> None:
    _reground(old_record="ch01-b029", new_record="ch01-b035")
