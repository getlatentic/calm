"""How a piece of content came to be, in the order it happened.

The engine wrote it, the teacher asked for changes, the engine wrote it again, and the teacher
approved a version. A step that comes from an engine run carries the run, so a page can play
back its model calls.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.application.ports import Approval
from app.domains.content_engine.infrastructure.draft_runs import DraftRun
from app.shared.time import as_utc

StepKind = Literal["written", "feedback", "revised", "approved"]

#: Steps at the same moment keep this order: the question, its answer, then the decision.
_ORDER: dict[StepKind, int] = {"feedback": 0, "written": 1, "revised": 1, "approved": 2}


@dataclass(frozen=True)
class ReplayStep:
    kind: StepKind
    at: datetime
    #: What the teacher asked, or who approved which version; empty for a run.
    detail: str
    #: The engine run behind the step, when there is one.
    run: DraftRun | None = None


def replay_steps(
    runs: Sequence[DraftRun],
    revisions: Sequence[RevisionRecord],
    approvals: Sequence[Approval],
) -> list[ReplayStep]:
    """The steps oldest first.

    ``runs[0]`` wrote the content and ``runs[n]`` answered the n-th piece of feedback.
    A piece of feedback sits just before the run that answered it.
    """
    ordered = sorted(revisions, key=lambda revision: revision.turn_number)
    steps: list[ReplayStep] = []
    if runs:
        steps.append(ReplayStep("written", runs[0].started_at, "", runs[0]))
    for number, revision in enumerate(ordered, start=1):
        answer = runs[number] if number < len(runs) else None
        asked_at = answer.started_at if answer else as_utc(revision.created_at)
        steps.append(ReplayStep("feedback", asked_at, revision.instruction))
        if answer:
            steps.append(ReplayStep("revised", answer.started_at, revision.summary or "", answer))
    steps += [
        ReplayStep(
            "approved",
            as_utc(approval.approved_at),
            f"Version {approval.approved_version}"
            + (f" approved by {approval.approved_by}" if approval.approved_by else " approved"),
        )
        for approval in approvals
    ]
    return sorted(steps, key=lambda step: (step.at, _ORDER[step.kind]))
