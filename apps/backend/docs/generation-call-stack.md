# Generation call stack

This document traces a revision pack from the HTTP request to the DSPy call.
To run an evaluation, see [`research/README.md`](../research/README.md).

- Every generation runs as a job, in a process of its own.
- C0–C3 take one code path, and no branch tests a condition label.
- A condition is data: a `ConditionProfile`. Its `generation_policy()` sets the request contents and the validation.
- C4 and P0 make no model call.

Path legend:

| Path starts with | Relative to |
| --- | --- |
| `src/app/`, `tests/` | `apps/backend/` |
| `packages/` | the repository root |
| `calm_study/` | `packages/calm-study/src/` |
| `calm_dspy/` | `packages/calm-dspy/src/` |
| `calm/` | `packages/calm-core/src/` |
| anything else | `src/app/domains/` |

## 1. Experiment launch

```text
POST /experiments/{experiment_id}/executions         experiments/api/routes.py :: create_experiment_execution
  └─ LaunchExecution(store)(LaunchExecutionInput)    experiments/application/execution_launch.py
       ├─ ensure_plan_is_approved, ensure_no_generation_in_flight,
       │  ensure_h1_conditions_unfrozen (H1)          experiments/application/launch_policy.py
       ├─ create_execution(...)                      the ExperimentExecution row, set to QUEUED
       ├─ store.jobs.add(RUN_CONDITIONED_EXECUTION, execution_id, subject=execution_id)
       └─ store.commit()                             the row and its job in one commit
```

The job process then runs the handler:

```text
conduct_conditioned_execution(execution_id, redelivered=...)   experiments/application/conditioned_execution.py
  ├─ open_execution_context()                        experiments/infrastructure/execution_context.py
  ├─ claim_execution(store, id, redelivered)         experiments/application/execution_lifecycle.py
  ├─ progress_publisher(...)                         live progress for the experiment
  ├─ run_hypothesis(...) → hypothesis_run(...)       match on execution.hypothesis
  │    ├─ H1 → run_h1_execution(..., runner=build_h1_experiment())
  │    └─ H2 → run_h2_execution(..., runner=build_h2_experiment())
  └─ asyncio.shield(_finalize(execution_id, completion))
```

- `claim_execution` skips a terminal row. It skips a RUNNING row unless `redelivered` is true.
- `hypothesis_run` builds only the selected hypothesis. It builds the runner only when `conduct()` runs, because the build opens a language model.
- `_finalize` writes the terminal status through a new session, under `asyncio.shield`. A failed or cancelled attempt still leaves a terminal row.

## 2. H1: C0 to C4

```text
run_h1_execution(...)                                experiments/application/h1_execution.py
  ├─ load_h1_experiment(...) → H1ExperimentInput(run, lesson, design)
  └─ H1Experiment.run(experiment=...)                experiments/review_pack_study/h1/experiment.py
       ├─ for condition in design.conditions_to_generate():      # C0, C1, C2, C3, one at a time
       │    └─ _generate(...) → Result
       │         └─ GenerateBaseReviewPack.generate(
       │                policy=profile_for(H1, condition).generation_policy(), ...)
       ├─ _forked_packs(packs, design.conditions_to_fork())      # C4 gets C3's pack object
       └─ _save_condition_runs(...) → record_condition_runs(...) # one atomic batch
```

- The outer loop is sequential, and the inner loop (below) gathers the units of one condition.
- `conditions_to_generate()` and `conditions_to_fork()` read `generated_by` on each profile. C4 has `generated_by=ConditionCode.C3`.
- Each condition returns a `Result`, so one failure keeps the other packs (`AllConditionsGenerated | SomeConditionsFailed`).
- The harness (`calm_study/h1_condition_eval/execution.py`) uses no job. It gathers all (lesson, condition) cells behind `asyncio.Semaphore(6)`.

### The path all four conditions take

```text
GenerateBaseReviewPack.generate(session_plan, policy, sources, specification)
                                                     calm/revision_note/generate_base.py
  ├─ BaseReviewPackRequestBuilder.build(...)         the policy decides what goes in the request
  └─ with capture_prompt_provenance():
       ├─ asyncio.gather(generator.generate_section(request, unit) for unit in request.units)
       └─ FinaliseReviewPack.finalise(policy, request, sections)
```

`generator` is a `SectionGenerator`, a `Protocol` in `calm/revision_note/section_generation.py`.
These classes implement it:

| Class | Where it is used |
| --- | --- |
| `ComposeSection` (`calm_dspy/revision_note/compose_section.py`) | Production, and the harness arms `compose`, `compose-v2`, `compose-read` |
| `GenerateSection` (`calm_dspy/revision_note/generate_section.py`) | The harness arm `packed` |
| `GenerateSectionFromSources` | The harness arms `agentic*` |
| `EchoModel` (`tests/condition_leakage_support.py`) | Tests, with no provider |

`section_collaborators(lm, pipeline)` in `calm_dspy/revision_note/programs.py` builds the production collaborators. `artefacts/types/post_class_review_pack/infrastructure/generation_wiring.py` gives them the configured LM.

- `generator`: `ComposeSection(contract_mode="leveled", loop=dspy.ReActV2, pipeline=...)`
- `repairer`: `RepairGeneratedSection`
- `critic`: `CritiqueSections`
- `personaliser`: `PersonaliseSection`
- `reviser`: none, so validation never takes the `edit` strategy in production

The harness default is the same arm: `--generator compose-v2 --signatures leveled`.
The comment in `calm_dspy/revision_note/programs.py` says why.

### The model call

```text
ComposeSection.generate_section(request, unit)       calm_dspy/revision_note/compose_section.py
  └─ aforward(...)
       ├─ contract = composition_contract(signature_for(request.generation_policy))
       ├─ tools = composition_tools(draft, pipeline)                 calm/revision_note/tools/section_draft.py
       ├─ agent = dspy.ReActV2(contract, tools=tools, max_iters=16)
       ├─ record_prompt(f"composition.{contract.__name__}", contract)
       └─ run_agent_loop(agent, lm, inputs) → draft.to_section()
```

- The model writes the section through tool calls on a `SectionDraft`. One unit is one agent loop of up to 16 turns.
- `composition_contract` replaces the `section` output with a `done` flag and adds `COMPOSITION_INSTRUCTIONS`.
- The pipeline version selects the tool descriptions. See [`pipeline-versions.md`](pipeline-versions.md).

### Signatures by condition

`signature_for(policy)` in `calm_dspy/revision_note/contracts/write_section.py` selects the level from
`policy.retrieval.enabled`. It never reads the condition label.

| Condition | Leveled signature (production) | Input fields |
| --- | --- | --- |
| C0 | `WriteObjectiveSection` | `artefact_spec`, `lesson_context`, `unit_context` |
| C1 | `WriteObjectiveSection` | as C0 |
| C2 | `WriteGroundedSection` | as C0, plus `lesson_content` |
| C3 | `WriteGroundedSection` | as C2 |
| C4 | none: C4 forks C3's pack | none |

- `lesson_plan_field_contract(context)` in `calm/revision_note/contracts/lesson_context.py` appends a codebook for the plan fields that the condition receives. C0 receives no plan fields and gets no codebook.
- The task text before the codebook is identical for C0 and C1.
- `grounded_lesson_content()` in `calm_dspy/revision_note/prompt_projection.py` raises when a grounded contract has no evidence. It does not send an empty `lesson_content`.
- The `shared` mode (`WriteSection`, five fields including `policy` and `source_evidence`) is reachable only with `--signatures shared`.

The provenance component on each condition run shows the path that ran:

| `prompt_provenance.components` key | Path |
| --- | --- |
| `composition.ComposeWriteObjectiveSection`, `composition.ComposeWriteGroundedSection` | A compose arm, leveled |
| `composition.ComposeWriteSection` | A compose arm, shared |
| `base_generation.WriteObjectiveSection`, `base_generation.WriteGroundedSection` | `packed`, leveled |
| `base_generation` | `packed`, shared |
| `source_reading` | An `agentic*` arm |

### C3 validation and repair

For C0–C2, `policy.validation.enabled` is false, and `finalise` returns at once. For C3:

```text
FinaliseReviewPack.finalise(...)                     calm/revision_note/revision/finalise_pack.py
  ├─ _validate(...)
  │    ├─ ReviewPackStructuralValidator.validate(...)   no model
  │    └─ CritiqueSections.review(...)                  MODEL CALL, one per section, gathered
  │         dspy.ChainOfThought(critique_contract(pipeline))   provenance "quality_critique"
  └─ while evaluate_revision(...) says "revise":        at most policy.validation.max_retries (2)
       └─ per section, select_repair_strategy(...) →    calm/revision_note/revision/decisions.py
            preserve    section not implicated, or no unit: no call
            regenerate  findings > max_patchable_findings (3): the generator again,   MODEL CALL
                        with the findings appended to objective_text
            edit        a reviser is wired: EditSection, "section_editing"           MODEL CALL
            repair      otherwise: RepairGeneratedSection, "section_repair"          MODEL CALL
```

- Production wires no reviser. A flagged section gets `regenerate` or `repair`.
- The harness wires `EditSection` with `--repair edit`.

### C4: the teacher's revision

C4 generates nothing in H1. The teacher revises the PENDING pack later:

```text
ArtefactRevisionService.submit_turn(...)             artefact_revision/application/service.py
  └─ ReviewPackRevisionExecutor                      artefact_revision/application/review_pack_executor.py
       └─ ReviseReviewPack                           calm_dspy/revision_note/revise_review_pack.py
            dspy.ChainOfThought(ApplyReviewPackFeedback)                           MODEL CALL
```

H1 makes four generations and records five condition runs.

## 3. H2: P0 and P1

```text
run_h2_execution(...)                                experiments/application/h2_execution.py
  └─ H2Experiment.run(experiment=...)                experiments/review_pack_study/h2/experiment.py
       ├─ for learner in experiment.learners:        one learner at a time
       │    └─ _learner_packs(...) → Result[LearnerPacks, str]
       │         ├─ P0 = _copy_base_pack(...)        no model call: copies the approved base sections
       │         └─ P1 = await _personalise_pack(...)
       └─ _save_condition_runs(...) → record_condition_runs(...)   one atomic batch
```

- P0 builds its own request under the P0 profile. The rater-visible manifest comes from that request.
- `experiments/review_pack_study/condition_runs/records.py` takes each `condition_profile` from `profile_for(hypothesis, condition_code)`.
- Each learner returns a `Result` (`AllLearnersPersonalised | SomeLearnersFailed`).
- A partial cohort ends the execution FAILED. A failed learner fails at both P0 and P1.

```text
PersonaliseReviewPack.personalise(...)               calm/revision_note/personalise.py
  ├─ build_request(...)                              base_pack_id, learner_states, sources
  ├─ for base_section in base_sections:              sequential, one section at a time
  │    ├─ no learner state for the objective → keep the base section, NO_LEARNER_STATE
  │    └─ else:
  │         scope_unit_evidence(unit, base_section)
  │         PersonaliseSection.personalise_section(...)                            MODEL CALL
  │           provenance f"personalisation.{contract.__name__}"
  │         ├─ wrote a non-visual block → PERSONALISED
  │         └─ only visuals             → keep the base section, EMPTY_RESULT
  └─ FinaliseReviewPack.finalise(policy=P1, ..., base_sections=base_sections)
       checks objective_preservation, source_refs_valid, learner_facing_register;
       max_retries=1                                                              MODEL CALLS
```

- P1 passes `base_sections` to `finalise`. `objective_preservation` compares against them, and repair uses `unit_for_personalisation_repair`.
- The pack holds a `PersonalisationOutcome` per section (`calm/revision_note/domain/section/personalisation.py`). `experiments/infrastructure/generated_review_pack_record.py` persists it.

## 4. Where to look

| Question | File |
| --- | --- |
| What a condition is | `calm_study/design/conditions/profiles.py` |
| What reached the prompt | `calm_study/h1_condition_eval/dump_inputs.py`, which writes it per condition |
| Which signature a run used | `calm_dspy/revision_note/prompt_fingerprint.py`, and the provenance of the run |
| Product model wiring | `calm_dspy/revision_note/programs.py` |
| Experiment wiring | `experiments/review_pack_study/wiring.py` |
| Job kinds and handlers | `src/app/infra/jobs/kinds.py` |

The DSPy modules carry no condition logic. Put a condition difference in the
`ConditionProfile → ReviewPackGenerationPolicy` mapping. CI enforces the rule:

| Rule | Check |
| --- | --- |
| Review-pack generation names no condition label | import-linter contract "post-class review-pack does not import experiments" (`pyproject.toml`) |
| C0 and C1 get the same task | `packages/calm-study/tests/test_level_signatures.py::test_c0_and_c1_are_told_exactly_the_same_thing`, `packages/calm-study/tests/test_prompt_instructions.py::test_the_two_h1a_arms_are_asked_the_same_task` |
| A condition is told only about its own fields | `packages/calm-study/tests/test_prompt_instructions.py::test_a_condition_is_told_only_about_the_fields_it_carries` |
| Only permitted fields reach the wire | `packages/calm-study/tests/test_condition_wire_leakage.py` |
