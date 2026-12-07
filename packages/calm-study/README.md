# calm-study

The CALM study as a package: its design, the worksheets its raters read, and the two harnesses that replicate it from the published dataset.

- `calm_study.design`: the conditions (C0 to C4 for Part 1, P0 and P1 for Part 2), their profiles and policies, the hypotheses, the rubrics with the terms raters read, and the study's identity on rater materials
- `calm_study.analysis`: the agreement and effect statistics
- `calm_study.worksheets`: the H1 and H2 worksheets, the audit and delivery packs, as HTML and PDF
- `calm_study.h1_condition_eval`: Part 1, C0 to C3 over the frozen lesson set, and the judge
- `calm_study.h2_personalisation_eval`: Part 2, P0 and P1 for each transcribed learner
- `calm_study.human_rating`: the evaluation set each rater gets, and the results register built from what they returned
- `calm_study.dataset_export`: the four datasets, built for publication from the thesis folder

```bash
uv add ./packages/calm-study   # from a clone; the harness-comparison arms need the [frameworks] extra
```

The study's inputs are in the public `ng-jss1-math-lesson-plans` and `ng-jss1-math-alignment-ratings` datasets on the Hugging Face Hub. The harnesses read them, and write each run, in `research/<harness>/` under the folder a run starts in; in this repository that is `apps/backend/research`, which `scripts/seeds/fetch_datasets.py --experiments` fills.

Two commands, one for each purpose:

```bash
cd apps/backend
uv run calm study reproduce h1     # the study's H1 run, again
uv run calm study reproduce h2     # the study's H2 run, again
```

`calm study reproduce` runs the study's reported run again: `c0c3-prism-objective` for H1, `h2-deepseek-clean` for H2. It takes the run's recorded settings and the pipeline version that generated it (`apps/backend/docs/pipeline-versions.md`). H1 refuses to start if any input the run fingerprinted differs under today's code. It accepts only options that choose where the reproduction is written and what part it reruns: `--label`, `--lessons`, and for H1 `--conditions` and `--repeats` (`calm study reproduce h1 --help`). The same prompts do not give the same notes: the provider is not deterministic at temperature 0. The study's own outputs are in the published run records.

```bash
uv run calm study run h1 --label pre          # today's code, from the runner's defaults
uv run calm study run h1 --harness langgraph  # H1 through another agent framework
```

`calm study run` runs the harnesses on today's code. It passes every option to the harness's runner; `calm study run h1 --help` lists them. No command here opens a database.

`--harness dspy` is the default and runs the arm the study reported (`compose-v2`). H1 also runs under `langgraph`, `google-adk`, `deepagents` and `deepseek-harness`, which need `calm-study[frameworks]`; H2 runs only under `dspy`. `--root <folder>` runs from a folder other than the current one.

Each run writes its own folder under `research/<harness>/runs/`; see `apps/backend/research/README.md`. The models each role runs are in `calm_dspy.models.records`.

`make quality` in this folder runs the package's lint, strict types, import contract and tests. The tests that read fetched data or the thesis folder skip without them; run them from `apps/backend`, where the data is.

`tests/test_replication.py` runs both harnesses' runners from `tests/replication/`: an invented lesson, its cleaned notes and two invented learners' marked classwork. H1 runs C0 to C3; H2 personalises the C3 notes H1 wrote (`--base-run`). The model is a recording of deepseek-v4-flash, so every prompt and parser runs with no provider; a changed prompt has no recorded answer and the test fails. The test's docstring says how to record again.

## Study design

The study asks whether a teacher-confirmed lesson plan, compared with curriculum objectives alone, improves LLM-generated revision notes, and whether those notes can be personalised for each learner inside the curriculum and the teacher's constraints. The codes `H1`, `H2`, `C0` to `C4`, `P0` and `P1` are the same in the design, the database, the blinded packets and the enums. The pre-registration is not in this repository.

- **H1, base-note quality.** Notes generated from a lesson plan rate higher than notes from objectives alone. Grounding and validation add further gains.
- **H2, personalised fit.** Notes personalised from objective-indexed learner state suit the learner better than the unchanged base note, and keep the approved objectives.

### Conditions

A `ConditionProfile` (`calm_study/design/conditions/profiles.py`) defines each condition: the context the generator reads, the source evidence, the validation and the teacher gate. Each part of a profile is a frozen policy (`policies.py`). All conditions run the app's revision-note pipeline ([revision-note-generation.md](../../docs/revision-note-generation.md)).

| Code | Name                      | Adds over the previous code                                                         |
| ---- | ------------------------- | ----------------------------------------------------------------------------------- |
| C0   | Objective-only baseline   | Subject, grade, topic and lesson objectives only                                    |
| C1   | Lesson-plan specification | The frozen lesson plan                                                              |
| C2   | Source grounding          | Scoped evidence from the approved lesson note, with required source references     |
| C3   | AI validation             | Structural checks, an LLM critic, and repair                                        |
| C4   | Teacher validation        | C3's note, put through the teacher's review gate. No model call                     |
| P0   | Non-personalised base     | The approved base note, unchanged. No model call                                    |
| P1   | Personalised note         | The base note adapted to the learner's objective-indexed state, keeping its objectives |

- The central comparison is C1 against C0. H1's packets and statistics use C0 to C3 (`h1_main_condition_codes()`); C4 is evidence of teacher governance, and the teacher's decision is the `review_status` of the C4 artefact.
- The teacher confirms the lesson plan before generation, so C1 to C4 read the same frozen plan. The teacher validates the generated note only in C4.
- P0 and P1 start from one approved base note. In the condition study it is the C3 note of the experiment's first draw (`experiments/application/h2_base_pack.py`). In the teacher's flow it is the C4 note once the teacher approves it (`c4_base_pack.py`).
- The study's rated notes ran without the app's `explanation_present` and `no_added_objectives` checks, and the study's profiles do not run them.

```text
H1:  C0   C1   C2   C3 ──► C4 (teacher gate over C3's note)
                    │
                    ▼  approved base note
H2:           P0 (base, no LLM)   vs   P1 (base + learner state, LLM)
```

### Evaluation

- An **evaluation packet** is the blinded unit a rater scores. An H1 packet holds one note and a lesson reference sheet; an H2 packet holds the base note, the learner-state card and one candidate.
- The **platform rubrics** are `H1_RUBRIC` and `H2_RUBRIC` in `calm_study/design/rubrics.py`.
- The **study instrument** is the paper instrument raters used (`calm_study/design/instrument.py`): Part 1 scores each class note per objective, Part 2 compares a learner's two notes.
- The **source-grounding audit** checks, for C2 to C4, that the cited evidence supports the generated text.
- The study's scale is set by `StudyDesignConfig` in `calm_study/design/conditions/study_design.py`.

Design of the libraries: [docs/core-library.md](../../docs/core-library.md).
