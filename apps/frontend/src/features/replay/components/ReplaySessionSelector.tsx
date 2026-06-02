"use client";

import { Badge } from "@/shared/components/ui/Badge";

import { sessionLabel } from "@/shared/components/generation-trace/replayPresentation";
import { ReplaySession } from "@/shared/components/generation-trace/types";

type ReplaySessionSelectorProps = {
  sessions: ReplaySession[];
  isLoading: boolean;
  selectedId: string | null;
  onSelect: (correlationId: string) => void;
};

/**
 * A compact, horizontally scrollable strip of recorded sessions. The session is
 * chosen once, so it sits above the player rather than taking a whole column —
 * keeping the focus (and the screen space) on the call timeline below.
 */
export function ReplaySessionSelector({
  sessions,
  isLoading,
  selectedId,
  onSelect,
}: ReplaySessionSelectorProps) {
  if (isLoading) {
    return <p className="text-sm text-(--muted)">Loading sessions…</p>;
  }
  if (sessions.length === 0) {
    return (
      <p className="text-sm text-(--muted)">
        No recorded generations yet. Generate a lesson plan, diagnostic, or pack to populate the
        replay log.
      </p>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {sessions.map((session) => {
        const id = session.correlation_id ?? "";
        const active = id === selectedId;
        return (
          <button
            key={id || "untagged"}
            type="button"
            disabled={!id}
            onClick={() => onSelect(id)}
            title={id || "(untagged)"}
            className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 transition ${
              active
                ? "border-(--accent) bg-accent-soft/40"
                : "border-(--line) bg-white hover:border-(--accent-soft)"
            } ${id ? "" : "opacity-40"}`}
          >
            <span className="text-sm font-medium text-(--ink)">{sessionLabel(session)}</span>
            <Badge variant="outline">{session.event_count}</Badge>
          </button>
        );
      })}
    </div>
  );
}
