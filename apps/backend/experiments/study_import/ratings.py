"""The study's ratings, as its raters recorded them, against the revision notes they rated.

Part 1 scored one class revision note per packet; the note is named by lesson, condition and
draw. Part 2 compared a learner's P0 and P1 notes, shown as A and B in an order the rater did
not know; ``a_was`` and ``b_was`` unblind it. Criteria are numbered as on the rating documents,
in the order the study's protocol lists them.
"""

from __future__ import annotations

from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
)
from experiments.human_rating.protocol import H1_CRITERIA, H2_CRITERIA
from experiments.study_import.runs import part_1_note_id, part_2_note_id


def _comment(row: dict[str, str]) -> str | None:
    return row["comment"].strip() or None


def part_1_scores(rows: list[dict[str, str]]) -> list[StudyCriterionScore]:
    return [
        StudyCriterionScore(
            artefact_id=part_1_note_id(row["lesson"], row["condition"], int(row["draw"])),
            rater=row["rater"],
            delivery_order=int(row["delivery_order"]),
            packet=row["external_packet_id"],
            objective_index=int(row["objective_index"]),
            lesson_objective_id=row["lesson_objective_id"],
            criterion_id=H1_CRITERIA[int(row["criterion"]) - 1].id,
            score=int(row["score"]),
            comment=_comment(row),
            document=row["document"],
        )
        for row in rows
    ]


def part_2_judgements(rows: list[dict[str, str]]) -> list[StudyComparativeJudgement]:
    return [
        StudyComparativeJudgement(
            artefact_a_id=part_2_note_id(row["lesson"], row["student"], row["a_was"]),
            artefact_b_id=part_2_note_id(row["lesson"], row["student"], row["b_was"]),
            rater=row["rater"],
            delivery_order=int(row["delivery_order"]),
            packet=row["external_packet_id"],
            ability_stratum=row["ability_stratum"],
            objective_index=int(row["objective_index"]),
            criterion_id=H2_CRITERIA[int(row["criterion"]) - 1].id,
            choice=row["chose"],
            favoured_condition=row["favoured_arm"] or None,
            comment=_comment(row),
            document=row["document"],
        )
        for row in rows
    ]
