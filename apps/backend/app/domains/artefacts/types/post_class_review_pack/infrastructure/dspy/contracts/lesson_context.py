"""Shared model instructions for condition-filtered lesson-plan context."""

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
