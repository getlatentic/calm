import { Link } from "@/shared/router";

import { queueItemObjective, queueItemSourceRef } from "../services/auditDisplay";
import { SourceAuditQueueItem } from "../types";

const SCORED_BADGE = {
  scored: { tone: "bg-accent text-primary", label: "Scored" },
  unscored: { tone: "bg-muted text-muted-foreground", label: "Needs score" },
} as const;

function ScoredBadge({ scored }: { scored: boolean }) {
  const badge = SCORED_BADGE[scored ? "scored" : "unscored"];
  return (
    <span className={`shrink-0 rounded-none px-2.5 py-1 text-xs font-semibold ${badge.tone}`}>
      {badge.label}
    </span>
  );
}

function AuditRow({ item }: { item: SourceAuditQueueItem }) {
  return (
    <li>
      <Link
        className="flex items-center justify-between gap-3 py-3 transition hover:text-primary"
        href={`/research/rater/audit/${item.audit_item_id}`}
      >
        <span className="min-w-0 text-sm text-foreground">
          <span className="font-semibold">{queueItemObjective(item)}</span>
          {" · cited "}
          {queueItemSourceRef(item)}
        </span>
        <ScoredBadge scored={item.rated} />
      </Link>
    </li>
  );
}

/** One grouped section of audit items (e.g. "To score" or "Completed"). */
export function AuditQueueGroup({ items, label }: { items: SourceAuditQueueItem[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">
        {label} ({items.length})
      </h3>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <AuditRow key={item.audit_item_id} item={item} />
        ))}
      </ul>
    </section>
  );
}
