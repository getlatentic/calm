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

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.domain.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.experiments.domain.types import (
    ConditionCode,
    ConditionRunStatus,
    ExecutionStatus,
    Hypothesis,
    PartialConditionFailureError,
)
from app.domains.experiments.infrastructure.models import ExperimentConditionRun
from app.domains.experiments.study_pack.artefact_projection import (
    pack_payload,
    review_pack_manifest,
)
from app.domains.experiments.study_pack.generation import prompt_fingerprint
from app.domains.experiments.study_pack.profiles import ConditionProfile, profile_for
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    SessionSignals,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.service import (
    ConditionedGenerationResult,
    ConditionedStudyPackService,
)
from app.domains.experiments.study_pack.study_design import StudyDesignConfig
from app.domains.expert_content.application.excerpt_resolver import resolve_reference_excerpts
from app.domains.expert_content.application.objective_record_links import (
    resolve_objective_record_links,
)
from app.domains.replay.application.recorder import replay_context
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now


def _curriculum_objective_ids(plan: SessionPlanView) -> list[str]:
    return [
        objective.curriculum_objective_id
        for objective in plan.lesson_plan_objectives
        if objective.curriculum_objective_id
    ]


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
    # record_id -> real textbook passage for the plan's reference citations.
    source_excerpts: dict[str, str] | None = None
    # curriculum_objective_id -> {record_id: grounding rank}, for objective-scoped retrieval.
    objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None


@dataclass(frozen=True)
class H2LearnerContext:
    """Per-focal-learner data for one H2 ``run_h2_for_learner`` call."""

    focal_learner_id: str
    focal_case_db_id: uuid.UUID
    learner_states: dict[str, ObjectiveLearnerState]
    # Session-level survey signals (tone/depth modifiers for P1; None pre-survey).
    session_signals: SessionSignals | None = None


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

        # Real textbook passages for the plan's reference citations — resolved
        # once per execution so evidence excerpts carry content, not labels.
        source_excerpts = await resolve_reference_excerpts(db, list(session_plan.references or []))
        # The expert linkage behind objective-scoped retrieval: which approved
        # reference belongs to which objective, and how well it grounds it.
        objective_record_links = await resolve_objective_record_links(
            db, _curriculum_objective_ids(session_plan)
        )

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
        # Resilient: each condition generates independently. One condition's
        # failure is recorded (for a FAILED run + individual retry) rather than
        # aborting the batch, so the conditions that succeed still persist+freeze.
        results: dict[ConditionCode, ConditionedGenerationResult] = {}
        failures: dict[ConditionCode, str] = {}
        for index, code in enumerate(generating, start=1):
            profile = profile_for(Hypothesis.H1, code)
            try:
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
                        source_excerpts=source_excerpts,
                        objective_record_links=objective_record_links,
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
            except Exception as exc:  # noqa: BLE001 - isolate one condition's failure from the batch
                failures[code] = str(exc)
                emit(
                    {
                        "type": "progress",
                        "phase": "generation",
                        "done": index,
                        "total": total,
                        "message": f"{code.value} generation failed",
                    }
                )

        # Pass 2 — split conditions into succeeded vs failed (a forked condition
        # inherits its source's outcome), then persist. The happy path (no
        # failures) keeps the exact existing atomic-all persistence; on partial
        # failure we persist the successes + a FAILED run per failed condition,
        # commit, then raise so the execution is marked failed-but-partial.
        success_payloads: list[_RunPersistencePayload] = []
        failed_codes: list[ConditionCode] = []
        for code in study_config.h1_conditions:
            profile = profile_for(Hypothesis.H1, code)
            source_code = profile.reuses_generation_from or code
            if source_code in failures:
                failed_codes.append(code)
                continue
            result = results.get(source_code)
            if result is None:
                raise ValueError(
                    f"condition {code.value} reuses {source_code.value}, "
                    "which produced no generation result"
                )
            success_payloads.append(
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

        runs = await self._persist_runs_atomically(db=db, payloads=success_payloads)
        for code in failed_codes:
            profile = profile_for(Hypothesis.H1, code)
            source_code = profile.reuses_generation_from or code
            runs.append(
                self._persist_failed_run(
                    db=db,
                    execution_db_id=execution_db_id,
                    hypothesis=Hypothesis.H1,
                    condition_code=code,
                    profile=profile,
                    error=failures.get(source_code, "generation failed"),
                )
            )
        await db.commit()
        if failed_codes:
            emit(
                {
                    "type": "done",
                    "phase": "generation",
                    "done": len(success_payloads),
                    "total": total,
                    "message": f"{len(failed_codes)} condition(s) failed — retry available",
                }
            )
            raise PartialConditionFailureError([code.value for code in failed_codes])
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
            # One execution's base pack is shared by every H2 condition and every
            # focal learner, and persistence happens only after all of them have
            # generated. Handing out the live objects would let an edit made for one
            # condition/learner rewrite another's already-generated record, so each
            # run gets section objects nobody else holds.
            base_sections = [
                section.model_copy(deep=True) for section in execution_ctx.base_sections
            ]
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
                        session_signals=learner_ctx.session_signals,
                        source_excerpts=execution_ctx.source_excerpts,
                        objective_record_links=execution_ctx.objective_record_links,
                    ),
                    sections=base_sections,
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
                    base_sections=base_sections,
                    learner_states=learner_ctx.learner_states,
                    base_pack_id=execution_ctx.base_pack_id,
                    focal_learner_id=learner_ctx.focal_learner_id,
                    profile=profile,
                    session_signals=learner_ctx.session_signals,
                    source_excerpts=execution_ctx.source_excerpts,
                    objective_record_links=execution_ctx.objective_record_links,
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
                runs.append(self._persist_run(db=db, payload=payload))
        return runs

    def _persist_run(
        self,
        *,
        db: AsyncSession,
        payload: _RunPersistencePayload,
    ) -> ExperimentConditionRun:
        """Persist one condition run and the artefact it produced.

        The run↔artefact link is stored once, on the artefact side
        (``Artefact.experiment_condition_run_id`` — an output points back at the
        run that produced it). That single FK requires the run row to exist
        before the artefact's INSERT.

        Ordering is handled by the ``Artefact.condition_run`` ORM relationship:
        assigning ``condition_run=run`` teaches SQLAlchemy's unit of work the
        dependency, so it inserts the run before the artefact and copies the
        run's id into the artefact's FK — no manual flush. The enclosing
        SAVEPOINT still rolls everything back if a later step in the batch fails.
        """
        result = payload.result
        validation = result.validation
        # Generation succeeded; a failed validation is surfaced via the JSON, not a
        # hard failure (keep expert eval unblocked — best-effort, needs_review).
        status = (
            ExecutionStatus.SUCCEEDED if validation is None or validation.passed else "needs_review"
        )
        condition_run_id = new_public_id(PublicIdPrefix.EXPERIMENT_CONDITION_RUN)
        run = ExperimentConditionRun(
            experiment_condition_run_id=condition_run_id,
            execution_db_id=payload.execution_db_id,
            focal_case_db_id=payload.focal_case_db_id,
            hypothesis=payload.hypothesis.value,
            condition_code=payload.condition_code.value,
            student_id=payload.student_id,
            status=status,
            error_message=None,
            condition_profile=payload.profile.model_dump(mode="json"),
            validation_result=(validation.model_dump(mode="json") if validation else None),
            generated_pack=pack_payload(result),
            model_name=CONFIG.dspy_model,
            prompt_version=prompt_fingerprint(),
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        db.add(run)
        # The artefact points back at the run (the single stored link); the
        # relationship assignment also pins the insert order.
        self._materialise_artefact(
            db=db,
            condition_run=run,
            result=result,
            plan_version_id=payload.plan_version_id,
            scope=payload.scope,
            student_id=payload.student_id,
            profile=payload.profile,
        )
        return run

    async def regenerate_condition(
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
        condition_code: ConditionCode,
    ) -> bool:
        """Regenerate ONE failed H1 condition (and any forks of it) in place.

        Regenerates the owning condition (a fork reuses its source's result),
        drops the stale ``FAILED`` rows for the affected codes, and persists fresh
        runs via the same path as a normal generation. The already-succeeded
        (frozen) conditions are never touched. Returns True when EVERY condition
        for the execution is now succeeded.
        """
        # Safety: only a FAILED condition may be regenerated. A succeeded
        # condition is frozen — never re-roll it (that would break the H1
        # reproducibility guarantee). Treat a non-failed target as a no-op.
        target_run = (
            (
                await db.execute(
                    select(ExperimentConditionRun).where(
                        ExperimentConditionRun.execution_db_id == execution_db_id,
                        ExperimentConditionRun.condition_code == condition_code.value,
                    )
                )
            )
            .scalars()
            .first()
        )
        if target_run is not None and target_run.status != ConditionRunStatus.FAILED:
            still_failed_now = (
                (
                    await db.execute(
                        select(ExperimentConditionRun.id).where(
                            ExperimentConditionRun.execution_db_id == execution_db_id,
                            ExperimentConditionRun.status == ConditionRunStatus.FAILED,
                        )
                    )
                )
                .scalars()
                .first()
            )
            return still_failed_now is None

        target_profile = profile_for(Hypothesis.H1, condition_code)
        source_code = target_profile.reuses_generation_from or condition_code
        source_profile = profile_for(Hypothesis.H1, source_code)
        with replay_context(
            kind="experiment_condition",
            correlation_id=execution_id,
            experiment_id=experiment_id,
            plan_version_id=plan_version_id,
            hypothesis=Hypothesis.H1.value,
            condition_code=source_code.value,
        ):
            result = await self.service.generate_base(
                experiment_id=experiment_id,
                lesson_id=lesson_id,
                session_plan=session_plan,
                profile=source_profile,
                source_excerpts=await resolve_reference_excerpts(
                    db, list(session_plan.references or [])
                ),
                objective_record_links=await resolve_objective_record_links(
                    db, _curriculum_objective_ids(session_plan)
                ),
            )
        # The owning condition + everything that forks it share this regeneration.
        affected = [
            code
            for code in study_config.h1_conditions
            if (profile_for(Hypothesis.H1, code).reuses_generation_from or code) == source_code
        ]
        affected_values = [code.value for code in affected]
        stale = (
            (
                await db.execute(
                    select(ExperimentConditionRun).where(
                        ExperimentConditionRun.execution_db_id == execution_db_id,
                        ExperimentConditionRun.condition_code.in_(affected_values),
                    )
                )
            )
            .scalars()
            .all()
        )
        for run in stale:
            await db.delete(run)
        await db.flush()
        for code in affected:
            self._persist_run(
                db=db,
                payload=_RunPersistencePayload(
                    execution_db_id=execution_db_id,
                    hypothesis=Hypothesis.H1,
                    condition_code=code,
                    profile=profile_for(Hypothesis.H1, code),
                    result=result,
                    plan_version_id=plan_version_id,
                    scope=ArtefactScope.CLASS_LEVEL,
                    student_id=None,
                    focal_case_db_id=None,
                ),
            )
        await db.commit()
        still_failed = (
            (
                await db.execute(
                    select(ExperimentConditionRun.id).where(
                        ExperimentConditionRun.execution_db_id == execution_db_id,
                        ExperimentConditionRun.status == ConditionRunStatus.FAILED,
                    )
                )
            )
            .scalars()
            .first()
        )
        return still_failed is None

    def _persist_failed_run(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        hypothesis: Hypothesis,
        condition_code: ConditionCode,
        profile: ConditionProfile,
        error: str,
        student_id: str | None = None,
        focal_case_db_id: uuid.UUID | None = None,
    ) -> ExperimentConditionRun:
        """Record a condition whose generation failed: a ``FAILED`` run, no artefact.

        Kept alongside its succeeded siblings so the results/condition grid shows
        the partial state, and so a research-admin retry can target this one run.
        """
        run = ExperimentConditionRun(
            experiment_condition_run_id=new_public_id(PublicIdPrefix.EXPERIMENT_CONDITION_RUN),
            execution_db_id=execution_db_id,
            focal_case_db_id=focal_case_db_id,
            hypothesis=hypothesis.value,
            condition_code=condition_code.value,
            student_id=student_id,
            status=ConditionRunStatus.FAILED,
            error_message=(error or "generation failed")[:2000],
            condition_profile=profile.model_dump(mode="json"),
            validation_result=None,
            generated_pack=None,
            model_name=CONFIG.dspy_model,
            prompt_version=prompt_fingerprint(),
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        db.add(run)
        return run

    def _materialise_artefact(
        self,
        *,
        db: AsyncSession,
        condition_run: ExperimentConditionRun,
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
        manifest = review_pack_manifest(
            result,
            artefact_id=artefact_id,
            plan_version_id=plan_version_id,
            scope=scope,
            student_id=student_id,
            created_at=utc_now(),
        )
        db.add(
            Artefact(
                artefact_id=artefact_id,
                artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
                scope=scope.value,
                plan_version_id=plan_version_id,
                student_id=student_id,
                # Assign the relationship (not the raw FK column): this both
                # records the link and orders the run's INSERT before this one.
                condition_run=condition_run,
                manifest=manifest,
                review_status=review_status,
            )
        )
        return artefact_id
