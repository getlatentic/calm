"""Ground the 'count in billions' AO on ch01-b035 so the billion step shows the billion chart.

Symmetric counterpart to the count-millions re-grounding. That fix moved the *millions* AO off
ch01-b035 (which is the "Counting up to one billion" exposition and carries the billion counting
charts ebw-jss1-01-007/008) onto ch01-b029 (the million chart). Correct — but it left b035
orphaned and the 'Count in billions' AO with only two exercise links: no instruction record and,
crucially, no figure. So the billion steps render chart-less while the million step correctly
shows its chart.

ch01-b035 (verified by reading content: h3 "Counting up to one billion", record_type exposition,
images 007 "10,000,000 -> 1,000,000,000" + 008 "final stretch to 1,000,000,000") is exactly the
instruction record the billion AO needs. Ground it there — mirroring count-millions -> ch01-b029 —
so the embedded-figure pass attaches the billion chart to the billion step.

Revision ID: 20260603_ground_billions
Revises: 20260603_ground_classify
Create Date: 2026-06-03
"""

from __future__ import annotations

from alembic import op

revision = "20260603_ground_billions"
down_revision = "20260603_ground_classify"
branch_labels = None
depends_on = None

_SUBTOPIC = "jss1-math-whole-numbers-millions-and-billions"
_AO = "millions-and-billions-ao-count-billions"
_RECORD = "ch01-b035"
_RATIONALE = (
    "The 'Counting up to one billion' exposition carrying the billion counting charts "
    "(ebw-jss1-01-007/008). Grounds 'Count in billions' so the billion step shows its chart, "
    "mirroring 'Count in millions' -> ch01-b029. b035 was orphaned by the count-millions "
    "re-grounding."
)


def upgrade() -> None:
    import sqlalchemy as sa

    op.get_bind().execute(
        sa.text(
            "INSERT INTO ao_textbook_record_links "
            "(id, subtopic_id, ao_id, record_id, role, method, rationale, link_order) "
            "VALUES (gen_random_uuid(), :subtopic, :ao, :record, 'instruction', 'judgment', "
            ":rationale, 0) "
            "ON CONFLICT ON CONSTRAINT uq_ao_textbook_record_links_subtopic_ao_record DO NOTHING"
        ),
        {"subtopic": _SUBTOPIC, "ao": _AO, "record": _RECORD, "rationale": _RATIONALE},
    )


def downgrade() -> None:
    import sqlalchemy as sa

    op.get_bind().execute(
        sa.text(
            "DELETE FROM ao_textbook_record_links "
            "WHERE subtopic_id = :subtopic AND ao_id = :ao AND record_id = :record"
        ),
        {"subtopic": _SUBTOPIC, "ao": _AO, "record": _RECORD},
    )
