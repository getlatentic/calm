import { Link } from "@/shared/router";

import { Card, CardContent } from "@/shared/components/ui/card";

import { SourceAuditQueueItem } from "../types";
import { useAuditQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/** One grouped section of audit items (e.g. "To score" or "Completed"). */
function AuditItemGroup({ items, label }: { items: SourceAuditQueueItem[]; label: string }) {
  if (items.length === 0) {
    return null;
  }
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">
        {label} ({items.length})
      </h3>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.audit_item_id}>
            <Link
              className="flex items-center justify-between gap-3 py-3 transition hover:text-primary"
              href={`/research/rater/audit/${item.audit_item_id}`}
            >
              <span className="min-w-0 text-sm text-foreground">
                <span className="font-semibold">{item.objective_text ?? "Objective —"}</span>
                {" · cited "}
                {item.source_ref ?? "—"}
              </span>
              <span
                className={`shrink-0 rounded-none px-2.5 py-1 text-xs font-semibold ${
                  item.rated
                    ? "bg-accent text-primary"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {item.rated ? "Scored" : "Needs score"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Source-grounding audit queue: items to score, split from already-scored ones. */
export function AuditQueuePage() {
  const { session, isHydrated } = useRaterSession();
  const queueQuery = useAuditQueue(session?.rater_id);
  const items = queueQuery.data ?? [];
  const toScore = items.filter((item) => !item.rated);
  const completed = items.filter((item) => item.rated);
  const pending = toScore.length;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="max-w-3xl space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Source-grounding audit
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground">
          Source-grounding audit queue
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Check whether each cited textbook source actually supports the generated excerpt. This is
          a separate evidence layer from the revision-note quality ratings.
        </p>
      </header>

      {!isHydrated ? (
        <ContentSkeleton label="Loading your queue" />
      ) : !session ? (
        <p className="text-sm text-muted-foreground">
          Sign in with your rater account to view this queue.
        </p>
      ) : (
        <Card><CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {pending} of {items.length} audit items still need a score.
          </p>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No audit items yet. They appear once an experiment has been run and the audit pack
              has been built.
            </p>
          ) : (
            <div className="space-y-6">
              <AuditItemGroup items={toScore} label="To score" />
              <AuditItemGroup items={completed} label="Completed" />
            </div>
          )}
        </CardContent></Card>
      )}
    </main>
  );
}
