"""Replayable production log (owner mandate: deterministic re-derivation / audit).

Every artefact generation — lesson plan, base pack, personalised pack — must emit
a provenance record sufficient to deterministically re-derive or audit it: the
inputs, the condition profile (when run under an experiment), the model / prompt /
corpus versions, and a stable hash of the inputs. This module assembles that
record as a plain serialisable dict so it can live in ArtefactBuildJob.run_metadata
on the normal build path and alongside ExperimentConditionRun in the experiment.

It is intentionally a pure builder (no I/O): callers persist the returned dict.
"""

from __future__ import annotations

import json
from hashlib import sha256

from app.shared.json_types import JsonObject

# Bump when the generation pipeline changes in a way that affects output, so a
# replay can detect that it would not reproduce a historical artefact byte-for-byte.
REPLAY_LOG_VERSION = "1"


def stable_hash(value: object) -> str:
    """Order-independent SHA-256 of a JSON-serialisable value (for input identity)."""
    payload = json.dumps(value, sort_keys=True, ensure_ascii=True, default=str)
    return sha256(payload.encode("utf-8")).hexdigest()


def build_replay_log(
    *,
    artefact_type: str,
    scope: str,
    plan_version_id: str,
    model_name: str,
    prompt_version: str,
    corpus_version: str,
    generated_at: str,
    inputs: JsonObject,
    condition_profile: JsonObject | None = None,
    learner_state: JsonObject | None = None,
    outputs: JsonObject | None = None,
    llm_calls: list[JsonObject] | None = None,
) -> JsonObject:
    """Assemble a replayable provenance record for one artefact generation.

    Args:
        inputs: the resolved generation inputs (session/curriculum/evidence) — the
            thing that, with the versions below, determines the output.
        condition_profile: the executable ConditionProfile JSON when run under an
            experiment (C0-C3 / P0-P1); None on the normal production path.
        learner_state: objective-indexed learner-state snapshot for personalised packs.
        outputs: a reference to the produced artefact (id + summary), not the full body.
        llm_calls: optional per-call trace (signature, prompt/response refs, tokens).

    Returns a plain dict; the caller persists it (run_metadata / condition run).
    """
    record: JsonObject = {
        "replay_log_version": REPLAY_LOG_VERSION,
        "artefact_type": artefact_type,
        "scope": scope,
        "plan_version_id": plan_version_id,
        "generated_at": generated_at,
        "versions": {
            "model_name": model_name,
            "prompt_version": prompt_version,
            "corpus_version": corpus_version,
        },
        "inputs": inputs,
        "inputs_hash": stable_hash(inputs),
        "condition_profile": condition_profile,
        "learner_state": learner_state,
        "outputs": outputs or {},
        "llm_calls": llm_calls or [],
    }
    # A single fingerprint over (inputs + versions + condition) — two runs with the
    # same replay_key are expected to produce equivalent artefacts.
    record["replay_key"] = stable_hash(
        {
            "inputs_hash": record["inputs_hash"],
            "versions": record["versions"],
            "condition_profile": condition_profile,
            "learner_state_hash": stable_hash(learner_state) if learner_state else None,
            "replay_log_version": REPLAY_LOG_VERSION,
        }
    )
    return record
