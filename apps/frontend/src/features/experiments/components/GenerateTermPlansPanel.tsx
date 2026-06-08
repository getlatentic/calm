"use client";

import { Button } from "@/shared/components/ui/Button";

import { useGenerateTermPlans } from "../hooks/useGenerateTermPlans";

/**
 * Research-testing control: generate (and approve) a lesson plan for every lesson in this
 * investigation's workspace that has no approved plan yet — seeding a whole term's corpus
 * in one go (approval also creates each exit-ticket diagnostic). Long-running; streams
 * progress live over a WebSocket.
 */
export function GenerateTermPlansPanel({
  workspaceId,
  investigationId,
}: {
  workspaceId: string;
  investigationId?: string;
}) {
  const { event, generate } = useGenerateTermPlans(workspaceId, investigationId);

  const total = event?.total ?? 0;
  const done = event?.done ?? 0;
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : event?.type === "done" ? 100 : 0;
  const isError = event?.type === "error";

  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--panel)/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-(--ink)">Generate the term&apos;s lesson plans</h2>
          <p className="text-[11px] text-(--muted)">
            Research testing — generates + approves a plan for every lesson in this workspace&apos;s
            full term scheme of work that has none yet (not just the lessons in scope above;
            approval also creates each exit ticket). A long background job that occupies the
            generation worker until it finishes — other generations queue behind it.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => generate.mutate(true)}
          isLoading={generate.isPending}
        >
          Generate all missing plans
        </Button>
      </div>

      {event ? (
        <div className="space-y-1 rounded-xl border border-(--line) bg-(--surface) px-3 py-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-(--muted)">
            <span>Lesson plans</span>
            <span>{total > 0 ? `${done}/${total}` : event.type === "done" ? "done" : "running…"}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-none bg-(--line)">
            <div
              className={`h-full rounded-none transition-all ${
                isError ? "bg-(--danger-tint)0" : event.type === "done" ? "bg-(--success-tint)0" : "bg-(--accent)"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {event.message ? (
            <p className={`text-[11px] ${isError ? "text-(--danger)" : "text-(--muted)"}`}>{event.message}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
