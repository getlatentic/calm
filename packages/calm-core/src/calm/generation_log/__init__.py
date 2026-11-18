"""The record of every model call the framework makes, and where each record goes.

``log_context`` tags the calls made inside a block; ``GenerationLogRecorder`` captures each
DSPy call; ``GenerationLog`` counts its tokens and hands it to a sink. The core ships a
JSON-lines sink; an app passes its own.
"""

from calm.generation_log.context import current_tags, log_context
from calm.generation_log.log import Generation, GenerationLog, GenerationSink, JsonLinesSink
from calm.generation_log.recorder import GenerationLogRecorder
from calm.generation_log.spend import Spend, billed, metered

__all__ = [
    "Generation",
    "GenerationLog",
    "GenerationLogRecorder",
    "GenerationSink",
    "JsonLinesSink",
    "Spend",
    "billed",
    "current_tags",
    "log_context",
    "metered",
]
