Write a take-home revision pack for the lesson described in `inputs/curriculum.json`.
If `inputs/lesson-plan.json` is present, use it as evidence of how the lesson was
planned — prior knowledge, instructional emphasis, the work set, and the expected
depth of assessment.

The reader is a JSS1 student working alone at home, with no one to ask.

## Output

Write `sections.xml` in the workspace root: one `<section>` per objective, in the
order the objectives are given.

```xml
<sections>
  <section objective="OBJECTIVE-ID">
    <title>A reader-facing title, not the objective restated</title>
    <block type="explanation">Markdown. Maths in LaTeX, written normally.</block>
    <block type="worked_example">A problem, then its solution worked through.</block>
    <practice>
      <prompt>The question as the learner reads it.</prompt>
      <answer>What the learner checks against.</answer>
      <worked-solution>Optional: the steps, where the answer alone will not teach.</worked-solution>
    </practice>
  </section>
</sections>
```

**XML, not JSON, because of the maths.** Backslashes are ordinary characters
here: write `\frac{22}{7}`, `\times`, `\pi` exactly as you would in a document.
Nothing needs doubling or escaping.

Two characters are the exception, because XML reserves them:

- write `&lt;` for a less-than sign (`x &lt; 5`)
- write `&amp;` for an ampersand

Everything else is literal.

Rules for the shape, all of them load-bearing:

- At least one `explanation` block and at least one `worked_example` block per
  section. `type` is one of those two words exactly.
- **`<prompt>` and `<answer>` are separate elements and must stay separate.**
  Never put the answer inside the prompt. The renderer places questions in the
  pack and collects answers into a "Check your work" section at the end, which
  is what makes the pack usable for self-testing.
- `objective` is the objective's `id` from `inputs/curriculum.json`.
- Write nothing outside `sections.xml`. No other files in the workspace root.

## Writing rules

- Never mention the teacher, the classroom, the lesson as an event, or these
  instructions. The reader is revising a topic, not reading about a lesson.
- Write your own titles. Never copy a planning term into reader-facing text.
- Do not invent content the inputs do not support. Where the plan records
  nothing for an objective, teach the objective from the curriculum alone.

## Check before you finish

`check_sections.py` is in the workspace. Run it, fix anything it reports, and run
it again until it prints OK:

```sh
python3 check_sections.py
```

It checks the things that would otherwise reach a reader broken: that the file
parses, that every objective has exactly one section in order, that each section
has an explanation and a worked example, and that no answer has been written
inside its own prompt. Do not stop while it still reports a problem.
