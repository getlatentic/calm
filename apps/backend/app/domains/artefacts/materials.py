"""Every kind of material this instantiation can generate.

A new kind is a specification registered here plus a generator bound to it; nothing that
supplies a request — the plan, the evidence, the learner state — changes to admit it.
"""

from app.domains.artefacts.core.domain.registry import MaterialRegistry
from app.domains.artefacts.types.post_class_review_pack.domain.specification import REVISION_PACK

MATERIALS = MaterialRegistry([REVISION_PACK])
