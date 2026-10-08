"""Per-student review-pack generation.

When a student submits their exit assessment, the system auto-generates their
personalised pack via the product generation pipeline: ensure the approved base
exists for the lesson (generate once, cached as a class-level artefact), then
personalise it from the student's objective-indexed learner state. The result
is a learner-level artefact with review_status="pending" — a teacher must review
and approve it before the student sees it. Students never trigger this.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import TypedDict

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.specifications import ContentSpecifications
from app.domains.artefacts.core.domain.specification import (
    ContentSpecification,
    specification_ref,
)
from app.domains.artefacts.core.domain.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.specifications.seed import seed_specification
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import get_plan_row
from app.domains.artefacts.types.post_class_review_pack.application.generation_roles import (
    BaseReviewPackGenerator,
    ReviewPackPersonaliser,
)
from app.domains.artefacts.types.post_class_review_pack.application.grounding import (
    ApprovedLessonNotes,
    Grounding,
    chosen_grounding,
    recorded_grounding,
)
from app.domains.artefacts.types.post_class_review_pack.application.learner_names import (
    learner_names,
)
from app.domains.artefacts.types.post_class_review_pack.application.learner_state_input import (
    to_session_signals,
    to_spec_objective_state,
)
from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (
    review_pack_manifest_to_sections,
    sections_to_review_pack_manifest,
)
from app.domains.artefacts.types.post_class_review_pack.application.request.base.builder import (
    BaseReviewPackRequestBuilder,
)
from app.domains.artefacts.types.post_class_review_pack.application.request.lesson_sources import (
    resolve_lesson_sources,
)
from app.domains.artefacts.types.post_class_review_pack.application.request.schemas import (
    LessonContextForGeneration,
)
from app.domains.artefacts.types.post_class_review_pack.application.request.sources import (
    LessonSources,
)
from app.domains.artefacts.types.post_class_review_pack.application.validation.structural import (
    ReviewPackStructuralValidator,
)
from app.domains.artefacts.types.post_class_review_pack.domain.expert_sources import ExpertSources
from app.domains.artefacts.types.post_class_review_pack.domain.generation_policy import (
    BASE_REVIEW_PACK_POLICY,
    PERSONALISED_REVIEW_PACK_POLICY,
)
from app.domains.artefacts.types.post_class_review_pack.domain.pipeline import (
    CURRENT_PIPELINE,
    ReviewPackPipeline,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.assembly import (
    assemble_section,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.engine_draft import (
    draft_from_part,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.schemas import (
    DraftBlock,
    ReviewPackSection,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.lesson_pack import (
    the_lessons_approved_class_pack,
    the_lessons_class_pack,
)
from app.domains.artefacts.types.post_class_review_pack.schemas import PostClassReviewPack
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.expert_content.application.excerpt_resolver import SqlAlchemyExcerpts
from app.domains.learner_state.application.service import LearnerStateService
from app.domains.learners.models import LearnerProfile
from app.domains.replay.application.recorder import replay_context
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now


class MissingPackStudent(TypedDict):
    student_id: str
    full_name: str


class StudentPackGenerationError(Exception):
    """Raised when a student's pack cannot be generated."""


class StudentPackGenerationService:
    """Generates one student's pending personalised pack from their diagnostic."""

    def __init__(
        self,
        base_generator: BaseReviewPackGenerator,
        learner_personaliser: ReviewPackPersonaliser,
        lesson_notes: ApprovedLessonNotes,
        learner_state_service: LearnerStateService | None = None,
        specifications: ContentSpecifications | None = None,
        pipeline: ReviewPackPipeline = CURRENT_PIPELINE,
    ) -> None:
        self.base_generator = base_generator
        self.learner_personaliser = learner_personaliser
        self.lesson_notes = lesson_notes
        self.learner_state_service = learner_state_service or LearnerStateService()
        self.specifications = specifications
        self.pipeline = pipeline

    def _provenance(self, specification: ContentSpecification, grounding: Grounding) -> JsonObject:
        """What a pack records: its specification revision, pipeline, and grounding."""
        return {
            **specification_ref(specification),
            "pipeline": self.pipeline.value,
            **grounding.refs(),
        }

    async def _approved_class_pack(self, db: AsyncSession, plan_version_id: str) -> Artefact:
        """The class pack a learner's pack adapts; a pending one is never read."""
        class_pack = await the_lessons_approved_class_pack(db, plan_version_id)
        if class_pack is None:
            raise StudentPackGenerationError("class_pack_not_approved")
        return class_pack

    async def _learner_grounding(self, db: AsyncSession, class_pack: Artefact) -> Grounding:
        """A learner's note is grounded as the class note it adapts; else by the study's rule."""
        recorded = await recorded_grounding(self.lesson_notes, db, class_pack.artefact_refs)
        return recorded or await chosen_grounding(
            self.lesson_notes, db, class_pack.plan_version_id, ExpertSources.LESSON_NOTE
        )

    async def _lesson_inputs(
        self, db: AsyncSession, plan_version: PlanVersion, grounding: Grounding
    ) -> tuple[SessionPlanView, LessonSources]:
        """The plan with its lesson note, and the sources, as this grounding reads them."""
        session_plan = grounding.plan(plan_version.session_plan or {})
        references = await resolve_lesson_sources(SqlAlchemyExcerpts(db), session_plan)
        return session_plan, grounding.sources(references)

    async def _specification(self, db: AsyncSession) -> ContentSpecification:
        """The pack's current stored specification; the seed revision when none is wired."""
        if self.specifications is None:
            return seed_specification(ArtefactType.POST_CLASS_REVIEW_PACK.value)
        return await self.specifications.current(db, ArtefactType.POST_CLASS_REVIEW_PACK.value)

    async def generate_for_student(
        self, *, db: AsyncSession, student_id: str, plan_version_id: str
    ) -> Artefact:
        row = await get_plan_row(db, plan_or_version_id=plan_version_id)
        if row is None:
            raise StudentPackGenerationError("plan_version_not_found")
        plan_version, _plan = row
        class_pack = await self._approved_class_pack(db, plan_version_id)
        grounding = await self._learner_grounding(db, class_pack)
        session_plan, sources = await self._lesson_inputs(db, plan_version, grounding)

        student_profile = (
            (
                await db.execute(
                    select(LearnerProfile).where(LearnerProfile.student_id == student_id)
                )
            )
            .scalars()
            .first()
        )
        if student_profile is None:
            raise StudentPackGenerationError("student_not_found")

        submission = (
            (
                await db.execute(
                    select(ExitTicketSubmission)
                    .where(ExitTicketSubmission.student_id == student_id)
                    .where(ExitTicketSubmission.plan_version_id == plan_version_id)
                    .order_by(ExitTicketSubmission.created_at.desc())
                )
            )
            .scalars()
            .first()
        )
        if submission is None:
            raise StudentPackGenerationError("diagnostic_not_found")

        learner_state = self.learner_state_service.build(
            student_id=student_id,
            student_profile=student_profile,
            diagnostic_id=submission.diagnostic_id,
            diagnostic_results=submission.results,
        )
        spec_states = {
            objective.lesson_objective_id: to_spec_objective_state(objective)
            for objective in learner_state.objective_states
        }

        specification = await self._specification(db)
        with replay_context(
            kind="student_pack",
            correlation_id=f"{plan_version_id}:{student_id}",
            plan_version_id=plan_version_id,
            student_id=student_id,
        ):
            result = await self.learner_personaliser.personalise(
                session_plan=session_plan,
                base_sections=review_pack_manifest_to_sections(
                    PostClassReviewPack.model_validate(class_pack.manifest)
                ),
                learner_states=spec_states,
                base_pack_id=f"c3-base:{plan_version_id}",
                focal_learner_id=student_id,
                policy=PERSONALISED_REVIEW_PACK_POLICY,
                session_signals=to_session_signals(learner_state),
                sources=sources,
                specification=specification,
            )

        artefact = self._materialise(
            db=db,
            sections=result.sections,
            lesson_context=result.request.lesson_context,
            plan_version_id=plan_version_id,
            scope=ArtefactScope.LEARNER_LEVEL,
            student_id=student_id,
            review_status=ArtefactReviewStatus.PENDING,
            artefact_refs=self._provenance(specification, grounding),
            # The learner's band per objective (remediate / reinforce / extend),
            # so the student's revision note can explain how it was pitched.
            personalisation_bands={
                objective.lesson_objective_id: objective.band
                for objective in learner_state.objective_states
            },
        )
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def _generate_base_artefact(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        session_plan: SessionPlanView,
        sources: LessonSources,
        grounding: Grounding,
    ) -> tuple[Artefact, list[ReviewPackSection]]:
        specification = await self._specification(db)
        base = await self.base_generator.generate(
            session_plan=session_plan,
            policy=BASE_REVIEW_PACK_POLICY,
            sources=sources,
            specification=specification,
        )
        # A new base lands as "pending": the teacher revises and approves it before any
        # learner's pack is made from it.
        artefact = self._materialise(
            db=db,
            sections=base.sections,
            lesson_context=base.request.lesson_context,
            plan_version_id=plan_version_id,
            scope=ArtefactScope.CLASS_LEVEL,
            student_id=None,
            review_status=ArtefactReviewStatus.PENDING,
            artefact_refs=self._provenance(specification, grounding),
        )
        return artefact, base.sections

    async def store_engine_base(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        written: Mapping[str, JsonObject],
        generator: JsonObject,
    ) -> Artefact:
        """The lesson's class pack from the section the engine wrote for each objective.

        The sections are built and checked as the pipeline's are: the same units and evidence,
        the same assembly, and the policy's structural checks. A pack that fails them is
        refused with the reasons, and nothing is stored.
        """
        row = await get_plan_row(db, plan_or_version_id=plan_version_id)
        if row is None:
            raise StudentPackGenerationError("plan_version_not_found")
        await self._lock_plan_version(db, plan_version_id)
        if await the_lessons_class_pack(db, plan_version_id, lock=True) is not None:
            raise StudentPackGenerationError("the lesson already has a class revision note")
        grounding = await chosen_grounding(
            self.lesson_notes, db, plan_version_id, ExpertSources.LESSON_NOTE
        )
        session_plan, sources = await self._lesson_inputs(db, row[0], grounding)
        specification = await self._specification(db)
        request = BaseReviewPackRequestBuilder().build(
            session_plan=session_plan,
            policy=BASE_REVIEW_PACK_POLICY,
            sources=sources,
            specification=specification,
        )
        sections = [
            assemble_section(
                title=draft.title,
                blocks=[
                    *([DraftBlock(block_type="explanation", text=draft.instructional_support)]
                      if draft.instructional_support.strip() else []),
                    *draft.worked_examples,
                ],
                practice=draft.practice,
                unit=unit,
            )
            for unit in request.units
            for draft in [draft_from_part(written[unit.lesson_objective_id])]
        ]  # fmt: skip
        checked = ReviewPackStructuralValidator().validate(
            policy=BASE_REVIEW_PACK_POLICY, sections=sections, request=request
        )
        if not checked.passed:
            failed = [c.message or c.check for c in checked.checks if not c.passed]
            raise StudentPackGenerationError("; ".join(failed))
        artefact = self._materialise(
            db=db,
            sections=sections,
            lesson_context=request.lesson_context,
            plan_version_id=plan_version_id,
            scope=ArtefactScope.CLASS_LEVEL,
            student_id=None,
            review_status=ArtefactReviewStatus.PENDING,
            artefact_refs={
                **specification_ref(specification),
                **grounding.refs(),
                "origin": "generated",
                "generator": generator,
            },
        )
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def _lock_plan_version(self, db: AsyncSession, plan_version_id: str) -> None:
        """Row-lock the plan version to serialize class-pack creation.

        Two requests to review a lesson that has no class pack would otherwise each find
        none and each generate one. The lock makes the winner generate + commit while the
        rest wait, then find it.
        """
        await db.execute(
            select(PlanVersion.version_id)
            .where(PlanVersion.version_id == plan_version_id)
            .with_for_update()
        )

    async def ensure_base_artefact(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        expert: ExpertSources = ExpertSources.LESSON_NOTE,
    ) -> Artefact:
        """The lesson's class pack, generated pending from the chosen sources if it has none.

        Backs the teacher base-review screen.
        """
        existing = await the_lessons_class_pack(db, plan_version_id)
        if existing is not None:
            return existing
        row = await get_plan_row(db, plan_or_version_id=plan_version_id)
        if row is None:
            raise StudentPackGenerationError("plan_version_not_found")
        plan_version, _plan = row
        await self._lock_plan_version(db, plan_version_id)
        # Re-check under the lock with a CURRENT (locking) read: a snapshot read would
        # miss a rival's just-committed base and duplicate it (REPEATABLE READ).
        existing = await the_lessons_class_pack(db, plan_version_id, lock=True)
        if existing is not None:
            return existing
        grounding = await chosen_grounding(self.lesson_notes, db, plan_version_id, expert)
        session_plan, sources = await self._lesson_inputs(db, plan_version, grounding)
        with replay_context(
            kind="study_pack_base",
            correlation_id=plan_version_id,
            plan_version_id=plan_version_id,
        ):
            artefact, _sections = await self._generate_base_artefact(
                db=db,
                plan_version_id=plan_version_id,
                session_plan=session_plan,
                sources=sources,
                grounding=grounding,
            )
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def list_students_missing_pack(
        self, *, db: AsyncSession, plan_version_id: str
    ) -> list[MissingPackStudent]:
        """Students who submitted the exit assessment for this lesson but have no.

        learner-level pack yet (generation pending or failed). Drives the teacher's
        per-student 'regenerate' action — the pack is produced by the same worker.
        """
        submitters = set(
            (
                await db.execute(
                    select(ExitTicketSubmission.student_id).where(
                        ExitTicketSubmission.plan_version_id == plan_version_id
                    )
                )
            )
            .scalars()
            .all()
        )
        have_pack = set(
            (
                await db.execute(
                    select(Artefact.student_id).where(
                        Artefact.artefact_type == ArtefactType.POST_CLASS_REVIEW_PACK.value,
                        Artefact.scope == ArtefactScope.LEARNER_LEVEL.value,
                        Artefact.plan_version_id == plan_version_id,
                        Artefact.student_id.isnot(None),
                    )
                )
            )
            .scalars()
            .all()
        )
        missing = sorted(submitters - have_pack)
        if not missing:
            return []
        names = await learner_names(db, missing)
        return [MissingPackStudent(student_id=sid, full_name=names[sid]) for sid in missing]

    def _materialise(
        self,
        *,
        db: AsyncSession,
        sections: list[ReviewPackSection],
        lesson_context: LessonContextForGeneration,
        plan_version_id: str,
        scope: ArtefactScope,
        student_id: str | None,
        review_status: ArtefactReviewStatus,
        artefact_refs: JsonObject | None = None,
        personalisation_bands: dict[str, str] | None = None,
    ) -> Artefact:
        artefact_id = new_public_id(PublicIdPrefix.ARTEFACT)
        manifest = sections_to_review_pack_manifest(
            sections=sections,
            artefact_id=artefact_id,
            plan_version_id=plan_version_id,
            scope=scope,
            lesson_context=lesson_context,
            created_at=utc_now(),
            student_id=student_id,
            personalisation_bands=personalisation_bands,
        )
        artefact = Artefact(
            artefact_id=artefact_id,
            artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
            scope=scope.value,
            plan_version_id=plan_version_id,
            student_id=student_id,
            manifest=manifest,
            artefact_refs=artefact_refs,
            review_status=review_status,
        )
        db.add(artefact)
        return artefact
