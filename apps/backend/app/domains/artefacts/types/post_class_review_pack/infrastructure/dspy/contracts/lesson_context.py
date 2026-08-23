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

step_title
  Her own heading for the part of the lesson that taught this objective. A
  label she wrote, not a heading for the reader: it names the ground, and
  most of the time it restates the objective you already have. Never print it.

step_content
  Her narration of that part, as she wrote it in one piece — the same sentences
  activities carries split by actor. Read it for what she taught and the order
  she taught it in. Where it and activities say the same thing, they are one
  account, not two: do not teach a point twice because it reached you twice.

activities
  What the teacher and the students did for this objective, in the order the
  plan records it, in the teacher's own words. Read it for the representation
  she chose, the order she taught in, what the students were asked to do and
  how their work was checked, and keep to those. A student line marked
  sets_work is work the lesson set; one not so marked is participation inside
  the teacher's explanation, not a task. Where a line says the same thing as
  student_tasks, student_tasks is the statement of the task — do not set it
  twice. Never narrate any of this: the reader meets the mathematics, not the
  classroom, and is never told what the teacher or the class did.

INSTRUCTIONAL EVENTS. Where unit_context gives instructional_events, it names
the teaching functions this section's material was taught through, in order.
Where activities is also given, the events are its labels and the activities
are what they label; read the events through the activities, not instead of
them.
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
