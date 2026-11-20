"""A rater's work queue over HTTP, a page at a time."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.domains.evaluation.api.deps import audit_queue_reader, packet_queue_dependencies
from app.domains.evaluation.application.audit_queries import AuditQueueReader
from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.packet_ports import PacketQueueDependencies
from app.domains.evaluation.application.work_queue import WorkItem, WorkKind, work_queue
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.paging import Page, PageRequest, page_request

router = APIRouter(prefix="/evaluation", tags=["evaluation"])


class WorkItemResponse(BaseModel):
    kind: WorkKind
    item_id: str
    label: str
    done: bool

    @classmethod
    def of(cls, item: WorkItem) -> WorkItemResponse:
        return cls(kind=item.kind, item_id=item.item_id, label=item.label, done=item.done)


class WorkQueuePage(Page[WorkItemResponse]):
    """One page of the queue, how many items are still to rate, and the next one to open."""

    to_rate: int
    next_item: WorkItemResponse | None


@router.get("/work-queue", response_model=WorkQueuePage)
async def rater_work_queue(
    rater_id: str,
    kind: WorkKind | None = None,
    request: PageRequest = Depends(page_request),
    packets: PacketQueueDependencies = Depends(packet_queue_dependencies),
    audits: AuditQueueReader = Depends(audit_queue_reader),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> WorkQueuePage:
    """The rater's items, still to rate first, a page at a time; ``kind`` keeps one kind."""
    try:
        items = await work_queue(packets, audits, rater_id=rater_id, kind=kind)
    except EvaluationApplicationError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error
    to_rate = [item for item in items if not item.done]
    page = items[request.offset : request.offset + request.page_size]
    return WorkQueuePage(
        items=[WorkItemResponse.of(item) for item in page],
        total=len(items),
        page=request.page,
        page_size=request.page_size,
        to_rate=len(to_rate),
        next_item=WorkItemResponse.of(to_rate[0]) if to_rate else None,
    )
