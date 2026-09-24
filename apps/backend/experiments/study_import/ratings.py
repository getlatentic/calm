"""The study's ratings, as its raters recorded them, against the revision notes they rated.

Part 1 scored one class revision note per packet; the note is named by lesson, condition and
draw. Part 2 compared a learner's P0 and P1 notes, shown as A and B in an order the rater did
not know; ``a_was`` and ``b_was`` unblind it. Criteria are numbered as on the rating documents,
in the order the study's protocol lists them.

Each scoring page names its learning objective. Part 1's recorded objective is checked against
it; Part 2 recorded only the objective's number in the set, so its objective is read from it.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Any

from app.domains.evaluation.domain.study_instrument import H1_CRITERIA, H2_CRITERIA
from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
    StudyRatingDocument,
)
from experiments.study_import.dataset import DatasetMismatchError
from experiments.study_import.documents import ReturnedDocument
from experiments.study_import.runs import part_1_note_id, part_2_note_id

Documents = Mapping[str, ReturnedDocument]


def _comment(row: dict[str, str]) -> str | None:
    return row["comment"].strip() or None


def _comparable(text: str) -> str:
    """An objective as words and numbers, however its maths was typeset."""
    return " ".join(re.findall(r"[a-z0-9]+", re.sub(r"\\[a-zA-Z]+", " ", text).lower()))


class ObjectiveNames:
    """Each lesson's objectives, found by the text a rating page names them with."""

    def __init__(self, plans: Mapping[str, Mapping[str, Any]]) -> None:
        self._ids = {
            lesson: {
                _comparable(str(objective["objective_text"])): str(objective["lesson_objective_id"])
                for objective in plan["lesson_plan_objectives"]
            }
            for lesson, plan in plans.items()
        }

    def on_page(self, row: dict[str, str], documents: Documents) -> str:
        named = documents[row["document"]].objectives.get(int(row["objective_index"]), "")
        found = self._ids[row["lesson"]].get(_comparable(named))
        if found is None:
            raise DatasetMismatchError(
                f"{row['document']}: objective {row['objective_index']} names {named!r}, "
                f"which is not an objective of {row['lesson']}"
            )
        return found


def part_1_scores(
    rows: list[dict[str, str]], documents: Documents, objectives: ObjectiveNames
) -> list[StudyCriterionScore]:
    scores = []
    for row in rows:
        if objectives.on_page(row, documents) != row["lesson_objective_id"]:
            raise DatasetMismatchError(
                f"{row['document']}: objective {row['objective_index']} is recorded as "
                f"{row['lesson_objective_id']} but its page names another"
            )
        scores.append(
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
        )
    return scores


def part_2_judgements(
    rows: list[dict[str, str]], documents: Documents, objectives: ObjectiveNames
) -> list[StudyComparativeJudgement]:
    return [
        StudyComparativeJudgement(
            artefact_a_id=part_2_note_id(row["lesson"], row["student"], row["a_was"]),
            artefact_b_id=part_2_note_id(row["lesson"], row["student"], row["b_was"]),
            rater=row["rater"],
            delivery_order=int(row["delivery_order"]),
            packet=row["external_packet_id"],
            ability_stratum=row["ability_stratum"],
            objective_index=int(row["objective_index"]),
            lesson_objective_id=objectives.on_page(row, documents),
            criterion_id=H2_CRITERIA[int(row["criterion"]) - 1].id,
            choice=row["chose"],
            favoured_condition=row["favoured_arm"] or None,
            comment=_comment(row),
            document=row["document"],
        )
        for row in rows
    ]


def rating_documents(
    part_1: list[dict[str, str]], part_2: list[dict[str, str]], documents: Documents
) -> list[StudyRatingDocument]:
    """One row per returned document, with what the rater wrote on it beyond the scores."""
    notes: dict[str, tuple[dict[str, str], str, str | None]] = {}
    for row in part_1:
        note = part_1_note_id(row["lesson"], row["condition"], int(row["draw"]))
        notes.setdefault(row["document"], (row, note, None))
    for row in part_2:
        a = part_2_note_id(row["lesson"], row["student"], row["a_was"])
        b = part_2_note_id(row["lesson"], row["student"], row["b_was"])
        notes.setdefault(row["document"], (row, a, b))
    return [
        StudyRatingDocument(
            document=path,
            rater=row["rater"],
            delivery_order=int(row["delivery_order"]),
            packet=row["external_packet_id"],
            artefact_a_id=a,
            artefact_b_id=b,
            date_completed=documents[path].date_completed,
            closing_comment=documents[path].closing_comment,
        )
        for path, (row, a, b) in notes.items()
    ]
