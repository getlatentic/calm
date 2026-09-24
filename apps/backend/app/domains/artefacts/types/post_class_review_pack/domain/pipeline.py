"""Versions of the revision pack's generation code path.

A version is code: which tool descriptions the composer reads and which instructions the
critic follows. The pack's specification — its brief — is data, and every version injects
the same stored specification.
"""

from enum import Enum


class ReviewPackPipeline(str, Enum):
    #: The path the study evaluated (code at 5b43e968).
    V1 = "v1"
    #: The current path: the composer's tools state that text is markdown, never HTML, and
    #: the critic accepts a "fig-NN" citation.
    V2 = "v2"


CURRENT_PIPELINE = ReviewPackPipeline.V2
