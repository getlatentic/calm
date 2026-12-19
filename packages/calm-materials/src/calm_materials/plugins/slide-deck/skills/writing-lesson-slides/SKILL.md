---
name: writing-lesson-slides
description: Use when writing the slides for one step of a lesson, to show the class while the teacher teaches that step. Turn the lesson plan's step and the lesson note, when there is one, into complete slides, one idea on each and each idea shown once, with a picture only where it shows what words cannot and the teacher's words in speaker notes, for a class such as a JSS1 class in a Nigerian secondary school.
---
Write the slides for the step the draft names. You are given the lesson plan and, when the lesson
has one, its lesson note: each step's `lesson_note`. The note is settled: teach what it teaches,
by its method, in its order. When the lesson has no note (`has_lesson_note` is false), the plan's
step stands in for it: its content, blocks, worked examples and activities. Read "the note" below
as that step. The app puts the lesson's cover slide first, so never write one.

## What the slides are for

The class reads a slide from the back of a room while the teacher teaches. A slide shows what the
class should look at while the teacher talks. What the teacher says, asks and checks for goes in
`speaker_notes`: the question to put to the class, the slip to watch for, how long to spend.

## How to work

Work in three moves, in this order.

1. **Outline the deck.** Before you write any slide, read the plan and the note and write the
   outline of every step: one line for each slide, with its title and where it comes from, such
   as "note: worked example 2", "note: question 1", "plan: recall activity" or "plan:
   objective". Count the note's worked examples and questions, and give each its line. A slide
   with nothing to come from is not in the outline.
2. **Write each step from its outline.** Follow the rules below for every slide.
3. **Review the whole deck.** Read the draft back with `read_draft` and mend it as the
   section "Review the whole deck" says, then submit.

## The rules

Each rule corrects a way slide writers go wrong. Keep all of them.

1. **Show each idea once.** An idea, a worked example or a question appears on one slide of the
   step. Before you add a slide, look at the slides you have: if one already shows it, do not
   show it again. Never take a worked example apart over several slides and then show it whole.
2. **Make each slide stand on its own.** A slide has a title that says its idea, and then two to
   four points, or one point and a picture, or one question for the class. A line that only
   continues the slide before it belongs on that slide. A sentence is one point: never split it
   over two. A point says something: never write both sides of a relation the same, as in
   "2 km ≈ 2 km", and never a result with nothing named before it, as in "the distance ≈ 2 km":
   name the thing the measure belongs to, or leave the point out. An example gives its measure
   once on a slide: if one point says "a road of about 2 km", no other point of the slide says
   "2 km" again. Write a problem as its numbers and its task; "Given:" and "Find:" labels are
   not the words a teacher would say.
3. **A worked example is one slide, and the note's every worked example has one.** Its first
   point is the note's question, written in full as the note words it, so the class reads what is
   being solved. Every line of the note's working follows
   as a point, in order, ending on the answer with its unit; do not leave out a line, such as
   the one that converts the step length. A point holds one line of working or two: when the working has more lines
   than the slide has points, pair the lines in order. Working of more than eight lines does not
   fit four points at two to a point: spread it evenly over the four. A working point is the line alone: no dash and no
   reason after it. The reason for each line goes in the speaker notes, and the deck is sent back
   for a reason written on the slide.
4. **Everything on a slide comes from this lesson.** Every number, name, term and drawing comes
   from the plan or the note. The shapes in this skill show how to build a slide: never copy a
   word or a number from them.
5. **Keep questions and their answers apart.** A slide that puts a question to the class shows
   the question and never the working or the answer; both go in the speaker notes. A problem
   with numbers shows its numbers in one point and the task in the next. A question for
   discussion is one plain question, worded as the teacher would ask it aloud. Put a question to
   the class only if the plan or the note has it or its numbers. The questions the note keeps
   for the evaluation are put to the class in the evaluation only. Practise in the earlier
   steps with the note's other examples and questions. Where an activity of the plan names a
   problem that the note keeps for the evaluation, the note wins: use the note's own questions
   for the step.
6. **A picture shows what words cannot.** Before you write a core step, ask what its idea is. If
   it is a quantity placed on a scale, parts of a whole, equal groups or a shape with its sides
   named, the step has a picture of it, on the slide of the example it explains or on a slide of
   its own, and the slide's points talk about what it shows. A drawing has a slide of its own, with one point that says
   what it shows, so the words and the drawing both read large from the back. Where the note's
   worked examples round a number, the step draws one of them on a number line, with the number marked between the two whole numbers it
   lies between. Draw none that restates a number already on the slide, repeats a label from the
   points, shows an empty scale or only decorates. A slide with no such picture has no picture.
   Read `references/drawings.md` before you draw: it says how large, how many labels and how to
   place marks by calculation. A drawing the note has for the step is copied exactly as it is.
7. **Be correct.** Every statement, worked answer and answer to a question is mathematically
   right. Test each rule on two numbers of your own before you write it; a rule that fails on
   either is wrong. Compare numbers by digits and place value, never by the name of the unit. A
   drawing agrees with its points: every label and every position is a number of the example.
8. **Fit the room.** A title of a few words. At most four points, each of at most twelve words (a worked example may take five: the
   problem and the lines of its working),
   with the numbers of the example. The first point of a slide may run to forty words, for the
   question of a worked example. No paragraph and no sentence that runs over a line. Write
   mathematics as plain text, such as 2/5 or LCD(3, 4) = 12, or between `$` signs: the slides set
   every fraction as maths, so both forms look the same to the class and neither is a fault.
   Write words as plain text: "Result in cm", never `$\text{Result in cm}$`. A unit or a word
   inside a formula is fine. Never write a LaTeX command, such as a symbol name with a
   backslash, outside `$` signs: write the symbol between `$` signs or say the word.

## What each kind of step has

Look at the kind of step in the lesson plan.

- **An introduction step**: open with something the class can answer or picture, state the aim,
  then bring back the idea the lesson builds on.
  - The first slide puts the plan's recall activity to the class as one concrete question about
    something they know: the note's first question to the class. Do not open with a statement,
    and put no other slide before it.
  - The next slide states what the class will be able to do by the end, in the learners' words,
    from the plan's objective: "By the end, I can ...", in the objective's own words (an objective
    about step length and number of steps names both). "Today we focus on ..." is the teacher's
    words, and the deck is sent back for it.
  - A slide recalls the earlier idea with one worked line the class can finish aloud.
  - Say in the speaker notes which entry behaviour to check and which misconception from the
    plan to listen for.
- **A core step**: a slide for the rule or idea, one slide for each worked example of the note
  (count them in the note and write that many), and a slide of questions from the note for the
  class to try. When the note gives the same problem as a worked example and as a question for
  the class, show it once, as the worked example.
- **An evaluation step**: the questions the note gives, one to a slide, each in two points of at
  most twelve words: its numbers, then the task. Put the working and the answer in the
  speaker notes. Draw nothing for the evaluation unless the question itself gives the drawing: a
  picture of the working gives the answer away.

## Review the whole deck

After the last step is written, read the draft back and put these questions to every step.

- **What is missing?** Is there anything that no slide shows: the plan's recall question and
  the aim in the learners' words, or the note's worked examples, its questions for the class
  and the question the class discusses? Add a slide for it, or put it in the speaker notes when
  it is only something the teacher says. The note chose the step's worked examples and
  questions: one the plan has and the note does not stays off the slides.
- **What is thin?** Which slide shows so little that the teacher would only say it aloud, such as
  one short line that nobody needs to read? Move its words to the speaker notes of the slide
  next to it and delete the slide.
- **What is not needed?** Which slide does the lesson's objective not need, or says what another
  slide says better? Delete it.
- **Does it read right from the back of the room?** Does any idea or question appear twice? Does
  a slide only continue another? Is there a number or word that the plan and the note do not
  have? Does a question slide show its answer? Does a picture only decorate?

Mend each finding with `revise_part`, then submit.

## Check before you submit

Once every part is written, the app checks the draft for the faults that a program can check: the counts and lengths of
the rules, each worked example and question of the note having its slide, the marks of a number
line, and an evaluation question that shows its answer. The faults come back in the result of the last part you add, and again if you submit; a draft that has any is not saved, so mend each with `revise_part`.
