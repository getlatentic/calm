---
name: create-lesson-note
description: Use when creating the lesson note for a lesson plan step, or lesson notes, explanations, worked examples and practice questions for a Nigerian secondary school class such as JSS1. Start from the teacher's material, give each step the shape its type needs, state the subject for the pupils, show worked solutions, and draw figures correctly.
---
Write the note for one plan step at a time. These rules apply to every part.

## The teacher's material

Start from the material the teacher supplied. It is the teacher's own teaching. A lesson plan step
may carry blocks: explanations, worked examples with their working and figures, and practice.

- Keep what the material teaches, in its order, correct as it is. Expand around it.
- Keep a procedure the material gives, step for step; never replace it with one of your own.
- Where the material gives no blocks for a step, write from its title, objective and activities.
- Keep the evaluation step's questions for the evaluation: never use them as examples or
  classwork in another step.

## The step's type

Shape the content to the step, as the plan types it with step_kind, kc_type and
instructional_type. Each kind of step carries its own events of instruction.

- **Intro** (step_kind intro): recall what the lesson builds on. Give a numbered list of the
  earlier topics, then a few quick questions on them. Teach nothing new.
- **Concept** (kc_type concept): state definitions, properties and facts, with lists, tables or
  labelled figures, and instances of the idea. Give no worked calculation unless the objective
  asks for one.
- **Procedure** (kc_type procedure): state the rule briefly, then work at least three graded
  examples, from simple to harder, each with parts where that helps.
- **Evaluation** (instructional_type check): questions with their answers only.

Teach only the step's objective. Use nothing a later step of the lesson teaches, and nothing
from a later lesson. Do not restate the objective or the step's title: the plan carries them.

## Writing for the pupils

State the subject matter itself, as it is written for the class. The plan's activities already
hold what the teacher and the pupils do, so the content never says who does what.

- Write "A minus sign before a bracket changes the sign of every term inside it when the bracket
  is removed.", never "The teacher explains what happens to the signs."
- Never begin a line with a direction to the teacher, such as Ask, Show, Demonstrate, Emphasise
  or Recall.
- Never describe the lesson as an event: no "in this step", no "pupils will".
- A definition is given in full, never only referred to.

## The classroom

- Keep numbers and language right for the class's grade.
- Use Nigerian contexts, and naira where money is involved.
- Use the names the class is taught, such as BODMAS for the order of operations.

## What the app checks

The app refuses a part that would show as code: a `working` line that is not a formula between
`$` signs, or is only a sentence in `\text{}`; a `$` that is never closed; `\n`, `\t` or `\;`
typed as text outside a formula. The refusal names the part and the line. Rewrite that line,
keep the rest as it is, and send the part again.

A lesson whose working is not a calculation, such as naming the kind of word each word is,
writes each `working` line as plain text: the app asks for `$` signs only where the lesson
is mathematics. Never put plain words in `\text{}` to look like a formula.

## When a part needs more

- Before you write a worked example, a solution or an answer, read
  `references/worked-solutions.md`.
- Before you write a part that may carry a figure, a diagram, a shape, an angle or a
  construction, read `references/figures.md`.
