# Pipeline versions

A pipeline version is the code path that generates a revision pack: which tool descriptions
the composer reads, which instructions the critic follows, which schema the repair step
returns. It is named for the day that code was fixed. The pack's spec — its brief — is not
part of a version: it is stored data (`material_specifications`), and every version injects
the same stored spec.

| Version | Status | What it generated in the study |
| --- | --- | --- |
| `2026-08-25` | Frozen | Part 1 (C0–C3), and Part 2's P0, which is Part 1's C3 draw 1 |
| `2026-09-02` | Frozen; the latest | Part 2's P1 |

- A request that names no version gets the latest.
- A named version never changes. New generation code is a new version with a new date.
- Study parts and pipeline versions are different things: Part 2 used both versions.

## How each is held to what it generated

Each frozen version must send, byte for byte, the prompts recorded from the code that
generated its material. The records and their provenance are in
`tests/snapshots/prompts/evaluated/`; `tests/test_review_pack_pipelines.py` checks them.

| Version | Recorded at | Checked |
| --- | --- | --- |
| `2026-08-25` | `5b43e968`, which recorded Part 1's run `c0c3-prism-objective` | The composer's first turn for C0–C3; the C3 critic and repair calls; every prompt input the run fingerprinted (all but `arm.sampling`, the decoding settings) |
| `2026-09-02` | `a3d6bb58`, which recorded Part 2's run `h2-deepseek-clean` | P1's personalisation call; the critic and repair calls its validation runs |

Part 2's run wrote no fingerprint, so its record rests on the commit and timing of the run.
The versions differ only in prompt text:

- the composer's tools, in `2026-09-02`, state that text is markdown and never HTML;
- the repair step's block schema, in `2026-09-02`, says the same;
- the critic, in `2026-09-02`, accepts a "fig-NN" figure citation.

Identical prompts do not reproduce identical material: decoding settings have changed since
the study, and the model is not deterministic.

The code is `app/domains/artefacts/types/post_class_review_pack/domain/pipeline.py`.
