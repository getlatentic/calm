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
objects in-process. That is deliberate: it can vary `--model`, `--signatures`,
`--repeats`, `--temperature` per run, which the production path has no way to express.
**Everything below the workflow boundary is shared**, so a harness result and a production
result come out of the same code.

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
  └─ H1Experiment.run(experiment=...)                 study_pack/workflow/h1/experiment.py
       │
       ├─ for condition in design.conditions_to_generate():        # C0, C1, C2, C3
       │     └─ self._generate(experiment, condition)
       │          └─ GenerateConditionPack.generate(profile=profile_for(H1, condition), ...)
       │
       ├─ _forked_packs(packs, design.conditions_to_fork())        # C4 ← C3's pack OBJECT
       └─ record_condition_runs(...)                               # 5 rows, one atomic batch
```

`conditions_to_generate()` / `conditions_to_fork()` are derived from each profile's
`generated_by` field, not from a hardcoded list. C4's profile says
`generated_by=ConditionCode.C3`, which is the whole reason it forks.

Each condition is wrapped in a `Result`, so **one condition failing does not lose its
siblings** — the verdict is `AllConditionsGenerated | SomeConditionsFailed`.

### The one path all four conditions take

```
GenerateConditionPack.generate(...)                   workflow/h1/condition_pack.py
  ├─ H1StudyPackRequestBuilder.build(profile=..., session_plan=..., sources=...)
  │     └─► the profile decides WHAT GOES IN the request        ← the only place conditions differ
  │
  ├─ capture_prompt_provenance()                      records every signature used
  ├─ asyncio.gather(                                  all sections concurrently
  │     SectionGenerator.generate_section(request=request, unit=unit)
  │     for unit in request.units
  │  )
  └─ FinaliseStudyPack.finalise(profile=..., request=..., sections=...)
```

### …and the model call itself

```
GenerateSection.generate_section(request, unit)       generation/generate_section.py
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
     section_from_draft(result.section, unit) → StudyPackSectionOutput
```

`signature_for` is chosen **by what the profile provides, never by condition label** —
which is the property that keeps the ladder honest.

### What each rung actually changes

| rung   | `ConditionProfile` field that differs                      | effect on the model call                                                                 |
| ------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **C0** | `context=ContextPolicy(generation_unit="objective")`       | units are objectives; `lesson_context`/`unit_context` carry no plan design                |
| **C1** | `context=_FULL_LESSON_PLAN_CONTEXT`                        | + entry behaviour, materials, step order, Gagné events, tasks and questions               |
| **C2** | `+ retrieval=_SCOPED_RETRIEVAL`                            | + `source_evidence` populated from the teacher's note; leveled mode swaps in `WriteGroundedSection` |
| **C3** | `+ validation=_FULL_VALIDATION`                            | **same generation call**, then `FinaliseStudyPack` runs — extra calls, see below          |
| **C4** | `+ teacher_validation=TeacherValidationPolicy(enabled=True)` | **no call at all** — forks C3's pack object; the artefact is written PENDING              |

> The prompt text is the same across C0–C3 in shared mode. The rule the ladder rests on,
> quoted from `contracts/write_section.py`: *"a condition's prompt may differ ONLY in the
> data it is entitled to. Anything said to one condition and not another is a confound
> wearing the costume of a task description."*

### C3's extra calls — the evidence step

For C0–C2 `profile.validation.enabled` is false and `FinaliseStudyPack.finalise` returns
immediately. For C3:

```
FinaliseStudyPack.finalise(...)                       workflow/revision/finalise_pack.py
  ├─ _validate(...)
  │    ├─ StudyPackStructuralValidator.validate(...)      pure Python, no model
  │    └─ CritiqueSections.review(...)                    ← MODEL CALL
  │         dspy.ChainOfThought(SectionCritique)          record_prompt("quality_critique")
  │
  └─ while evaluate_revision(...) says "revise":          bounded by profile.validation.max_retries
       └─ per section, select_repair_strategy(...) → one of:
            preserve     — untouched, no call
            regenerate   — GenerateSection again, objective_text carrying the findings   ← MODEL CALL
            edit         — SectionReviser.revise(...)  (EditSection)                     ← MODEL CALL
            repair       — RepairGeneratedSection.repair_section(...)                    ← MODEL CALL
                           dspy.ChainOfThought(RepairSection)   contracts/repair_section.py
```

C3's checks, from `_FULL_VALIDATION`: `objective_coverage`, `scope_compliance`,
`source_refs_present`, `source_refs_valid`, `practice_is_checkable`, `content_grounding`,
`internal_consistency`, `learner_facing_register`.

So C3 = C2 + a critic pass + a bounded repair loop. That is the step the 2026-08-11 blind
review found actually separates the arms: C3 topped all four rubric dimensions and was the
only arm with no mathematical error in any pack.

### C4 later: the teacher's revision

C4 generates nothing during H1. Its lifecycle finishes in a different code path, when the
teacher acts on the PENDING artefact:

```
ArtefactRevisionService.apply(...)                    artefact_revision/application/service.py
  └─ StudyPackRevisionExecutor                        artefact_revision/application/study_pack_executor.py
       └─ ReviseStudyPack                             generation/revise_study_pack.py   ← MODEL CALL
            dspy.ChainOfThought(ApplyStudyPackFeedback)
```

Four generations happen across H1; five condition runs are recorded.

---

## 4. H2: P0 and P1

```
run_h2_execution(...)                                 application/h2_execution.py
  └─ H2Experiment.run(experiment=...)                 study_pack/workflow/h2/experiment.py
       └─ for learner in experiment.learners:
            ├─ P0 = _copy_base_pack(...)              NO model call — copies approved base sections
            │        …but still builds its own request, so P0's condition run records
            │        the profile P0 ran under rather than P1's
            └─ P1 = await _personalise_pack(...)
```

An incomplete cohort is **not** recorded: H2 has no per-learner `Result`, unlike H1.

```
PersonaliseLearnerPack.personalise(...)               workflow/h2/personalised_pack.py
  ├─ H2StudyPackRequestBuilder.build(...)             base_pack_id, learner_states, sources
  └─ for base_section in base_sections:
       ├─ no learner state for this objective → keep the base section, no call
       └─ else:
            scope_unit_evidence(unit, base_section)
            PersonaliseSection.personalise_section(...)                                  ← MODEL CALL
              dspy.ChainOfThought(<contract>)  record_prompt(f"personalisation.{contract}")
            └─ if the result wrote nothing but visuals → fall back to the base section
  └─ FinaliseStudyPack.finalise(profile=P1, ..., base_sections=base_sections)
       checks: objective_preservation, source_refs_valid, learner_facing_register
       retry_on_failure=True, max_retries=1                                              ← MODEL CALLS
```

P1 passes `base_sections` into `finalise`, which C0–C3 never do — that is what lets
`objective_preservation` compare the personalised pack against what it started from, and
what routes repair through `unit_for_p1_repair`.

---

## 5. Where to look when the answer isn't here

| question                                     | file                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| what a condition **is**                       | `study_pack/conditions/profiles.py` — the executable spec                 |
| what actually reached the prompt              | `experiments/h1_condition_eval/C0-C1-INPUTS.md` (dumped from the real fields) |
| which signature a run used                    | `generation/prompt_provenance.py` → `condition_profile` on the run row     |
| the wiring of every model-backed seam         | `study_pack/workflow/deps.py`                                             |
| why the shape is like this                    | `docs/h1-story-refactor-handoff.md`                                       |

**One rule to keep**: the DSPy modules carry no condition logic. If you find yourself
adding `if condition ==` inside `generation/`, the change belongs in a `ConditionProfile`
field instead — otherwise a condition stops being something you can diff.
