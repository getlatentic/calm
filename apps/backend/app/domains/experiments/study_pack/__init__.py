"""Spec-faithful conditioned study-pack generation pipeline (eval-plan §8-23).

The H1/H2 experiment ablation needs C0-C3 (and P0/P1) to be *real executable
differences*, not labels. This subpackage encodes that as a clean pipeline:

    ConditionProfile  (source of truth — what context/evidence/validation is allowed)
        -> StudyPackConditionRequestBuilder  (constructs only the allowed context)
        -> StudyPackSectionGenerator / Personaliser  (DSPy generates from the request)
        -> StudyPackValidator  (enforces C3/P1 checks, with retry/repair)
        -> evaluation packet

The DSPy layer never decides what a condition means — the profile does.
"""
