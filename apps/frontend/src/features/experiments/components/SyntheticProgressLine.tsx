"use client";

import { SyntheticProgressEvent } from "../lib/experiments";

/** A live progress bar + message for one synthetic flow, driven by WS events. */
export function SyntheticProgressLine({
  label,
  event,
}: {
  label: string;
  event: SyntheticProgressEvent | null;
}) {
  if (!event) return null;

  const total = event.total ?? 0;
  const done = event.done ?? 0;
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : event.type === "done" ? 100 : 8;
  const isError = event.type === "error";
  const isDone = event.type === "done";

  return (
    <div className="space-y-1 rounded-xl border border-(--line) bg-(--panel)/50 px-3 py-2">
      <div className="flex items-center justify-between text-[11px] font-medium text-(--muted)">
        <span>{label}</span>
        <span>{total > 0 ? `${done}/${total}` : isDone ? "done" : "running…"}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-(--line)">
        <div
          className={`h-full rounded-full transition-all ${
            isError ? "bg-rose-500" : isDone ? "bg-emerald-500" : "bg-(--accent)"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {event.message ? (
        <p className={`text-[11px] ${isError ? "text-rose-600" : "text-(--muted)"}`}>{event.message}</p>
      ) : null}
    </div>
  );
}
