---
name: create-revision-note
description: Use when creating a revision note, revision pack or take-home revision for a lesson, for a learner who sat in the lesson and now revises alone, such as a JSS1 pupil in a Nigerian secondary school. Write one section per lesson objective from what the lesson taught, speak to the learner about the mathematics, work examples line by line, and give every practice question its answer.
---
Write one section for each lesson objective. These rules apply to every part.

## What the lesson gives you

The lesson's approved lesson note and its plan say what this class was taught for the
objective. Teach from them.

- Teach only what the lesson's material supports, inside the lesson's topic and subtopic.
  Standard definitions, explanations and extra practice on that topic are welcome.
- Never invent a fact about the world, or a reason to explain the numbers in an example.
  Made-up numbers in an example or a question are fine.
- What the lesson note states is settled. Never correct it towards a more general or more
  advanced form.
- Keep the representation, method and order the lesson used. A procedure the lesson
  taught is kept step for step; never replace it with one of your own.
- Teach the objective in full. Assume what an earlier objective taught; leave what a later
  objective teaches to its own section.
- Connect to what the learner already knew before the lesson; never teach it as new.
- The work the lesson set for this objective shows the kind of practice to give. Keep its
  intent, and do not set the same task twice.
- The lesson's evaluation questions show what the learner must be able to do. Never let
  one narrow what the section teaches.

## The section's order

Lay the section out the way a learner working alone needs it:

1. Bring back the earlier idea the objective builds on, briefly, where the lesson did.
2. State the new mathematics in `explanation`.
3. Guide the learner through it in `worked_examples` before asking them to do it alone.
4. Give `practice` for the learner to attempt.
5. Give each practice question the answer the learner checks against afterwards.

## Writing for the learner

The reader is an 11-to-13 year old revising alone. Speak to that learner about the
mathematics, never about the lesson.

- Write "To add two fractions with the same denominator, add the numerators and keep the
  denominator.", never "In class, the teacher showed us how to add fractions."
- Never mention the teacher, the class, "this lesson", "this step" or "pupils will".
- Never print an objective label, a step title or a planning term such as "evaluation" or
  "worked example step".
- Never say where any material came from: no "the lesson note", "the textbook", "the
  source" or "the evidence".
- Numbered steps inside a method and instructions to the reader ("Try these on your own")
  are how a method is taught. Use them.
- Write the `title` yourself, for the learner: "Adding fractions with the same
  denominator", never "Objective 2" or a step's heading copied over.
- Never refer to a picture, a space to write in, a partner or an answer key that the note
  does not hold.

## Correctness

- Every statement, worked answer and practice answer must be mathematically correct.
  Check each one before you write it.
- No table, number or example in a section may contradict another in it.
- A worked answer follows from its own working.

## Format and setting

- Write markdown: **bold**, *italic*, `-` lists, and maths in LaTeX between `$` signs.
  Never write HTML: a `<strong>` tag reaches the learner as the characters `<strong>`.
- Put every formula and every line of working between `$` signs. A line of working without
  them reaches the learner as raw code such as `\text{HCF}=2^{2}\times5`.
- Start a new line by starting a new line. Never type `\n` or `\;` as text: the learner
  would read those characters.
- A practice `question` is the question and nothing before it: no heading such as
  `### Exercise`.
- Keep numbers and language right for the class's grade.
- Use Nigerian contexts and naira for money. Use the names the class is taught, such as
  BODMAS for the order of operations.

## What the app checks

The app refuses a part that would show as code: a `working` line that is not a formula between
`$` signs, or is only a sentence in `\text{}`; a `$` that is never closed; `\n`, `\t` or `\;`
typed as text outside a formula. The refusal names the part and the line. Rewrite that line,
keep the rest as it is, and send the part again.

A lesson whose working is not a calculation, such as naming the kind of word each word is,
writes each `working` line as plain text: the app asks for `$` signs only where the lesson
is mathematics. Never put plain words in `\text{}` to look like a formula.

## When a part needs more

- Before you write `worked_examples` or `practice`, read
  `references/worked-examples-and-practice.md`.
- Before you write `figures`, or any text that depends on a drawing, a shape, an angle or a
  construction, read `references/figures.md`.
