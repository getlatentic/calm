"""Store the class pack the content engine wrote, as the pipeline's is stored."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from calm.json_types import JsonObject
from calm.revision_note.domain.expert_sources import ExpertSources
from calm.revision_note.domain.generation_policy import (
    BASE_REVIEW_PACK_POLICY,
)
from calm.revision_note.domain.section.assembly import (
    assemble_section,
)
from calm.revision_note.domain.section.engine_draft import (
    draft_from_part,
)
from calm.revision_note.domain.section.schemas import (
    DraftBlock,
    ReviewPackSection,
)
from calm.revision_note.manifest_adapter import sections_to_review_pack_manifest
from calm.revision_note.request.base.builder import (
    BaseReviewPackRequestBuilder,
)
from calm.revision_note.request.schemas import (
    ReviewPackRequest,
)
from calm.revision_note.review_record import (
    review_record,
)
from calm.revision_note.validation.schemas import (
    ValidationResult,
)
from calm.revision_note.validation.structural import (
    ReviewPackStructuralValidator,
)
from calm.specification.specification import ContentSpecification, specification_ref
from calm.specification.types import ArtefactReviewStatus, ArtefactScope
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.versions import (
    record_first_version,
    record_version,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import get_plan_row
from app.domains.artefacts.types.post_class_review_pack.application.grounding import (
    Grounding,
    chosen_grounding,
)
from app.domains.artefacts.types.post_class_review_pack.application.pack_inputs import (
    PackInputs,
    materialise_pack,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.lesson_pack import (
    the_lessons_class_pack,
)
from app.shared.time import utc_now


class EngineBasePackError(Exception):
    """The pack the engine wrote cannot be stored, and why."""


@dataclass(frozen=True)
class _Built:
    """The pack as the engine's parts make it, with what the structural checks found."""

    grounding: Grounding
    specification: ContentSpecification
    request: ReviewPackRequest
    sections: list[ReviewPackSection]
    checked: ValidationResult

    @property
    def faults(self) -> list[str]:
        return [c.message or c.check for c in self.checked.checks if not c.passed]


@dataclass(frozen=True)
class WrittenPack:
    """What the engine wrote for a lesson's class pack, and where it was written."""

    plan_version_id: str
    #: The engine's part for each lesson objective, by objective ID.
    written: Mapping[str, JsonObject]
    generator: JsonObject
    #: The chat it was written in; none outside a chat.
    chat_id: str | None = None
    #: The version of the pack it rewrites.
    based_on: int | None = None


class EngineBasePack:
    def __init__(self, inputs: PackInputs) -> None:
        self._inputs = inputs

    async def faults(
        self, db: AsyncSession, plan_version_id: str, written: Mapping[str, JsonObject]
    ) -> list[str]:
        """Why the engine's parts cannot be stored as the class pack; empty when they can."""
        row = await get_plan_row(db, plan_or_version_id=plan_version_id)
        if row is None:
            return ["plan_version_not_found"]
        return (await self._built(db, row[0], plan_version_id, written)).faults

    async def _built(
        self,
        db: AsyncSession,
        plan_version: PlanVersion,
        plan_version_id: str,
        written: Mapping[str, JsonObject],
    ) -> _Built:
        grounding = await chosen_grounding(
            self._inputs.lesson_notes, db, plan_version_id, ExpertSources.LESSON_NOTE
        )
        session_plan, sources = await self._inputs.lesson_inputs(db, plan_version, grounding)
        specification = await self._inputs.specification(db)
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
        return _Built(grounding, specification, request, sections, checked)

    async def store(self, db: AsyncSession, pack: WrittenPack) -> str:
        """The id of the lesson's class pack, made from what the engine wrote for each objective.

        The sections are built and checked as the pipeline's are: the same units and evidence,
        the same assembly, and the policy's structural checks. A pack that fails them is
        refused with the reasons, and nothing is stored.
        """
        plan_version = await self._locked_plan_version(db, pack.plan_version_id)
        if await the_lessons_class_pack(db, pack.plan_version_id, lock=True) is not None:
            raise EngineBasePackError("the lesson already has a class revision note")
        built = await self._checked_build(db, plan_version, pack)
        artefact = materialise_pack(
            db=db,
            sections=built.sections,
            lesson_context=built.request.lesson_context,
            plan_version_id=pack.plan_version_id,
            scope=ArtefactScope.CLASS_LEVEL,
            student_id=None,
            review_status=ArtefactReviewStatus.PENDING,
            artefact_refs=_refs(built, pack.generator),
        )
        await db.flush()
        await record_first_version(db, artefact, pack.chat_id, parts=dict(pack.written))
        await db.commit()
        return str(artefact.artefact_id)

    async def revise(self, db: AsyncSession, pack_id: str, pack: WrittenPack) -> str:
        """Add what the engine rewrote as a version of the lesson's class pack ``pack_id``.

        The version is checked as a new pack is, and waits for the teacher's review.
        """
        plan_version = await self._locked_plan_version(db, pack.plan_version_id)
        stored = await the_lessons_class_pack(db, pack.plan_version_id, lock=True)
        if stored is None or stored.artefact_id != pack_id:
            raise EngineBasePackError(f"{pack_id} is not the lesson's class revision note")
        built = await self._checked_build(db, plan_version, pack)
        manifest = sections_to_review_pack_manifest(
            sections=built.sections,
            artefact_id=pack_id,
            plan_version_id=pack.plan_version_id,
            scope=ArtefactScope.CLASS_LEVEL,
            lesson_context=built.request.lesson_context,
            created_at=utc_now(),
            student_id=None,
        )
        review = review_record(built.checked, built.request)
        number = await record_version(
            db,
            stored,
            manifest,
            review=review,
            based_on=pack.based_on,
            chat_id=pack.chat_id,
            parts=dict(pack.written),
        )
        if stored.version == number:
            stored.artefact_refs = {
                **(stored.artefact_refs or {}),
                **_refs(built, pack.generator),
                "review": {**review, "version": number},
            }
        await db.commit()
        return pack_id

    async def _locked_plan_version(self, db: AsyncSession, plan_version_id: str) -> PlanVersion:
        row = await get_plan_row(db, plan_or_version_id=plan_version_id)
        if row is None:
            raise EngineBasePackError("plan_version_not_found")
        await self._inputs.lock_plan_version(db, plan_version_id)
        return row[0]

    async def _checked_build(
        self, db: AsyncSession, plan_version: PlanVersion, pack: WrittenPack
    ) -> _Built:
        built = await self._built(db, plan_version, pack.plan_version_id, pack.written)
        if built.faults:
            raise EngineBasePackError("; ".join(built.faults))
        return built


def _refs(built: _Built, generator: JsonObject) -> JsonObject:
    return {
        **specification_ref(built.specification),
        **built.grounding.refs(),
        "review": review_record(built.checked, built.request),
        "origin": "generated",
        "generator": generator,
    }
