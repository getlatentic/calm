"""Versions of the revision pack's generation code path.

A version is code: which tool descriptions the composer reads and which instructions the
critic follows. The pack's specification — its brief — is data, and every version injects
the same stored specification.
"""

from enum import Enum


class ReviewPackPipeline(str, Enum):
    #: Part 1 as generated: the code at 5b43e968 that produced the rated C0-C3 packs (and so
    #: Part 2's P0). No markdown note on the composer's tools or in the repair schema, and the
    #: critic without its "fig-NN" sentence.
    V1 = "v1"
    #: The current path, and the one Part 2's P1 packs were made with: its personalisation,
    #: critic and repair calls and its tool descriptions match the code that recorded that run.
    V2 = "v2"


CURRENT_PIPELINE = ReviewPackPipeline.V2
