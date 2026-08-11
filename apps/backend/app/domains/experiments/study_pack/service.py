"""Per-condition conditioned generation: build request -> generate -> validate -> repair.

eval-plan §20-21 (per-condition core). This is the reusable unit the experiment
runner calls once per H1 condition and once per H2/P1 (focal learner). It returns
the generated sections together with the validation result and the exact request
used, so the runner can persist a fully reproducible condition run.
"""

from __future__ import annotations

import re

from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.study_pack.critic import StudyPackCritic
from app.domains.experiments.study_pack.generation import (
    ExperimentStudyPackPersonaliser,
    StudyPackSectionGenerator,
)
from app.domains.experiments.study_pack.ports import (
    SectionCritic,
    SectionGenerator,
    SectionPersonaliser,
    SectionReviser,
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
from app.domains.experiments.study_pack.unit_lookup import UnitLookup
from app.domains.experiments.study_pack.validator import (
    StudyPackValidator,
    ValidationResult,
)
from app.infra.dspy_lm import build_dspy_lm
from app.shared.session_plan_view import SessionPlanView

# Above this many critic findings a section is regenerated, not patched.
MAX_PATCHABLE_FINDINGS = 3


class ConditionedGenerationResult(BaseModel):
    """The reproducible output of one conditioned generation."""

    model_config = ConfigDict(extra="forbid")

    request: StudyPackGenerationRequest
    sections: list[StudyPackSectionOutput]
    validation: ValidationResult | None = None
    # What the first validation pass found, before any repair ran. A repaired
    # pack's final result is clean by construction, so this is the only record
    # of what validation actually caught.
    validation_before_repair: ValidationResult | None = None
    # Every round, in order. Repair re-validates, so a later round can flag a
    # section the first pass passed — and repairing it can cost more content
    # than the finding that triggered it. Recording only the first pass hides
    # that entirely.
    validation_rounds: list[ValidationResult] = Field(default_factory=list)
    repaired: bool = False


def _unit_for_section(section: StudyPackSectionOutput) -> StudyPackGenerationUnit:
    """Minimal generation unit when no lesson-step unit maps to a base section."""
    return StudyPackGenerationUnit(
        unit_id=section.section_id,
        lesson_objective_id=section.lesson_objective_id,
        objective_text=section.title,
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


def _wrote_something(section: StudyPackSectionOutput) -> bool:
    """Whether the personaliser actually produced prose.

    Not ``section.blocks``: the unit's grounded figures are spliced in after
    generation, so a section whose model returned nothing still comes back with
    a non-empty block list. Testing the list emitted a figures-only P1 section —
    an image and no words — where the approved base was supposed to stand in,
    and only on the grounded conditions, which is where H2 is measured.
    """
    return any(block.block_type != "visual" for block in section.blocks)


def _issue_messages(validation: ValidationResult) -> list[str]:
    """One string per problem to fix, each naming the section it belongs to.

    A check that found several separate problems reports them individually in
    ``details["findings"]``; keeping them apart lets ``_issues_for_section``
    route each one to the section it was raised against.
    """
    messages: list[str] = []
    for check in validation.checks:
        if check.passed:
            continue
        findings = (check.details or {}).get("findings")
        if findings:
            messages.extend(f"{check.check}: {finding}" for finding in findings)
        elif check.message:
            messages.append(f"{check.check}: {check.message}")
    return messages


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
        if check.check == "scope_compliance":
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
        elif "sections_with_findings" in details:
            implicated.update(details["sections_with_findings"])
        else:
            return None  # unknown check: be conservative, repair everything
    return implicated or None


def _cleared(unit: StudyPackGenerationUnit, blanks: dict[str, object]) -> StudyPackGenerationUnit:
    """``model_copy`` with the keys checked against the model.

    ``model_copy(update=...)`` accepts unknown keys in silence even under
    ``extra="forbid"``, so renaming a stripped field would disable the strip
    with nothing to notice — the lesson plan would flow back into the
    personalisation prompt and every assertion here would still pass.
    """
    unknown = set(blanks) - set(type(unit).model_fields)
    if unknown:
        raise AttributeError(f"cannot clear fields that do not exist: {sorted(unknown)}")
    return unit.model_copy(update=blanks)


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
    return _cleared(
        _scope_unit_evidence(unit, base_section),
        {
            "source_step_id": None,
            "step_title": None,
            "step_content": None,
            "instructional_type": None,
            "estimated_minutes": None,
            "current_step": None,
            "instructional_events": [],
            "student_tasks": [],
            "activities": [],
            "assessment_points": [],
        },
    )


def _beyond_patching(validation: ValidationResult) -> set[str]:
    """Objectives with more findings than patching can safely absorb.

    Each patch is a blind edit, so a heavily-flagged section emerges from N of
    them with its good sentences damaged. Past the threshold it is cheaper and
    safer to rewrite the section once under the full generation contract.
    """
    counts: dict[str, int] = {}
    for check in validation.checks:
        if check.passed:
            continue
        details = check.details or {}
        for objective_id in details.get("sections_with_findings", []):
            counts[objective_id] = counts.get(objective_id, 0) + len(details.get("findings", []))
    return {objective_id for objective_id, n in counts.items() if n > MAX_PATCHABLE_FINDINGS}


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
    """Generates one condition's pack with the profile-declared validation/retry.

    The model-backed collaborators are REQUIRED, and the pure ones are not. That
    split is the rule rather than a style choice: constructing a live generator,
    personaliser or critic opens a language-model client, so defaulting to one
    turns a forgotten argument into an authentication error at request time
    instead of a missing-argument error here. Building a request or running the
    deterministic validator has no such cost, so those keep their defaults.

    Use :func:`live_study_pack_service` to wire the production implementations.
    """

    def __init__(
        self,
        *,
        generator: SectionGenerator,
        personaliser: SectionPersonaliser,
        critic: SectionCritic,
        builder: StudyPackConditionRequestBuilder | None = None,
        validator: StudyPackValidator | None = None,
        reviser: SectionReviser | None = None,
    ) -> None:
        self.builder = builder or StudyPackConditionRequestBuilder()
        self.generator = generator
        self.personaliser = personaliser
        self.validator = validator or StudyPackValidator()
        self.critic = critic
        # When set, lightly-flagged sections are revised by agentic FILE EDITING
        # (unique-match, span-local, figures untouchable) instead of the blind
        # whole-section rewrite. Regeneration for beyond-patching sections is
        # unchanged.
        self.reviser = reviser

    async def generate_base(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        source_excerpts: dict[str, str] | None = None,
    ) -> ConditionedGenerationResult:
        """H1 (C0-C3): build the request, generate every section, validate + repair."""
        request = self.builder.build_h1_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            profile=profile,
            source_excerpts=source_excerpts,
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
        )
        # Personalise per BASE section (the unit of an approved pack), not per
        # lesson-step: this preserves every base objective regardless of how many
        # steps map to it. Each section keeps the base unless the learner has a
        # state for that objective.
        units = UnitLookup.of(request.units)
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
            sections.append(personalised if _wrote_something(personalised) else base_section)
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

        validation = await self._validate(
            profile=profile, sections=sections, request=request, base_sections=base_sections
        )
        first_pass = validation
        round_results = [validation]
        repaired = False
        rounds = profile.validation.max_retries if profile.validation.retry_on_failure else 0
        for _ in range(rounds):
            if validation.passed:
                break
            sections = await self._revise(
                request=request,
                sections=sections,
                validation=validation,
                base_sections=base_sections,
            )
            validation = await self._validate(
                profile=profile, sections=sections, request=request, base_sections=base_sections
            )
            round_results.append(validation)
            repaired = True
        return ConditionedGenerationResult(
            request=request,
            sections=sections,
            validation=validation,
            validation_before_repair=first_pass,
            validation_rounds=round_results,
            repaired=repaired,
        )

    async def _validate(
        self,
        *,
        profile: ConditionProfile,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> ValidationResult:
        """The profile's structural checks, plus any that have to read the prose."""
        result = self.validator.validate(
            profile=profile, sections=sections, request=request, base_sections=base_sections
        )
        critiques = await self.critic.review(
            request=request, sections=sections, checks=profile.validation.checks
        )
        if not critiques:
            return result
        checks = [*result.checks, *critiques]
        return ValidationResult(passed=all(check.passed for check in checks), checks=checks)

    async def _revise(
        self,
        *,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        validation: ValidationResult,
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> list[StudyPackSectionOutput]:
        """Repair lightly-flagged sections; REGENERATE heavily-flagged ones.

        Patching prose once per finding is how repair collateral happens — a
        section with many findings emerges from N blind edits with its good
        sentences damaged (R4's corrupted stopping rule, R5's stripped figure
        cues). Past the threshold the section is beyond patching: regenerate it
        from its unit with the findings as constraints, which rewrites once
        under the full generation contract instead of editing N times.
        """
        beyond_patching = _beyond_patching(validation)
        if not beyond_patching:
            if self.reviser is not None:
                return await self._revise_by_editing(self.reviser, sections, validation)
            return await self._repair(
                request=request,
                sections=sections,
                validation=validation,
                base_sections=base_sections,
            )
        issues = _issue_messages(validation)
        units_by_objective = {unit.lesson_objective_id: unit for unit in request.units}
        revised: list[StudyPackSectionOutput] = []
        for section in sections:
            objective_id = section.lesson_objective_id
            unit = units_by_objective.get(objective_id)
            if objective_id in beyond_patching and unit is not None:
                section_issues = _issues_for_section(
                    objective_id, [s.lesson_objective_id for s in sections], issues
                )
                constraints = "\n".join(f"- {issue}" for issue in section_issues)
                constrained = unit.model_copy(
                    update={
                        "objective_text": (
                            unit.objective_text
                            + "\n\nA previous draft of this section failed review. "
                            "Do not repeat these mistakes:\n" + constraints
                        )
                    }
                )
                revised.append(
                    await self.generator.generate_section(request=request, unit=constrained)
                )
            else:
                revised.append(section)
        lightly_flagged = ValidationResult(
            passed=validation.passed,
            checks=[
                check.model_copy(
                    update={
                        "details": {
                            **(check.details or {}),
                            "sections_with_findings": [
                                objective_id
                                for objective_id in (check.details or {}).get(
                                    "sections_with_findings", []
                                )
                                if objective_id not in beyond_patching
                            ],
                        }
                    }
                )
                if not check.passed
                else check
                for check in validation.checks
            ],
        )
        return await self._repair(
            request=request,
            sections=revised,
            validation=lightly_flagged,
            base_sections=base_sections,
        )

    async def _revise_by_editing(
        self,
        reviser: SectionReviser,
        sections: list[StudyPackSectionOutput],
        validation: ValidationResult,
    ) -> list[StudyPackSectionOutput]:
        issues = _issue_messages(validation)
        implicated = _implicated_objectives(validation, sections) or set()
        section_ids = [section.lesson_objective_id for section in sections]
        revised: list[StudyPackSectionOutput] = []
        for section in sections:
            if section.lesson_objective_id not in implicated:
                revised.append(section)
                continue
            revised.append(
                await reviser.revise(
                    section=section,
                    findings=_issues_for_section(section.lesson_objective_id, section_ids, issues),
                )
            )
        return revised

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
        units = UnitLookup.of(request.units)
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


def live_study_pack_service(
    *,
    reviser: SectionReviser | None = None,
    validator: StudyPackValidator | None = None,
) -> ConditionedStudyPackService:
    """The service wired to the production model-backed implementations.

    The single place that constructs a language-model client for this pipeline,
    so every other caller states its dependencies instead of acquiring them. One
    client, shared: three separately-built ones could disagree about model,
    routing or sampling, and the run records a single answer for all three.
    """
    lm = build_dspy_lm()
    return ConditionedStudyPackService(
        generator=StudyPackSectionGenerator(lm=lm),
        personaliser=ExperimentStudyPackPersonaliser(lm=lm),
        critic=StudyPackCritic(lm=lm),
        validator=validator,
        reviser=reviser,
    )
