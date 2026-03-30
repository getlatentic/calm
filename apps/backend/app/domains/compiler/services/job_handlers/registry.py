"""Job handler registry for dispatch by job_type."""
from __future__ import annotations

from app.domains.compiler.services.job_handlers.generic_handler import GenericCompileHandler
from app.domains.compiler.services.job_handlers.personalized_handler import (
    PersonalizedCompileHandler,
)

# Registry mapping job_type to handler instance
JOB_HANDLERS = {
    "generic": GenericCompileHandler(),
    "personalized": PersonalizedCompileHandler(),
}


def get_handler(job_type: str):
    """Get the appropriate handler for a job type."""
    handler = JOB_HANDLERS.get(job_type)
    if handler is None:
        # Fallback to generic for unknown types
        handler = JOB_HANDLERS["generic"]
    return handler
