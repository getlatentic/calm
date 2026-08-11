"""Per-level signatures: conditions differ by the FIELDS they carry, never by the task.

dspy semantics: a child docstring replaces the parent's, fields append parent-first.

C0 and C1 share one signature. They previously had two — "teaching the given lesson
objective" against "teaching this step of the lesson … teach this part and leave the rest
to its own section" — so the plan condition carried a narrowing instruction the baseline
never saw, and the contrast measured the instruction as much as the plan. Their units are
1:1 anyway (the validator enforces exactly one core step per objective), so the split
bought nothing. Evidence conditions still branch, because they genuinely gain a field.

The rule the ladder rests on: a condition's prompt may differ ONLY in the data it is
entitled to. Anything said to one condition and not another is a confound wearing the
costume of a task description.
"""

from __future__ import annotations

import inspect

import dspy

from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    ArtefactSpec,
    DraftSection,
)


class SectionSignature(dspy.Signature):
    """Write one revision-pack section teaching the given lesson objective.

    Write for the audience in artefact_spec, following its every requirement.
    Write your own reader-facing title and never copy a planning term into the
    section. Every practice question ends with its answer. Preserve the lesson
    objective exactly.

    lesson_context and unit_context may carry more than the objective — what the
    learner already knows, how the lesson taught this material, what it asked
    them to do and what it assessed. Read those fields as the contract below
    defines them.
    """

    artefact_spec: ArtefactSpec = dspy.InputField(desc="The brief to follow exactly.")
    lesson_context: dict = dspy.InputField(desc="The lesson this section belongs to.")
    unit_context: dict = dspy.InputField(desc="What this section teaches.")
    section: DraftSection = dspy.OutputField(desc="The finished section, ready for its reader.")


class GroundedSectionSignature(SectionSignature):
    """Write one revision-pack section teaching only what lesson_content contains.

    Nothing beyond lesson_content may be taught. Write for the audience in
    artefact_spec, following its every requirement. unit_context describes how
    the lesson taught this material: learn from it, never copy a planning term
    into the section. The prose never mentions where any of it came from. Figures ride
    along automatically — cite their fig-NN labels when useful, never their
    code. Every practice question ends with its answer. Preserve the lesson
    objective exactly.
    """

    lesson_content: list[dict] = dspy.InputField(
        desc="What this section may teach from — nothing beyond it."
    )


class ReadGroundedSectionSignature(SectionSignature):
    """Write one revision-pack section teaching only what the lesson content says.

    The lesson content is not in this prompt: list the documents and read them
    before writing anything, and teach nothing they do not support. Write for
    the audience in artefact_spec, following its every requirement. unit_context
    describes how the lesson taught this material: learn from it, never copy a
    planning term into the section. The prose never mentions where any of it came from.
    Figures ride along automatically — cite their fig-NN labels when useful,
    never their code. Every practice question ends with its answer. Preserve
    the lesson objective exactly.
    """


# A LEGEND for the lesson-plan fields, not instructional advice: it says what each field
# MEANS, and with every field empty it does nothing. That is why handing it to a condition
# which never receives those fields costs that condition nothing — and why it must be
# handed to all of them. Without it the study partly measures whether a model can
# reverse-engineer our JSON key names, which is not the question.
#
# The roles are the ones lesson-plan components actually have. The objective is the
# learning target and the rest describe how the teacher planned to reach it — Biggs'
# constructive alignment, and the reason assessment_points is explicitly subordinate:
# `t3-w09` assesses "state three methods of collecting data" against an objective of
# "analyse and interpret statistical data presented in tables", and an evaluation item is
# not licensed to redefine the objective it was written to check.
LESSON_PLAN_FIELD_CONTRACT = """

LESSON-PLAN CONTEXT. The lesson objective is what this section must teach, and
it sets the section's scope. The fields below describe how the teacher planned
to teach, practise and assess that objective. Any of them may be absent, and
absence removes nothing artefact_spec requires.

entry_behaviour
  What the learner is expected to know already. Connect the objective to it
  where that helps; never teach it as new material.

current_step
  This objective's position in the ordered lesson_objectives. Keep to that
  progression — assume what precedes it, leave what follows to its own section
  — and never narrate the ordering to the reader.

instructional_materials
  Resources chosen for this lesson. Use one where it genuinely helps someone
  work through this objective alone; ignore it where it does not.

student_tasks
  Practice the lesson set for this objective. Keep its intent; the section
  still teaches the objective in full.

assessment_points
  Questions the lesson used to check this objective, for the learner to
  self-check against. Where one reaches past the objective, it does not narrow
  or replace what this section teaches.

INSTRUCTIONAL EVENTS. Where unit_context gives instructional_events, it names
the teaching functions this section's material was taught through, in order.
Realise them for a learner working alone, following that order where it works
on the page:

  stimulate_recall           bring back the named prior learning briefly,
                             before the new material
  present_content            explain, show or set out the new material
  provide_learning_guidance  support the learner through it before asking them
                             to do it alone — a worked solution, a demonstration,
                             a scaffold or a cue, whichever suits the objective
  elicit_performance         have the learner attempt the task themselves
  provide_feedback           let the learner check and correct their own work

The list is what this lesson planned, so it may name only some of these and may
name one more than once. Give those functions the room the lesson gave them.
It never licenses less than artefact_spec requires: every requirement there
still holds, whether or not an event names it. Where the list is absent or
empty, write the section as artefact_spec requires.

These names are for you, never for the reader: the section describes the
mathematics, never the teaching."""

# Appended to EVERY level, C0 included. dspy replaces a parent docstring rather than
# extending it, so a codebook written into the step-level signature alone would put
# instructional-design prose in the plan conditions and none in the objective-only
# baseline — and that prose, rather than the lesson plan, could then explain a C1
# advantage. ``instructions`` reads ``__doc__`` lazily, so appending here reaches dspy.
#
# ``cleandoc`` strips the COMMON indent, so appending flush-left text to a class docstring
# indented four spaces leaves the task text indented and the codebook not. Dedent first.
for _signature in (
    SectionSignature,
    GroundedSectionSignature,
    ReadGroundedSectionSignature,
):
    _signature.__doc__ = inspect.cleandoc(_signature.__doc__ or "") + LESSON_PLAN_FIELD_CONTRACT


def signature_for(profile: ConditionProfile) -> type[dspy.Signature]:
    """Chosen by what the profile provides — never by condition label."""
    if profile.retrieval.enabled:
        return GroundedSectionSignature
    return SectionSignature
