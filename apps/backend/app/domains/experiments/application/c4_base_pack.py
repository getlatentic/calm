"""Resolve the teacher-validated C4 base pack and enforce the H1-to-H2 gate.

H2 personalises from the **teacher-validated C4 pack** rather than the
auto-approved C3 pack, because the teacher gate is the experimental control: what
H2 varies is personalisation, against a base a human has signed off. C4 is that
sign-off. The teacher reviews and edits the C3 base pack through the pack
revision loop and approves it.

There is no separate decision-recording surface. The teacher approves the C4
condition-run artefact *itself* — the PENDING pack the H1 pipeline forks from C3
— so ``current_c4_artefact`` is the single source of truth for "the base pack the
teacher validates", and the gate below reads its review status.
"""

from __future__ import annotations

import uuid
from typing import Protocol

from pydantic import ValidationError

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (
    review_pack_manifest_to_sections,
)
from app.domains.artefacts.types.post_class_review_pack.schemas import PostClassReviewPack
from app.domains.experiments.domain import ConditionCode, Hypothesis
from app.domains.experiments.domain.types import ConditionedInputsMissingError
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
)
from app.domains.experiments.review_pack_study.h2.execution import ApprovedBasePack

C4_BASE_PACK_ID_PREFIX = "c4-base:"


class C4ArtefactReader(Protocol):
    """Read the teacher-governed C4 pack attached to an experiment."""

    async def list_executions_for_experiment(
        self, experiment_db_id: uuid.UUID
    ) -> list[ExperimentExecution]: ...

    async def list_condition_runs(
        self, execution_db_id: uuid.UUID
    ) -> list[ExperimentConditionRun]: ...

    async def current_artefact_for_condition_run(self, run_id: str) -> Artefact | None: ...


async def current_c4_artefact(
    *,
    experiments: C4ArtefactReader,
    experiment: Experiment,
) -> Artefact | None:
    """The experiment's C4 base-pack artefact (any review status), or None.

    This is the pack the teacher reviews and approves: the H1 pipeline forks it
    from C3 as PENDING, and the teacher's approval flips it to APPROVED. Returns
    None before H1 has run. The resolver prefers the approved version when
    several artefacts exist for the run.
    """
    for execution in await experiments.list_executions_for_experiment(experiment.id):
        if execution.hypothesis != Hypothesis.H1.value:
            continue
        for run in await experiments.list_condition_runs(execution.id):
            if run.condition_code != ConditionCode.C4.value:
                continue
            artefact = await experiments.current_artefact_for_condition_run(
                run.experiment_condition_run_id
            )
            if artefact is not None:
                return artefact
    return None


async def c4_pack_approved(
    *,
    experiments: C4ArtefactReader,
    experiment: Experiment,
) -> bool:
    """Whether the teacher has approved C4 — H2 personalisation's precondition."""
    artefact = await current_c4_artefact(experiments=experiments, experiment=experiment)
    return artefact is not None and artefact.review_status == ArtefactReviewStatus.APPROVED


async def approved_c4_base(
    *,
    experiments: C4ArtefactReader,
    experiment: Experiment,
) -> ApprovedBasePack:
    """The teacher-validated C4 pack H2 personalises from, or why it is not usable.

    Only H2's worker path calls this, so an unmet gate is an input the run does
    not have — recorded on the execution row, never answered to an HTTP caller.
    """
    artefact = await current_c4_artefact(experiments=experiments, experiment=experiment)
    if artefact is None:
        raise ConditionedInputsMissingError("h2_requires_approved_c4_base")
    if artefact.review_status != ArtefactReviewStatus.APPROVED:
        raise ConditionedInputsMissingError("h2_requires_approved_c4_base")

    try:
        pack = PostClassReviewPack.model_validate(artefact.manifest)
    except ValidationError as exc:
        raise ConditionedInputsMissingError("c4_base_pack_manifest_invalid") from exc

    sections = review_pack_manifest_to_sections(pack)
    if not sections:
        # An approved artefact that yields nothing is malformed data, not a gate
        # a teacher can clear by approving something.
        raise ConditionedInputsMissingError("c4_base_pack_has_no_sections")

    return ApprovedBasePack(
        pack_id=f"{C4_BASE_PACK_ID_PREFIX}{artefact.artefact_id}",
        sections=sections,
    )
