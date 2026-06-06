from __future__ import annotations

import logging
from dataclasses import dataclass, field

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.api.schemas import (
    PlanApproveResponse,
    PlanGenerateRequest,
    PlanGenerateResponse,
    PlanVersionSummary,
)
from app.domains.artefacts.types.lesson_plan.application.ports import (
    LessonPlanGeneratorPort,
    SessionPlanValidatorPort,
)
from app.domains.artefacts.types.lesson_plan.application.schemas import (
    CurriculumScope,
    SessionScope,
    ValidationScope,
)
from app.domains.artefacts.types.lesson_plan.domain.types import SessionContext
from app.domains.artefacts.types.lesson_plan.drafting.domain.normalizers import (
    normalize_session_plan_payload,
)
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import SessionPlan
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    approve_plan_version,
    build_session_context,
    get_plan_row,
    latest_compiled_artefact_id,
    latest_compiled_artefact_ids,
    list_plan_version_rows,
    persist_plan_version,
)
from app.domains.replay.application.recorder import replay_context
from app.shared.json_types import JsonObject

logger = logging.getLogger(__name__)


class SessionNotFoundError(Exception):
    pass


@dataclass(frozen=True)
class PlanValidationError(Exception):
    detail: object


class PlanVersionNotFoundError(Exception):
    pass


class PlanLookupNotFoundError(Exception):
    pass


class GenerationFailedError(Exception):
    pass


@dataclass(frozen=True)
class PlanGenerationPayloads:
    session_scope: SessionScope
    curriculum_scope: CurriculumScope
    reference_context: list[JsonObject]
    validation_scope: ValidationScope
    grounding_mode: str = "manual_linkage"
    curated_objectives: list[JsonObject] = field(default_factory=list)


class SessionContextPayloadBuilder:
    @staticmethod
    def _curriculum_objective_refs(session_context: SessionContext) -> list[JsonObject]:
        # The curated linkage carries the AUTHORITATIVE curriculum_objective_id. Expose
        # those same ids on the plan's curriculum_objectives so the lesson objectives
        # (which reference them) match by construction — no synthetic cur_objNN id and
        # no heuristic text/order remap. Dedupe by id, keep first-seen order, and pair
        # each with its performance-objective text when available.
        performance = [
            text.strip()
            for text in session_context.performance_objectives
            if isinstance(text, str) and text.strip()
        ]
        curated_refs: list[JsonObject] = []
        seen: set[str] = set()
        for objective in session_context.curated_objectives:
            curriculum_objective_id = str(objective.get("curriculum_objective_id") or "").strip()
            if not curriculum_objective_id or curriculum_objective_id in seen:
                continue
            seen.add(curriculum_objective_id)
            order = len(curated_refs)
            objective_text = (
                performance[order]
                if order < len(performance)
                else str(objective.get("objective_text") or "").strip()
            )
            curated_refs.append(
                {
                    "curriculum_objective_id": curriculum_objective_id,
                    "objective_text": objective_text,
                    "objective_order": order + 1,
                }
            )
        if curated_refs:
            return curated_refs

        # Fallback (no curated linkage, e.g. curriculum_only): synthesise ids from the
        # performance/session objectives, which carry no canonical id of their own.
        source_objectives = performance or [
            text.strip()
            for text in session_context.session_objectives
            if isinstance(text, str) and text.strip()
        ]
        return [
            {
                "curriculum_objective_id": f"cur_obj{index:02d}",
                "objective_text": objective,
                "objective_order": index,
            }
            for index, objective in enumerate(source_objectives, start=1)
        ]

    @staticmethod
    def _reference_context(session_context: SessionContext) -> list[JsonObject]:
        reference_context = list(session_context.reference_materials)
        for textbook_ref in session_context.textbook_references:
            reference_context.append(
                {
                    "type": "textbook_record",
                    "record_id": textbook_ref.get("record_id")
                    or textbook_ref.get("section_ref", ""),
                    "title": textbook_ref.get("title", ""),
                    "section_ref": textbook_ref.get("section_ref", ""),
                    "content": textbook_ref.get("content", ""),
                    "prompt_text": textbook_ref.get("prompt_text", ""),
                    "answer_text": textbook_ref.get("answer_text", ""),
                    "retrieval_text": textbook_ref.get("retrieval_text", ""),
                    "record_type": textbook_ref.get("record_type"),
                    "primary_subtopic_id": textbook_ref.get("primary_subtopic_id"),
                    "matched_subtopic_id": textbook_ref.get("matched_subtopic_id"),
                    "source_html_path": textbook_ref.get("source_html_path"),
                    "source_anchor_id": textbook_ref.get("source_anchor_id"),
                    "asset_refs": textbook_ref.get("asset_refs"),
                }
            )
        return reference_context

    @staticmethod
    def _session_scope(session_context: SessionContext) -> SessionScope:
        return SessionScope(
            session_id=session_context.session_id,
            subject=session_context.subject,
            track=session_context.track,
            grade=session_context.grade,
            term=session_context.term,
            week=session_context.week,
            day_index=session_context.day_index,
            topic=session_context.topic,
            subtopic=session_context.subtopic,
            duration_minutes=session_context.duration_minutes,
            session_objectives=session_context.session_objectives,
            theme=session_context.theme,
            performance_objectives=session_context.performance_objectives,
            entry_behaviour=session_context.entry_behaviour,
            instructional_materials=session_context.instructional_materials,
            average_age=session_context.average_age,
        )

    @staticmethod
    def _curriculum_scope(
        session_context: SessionContext,
        curriculum_objectives: list[JsonObject],
    ) -> CurriculumScope:
        return CurriculumScope(
            subject=session_context.subject,
            track=session_context.track,
            grade=session_context.grade,
            term=session_context.term,
            week=session_context.week,
            theme=session_context.theme,
            topic=session_context.topic,
            subtopic=session_context.subtopic,
            curriculum_objectives=curriculum_objectives,
            general_objectives=session_context.general_objectives,
            session_objectives=session_context.session_objectives,
            performance_objectives=session_context.performance_objectives,
            teacher_activities=session_context.teacher_activities,
            student_activities=session_context.student_activities,
            instructional_materials=session_context.instructional_materials,
            evaluation_guide=session_context.evaluation_guide,
            entry_behaviour=session_context.entry_behaviour,
        )

    @staticmethod
    def _validation_scope(session_context: SessionContext) -> ValidationScope:
        return ValidationScope(
            session_id=session_context.session_id,
            subject=session_context.subject,
            track=session_context.track,
            grade=session_context.grade,
            term=session_context.term,
            week=session_context.week,
            topic=session_context.topic,
            subtopic=session_context.subtopic,
        )

    def build(self, session_context: SessionContext) -> PlanGenerationPayloads:
        curriculum_objectives = self._curriculum_objective_refs(session_context)
        return PlanGenerationPayloads(
            session_scope=self._session_scope(session_context),
            curriculum_scope=self._curriculum_scope(
                session_context,
                curriculum_objectives,
            ),
            reference_context=self._reference_context(session_context),
            validation_scope=self._validation_scope(session_context),
            grounding_mode=session_context.grounding_mode,
            curated_objectives=list(session_context.curated_objectives),
        )


class LessonPlanApplicationService:
    def __init__(
        self,
        *,
        db: AsyncSession,
        generator: LessonPlanGeneratorPort,
        validator: SessionPlanValidatorPort,
    ) -> None:
        self._db = db
        self._generator = generator
        self._validator = validator
        self._payload_builder = SessionContextPayloadBuilder()

    async def approve(
        self,
        *,
        version_id: str,
        approved_by: str | None,
    ) -> PlanApproveResponse:
        plan_version = await approve_plan_version(
            self._db,
            version_id=version_id,
            approved_by=approved_by,
        )
        if plan_version is None:
            raise PlanVersionNotFoundError(version_id)
        await self._auto_generate_diagnostic(plan_version.version_id)
        return PlanApproveResponse(
            plan_id=plan_version.plan_id,
            version_id=plan_version.version_id,
            status=plan_version.status,
            approved_at=plan_version.approved_at,
            approved_by=plan_version.approved_by,
        )

    async def _auto_generate_diagnostic(self, plan_version_id: str) -> None:
        """Best-effort: generate the MCQ diagnostic on approval so it exists
        before students take the exit assessment. Never blocks approval.
        """
        # Local import keeps the lesson_plan -> assessments coupling out of module load.
        from app.domains.assessments.application.diagnostic_service import (
            DiagnosticGenerationService,
        )

        try:
            await DiagnosticGenerationService().generate_for_plan(
                db=self._db, plan_version_id=plan_version_id
            )
        except Exception:  # noqa: BLE001 - diagnostic generation is best-effort
            logging.getLogger(__name__).warning(
                "diagnostic auto-generation failed for %s", plan_version_id, exc_info=True
            )

    async def generate(self, payload: PlanGenerateRequest) -> PlanGenerateResponse:
        session_context = await build_session_context(self._db, payload.session_id)
        if session_context is None:
            raise SessionNotFoundError(payload.session_id)

        generation_payloads = self._payload_builder.build(session_context)

        try:
            with replay_context(
                kind="lesson_plan",
                correlation_id=session_context.session_id,
                session_id=session_context.session_id,
                subject=session_context.subject,
                topic=session_context.topic,
                grounding_mode=generation_payloads.grounding_mode,
            ):
                generation = await self._generator.generate(
                    session_context=generation_payloads.session_scope.model_dump(mode="json"),
                    curriculum_context=generation_payloads.curriculum_scope.model_dump(mode="json"),
                    reference_context=generation_payloads.reference_context,
                    evidence_selection_strategy=payload.evidence_selection_strategy,
                    grounding_mode=generation_payloads.grounding_mode,
                    curated_objectives=generation_payloads.curated_objectives,
                )
        except ValueError as exc:
            logger.exception(
                "Plan generation validation error",
                extra={"session_id": session_context.session_id},
            )
            raise PlanValidationError(str(exc)) from exc
        except Exception as exc:  # pragma: no cover - safety guard
            logger.exception(
                "Plan generation failed",
                extra={"session_id": session_context.session_id},
            )
            raise GenerationFailedError from exc

        validation_result = self._validator.validate(
            generation.session_plan,
            generation_payloads.validation_scope.model_dump(mode="json"),
        )
        if validation_result.schema_errors:
            raise PlanValidationError({"errors": validation_result.schema_errors})
        if validation_result.context_errors:
            raise PlanValidationError({"context_errors": validation_result.context_errors})

        plan_version = await persist_plan_version(
            self._db,
            session_context,
            generation,
            created_by=payload.teacher_id,
        )
        return PlanGenerateResponse(
            plan_id=plan_version.plan_id,
            version_id=plan_version.version_id,
            session_plan=SessionPlan.model_validate(generation.session_plan),
            session_id=session_context.session_id,
            version_status=plan_version.status,
        )

    async def list_versions(
        self,
        *,
        subject: str | None,
        track: str | None,
        grade: str | None,
        term: str | None,
        week: int | None,
        session_id: str | None,
        teacher_id: str | None,
        latest_only: bool,
        limit: int,
    ) -> list[PlanVersionSummary]:
        rows = await list_plan_version_rows(
            self._db,
            subject=subject,
            track=track,
            grade=grade,
            term=term,
            week=week,
            session_id=session_id,
            teacher_id=teacher_id,
            latest_only=latest_only,
            limit=limit,
        )
        version_ids = [plan_version.version_id for plan_version, *_ in rows]
        pack_map = await latest_compiled_artefact_ids(self._db, version_ids=version_ids)

        summaries: list[PlanVersionSummary] = []
        for plan_version, plan, lesson_period, scheme, term_subject in rows:
            session_plan = plan_version.session_plan or {}
            term_val = term_subject.term if term_subject else session_plan.get("term", "Term 1")
            week_val = scheme.week_number if scheme else session_plan.get("week", 1)
            topic_val = scheme.title if scheme else session_plan.get("topic", "Legacy Topic")
            subtopic_val = (
                lesson_period.subtopic.title
                if lesson_period and lesson_period.subtopic
                else session_plan.get("subtopic", "Legacy Unit")
            )
            day_index_val = lesson_period.period_number if lesson_period else 1

            summaries.append(
                PlanVersionSummary(
                    plan_id=plan.plan_id,
                    version_id=plan_version.version_id,
                    session_id=plan.session_id,
                    subject=session_plan.get("subject") or plan.subject,
                    track=session_plan.get("track") or plan.track,
                    grade=session_plan.get("grade") or plan.grade,
                    term=term_val,
                    week=week_val,
                    day_index=day_index_val,
                    topic=topic_val,
                    subtopic=subtopic_val,
                    status=plan_version.status,
                    approved_at=plan_version.approved_at,
                    approved_by=plan_version.approved_by,
                    created_at=plan_version.created_at,
                    artefact_id=pack_map.get(plan_version.version_id),
                )
            )
        return summaries

    async def get_plan(self, *, plan_id: str) -> PlanGenerateResponse:
        row = await get_plan_row(self._db, plan_or_version_id=plan_id)
        if row is None:
            raise PlanLookupNotFoundError(plan_id)

        plan_version, plan = row
        compiled_artefact_id = await latest_compiled_artefact_id(
            self._db,
            version_id=plan_version.version_id,
        )
        normalized = normalize_session_plan_payload(plan_version.session_plan or {})
        return PlanGenerateResponse(
            plan_id=plan_version.plan_id,
            version_id=plan_version.version_id,
            session_plan=SessionPlan.model_validate(normalized),
            session_id=plan.session_id,
            version_status=plan_version.status,
            compiled_artefact_id=compiled_artefact_id,
        )
