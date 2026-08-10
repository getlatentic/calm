"""What each objective is allowed to cite, under the condition's retrieval scope.

``RetrievalPolicy.evidence_scope`` says how widely a unit's textbook evidence is
drawn. ``"objective"`` means a unit sees the approved references linked to ITS
objective; anything broader means every unit sees the same slice of the lesson's
reference list. The index answers per objective so the scope is enforced where
the unit is built, rather than a single list being computed once and handed to
every unit alike.

A ``REF-n`` label is assigned per plan reference and never reused, so a ref
means the same source everywhere in a request and the validator's ref check
stays meaningful across sections.
"""

from __future__ import annotations

from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import SourceEvidenceItem
from app.domains.expert_content.application.excerpt_resolver import reference_record_id
from app.shared.session_plan_view import SessionPlanView

# Rank given to a linked record whose reference the plan does not carry.
_UNLINKED = (99, 0)


class EvidenceIndex:
    """The evidence items each lesson objective may be shown."""

    def __init__(
        self,
        *,
        shared: list[SourceEvidenceItem] | None = None,
        by_objective: dict[str, list[SourceEvidenceItem]] | None = None,
    ) -> None:
        self._shared = shared or []
        self._by_objective = by_objective

    def for_objective(self, lesson_objective_id: str) -> list[SourceEvidenceItem]:
        """Fresh copies, so one unit's items can never be reached through another."""
        scoped = (
            self._shared
            if self._by_objective is None
            else self._by_objective.get(lesson_objective_id, self._shared)
        )
        return [item.model_copy(deep=True) for item in scoped]


def build_evidence_index(
    plan: SessionPlanView,
    profile: ConditionProfile,
    *,
    source_excerpts: dict[str, str] | None = None,
    objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
) -> EvidenceIndex:
    """The index a condition's retrieval policy calls for.

    Objective scoping needs the expert linkage; without it the plan's reference
    order is the only ordering available, so the request falls back to the
    lesson-wide slice rather than silently showing a unit nothing.
    """
    if not profile.retrieval.provides_evidence:
        return EvidenceIndex()
    labelled = _labelled_references(plan, source_excerpts or {})
    limit = profile.retrieval.max_evidence_items_per_unit
    shared = [item for _, item in labelled[:limit]]
    if profile.retrieval.evidence_scope != "objective" or not objective_record_links:
        return EvidenceIndex(shared=shared)
    return EvidenceIndex(
        shared=shared,
        by_objective=_by_objective(plan, labelled, objective_record_links, limit),
    )


def _labelled_references(
    plan: SessionPlanView, excerpts: dict[str, str]
) -> list[tuple[str | None, SourceEvidenceItem]]:
    """Every plan reference as ``(record_id, item)``, labelled ``REF-n`` in plan order.

    The label is fixed per reference rather than per unit, so two objectives
    citing the same source cite the same ref. Where the citation's record
    resolves the excerpt is the real passage; otherwise the citation string
    stands in, and the model is grounding in a label.
    """
    labelled: list[tuple[str | None, SourceEvidenceItem]] = []
    for index, reference in enumerate(plan.references, start=1):
        if not reference:
            continue
        record_id = reference_record_id(reference)
        passage = excerpts.get(record_id) if record_id else None
        labelled.append(
            (
                record_id,
                SourceEvidenceItem(
                    source_ref=f"REF-{index}",
                    excerpt=passage or reference,
                    title=reference if passage else None,
                ),
            )
        )
    return labelled


def _by_objective(
    plan: SessionPlanView,
    labelled: list[tuple[str | None, SourceEvidenceItem]],
    links: dict[str, dict[str, tuple[int, int]]],
    limit: int,
) -> dict[str, list[SourceEvidenceItem]]:
    """Each objective's references, best-grounded first, capped by the policy."""
    scoped: dict[str, list[SourceEvidenceItem]] = {}
    for objective in plan.lesson_plan_objectives:
        ranks = links.get(objective.curriculum_objective_id or "")
        if not ranks:
            continue
        ranked = [
            (ranks.get(record_id, _UNLINKED), item)
            for record_id, item in labelled
            if record_id and record_id in ranks
        ]
        ranked.sort(key=lambda pair: pair[0])
        items = [item for _, item in ranked[:limit]]
        for item in items:
            item.lesson_objective_id = objective.lesson_objective_id
            item.curriculum_objective_id = objective.curriculum_objective_id
        scoped[objective.lesson_objective_id] = items
    return scoped
