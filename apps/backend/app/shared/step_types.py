from __future__ import annotations

from typing import Final

from app.domains.artefacts.types.post_class_review_pack.schemas import ReviewPackStepType

DEFAULT_CORE_STEP_TYPE: Final[ReviewPackStepType] = "explain"
DEFAULT_EVALUATION_STEP_TYPE: Final[ReviewPackStepType] = "check"

RAW_STEP_TYPE_TO_PACK_TYPE: Final[dict[str, ReviewPackStepType]] = {
    "explain": "explain",
    "example": "example",
    "practice": "practice",
    "check": "check",
    "review": "review",
    "explain_only": "explain",
    "explain_practice": "practice",
    "explain_example_practice": "example",
}


def instructional_type_for(*, step_kind: str, instructional_type: str | None) -> str:
    if instructional_type:
        return instructional_type
    if step_kind == "evaluation":
        return DEFAULT_EVALUATION_STEP_TYPE
    return DEFAULT_CORE_STEP_TYPE


def pack_step_type_for(*, step_kind: str, instructional_type: str | None) -> ReviewPackStepType:
    raw_type = instructional_type_for(
        step_kind=step_kind,
        instructional_type=instructional_type,
    )
    return RAW_STEP_TYPE_TO_PACK_TYPE.get(raw_type, DEFAULT_CORE_STEP_TYPE)
