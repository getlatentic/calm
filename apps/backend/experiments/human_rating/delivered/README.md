# Delivered

The copy of the raters' Drive folder: the instrument they were actually given, one
document per assignment per rater, in delivery order.

## Which build this is

`build.json` beside this file, copied out of `builds/2026-09-04T050905Z/`, which is
gitignored because a build folder is regenerable. This is the one that was published:
of the 200 documents, 52 are byte-identical to that build and none is identical to either
earlier build. The 52 are Part 2, which had not been marked when this snapshot was taken.

## The runs the study reports

| | run | model |
| --- | --- | --- |
| Part 1, the condition ladder | `c0c3-prism-objective` | `openai/deepseek-v4-flash` |
| Part 2, personalisation | `h2-deepseek-clean` | `openai/deepseek-v4-flash` |

Part 2's base is `c0c3-prism-objective` **C3, repeat 1** — the automatically validated
pack and its first draw, not a teacher-approved one, because the approval gate was not
exercised. The rest of the Part 1 arm is in `build.json`: `compose-v2` over DSPy 3.3.0,
`ComposeSection` under a `ReActV2` loop, `rewrite` repair, `leveled` signatures, the
corrected notes, source figures, context variant `v7-full`.

`c0c3-prism-objective` is the only Part 1 run any of this rests on. The other labels under
`h1_condition_eval/runs/` are development and bake-off runs, and one of them,
`c0c3-worksheet`, was drawn three times under one fingerprint — see that directory's
README before reading any of them as the study's data.

## What this snapshot holds

Part 1 is marked: all 144 rating documents and the four instruction sheets differ from the
build because raters typed into them. **Part 2 is not** — its 52 documents are still as
built. The Part 2 comparisons were entered later, and the marked copies live in the Drive
folder this directory was taken from. Rebuild with `results.py` against Drive rather than
against this snapshot if you need them.
