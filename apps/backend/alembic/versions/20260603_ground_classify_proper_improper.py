"""Ground the 'classify proper/improper fractions' AO that was left unlinked.

Manual content audit of the 22 ungrounded atomic objectives: of those, this is the one
clean curation MISS (the rest are genuine curriculum-vs-source coverage gaps — the Siyavula
source lacks pie charts, histograms, complementary angles, significant figures, etc.).

The subtopic ``fractions-types-of-fractions`` has two AOs:
  po01 "Distinguish between proper and improper fractions"  -> ch04-b008 (instruction)  [grounded]
  po02 "Classify given fractions as proper or improper"     -> (none)                   [DROPPED]

ch04-b008 ("An improper fraction is larger than 1. Its numerator is larger than its
denominator...") teaches exactly the proper/improper distinction po02 needs, and is already
the curated instruction record for po01's near-identical twin. Mirror that link onto po02 so
the objective stops being silently dropped from the curated lesson. Verified by reading the
record content, not the self-declared subtopic tag.

Revision ID: 20260603_ground_classify
Revises: 20260603_fix_ch08_heading
Create Date: 2026-06-03
"""

from __future__ import annotations

from alembic import op

revision = "20260603_ground_classify"
down_revision = "20260603_fix_ch08_heading"
branch_labels = None
depends_on = None

_SUBTOPIC = "jss1-math-fractions-types-of-fractions"
_AO = "types-of-fractions-ao-classify-proper-or-improper"
_RECORD = "ch04-b008"
_RATIONALE = (
    "Manual content-audit link: this exposition defines improper-vs-proper fractions and is "
    "already the curated instruction record for the near-identical twin objective "
    "'Distinguish between proper and improper fractions'. Grounds the otherwise-dropped "
    "'Classify given fractions as proper or improper' objective."
)


def upgrade() -> None:
    import sqlalchemy as sa

    # VALUES + ON CONFLICT DO NOTHING keeps it idempotent while using each bind param exactly
    # once (reusing a param across SELECT/WHERE makes psycopg3 deduce inconsistent types).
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
