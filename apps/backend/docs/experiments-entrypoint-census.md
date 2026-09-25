# Experiments Entrypoint Census

Every entrypoint into the experiments domain, and the use case it invokes.

The rule is [`application-boundaries.md`](application-boundaries.md). The guards that hold
this census to the code are `tests/test_experiment_entrypoint_boundaries.py`; its baselines
are exact sets, so a new entrypoint must be classified here before it can merge, and a
repaired one must be struck from the baseline in the same change.

## What the census found

31 HTTP handlers and 3 job kinds start an experiments use case. One of them — the
execution route — now calls an operation shaped as one input to one output; the rest do not
yet.

Four gaps recur, in the order they need fixing:

1. **Seven transports receive the request session** and pass it down, so the transaction
   boundary is decided below the operation rather than inside it. `EXP-003A` removed the
   eighth by giving launch its own store.
2. **Three transports receive four or more application roles** and sequence the use case
   themselves. `create_experiment_review_note` still builds a launch closure in the route
   body; `EXP-003B` and `APP-002E` remove it.
3. ~~**The launch operation returns an ORM row.**~~ Closed by `EXP-003B`: `LaunchExecution`
   takes `LaunchExecutionInput`, returns `LaunchExecutionOutput`, and binds its store at
   construction, so a CLI or worker can call it with no session in sight.
4. **Four synthetic-trigger routes call no use case at all.** Each resolves the
   experiment and queues a job from the handler body, so the trigger's rules live
   in the transport. `get_research_defaults` and `synthetic_progress_ws` also have no
   operation behind them, but correctly so: one returns static configuration and the other
   relays a progress channel, and neither is a use case.

### Non-HTTP callers

No script and no research harness invokes an experiments use case. They import
domain types, condition profiles, and — in three files — ORM models directly:

- `experiments/p1_evidence_prompt/runner.py`
- `experiments/p1_prompt_eval/dataset.py`
- `scripts/seed_jss1_curriculum.py`

That is the CLI half of the same problem: with no transport-neutral operation to call, a
script has nothing to reach for except persistence. `EXP-003B` gives launch one, and these
three files are the ratchet's baseline until they follow.

## The census

`session` marks a transport holding the request session. `assembly` marks four or more
injected roles. `dispatch` marks a use case run from the handler body. `transport-only`
marks a handler that correctly needs no use case.

| Route or job kind | Handler | Use case | Gap |
| --- | --- | --- | --- |
| `POST /experiments/investigations` | `create_investigation` | `create_investigation_command` | |
| `GET /experiments/investigations` | `list_investigations` | `InvestigationApplicationService.list_investigations` | |
| `GET /experiments/investigations/{investigation_id}` | `get_investigation` | `InvestigationApplicationService.get_investigation` | |
| `POST /experiments/investigations/{investigation_id}/end` | `end_investigation` | `end_investigation_command` | |
| `GET /experiments/workspaces` | `list_experiment_workspaces` | `list_workspace_options` | |
| `GET /experiments/workspaces/{workspace_id}/lessons` | `list_workspace_lessons` | `list_workspace_lesson_options` | |
| `GET /experiments/workspaces/{workspace_id}/lessons/{lesson_period_id}/approved-versions` | `list_workspace_lesson_versions` | `list_workspace_lesson_approved_versions` | |
| `POST /experiments` | `create_experiment` | `ExperimentApplicationService.create_experiment` | session |
| `POST /experiments/{experiment_id}/plan` | `author_experiment_plan` | `ExperimentApplicationService.check_plan_authoring` | session |
| `POST /experiments/{experiment_id}/plan/manual` | `author_experiment_plan_manual` | `ExperimentApplicationService.author_experiment_plan_manual` | session, assembly |
| `POST /experiments/{experiment_id}/plan/freeze` | `freeze_experiment_plan` | `ExperimentApplicationService.freeze_experiment_plan` | session, assembly |
| `POST /experiments/{experiment_id}/review-note` | `create_experiment_review_note` | `ExperimentApplicationService.create_review_note` | session, assembly |
| `POST /experiments/{experiment_id}/classwork/manual` | `author_experiment_classwork_manual` | `ExperimentApplicationService.author_experiment_classwork_manual` | session |
| `GET /experiments` | `list_experiments` | `ExperimentListQuery.list_experiments` | |
| `PUT /experiments/{experiment_id}/focal-learners` | `update_focal_learners` | `update_focal_learners_command` | |
| `POST /experiments/{experiment_id}/end` | `end_experiment` | `end_experiment_command` | |
| `POST /experiments/{experiment_id}/sandbox` | `set_experiment_sandbox` | `set_sandbox_command` | |
| `GET /experiments/research-defaults` | `get_research_defaults` | `none` | transport-only |
| `GET /experiments/{experiment_id}/story` | `get_experiment_story` | `ExperimentStoryApplicationService.build_experiment_story` | session |
| `GET /experiments/{experiment_id}` | `get_experiment` | `ExperimentViewQuery.build_detail` | |
| `GET /experiments/{experiment_id}/summary` | `get_experiment_summary` | `ExperimentViewQuery.build_view` | |
| `GET /experiments/{experiment_id}/workflow` | `get_experiment_workflow` | `ExperimentWorkflowQuery.compute` | |
| `GET /experiments/{experiment_id}/provenance` | `get_experiment_provenance` | `StudyRecordQuery.provenance` | |
| `GET /experiments/{experiment_id}/rater-schedule` | `get_rater_schedule` | `StudyRecordQuery.schedule` | |
| `GET /experiments/{experiment_id}/study-results` | `get_study_results` | `StudyRecordQuery.results` | |
| `GET /experiments/investigations/{investigation_id}/study-results` | `get_study_wide_results` | `StudyRecordQuery.study_results` | |
| `GET /experiments/{experiment_id}/transcripts` | `get_transcripts` | `StudyRecordQuery.transcripts` | |
| `GET /experiments/investigations/{investigation_id}/design` | `get_study_design` | `StudyRecordQuery.design` | |
| `POST /experiments/{experiment_id}/executions` | `create_experiment_execution` | `LaunchExecution` | |
| `POST /experiments/{experiment_id}/conditions/{condition_code}/retry` | `retry_experiment_condition` | `retry_condition` | |
| `POST /experiments/{experiment_id}/synthetic-students` | `trigger_synthetic_students` | `none` | dispatch |
| `POST /experiments/{experiment_id}/synthetic-rate` | `trigger_synthetic_rate` | `none` | dispatch |
| `POST /experiments/{experiment_id}/synthetic-teacher` | `trigger_synthetic_teacher` | `none` | dispatch |
| `POST /experiments/{experiment_id}/synthetic-loop` | `trigger_synthetic_loop` | `none` | dispatch |
| `WEBSOCKET /experiments/{experiment_id}/synthetic/ws` | `synthetic_progress_ws` | `none` | transport-only |
| `GET /experiments/executions/{execution_id}` | `get_execution` | `ExperimentExecutionViewQuery.build_detail` | |
| `POST /experiments/executions/{execution_id}/packets/export` | `export_execution_packets` | `PacketExportApplicationService.export_packets` | |
| `experiments.retry_condition_run` | `retry_failed_condition` | `retry_failed_condition` | |
| `experiments.run_conditioned_execution` | `conduct_conditioned_execution` | `conduct_conditioned_execution` | |
| `experiments.author_plan` | `draft_experiment_plan` | `ExperimentApplicationService.draft_experiment_plan` | |

## What the ratchet recognizes

A use case is recognized when it takes one per-call input, returns an explicit
output, and names no framework or infrastructure type in either — collaborators having been
bound when it was constructed:

```python
class LaunchExecution:
    def __init__(self, store: ExecutionLaunchStore, clock: Clock) -> None: ...

    async def __call__(self, request: LaunchExecutionInput) -> LaunchExecutionOutput: ...
```

One operation satisfies it today:

`LaunchExecution` is the first entry in that set. `EXP-003A` removed its `AsyncSession`
parameter by giving launch its own store; `EXP-003B` replaced the remaining parameters with
one input and the ORM row with an output. The remaining launch-path callables — `retry_condition`,
`create_execution`, `retry_failed_condition`, `conduct_conditioned_execution` — are still
pinned with the reasons they fail.
