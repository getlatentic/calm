"""A rater's work as one queue: their revision-note reviews, learner comparisons and source checks.

Each item is named by its plain-language kind, never a hypothesis or condition, so the queue
does not unblind the study. Items still to rate come first; within that, each lane keeps its
own blinded order, which is why the queue is assembled whole before a page is cut from it.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum

from calm_study.design.enums import Hypothesis

from app.domains.evaluation.application.audit_queries import AuditQueueReader, audit_queue
from app.domains.evaluation.application.packet_ports import PacketQueueDependencies
from app.domains.evaluation.application.packet_queue_query import list_packet_queue


class WorkKind(StrEnum):
    REVISION_NOTE = "revision_note"
    LEARNER_COMPARISON = "learner_comparison"
    SOURCE_CHECK = "source_check"


@dataclass(frozen=True)
class WorkItem:
    kind: WorkKind
    item_id: str
    label: str
    done: bool


async def work_queue(
    packets: PacketQueueDependencies,
    audits: AuditQueueReader,
    *,
    rater_id: str,
    kind: WorkKind | None = None,
) -> list[WorkItem]:
    """The rater's items of ``kind`` (every kind when none), those still to rate first."""
    items: list[WorkItem] = []
    if kind in (None, WorkKind.REVISION_NOTE):
        items += _packet_items(
            await list_packet_queue(packets, hypothesis=Hypothesis.H1, rater_id=rater_id),
            WorkKind.REVISION_NOTE,
        )
    if kind in (None, WorkKind.LEARNER_COMPARISON):
        items += _packet_items(
            await list_packet_queue(packets, hypothesis=Hypothesis.H2, rater_id=rater_id),
            WorkKind.LEARNER_COMPARISON,
        )
    if kind in (None, WorkKind.SOURCE_CHECK):
        items += [_audit_item(item) for item in await audit_queue(audits, rater_id=rater_id)]
    return sorted(items, key=lambda item: item.done)


def _audit_item(item: Mapping[str, object]) -> WorkItem:
    """A source check is labelled by the objective it checks, else its source."""
    label = item.get("objective_text") or item.get("source_ref") or item["audit_item_id"]
    return WorkItem(
        kind=WorkKind.SOURCE_CHECK,
        item_id=str(item["audit_item_id"]),
        label=str(label),
        done=bool(item.get("rated")),
    )


def _packet_items(packets: Sequence[Mapping[str, object]], kind: WorkKind) -> list[WorkItem]:
    """A packet is labelled by its anonymous candidate letter, when it has one, and its code."""
    return [
        WorkItem(
            kind=kind,
            item_id=str(packet["evaluation_packet_id"]),
            label=" · ".join(
                str(part) for part in (packet.get("candidate_label"), packet["packet_code"]) if part
            ),
            done=packet.get("rating") is not None,
        )
        for packet in packets
    ]
