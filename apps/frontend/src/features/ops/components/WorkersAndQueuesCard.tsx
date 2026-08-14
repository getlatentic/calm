import { Card } from "@/shared/components/ui/Card";

import type { OpsHealth } from "../api";

/** Worker liveness and queue depth, the two signals the Celery inspect pass returns. */
export function WorkersAndQueuesCard({
  health,
  isLoading,
  isError,
}: {
  health: OpsHealth | undefined;
  isLoading: boolean;
  isError: boolean;
}) {
  return (
    <Card padding="md" className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">
        Workers &amp; queues
      </h2>
      {isLoading && <p className="text-sm text-(--muted)">Loading…</p>}
      {isError && <p className="text-sm text-(--danger-ink)">Failed to reach the ops API.</p>}
      {health && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-8">
          <div className="space-y-2">
            <p className="text-xs font-medium text-(--muted)">Workers</p>
            {health.workers.length === 0 ? (
              <p className="text-sm text-(--danger-ink)">No workers online.</p>
            ) : (
              health.workers.map((w) => (
                <div key={w.name} className="flex items-center gap-2 text-sm">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${w.online ? "bg-(--success-ink)" : "bg-(--danger-ink)"}`}
                  />
                  <span className="font-medium text-(--ink)">{w.name}</span>
                  <span className="text-(--muted)">
                    [{w.queues.join(", ") || "no queues"}] · {w.active} active / {w.reserved}{" "}
                    reserved
                  </span>
                </div>
              ))
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-(--muted)">Queue depth</p>
            {health.queues.map((q) => {
              const orphaned = q.queue === "celery" && q.depth > 0;
              return (
                <div key={q.queue} className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-(--ink)">{q.queue}</span>
                  <span
                    className={orphaned ? "font-semibold text-(--danger-ink)" : "text-(--muted)"}
                  >
                    {q.depth}
                    {orphaned ? " ⚠ unconsumed" : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
