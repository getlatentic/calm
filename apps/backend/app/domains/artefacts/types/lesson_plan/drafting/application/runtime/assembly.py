from __future__ import annotations

from app.domains.artefacts.types.lesson_plan.drafting.application.runtime.types import (
    NormalizedLessonDraft,
)
from app.domains.artefacts.types.lesson_plan.drafting.domain.generation_inputs import (
    LessonGenerationSession,
    PreparedGenerationInputs,
)
from app.domains.artefacts.types.lesson_plan.drafting.domain.normalizers import (
    collect_grounded_image_assets,
    normalize_session_plan_payload,
    normalize_step_content,
)
from app.domains.artefacts.types.lesson_plan.drafting.domain.textbook import (
    derive_textbook_references,
)
from app.domains.artefacts.types.lesson_plan.drafting.infrastructure.dspy.modules.generator import (
    LessonGenerationArtifacts,
)
from app.domains.artefacts.types.lesson_plan.drafting.infrastructure.dspy.pipeline_support import (
    select_textbook_records,
)
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    SessionPlan,
    SessionPlanContent,
)
from app.shared.json_types import JsonObject

DRAFT_PLAN_ID = "LP-DRAFT"


class DraftStepNormalizer:
    def normalize(
        self,
        *,
        artifacts: LessonGenerationArtifacts,
        textbook_records: list[JsonObject],
    ) -> NormalizedLessonDraft:
        normalized_core_steps: list[JsonObject] = []
        for core_step in artifacts.core_steps:
            lesson_objective_id = core_step.lesson_objective_id
            if not lesson_objective_id:
                raise ValueError("core step is missing lesson_objective_id")
            evidence_plan = artifacts.step_evidence_plans.get(lesson_objective_id)
            if evidence_plan is None:
                raise ValueError(
                    f"missing step evidence plan for lesson objective: {lesson_objective_id}"
                )
            evidence_bundle = select_textbook_records(
                evidence_plan.selected_record_ids,
                textbook_records,
            )
            normalized_core_steps.append(
                normalize_step_content(
                    core_step.model_dump(),
                    grounded_images=collect_grounded_image_assets(evidence_bundle),
                )
            )

        global_step_payload = artifacts.global_steps.model_dump()
        normalized_global_steps = {
            key: normalize_step_content(value, grounded_images=[])
            for key, value in global_step_payload.items()
            if isinstance(value, dict)
        }
        return NormalizedLessonDraft(
            core_steps=normalized_core_steps,
            global_steps=normalized_global_steps,
        )


class SessionPlanAssembler:
    def __init__(self) -> None:
        self._draft_normalizer = DraftStepNormalizer()

    def normalize_draft(
        self,
        *,
        artifacts: LessonGenerationArtifacts,
        inputs: PreparedGenerationInputs,
    ) -> NormalizedLessonDraft:
        return self._draft_normalizer.normalize(
            artifacts=artifacts,
            textbook_records=inputs.textbook_record_payloads(),
        )

    @staticmethod
    def _aligned_curriculum_objectives(
        *,
        inputs: PreparedGenerationInputs,
        artifacts: LessonGenerationArtifacts,
    ) -> list[JsonObject]:
        """Curriculum objectives consistent with the lesson objectives that cite them.

        The session-plan validator requires every
        ``lesson_plan_objective.curriculum_objective_id`` to appear in the plan's
        ``curriculum_objectives[]``. On the LLM path both lists derive from the
        request, so the request payload already satisfies this. On the
        authoritative curated path the lesson objectives carry the expert-curated
        ``curriculum_objective_id`` (a different namespace from the request's
        ``cur_objNN`` ids), so any cited id missing from the request list is
        appended here using the lesson objective's own curriculum-objective text.
        This keeps the curated planning authoritative without re-deriving anything
        and is a no-op whenever the request already covers the cited ids.
        """
        objectives = list(inputs.curriculum_objective_payloads())
        known_ids = {
            str(item.get("curriculum_objective_id") or "").strip() for item in objectives
        }
        next_order = max(
            (int(item.get("objective_order") or 0) for item in objectives),
            default=0,
        )
        for lesson_objective in artifacts.lesson_plan_objectives:
            curriculum_objective_id = lesson_objective.curriculum_objective_id.strip()
            if not curriculum_objective_id or curriculum_objective_id in known_ids:
                continue
            known_ids.add(curriculum_objective_id)
            next_order += 1
            objectives.append(
                {
                    "curriculum_objective_id": curriculum_objective_id,
                    "objective_text": lesson_objective.curriculum_objective_text,
                    "objective_order": next_order,
                }
            )
        return objectives

    def build_content(
        self,
        *,
        session: LessonGenerationSession,
        inputs: PreparedGenerationInputs,
        artifacts: LessonGenerationArtifacts,
        draft: NormalizedLessonDraft,
    ) -> JsonObject:
        return {
            "curriculum_objectives": self._aligned_curriculum_objectives(
                inputs=inputs,
                artifacts=artifacts,
            ),
            "lesson_plan_objectives": [
                item.model_dump() for item in artifacts.lesson_plan_objectives
            ],
            "misconceptions": artifacts.kc_plan.misconceptions,
            "steps": [
                draft.global_steps["intro_step"],
                *draft.core_steps,
                draft.global_steps["evaluation_step"],
            ],
            "assessments": [
                {
                    "question": item.question,
                    "answer": item.expected_answer,
                    "rubric": item.bloom_justification,
                }
                for item in artifacts.assessment_items
            ],
            "theme": artifacts.kc_plan.theme or session.theme,
            "entry_behaviour": (
                artifacts.kc_plan.entry_behaviour or inputs.curriculum.entry_behaviour
            ),
            "instructional_materials": (
                artifacts.kc_plan.instructional_materials
                or inputs.curriculum.instructional_materials
            ),
            "references": derive_textbook_references(
                artifacts.evidence_summaries,
                inputs.textbook_record_payloads(),
            ),
        }

    def assemble(
        self,
        *,
        session: LessonGenerationSession,
        session_plan_content: JsonObject,
    ) -> JsonObject:
        validated_content = SessionPlanContent.model_validate(session_plan_content)
        normalized_content = SessionPlanContent.model_validate(
            normalize_session_plan_payload(validated_content.model_dump())
        )
        return SessionPlan(
            plan_id=DRAFT_PLAN_ID,
            session_id=session.session_id,
            subject=session.subject,
            track=session.track,
            grade=session.grade,
            term=session.term,
            week=session.week,
            topic=session.topic,
            subtopic=session.subtopic,
            curriculum_objectives=normalized_content.curriculum_objectives,
            lesson_plan_objectives=normalized_content.lesson_plan_objectives,
            misconceptions=normalized_content.misconceptions,
            steps=normalized_content.steps,
            assessments=normalized_content.assessments,
            theme=normalized_content.theme,
            entry_behaviour=normalized_content.entry_behaviour,
            instructional_materials=normalized_content.instructional_materials,
            references=normalized_content.references,
        ).model_dump()
