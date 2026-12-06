# Pipeline versions

A pipeline version is the code path that generates a revision pack. It fixes three things:

- the composer's tool descriptions
- the critic's instructions
- the repair step's output schema

Each version takes its name from the date of its code. The pack spec is data in
`content_specifications`, and every version injects the same stored spec.

| Version | Status | Study material it generated |
| --- | --- | --- |
| `2026-08-25` | Frozen | Part 1 (C0–C3), and Part 2's P0 (Part 1's C3 draw 1) |
| `2026-09-02` | Frozen, current | Part 2's P1 |

- A request with no version gets `CURRENT_PIPELINE`, which is `2026-09-02`.
- A named version never changes. New generation code gets a new version with a new date.
- A pack records its version in `artefact_refs["pipeline"]`. `pipeline_that_wrote()` reads it back.
- The content route takes the version in the `pipeline` field of `GenerateContentRequest`.

## Where the versions differ

The versions differ only in prompt text:

| Prompt part | `2026-09-02` adds | Code |
| --- | --- | --- |
| Composer tools | "Text is markdown … and never HTML" | `packages/calm-core/src/calm/revision_note/tools/section_draft.py` (`composition_tools`) |
| Repair block schema | The same markdown sentence | `packages/calm-dspy/src/calm_dspy/revision_note/contracts/repair_section.py`, `packages/calm-core/src/calm/revision_note/contracts/evaluated_revision.py` |
| Critic instructions | Acceptance of a "fig-NN" figure citation | `packages/calm-dspy/src/calm_dspy/revision_note/contracts/critique_sections.py` |

## How the tests hold each version

Each frozen version must send, byte for byte, the prompts recorded from the code that generated
its material. The records are in `tests/snapshots/prompts/evaluated/`.
`tests/test_review_pack_pipelines.py` checks them.

| Version | Recorded at | Checked |
| --- | --- | --- |
| `2026-08-25` | `5b43e968`, which recorded Part 1's run `c0c3-prism-objective` | The composer's first turn for C0–C3. The C3 critic and repair calls. Every prompt input the run fingerprinted, except `arm.sampling` (decoding settings). |
| `2026-09-02` | `a3d6bb58`, which recorded Part 2's run `h2-deepseek-clean` | P1's personalisation call. The critic and repair calls of its validation. |

- Part 2's run wrote no fingerprint. Its record depends on the commit and the time of the run.
- Identical prompts do not give identical material. The decoding settings changed after the study, and the model is not deterministic.

## Running a version

The study harnesses take the version as `--pipeline`. `calm study reproduce` reruns a
hypothesis's reported run on the version that generated it, with the run's own recorded
settings:

```bash
uv run calm study reproduce h1    # c0c3-prism-objective, pipeline 2026-08-25
uv run calm study reproduce h2    # h2-deepseek-clean, pipeline 2026-09-02
```

`calm study run` runs today's code with the runner's own defaults and options instead.

For H1 it first recomputes every input digest the run fingerprinted and refuses to start if
any differs. On 2026-12-06, all 68 distinct first-turn requests of the 24 H1 cells and the
P1 requests of all 26 H2 learners matched, byte for byte, what the study's own commits send.
Each request was refused before it reached the provider.

`packages/calm-core/src/calm/revision_note/domain/pipeline.py` defines the versions.
