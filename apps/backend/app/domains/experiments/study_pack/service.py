"""Per-condition conditioned generation: build request -> generate -> validate -> repair.

eval-plan §20-21 (per-condition core). This is the reusable unit the experiment
runner calls once per H1 condition and once per H2/P1 (focal learner). It returns
the generated sections together with the validation result and the exact request
used, so the runner can persist a fully reproducible condition run.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass

from pydantic import BaseModel, ConfigDict

from app.domains.experiments.study_pack.generation import (
    ExperimentStudyPackPersonaliser,
    StudyPackSectionGenerator,
)
from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.request_builder import StudyPackConditionRequestBuilder
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    SessionSignals,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.validator import (
    StudyPackValidator,
    ValidationResult,
    scrub_invented_source_claims,
)
from app.shared.session_plan_view import SessionPlanView


class ConditionedGenerationResult(BaseModel):
    """The reproducible output of one conditioned generation."""

    model_config = ConfigDict(extra="forbid")

    request: StudyPackGenerationRequest
    sections: list[StudyPackSectionOutput]
    validation: ValidationResult | None = None
    repaired: bool = False
    # True when the deterministic claim-scrub had to fire (LLM repair failed
    # to remove an invented provenance claim) — a repair-quality signal.
    scrubbed: bool = False


def _unit_for_section(section: StudyPackSectionOutput) -> StudyPackGenerationUnit:
    """Minimal generation unit when no lesson-step unit maps to a base section."""
    return StudyPackGenerationUnit(
        unit_id=section.section_id,
        lesson_objective_id=section.lesson_objective_id,
        objective_text=section.title,
    )


@dataclass(frozen=True)
class _UnitLookup:
    """Which generation unit a section belongs to, resolved by id then objective.

    ``_normalise_section`` stamps ``section_id = unit.unit_id``, so the id is an
    exact match; the objective is the fallback for sections recovered from an
    approved pack that was built under a different unit shape. Matching on the
    objective ALONE collides whenever one objective owns several core steps, and
    the personalise/repair passes then rebuild both sections from a single step —
    duplicating its content under one ``section_id`` and dropping the other
    step's grounded figures.
    """

    by_unit_id: dict[str, StudyPackGenerationUnit]
    by_objective: dict[str, StudyPackGenerationUnit]

    @classmethod
    def of(cls, units: Sequence[StudyPackGenerationUnit]) -> _UnitLookup:
        by_objective: dict[str, StudyPackGenerationUnit] = {}
        for unit in units:
            by_objective.setdefault(unit.lesson_objective_id, unit)
        return cls(
            by_unit_id={unit.unit_id: unit for unit in units},
            by_objective=by_objective,
        )

    def resolve(self, section: StudyPackSectionOutput) -> StudyPackGenerationUnit | None:
        return self.by_unit_id.get(section.section_id) or self.by_objective.get(
            section.lesson_objective_id
        )


_REF_MENTION = re.compile(r"REF[-‑]\d+")


def _section_cited_refs(section: StudyPackSectionOutput) -> set[str]:
    """Every source ref the base section cites — structured fields AND inline text.

    Generated blocks often carry refs only as inline "_Sources: REF-1_" text
    (structured ``source_refs`` lists empty), so both channels count.
    """
    refs = set(section.source_refs)
    for block in section.blocks:
        refs.update(block.source_refs)
        if block.text:
            refs.update(m.replace("‑", "-") for m in _REF_MENTION.findall(block.text))
    return {ref for ref in refs if ref}


def _scope_unit_evidence(
    unit: StudyPackGenerationUnit, base_section: StudyPackSectionOutput
) -> StudyPackGenerationUnit:
    """P1 evidence = only the excerpts the approved base section actually cites.

    Personalisation must not pull content from references unrelated to the
    section (H2 design: adapt the approved base, never re-open the whole
    reference list). When the base cites nothing recognisable, the unit keeps
    its full evidence — better grounded than blind.
    """
    cited = _section_cited_refs(base_section)
    scoped = [item for item in unit.source_evidence if item.source_ref in cited]
    if not scoped:
        return unit
    return unit.model_copy(update={"source_evidence": scoped})


def _issue_messages(validation: ValidationResult) -> list[str]:
    return [
        f"{check.check}: {check.message}"
        for check in validation.checks
        if not check.passed and check.message
    ]


def _only_source_claims_failing(validation: ValidationResult) -> bool:
    failing = {check.check for check in validation.checks if not check.passed}
    return failing == {"no_invented_source_claims"}


def _implicated_objectives(
    validation: ValidationResult, sections: list[StudyPackSectionOutput]
) -> set[str] | None:
    """The objective ids the failing checks actually point at.

    Repairing only those sections avoids regenerating fine sections (which
    wastes calls and can introduce NEW errors). Returns None when a failing
    check can't be attributed to specific sections — callers then fall back to
    repairing everything.
    """
    implicated: set[str] = set()
    for check in validation.checks:
        if check.passed:
            continue
        details = check.details or {}
        if check.check == "no_invented_source_claims":
            implicated.update(details.get("sections_with_invented_claims", []))
        elif check.check == "scope_compliance":
            implicated.update(details.get("out_of_scope", []))
        elif check.check == "source_refs_present":
            implicated.update(details.get("sections_without_refs", []))
        elif check.check == "source_refs_valid":
            invalid = set(details.get("invalid_refs", []))
            implicated.update(
                section.lesson_objective_id
                for section in sections
                if _section_cited_refs(section) & invalid
            )
        elif check.check in ("objective_preservation", "objective_coverage"):
            # A dropped/missing objective can't be restored by editing the
            # sections that exist — nothing to implicate.
            continue
        else:
            return None  # unknown check: be conservative, repair everything
    return implicated or None


def _unit_for_p1_repair(
    unit: StudyPackGenerationUnit, base_section: StudyPackSectionOutput
) -> StudyPackGenerationUnit:
    """A P1 repair must see what P1 personalisation sees — never more.

    H2 request units carry raw lesson-plan step content (they serve H1
    generation); leaving it in the repair prompt would smuggle the lesson plan
    back into the personalisation path (H2 design: adapt the approved base,
    never regenerate from the plan). Strip the step fields and scope the
    evidence to what the base section cites.
    """
    return _scope_unit_evidence(unit, base_section).model_copy(
        update={
            "source_step_id": None,
            "step_title": None,
            "step_content": None,
            "instructional_type": None,
            "estimated_minutes": None,
            "teacher_activities": [],
            "student_activities": [],
        }
    )


def _issues_for_section(
    section_id: str, all_section_ids: list[str], issues: list[str]
) -> list[str]:
    """Only this section's issues (plus unattributed ones) reach its repair.

    Repairing lop01 while reading lop02's quoted phrases invites the model to
    'fix' text that isn't broken.
    """
    other_ids = [other for other in all_section_ids if other != section_id]
    return [
        issue
        for issue in issues
        if section_id in issue or not any(other in issue for other in other_ids)
    ]


class ConditionedStudyPackService:
    """Generates one condition's pack with the profile-declared validation/retry."""

    def __init__(
        self,
        *,
        builder: StudyPackConditionRequestBuilder | None = None,
        generator: StudyPackSectionGenerator | None = None,
        personaliser: ExperimentStudyPackPersonaliser | None = None,
        validator: StudyPackValidator | None = None,
    ) -> None:
        self.builder = builder or StudyPackConditionRequestBuilder()
        self.generator = generator or StudyPackSectionGenerator()
        self.personaliser = personaliser or ExperimentStudyPackPersonaliser()
        self.validator = validator or StudyPackValidator()

    async def generate_base(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        source_excerpts: dict[str, str] | None = None,
        objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
    ) -> ConditionedGenerationResult:
        """H1 (C0-C3): build the request, generate every section, validate + repair."""
        request = self.builder.build_h1_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            profile=profile,
            source_excerpts=source_excerpts,
            objective_record_links=objective_record_links,
        )
        sections = await self.generator.generate_pack(request=request)
        return await self._finalise(profile=profile, request=request, sections=sections)

    async def personalise(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        base_sections: list[StudyPackSectionOutput],
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        profile: ConditionProfile,
        session_signals: SessionSignals | None = None,
        source_excerpts: dict[str, str] | None = None,
        objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
    ) -> ConditionedGenerationResult:
        """H2/P1: personalise each base section under the learner state, preserving objectives."""
        # pylint: disable=duplicate-code
        # The same H2 request inputs are threaded into build_h2_request from
        # the P0 (runner) and P1 (here) call sites; bundling them into the signature
        # would not improve clarity.
        request = self.builder.build_h2_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            learner_states=learner_states,
            profile=profile,
            session_signals=session_signals,
            source_excerpts=source_excerpts,
            objective_record_links=objective_record_links,
        )
        # Personalise per BASE section (the unit of an approved pack), not per
        # lesson-step: this preserves every base objective regardless of how many
        # steps map to it. Each section keeps the base unless the learner has a
        # state for that objective.
        units = _UnitLookup.of(request.units)
        sections: list[StudyPackSectionOutput] = []
        for base_section in base_sections:
            state = learner_states.get(base_section.lesson_objective_id)
            if state is None:
                sections.append(base_section)  # no learner state -> preserve base
                continue
            unit = units.resolve(base_section) or _unit_for_section(base_section)
            unit = _scope_unit_evidence(unit, base_section)
            personalised = await self.personaliser.personalise_section(
                request=request,
                unit=unit,
                base_section=base_section,
                learner_state=state,
            )
            # Never emit an empty personalised section — preserve the base content.
            sections.append(personalised if personalised.blocks else base_section)
        return await self._finalise(
            profile=profile, request=request, sections=sections, base_sections=base_sections
        )

    async def _finalise(
        self,
        *,
        profile: ConditionProfile,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> ConditionedGenerationResult:
        if not profile.validation.enabled:
            return ConditionedGenerationResult(request=request, sections=sections)

        validation = self.validator.validate(
            profile=profile, sections=sections, request=request, base_sections=base_sections
        )
        repaired = False
        if not validation.passed and profile.validation.retry_on_failure:
            sections = await self._repair(
                request=request,
                sections=sections,
                validation=validation,
                base_sections=base_sections,
            )
            validation = self.validator.validate(
                profile=profile, sections=sections, request=request, base_sections=base_sections
            )
            repaired = True
        scrubbed = False
        if not validation.passed and _only_source_claims_failing(validation):
            # LLM repair couldn't remove an invented provenance claim — the
            # deterministic scrub guarantees it never ships (claim sentences
            # are meta-commentary, safe to delete).
            sections = scrub_invented_source_claims(sections, base_sections)
            validation = self.validator.validate(
                profile=profile, sections=sections, request=request, base_sections=base_sections
            )
            scrubbed = True
        return ConditionedGenerationResult(
            request=request,
            sections=sections,
            validation=validation,
            repaired=repaired,
            scrubbed=scrubbed,
        )

    async def _repair(
        self,
        *,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        validation: ValidationResult,
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> list[StudyPackSectionOutput]:
        issues = _issue_messages(validation)
        if not issues:
            return sections
        implicated = _implicated_objectives(validation, sections)
        units = _UnitLookup.of(request.units)
        base_by_section = {section.section_id: section for section in (base_sections or [])}
        section_ids = [section.lesson_objective_id for section in sections]
        repaired: list[StudyPackSectionOutput] = []
        for section in sections:
            objective_id = section.lesson_objective_id
            if implicated is not None and objective_id not in implicated:
                repaired.append(section)  # fine section — never re-roll it
                continue
            unit = units.resolve(section)
            if unit is None:
                repaired.append(section)
                continue
            if request.profile.personalisation.adapts_to_learner_state:
                unit = _unit_for_p1_repair(unit, base_by_section.get(section.section_id) or section)
            repaired.append(
                await self.generator.repair_section(
                    request=request,
                    unit=unit,
                    failed_section=section,
                    issues=_issues_for_section(objective_id, section_ids, issues),
                )
            )
        return repaired
