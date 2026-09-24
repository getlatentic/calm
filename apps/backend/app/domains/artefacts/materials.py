"""Every kind of material this instantiation can generate.

A new kind is a specification registered here plus a generator that reads it; nothing that
supplies a request — the plan, the evidence, the learner state — changes to admit it.
"""

from app.domains.artefacts.core.domain.registry import MaterialRegistry
from app.domains.artefacts.types.lesson_note_draft.domain.specification import LESSON_NOTE_DRAFT
from app.domains.artefacts.types.post_class_review_pack.domain.specification import REVISION_PACK
from app.domains.assessments.domain.specification import CLASS_TEST

MATERIALS = MaterialRegistry([REVISION_PACK, CLASS_TEST, LESSON_NOTE_DRAFT])
