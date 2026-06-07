"""Spec-faithful experiment runner (eval-plan §21).

Runs the conditioned study-pack pipeline once per H1 condition (and per H2/P1
focal learner) and persists each as a fully reproducible ``ExperimentConditionRun``:
the exact condition profile, the deterministic validation outcome, the generated
pack, and model/prompt provenance. Generation is synchronous — this is a research
batch, not a user request — and every LM call is tagged for the replay log.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.domain.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (
    sections_to_review_pack_manifest,
)
from app.domains.experiments.domain.types import ConditionCode, ExecutionStatus, Hypothesis
from app.domains.experiments.infrastructure.models import ExperimentConditionRun
from app.domains.experiments.study_pack.profiles import ConditionProfile, profile_for
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.service import (
    ConditionedGenerationResult,
    ConditionedStudyPackService,
)
from app.domains.experiments.study_pack.study_design import StudyDesignConfig
from app.domains.replay.application.recorder import replay_context
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now

PROMPT_VERSION = "study_pack_v1"


@dataclass(frozen=True)
class H2ExecutionContext:
    """Lesson/execution-invariant data for an H2 run — built once, reused per learner.

    Splits the per-execution invariants (lesson identity, base pack, study config)
    from the per-focal-learner data (``H2LearnerContext``) so ``run_h2_for_learner``
    can take three params (``db``, both contexts) instead of 13 individual kwargs
    (P4.6 / Rule 4: ports + per-call data, not a flat argument tape).
    """

    execution_db_id: uuid.UUID
    execution_id: str
    experiment_id: str
    lesson_id: str
    plan_version_id: str
    session_plan: SessionPlanView
    base_sections: list[StudyPackSectionOutput]
    base_pack_id: str
    study_config: StudyDesignConfig


@dataclass(frozen=True)
class H2LearnerContext:
    """Per-focal-learner data for one H2 ``run_h2_for_learner`` call."""

    focal_learner_id: str
    focal_case_db_id: uuid.UUID
    learner_states: dict[str, ObjectiveLearnerState]


@dataclass(frozen=True)
class _RunPersistencePayload:
    """Write-aggregate for a single ``ExperimentConditionRun`` insert.

    Bundles the 9 per-run values that ``_persist_run`` needs so the
    method signature is ``(db, payload)`` instead of an 11-arg tape. The
    aggregate is built once per condition in the H1/H2 driver and passed
    as a single value into the persistence layer — the principle here is
    the same as ``H2ExecutionContext`` (P4.6 / Rule 4: ports + per-call
    data, not flat argument tapes).
    """

    execution_db_id: uuid.UUID
    hypothesis: Hypothesis
    condition_code: ConditionCode
    profile: ConditionProfile
    result: ConditionedGenerationResult
    plan_version_id: str
    scope: ArtefactScope
    student_id: str | None
    focal_case_db_id: uuid.UUID | None


def _pack_payload(result: ConditionedGenerationResult) -> JsonObject:
    return {
        "sections": [section.model_dump(mode="json") for section in result.sections],
        "repaired": result.repaired,
        "request_policy": result.request.policy.model_dump(mode="json"),
    }


class ConditionedExperimentRunner:
    """Drives conditioned generation over an execution and persists condition runs."""

    def __init__(self, service: ConditionedStudyPackService | None = None) -> None:
        self.service = service or ConditionedStudyPackService()

    async def run_h1(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        execution_id: str,
        experiment_id: str,
        lesson_id: str,
        plan_version_id: str,
        session_plan: SessionPlanView,
        study_config: StudyDesignConfig,
        on_progress: Callable[[JsonObject], None] | None = None,
    ) -> list[ExperimentConditionRun]:
        """Generate + persist one condition run per H1 condition (C0-C4).

        C0-C3 each generate once. A teacher-validation condition (C4) does NOT
        regenerate: it forks the pack of the sibling named by
        ``reuses_generation_from`` (C3) and lands its own ``pending`` artefact, so the
        gate is applied to C3's actual pack and the C3->C4 contrast isolates the
        teacher gate alone (rather than a fresh stochastic draw).

        ``on_progress`` (if given) receives start/progress/done events so the UI can
        stream live generation progress per condition.
        """

        def emit(event: JsonObject) -> None:
            if on_progress is not None:
                on_progress(event)

        # Pass 1 — generate only the conditions that own a generation (C0-C3).
        generating = [
            code
            for code in study_config.h1_conditions
            if profile_for(Hypothesis.H1, code).reuses_generation_from is None
        ]
        total = len(generating)
        emit(
            {
                "type": "start",
                "phase": "generation",
                "done": 0,
                "total": total,
                "message": f"Generating {total} study pack(s)…",
            }
        )
        results: dict[ConditionCode, ConditionedGenerationResult] = {}
        for index, code in enumerate(generating, start=1):
            profile = profile_for(Hypothesis.H1, code)
            with replay_context(
                kind="experiment_condition",
                correlation_id=execution_id,
                experiment_id=experiment_id,
                plan_version_id=plan_version_id,
                hypothesis=Hypothesis.H1.value,
                condition_code=code.value,
            ):
                results[code] = await self.service.generate_base(
                    experiment_id=experiment_id,
                    lesson_id=lesson_id,
                    session_plan=session_plan,
                    profile=profile,
                )
            emit(
                {
                    "type": "progress",
                    "phase": "generation",
                    "done": index,
                    "total": total,
                    "message": f"Generated study pack {code.value}",
                }
            )

        # Pass 2 — build one payload per condition (forked conditions reuse their source),
        # then persist atomically. Per-condition payloads are built upfront so the
        # SAVEPOINT in ``_persist_runs_atomically`` brackets exactly the DB writes;
        # a failure mid-loop rolls back every prior run in this batch.
        payloads: list[_RunPersistencePayload] = []
        for code in study_config.h1_conditions:
            profile = profile_for(Hypothesis.H1, code)
            source_code = profile.reuses_generation_from or code
            result = results.get(source_code)
            if result is None:
                raise ValueError(
                    f"condition {code.value} reuses {source_code.value}, "
                    "which produced no generation result"
                )
            payloads.append(
                _RunPersistencePayload(
                    execution_db_id=execution_db_id,
                    hypothesis=Hypothesis.H1,
                    condition_code=code,
                    profile=profile,
                    result=result,
                    plan_version_id=plan_version_id,
                    scope=ArtefactScope.CLASS_LEVEL,
                    student_id=None,
                    focal_case_db_id=None,
                )
            )
        runs = await self._persist_runs_atomically(db=db, payloads=payloads)
        await db.commit()
        emit(
            {
                "type": "done",
                "phase": "generation",
                "done": total,
                "total": total,
                "message": f"{len(runs)} study pack(s) generated (C0–C4)",
            }
        )
        return runs

    async def run_h2_for_learner(
        self,
        *,
        db: AsyncSession,
        execution_ctx: H2ExecutionContext,
        learner_ctx: H2LearnerContext,
    ) -> list[ExperimentConditionRun]:
        """Persist P0 (base reused, no LLM) + P1 (personalised) for one focal learner.

        Two-phase like ``run_h1``: generation first (LLM, no DB writes), then
        a single atomic SAVEPOINT around the per-condition persistence. P0
        and P1 for one focal learner land together or not at all.
        """
        # Pass 1 — produce a generation result per H2 condition. No DB writes here.
        results_by_code: dict[ConditionCode, ConditionedGenerationResult] = {}
        for code in execution_ctx.study_config.h2_conditions:
            profile = profile_for(Hypothesis.H2, code)
            if profile.personalisation.reuses_base_sections:
                results_by_code[code] = ConditionedGenerationResult(
                    request=self.service.builder.build_h2_request(
                        experiment_id=execution_ctx.experiment_id,
                        lesson_id=execution_ctx.lesson_id,
                        session_plan=execution_ctx.session_plan,
                        base_pack_id=execution_ctx.base_pack_id,
                        focal_learner_id=learner_ctx.focal_learner_id,
                        learner_states=learner_ctx.learner_states,
                        profile=profile,
                    ),
                    sections=execution_ctx.base_sections,
                )
                continue
            with replay_context(
                kind="experiment_condition",
                correlation_id=execution_ctx.execution_id,
                experiment_id=execution_ctx.experiment_id,
                plan_version_id=execution_ctx.plan_version_id,
                hypothesis=Hypothesis.H2.value,
                condition_code=code.value,
                learner_id=learner_ctx.focal_learner_id,
            ):
                results_by_code[code] = await self.service.personalise(
                    experiment_id=execution_ctx.experiment_id,
                    lesson_id=execution_ctx.lesson_id,
                    session_plan=execution_ctx.session_plan,
                    base_sections=execution_ctx.base_sections,
                    learner_states=learner_ctx.learner_states,
                    base_pack_id=execution_ctx.base_pack_id,
                    focal_learner_id=learner_ctx.focal_learner_id,
                    profile=profile,
                )

        # Pass 2 — build payloads then persist atomically.
        payloads: list[_RunPersistencePayload] = [
            _RunPersistencePayload(
                execution_db_id=execution_ctx.execution_db_id,
                hypothesis=Hypothesis.H2,
                condition_code=code,
                profile=profile_for(Hypothesis.H2, code),
                result=results_by_code[code],
                plan_version_id=execution_ctx.plan_version_id,
                scope=ArtefactScope.LEARNER_LEVEL,
                student_id=learner_ctx.focal_learner_id,
                focal_case_db_id=learner_ctx.focal_case_db_id,
            )
            for code in execution_ctx.study_config.h2_conditions
        ]
        runs = await self._persist_runs_atomically(db=db, payloads=payloads)
        await db.commit()
        return runs

    async def _persist_runs_atomically(  # noqa: D401
        self,
        *,
        db: AsyncSession,
        payloads: Sequence[_RunPersistencePayload],
    ) -> list[ExperimentConditionRun]:
        """Persist every condition run in this batch inside one SAVEPOINT.

        Makes the use-case-level transaction boundary explicit (per the
        baseline rule that the application layer coordinates transactions
        and ``code-design-rules.md`` Rule 3 on owning a transaction).
        Today's behaviour was safe by accident — no mid-loop flush + a single
        terminal ``db.commit()`` — but any future refactor that slips in an
        intermediate ``db.commit()`` or ``await db.flush()`` would silently
        break atomicity. The ``async with db.begin_nested()`` wrap makes the
        invariant impossible to break by drift: a failure anywhere in the
        loop rolls back every prior run in the batch.

        Partial state would corrupt the results dashboard, which expects
        every H1/H2 condition for one execution to land together.

        The SAVEPOINT releases on success; the caller's terminal
        ``await db.commit()`` flushes the outer transaction.
        """
        runs: list[ExperimentConditionRun] = []
        async with db.begin_nested():
            for payload in payloads:
                runs.append(await self._persist_run(db=db, payload=payload))
        return runs

    async def _persist_run(
        self,
        *,
        db: AsyncSession,
        payload: _RunPersistencePayload,
    ) -> ExperimentConditionRun:
        """Persist one condition run + its artefact in a cycle-safe order.

        ``ExperimentConditionRun.artefact_id`` and ``Artefact.experiment_condition_run_id``
        form a circular foreign key — each side points at the other. SQLAlchemy
        can't topo-sort a cycle without a ``post_update`` relationship, and
        empirically (verified by the live retry that re-tripped the FK after a
        reorder-only attempt) it picks an order that lands the artefact first
        and the ECR second, tripping ``fk_artefacts_experiment_condition_run_id``.

        Both FK columns are ``nullable=True``, so we break the cycle with three
        explicit flushes inside the SAVEPOINT. The SAVEPOINT around
        ``_persist_runs_atomically`` still rolls back every flush if any step
        fails — intermediate flushes are safe inside a SAVEPOINT.

        1. INSERT the ECR with ``artefact_id=None`` → flush → ECR exists in DB
        2. INSERT the Artefact referencing the ECR  → flush → Artefact exists
        3. UPDATE the ECR with the artefact id      → flushed on outer commit
        """
        result = payload.result
        validation = result.validation
        # Generation succeeded; a failed validation is surfaced via the JSON, not a
        # hard failure (keep expert eval unblocked — best-effort, needs_review).
        status = (
            ExecutionStatus.SUCCEEDED if validation is None or validation.passed else "needs_review"
        )
        condition_run_id = new_public_id(PublicIdPrefix.EXPERIMENT_CONDITION_RUN)
        # Phase 1 — ECR row first with no artefact reference. This makes the
        # session's pending-INSERT list start with the ECR, breaking the cycle.
        run = ExperimentConditionRun(
            experiment_condition_run_id=condition_run_id,
            execution_db_id=payload.execution_db_id,
            focal_case_db_id=payload.focal_case_db_id,
            hypothesis=payload.hypothesis.value,
            condition_code=payload.condition_code.value,
            student_id=payload.student_id,
            artefact_id=None,
            status=status,
            error_message=None,
            condition_profile=payload.profile.model_dump(mode="json"),
            validation_result=(validation.model_dump(mode="json") if validation else None),
            generated_pack=_pack_payload(result),
            model_name=CONFIG.dspy_model,
            prompt_version=PROMPT_VERSION,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        db.add(run)
        # Flush 1 — emit the ECR INSERT now, so the row exists before the
        # artefact's FK references it.
        await db.flush()
        # Phase 2 — artefact references the ECR (now in the DB).
        artefact_id = self._materialise_artefact(
            db=db,
            condition_run_id=condition_run_id,
            result=result,
            plan_version_id=payload.plan_version_id,
            scope=payload.scope,
            student_id=payload.student_id,
            profile=payload.profile,
        )
        # Flush 2 — emit the Artefact INSERT now, so the row exists before
        # the ECR's artefact_id FK references it.
        await db.flush()
        # Phase 3 — backfill the ECR's artefact_id. SQLAlchemy emits an
        # UPDATE that the outer ``db.commit()`` flushes alongside the rest.
        run.artefact_id = artefact_id
        return run

    def _materialise_artefact(
        self,
        *,
        db: AsyncSession,
        condition_run_id: str,
        result: ConditionedGenerationResult,
        plan_version_id: str,
        scope: ArtefactScope,
        student_id: str | None,
        profile: ConditionProfile,
    ) -> str:
        """Render the conditioned sections as a PostClassReviewPack artefact.

        The existing rater UI then displays them by ``artefact_id``.

        Conditions with a teacher-validation gate (C4) land the artefact as ``pending``
        so it enters the existing teacher review queue and flows through the standard
        review -> feedback -> regeneration -> final-approval lifecycle; the evaluation
        packet points at this artefact_id, so the approved/revised manifest is what raters
        see. Conditions without the gate (C0-C3) auto-finalise as ``approved``.
        """
        artefact_id = new_public_id(PublicIdPrefix.ARTEFACT)
        review_status = (
            ArtefactReviewStatus.PENDING
            if profile.teacher_validation.enabled
            else ArtefactReviewStatus.APPROVED
        )
        units = result.request.units
        manifest = sections_to_review_pack_manifest(
            sections=result.sections,
            artefact_id=artefact_id,
            plan_version_id=plan_version_id,
            scope=scope,
            lesson_context=result.request.lesson_context,
            created_at=utc_now(),
            lesson_plan_objectives=[
                {
                    "lesson_objective_id": unit.lesson_objective_id,
                    "objective_text": unit.objective_text,
                }
                for unit in units
            ],
            student_id=student_id,
            personalisation_bands={
                unit.lesson_objective_id: unit.objective_learner_state.status
                for unit in units
                if unit.objective_learner_state is not None
            },
        )
        db.add(
            Artefact(
                artefact_id=artefact_id,
                artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
                scope=scope.value,
                plan_version_id=plan_version_id,
                student_id=student_id,
                experiment_condition_run_id=condition_run_id,
                manifest=manifest,
                review_status=review_status,
            )
        )
        return artefact_id
