# How a pack gets generated: entry point → DSPy call

One question this answers: **when I run C2, which model call happens, with what in it, and
who decided?** Follow it top to bottom without searching the repository.

The short version: **the code path is identical for C0–C3.** No branch anywhere says
`if condition == "C2"`. A condition is a data record — a `ConditionProfile` — and it
changes the pack by changing what the *request builder* is allowed to put in the request
and whether the *finalise* step runs. C4 and P0 make no model call at all.

Companion to [`h1-story-refactor-handoff.md`](h1-story-refactor-handoff.md) (why the code
is shaped this way) and
[`experiments/h1_condition_eval/HANDOFF.md`](../experiments/h1_condition_eval/HANDOFF.md)
(how to run an evaluation).

---

## 1. The two entry points

### API — a researcher clicks "run"

```
POST /experiments/{experiment_id}/executions          api/routes.py :: create_experiment_execution
  └─ start_execution(...)                             application/execution_launch.py
       ├─ launch_policy                               the rules: is this experiment runnable
       ├─ create_execution(...)                       the ExperimentExecution row (status QUEUED)
       └─ dispatch_conditioned_execution(...)         application/execution_dispatch.py
            └─ enqueue_task("experiments.run_conditioned_execution", [execution_id])
                                                      → Redis "artefacts" queue
─────────────────────────────── process boundary ───────────────────────────────
Celery worker picks the message up:
  run_conditioned_execution(execution_id)             experiments/tasks.py
    └─ run_in_worker(conduct_conditioned_execution(execution_id, redelivered=...))
```

`redelivered` comes from `self.request.delivery_info` and is what entitles the worker to
claim an execution already marked RUNNING — a first delivery finding RUNNING is a
duplicate dispatch, not a crash to recover.

### CLI — the research harness

```
uv run python -m experiments.h1_condition_eval.runner --lessons ... --conditions C0 C1 C2 C3
  └─ main()                                           experiments/h1_condition_eval/runner.py
       └─ asyncio.run(run_evaluation(RunConfig(...)))
```

The harness skips Celery and the execution row entirely and drives the same workflow
objects in-process. What it varies is the **composition**, not the workflow's inputs:
`--generator`, `--signatures`, `--model`, `--repeats` and `--temperature` decide which
collaborators `generator_arms.py` builds, exactly where `deps.py` builds the live ones for
production. The first two decide which signature reaches the model — see §3.
Neither path can reach a treatment the other cannot express through those constructors,
and the arms that change what the model is shown are typed (`ContractMode`,
`FigureSource`) rather than passed as loose strings. **Everything below the workflow
boundary is shared**, so a harness result and a production result come out of the same
code.

---

## 2. Worker → the hypothesis use case

```
conduct_conditioned_execution(execution_id)           application/conditioned_execution.py
  ├─ open_execution_context()                         infrastructure/execution_context.py
  │    └─ one AsyncSession → ExperimentStore + ExcerptsPort
  ├─ claim_execution(store, id, redelivered)           QUEUED/redelivered-RUNNING → RUNNING
  ├─ run_hypothesis(...)
  │    └─ hypothesis_run(...)                          match on execution.hypothesis
  │         ├─ H1 → run_h1_execution(store, excerpts, execution, config, runner=build_h1_experiment())
  │         └─ H2 → run_h2_execution(store, excerpts, execution, config, runner=build_h2_experiment())
  └─ asyncio.shield(_finalize(execution_id, completion))
```

Two details worth knowing:

- **Only the selected hypothesis is built**, and its runner only when `conduct()` runs —
  `build_h1_experiment()` constructs the DSPy modules, and constructing one opens a
  language model.
- **`_finalize` runs outside the attempt's own unit of work**, on a fresh session and
  under `asyncio.shield`. If the attempt's session is poisoned, the terminal write must
  still land, or the row stays RUNNING and nothing ever retries it.

---

## 3. H1: C0 → C4

```
run_h1_execution(...)                                 application/h1_execution.py
  ├─ load_h1_experiment(...)  → H1ExperimentInput(run, lesson, design)
  └─ H1Experiment.run(experiment=...)                 experiments/review_pack_study/h1/experiment.py
       │
       ├─ OUTER LOOP — one condition at a time, awaited before the next
       │  for condition in design.conditions_to_generate():        # C0, C1, C2, C3
       │     └─ self._generate(experiment, condition)              # wrapped in a Result
       │          └─ GenerateBaseReviewPack.generate(profile=profile_for(H1, condition), ...)
       │               └─ INNER LOOP — every unit of THIS condition, concurrently
       │
       ├─ _forked_packs(packs, design.conditions_to_fork())        # C4 ← C3's pack OBJECT
       └─ record_condition_runs(...)                               # 5 rows, one atomic batch
```

**Two nested loops, and they run differently.** The outer one is sequential — a condition's
pack is complete before the next condition starts, so C0…C3 are four separate passes over
the lesson. The inner one is an `asyncio.gather`, so a condition's sections are written
concurrently, one model call per unit. A six-objective lesson under C0–C3 is therefore four
rounds of six concurrent generation calls, not twenty-four at once — plus C3's critic and
repair passes on top of its own round.

The harness is the exception: it gathers every (lesson × condition) cell at once behind
`asyncio.Semaphore(6)`, so there the outer loop fans out too. Nothing below the cell
changes — each still gathers its own units.

`conditions_to_generate()` / `conditions_to_fork()` are derived from each profile's
`generated_by` field, not from a hardcoded list. C4's profile says
`generated_by=ConditionCode.C3`, which is the whole reason it forks.

Each condition is wrapped in a `Result`, so **one condition failing does not lose its
siblings** — the verdict is `AllConditionsGenerated | SomeConditionsFailed`.

### The one path all four conditions take

```
GenerateBaseReviewPack.generate(...)                   post_class_review_pack/application/generate_base.py
  ├─ BaseReviewPackRequestBuilder.build(profile=..., session_plan=..., sources=...)
  │     └─► the profile decides WHAT GOES IN the request        ← the only place conditions differ
  │
  ├─ capture_prompt_provenance()                      records every signature used
  ├─ asyncio.gather(                                  ← THE INNER LOOP: all sections concurrently
  │     SectionGenerator.generate_section(request=request, unit=unit)   ← a PORT, not a class
  │     for unit in request.units
  │  )
  └─ FinaliseReviewPack.finalise(profile=..., request=..., sections=...)
```

### Why that call appears twice

`SectionGenerator.generate_section` and `GenerateSection.generate_section` are the same call
seen from either side of one seam — the port and the thing plugged into it:

- **`SectionGenerator`** (`application/section_generation.py`) is a `Protocol`. It is what the workflow
  depends on and all it knows: one unit in, one section out.
- **`GenerateSection`** (`infrastructure/dspy/generate_section.py`) is the live `dspy.Module` that
  satisfies it, and the only one production wires (`deps.py`).

The seam exists because everything behind it needs a language model: constructing one of
these opens a provider client, so a test could not run the workflow at all without a way to
answer the call offline. It also carries the `--generator` arms — `ComposeSection` and
`GenerateSectionFromSources` implement the same protocol, which is how an arm swaps the whole
generation strategy without `GenerateBaseReviewPack` knowing an arm exists. `EchoModel` in
`tests/condition_leakage_support.py` is the fourth implementation.

So: read `SectionGenerator` wherever the workflow calls it, and `GenerateSection` when you
want to know what actually happens on the wire — the next section.

### …and the model call itself

```
GenerateSection.generate_section(request, unit)       infrastructure/dspy/generate_section.py
  └─ with dspy.settings.context(lm=self.lm):
       └─ self.acall(...) → aforward(...)
            │
            ├─ contract_mode == "shared"   (production default)
            │    record_prompt("base_generation", WriteSection)
            │    dspy.ChainOfThought(WriteSection).acall(**shared_inputs(request, unit))
            │
            └─ contract_mode == "leveled"  (harness --signatures leveled)
                 signature = signature_for(profile)          contracts/write_section.py
                    profile.retrieval.enabled → WriteGroundedSection
                    otherwise                 → WriteObjectiveSection
                 dspy.ChainOfThought(signature).acall(**leveled_inputs(...))
       ▼
     section_from_draft(result.section, unit) → ReviewPackSection
```

### Which signature each condition actually uses

Two contract modes exist, and they answer this differently. Production always runs `shared`
(`deps.py` builds `GenerateSection(lm=lm)` and takes the default); `leveled` is reachable
only through the harness's `--signatures leveled`.

| condition | `shared` — production | `leveled` — harness only | input fields of the leveled contract                                      |
| --------- | --------------------- | ------------------------ | ------------------------------------------------------------------------- |
| **C0**    | `WriteSection`        | `WriteObjectiveSection`  | `artefact_spec`, `lesson_context`, `unit_context`                          |
| **C1**    | `WriteSection`        | `WriteObjectiveSection`  | `artefact_spec`, `lesson_context`, `unit_context`                          |
| **C2**    | `WriteSection`        | `WriteGroundedSection`   | + `lesson_content`                                                        |
| **C3**    | `WriteSection`        | `WriteGroundedSection`   | + `lesson_content`                                                        |
| **C4**    | — no generation call: forks C3's pack | — | — |

So in shared mode **all four conditions send the same signature**: one instruction text and
the same five input fields (`artefact_spec`, `policy`, `lesson_context`, `unit_context`,
`source_evidence`). What a condition changes is the *values* — C0 and C1 are handed an empty
`source_evidence` list, C0 also an objective-only `unit_context`. In leveled mode the split
is by evidence and nothing else: C0/C1 get the objective contract, C2/C3 the grounded one,
which adds one field and states the same task (`LESSON_PLAN_FIELD_CONTRACT` is appended to
every level, C0 included, so no level carries instructional-design prose another lacks).

`signature_for` is chosen **by what the profile provides, never by condition label** —
`profile.retrieval.enabled` — which is the property that keeps the ladder honest. C2 and C3
share a signature because they share `_SCOPED_RETRIEVAL`; C3 differs after generation, not
in it.

Both columns assume the `packed` generator — `GenerateSection`, the only one production
wires. The harness's `--generator` arms replace the contract again, so the table above is
the answer for production and for `--generator packed` only. **Arms that send the same
signature are not doing the same thing**: what varies down the last two groups is how the
teacher's note reaches the model, which is the treatment those arms exist to compare.

| `--generator`      | how the note reaches the model                          | signature sent                                    | provenance          |
| ------------------ | ------------------------------------------------------- | ------------------------------------------------- | ------------------- |
| `packed`           | serialised into the prompt, section returned in one shot | as the table above                                 | `base_generation[.<Name>]` |
| `compose`          | in the prompt; section built through tools, **prompt-parsed `ReAct`** | `composition_contract(<that signature>)` — `section` output replaced by a `done` flag | `composition.Compose<Name>` |
| `compose-v2`       | as `compose`, but **native tool calling (`ReActV2`)**     | same                                              | same                |
| `compose-read`     | read with tools instead of being sent                    | `composition_contract(WriteGroundedSectionFromSources)`, when the profile enables retrieval | same |
| `agentic`          | read with tools over the in-memory note, `ReAct`         | `WriteSectionFromSources` — no evidence field at all | `source_reading`   |
| `agentic2`         | as `agentic`, `ReActV2`                                  | same                                              | same                |
| `agentic-file`     | one note **file per step**, read off disk                | same                                              | same                |
| `agentic-notebook` | one note **per lesson**, read off disk                   | same                                              | same                |

Two of those pairs are a dspy upgrade rather than a design: `compose`/`agentic` run the
prompt-parsed `ReAct` loop, which on this workload failed 5 of 6 cells, against `ReActV2`'s
0 of 6 (`experiments/h1_condition_eval/STATUS.md` §3.1). `compose` is kept as that finding's
control and must not be used to generate anything — every `compose` number predating
2026-08-04 is self-selected.

**Which arm the reported results came from — not this one.** Every retained run in
`experiments/h1_condition_eval/runs/` was generated with `--generator compose-v2
--signatures leveled`, including the 2026-08-11 blind review. Production is `packed` +
`shared`. So the two tables above describe two real paths, and the evaluated path is the
right-hand column of the first table plus the `compose-v2` row of the second — not what a
teacher clicking "run" gets. Anything read off a run's numbers is a statement about that
arm.

To read the answer off a *finished* run rather than off any of these tables, look at the
condition run's `prompt_provenance.components` key, per the right-hand column:
`base_generation` means shared mode, `base_generation.WriteGroundedSection` (or
`.WriteObjectiveSection`) means leveled, and `composition.*` means a compose arm.

Two consumers read the retrieval policy independently, and `grounded_lesson_content` is
what stops them disagreeing quietly: `signature_for` branches on `retrieval.enabled`, while
the request builder fills evidence under `retrieval.provides_evidence` and the scope.
A grounded contract with an empty `lesson_content` raises instead of sending — it would
otherwise teach from nothing while claiming to teach only from evidence, and read back as
a weak evidence condition rather than a broken one. A step with no note therefore fails
its condition in leveled mode; shared mode tolerates empty evidence by contract
(`WriteSection`: *"May be empty — then do not cite any sources"*).

### What each rung actually changes

| rung   | `ConditionProfile` field that differs                      | effect on the model call                                                                 |
| ------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **C0** | `context=ContextPolicy(generation_unit="objective")`       | units are objectives; `lesson_context`/`unit_context` carry no plan design                |
| **C1** | `context=_FULL_LESSON_PLAN_CONTEXT`                        | + entry behaviour, materials, step order, Gagné events, tasks and questions               |
| **C2** | `+ retrieval=_SCOPED_RETRIEVAL`                            | + `source_evidence` populated from the teacher's note (and the grounded contract in leveled mode)   |
| **C3** | `+ validation=_FULL_VALIDATION`                            | **same generation call**, then `FinaliseReviewPack` runs — extra calls, see below          |
| **C4** | `+ teacher_validation=TeacherValidationPolicy(enabled=True)` | **no call at all** — forks C3's pack object; the artefact is written PENDING              |

> The prompt text is the same across C0–C3 in shared mode. The rule the ladder rests on,
> quoted from `contracts/write_section.py`: *"a condition's prompt may differ ONLY in the
> data it is entitled to. Anything said to one condition and not another is a confound
> wearing the costume of a task description."*

### C3's extra calls — the evidence step

For C0–C2 `profile.validation.enabled` is false and `FinaliseReviewPack.finalise` returns
immediately. For C3:

```
FinaliseReviewPack.finalise(...)                       application/revision/finalise_pack.py
  ├─ _validate(...)
  │    ├─ ReviewPackStructuralValidator.validate(...)      pure Python, no model
  │    └─ CritiqueSections.review(...)                    ← MODEL CALL
  │         dspy.ChainOfThought(SectionCritique)          record_prompt("quality_critique")
  │
  └─ while evaluate_revision(...) says "revise":          bounded by profile.validation.max_retries
       └─ per section, select_repair_strategy(...) → one of:
            preserve     — untouched, no call
            regenerate   — GenerateSection again, objective_text carrying the findings   ← MODEL CALL
                           whichever signature the table above gives this condition
            edit         — EditSection.revise(...)                                      ← MODEL CALL
                           dspy.ChainOfThought(ResolveSectionFindings)  ("section_editing")
            repair       — RepairGeneratedSection.repair_section(...)                    ← MODEL CALL
                           dspy.ChainOfThought(RepairSectionContract)   ("section_repair")
```

So C3 = C2 + a critic pass + a bounded repair loop. That is the step the 2026-08-11 blind
review found actually separates the arms: C3 topped all four rubric dimensions and was the
only arm with no mathematical error in any pack.

Which means the full set of signatures a condition can reach is: C0–C2 exactly one (the
generation contract), C3 up to four (generation, `SectionCritique`, and per flagged section
one of the three repair strategies above). Every one is recorded under its own
`prompt_provenance` component, so a run says which of them it actually used.

### C4 later: the teacher's revision

C4 generates nothing during H1. Its lifecycle finishes in a different code path, when the
teacher acts on the PENDING artefact:

```
ArtefactRevisionService.apply(...)                    artefact_revision/application/service.py
  └─ ReviewPackRevisionExecutor                        artefact_revision/application/review_pack_executor.py
       └─ ReviseReviewPack                             infrastructure/dspy/revise_review_pack.py ← MODEL CALL
            dspy.ChainOfThought(ApplyReviewPackFeedback)
```

Four generations happen across H1; five condition runs are recorded.

---

## 4. H2: P0 and P1

```
run_h2_execution(...)                                 application/h2_execution.py
  └─ H2Experiment.run(experiment=...)                 experiments/review_pack_study/h2/experiment.py
       ├─ OUTER LOOP — one learner at a time
       │  for learner in experiment.learners:
       │    └─ _learner_packs(...) → Result[LearnerPacks, str]
       │         ├─ P0 = _copy_base_pack(...)         NO model call — copies approved base sections
       │         │        …but still builds its own request: the rater-visible manifest
       │         │        is projected from it (condition_run_artefact.py)
       │         └─ P1 = await _personalise_pack(...)
       │              └─ INNER LOOP — one section at a time, NOT gathered
       └─ record_condition_runs(...)                  one atomic batch, then verdict_for(...)
```

The same two-level shape as H1 — learners where H1 has conditions — with one difference:
H2's inner loop is sequential. `PersonaliseReviewPack` awaits each section before starting
the next, where `GenerateBaseReviewPack` gathers them, so a cohort of five learners over six
objectives is thirty calls end to end.

Each learner is wrapped in a `Result`, so **one learner failing does not lose the cohort** —
the verdict is `AllLearnersPersonalised | SomeLearnersFailed`, and a partial cohort ends the
execution FAILED. A failed learner is recorded as failed at *both* conditions: the
observation H2 makes is the pair, so a base copy with no personalisation beside it is not
one.

The condition run's `condition_profile` is **not** read off that request — `records.py`
derives it from `profile_for(hypothesis, condition_code)`, never a caller's copy. P0 builds
a request because every pack carries one and the manifest is projected from it; building it
under P0's own profile keeps that record describing what the reuse arm was given.

```
PersonaliseReviewPack.personalise(...)               post_class_review_pack/application/personalise.py
  ├─ PersonalisedReviewPackRequestBuilder.build(...)             base_pack_id, learner_states, sources
  └─ for base_section in base_sections:               → (section, PersonalisationOutcome)
       ├─ no learner state for this objective → keep the base section, no call
       │                                        NO_LEARNER_STATE
       └─ else:
            scope_unit_evidence(unit, base_section)
            PersonaliseSection.personalise_section(...)                                  ← MODEL CALL
              dspy.ChainOfThought(<contract>)  record_prompt(f"personalisation.{contract}")
            ├─ wrote a learner-facing block    → PERSONALISED
            └─ nothing but visuals             → keep the base section, EMPTY_RESULT
  └─ FinaliseReviewPack.finalise(profile=P1, ..., base_sections=base_sections)
       checks: objective_preservation, source_refs_valid, learner_facing_register
       retry_on_failure=True, max_retries=1                                              ← MODEL CALLS
```

P1 passes `base_sections` into `finalise`, which C0–C3 never do — that is what lets
`objective_preservation` compare the personalised pack against what it started from, and
what routes repair through `unit_for_p1_repair`.

Both fallbacks keep a base section whose prose is indistinguishable from an adapted one, in
the arm whose whole measurement is personalisation. So each section's outcome is recorded on
the pack (`section/personalisation.py`) and persisted by `generated_pack_record`: analysis
reads which sections P1 actually adapted rather than inferring it, and `EMPTY_RESULT` also
logs a warning where it happens.

---

## 5. Where to look when the answer isn't here

| question                                     | file                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| what a condition **is**                       | `experiments/review_pack_study/conditions/profiles.py` — the executable spec |
| what actually reached the prompt              | `experiments/h1_condition_eval/C0-C1-INPUTS.md` (dumped from the real fields) |
| which signature a run used                    | `post_class_review_pack/infrastructure/dspy/prompt_fingerprint.py` → provenance on the run row |
| product model wiring                          | `post_class_review_pack/infrastructure/generation_wiring.py`               |
| experiment orchestration wiring               | `experiments/review_pack_study/wiring.py`                                  |
| why the shape is like this                    | `docs/h1-story-refactor-handoff.md`                                       |

**One rule to keep**: the DSPy modules carry no condition logic. If you find yourself
adding `if condition ==` inside the review-pack product, the change belongs in the pure
`ConditionProfile -> ReviewPackGenerationPolicy` mapping instead.

CI holds both halves of that rule, so neither depends on a reader remembering it:

| the rule                                       | what enforces it                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| review-pack generation names no condition label | import-linter forbids the product from importing experiments at all |
| the prompt text is identical across C0–C3       | `test_level_signatures.py::test_c0_and_c1_are_told_exactly_the_same_thing`, `test_prompt_instructions.py::test_the_two_h1a_arms_are_told_the_same_thing`, `::test_the_lesson_plan_codebook_is_identical_across_signatures` |
| only permitted fields reach the wire            | `test_condition_wire_leakage.py` — asserts on the bytes each arm sent      |
