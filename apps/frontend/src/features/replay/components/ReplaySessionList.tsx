"use client";

import { Badge } from "@/shared/components/ui/Badge";

import { sessionLabel } from "../lib/replayPresentation";
import { ReplaySession } from "../types";

type ReplaySessionListProps = {
  sessions: ReplaySession[];
  isLoading: boolean;
  selectedId: string | null;
  onSelect: (correlationId: string) => void;
};

/** Sidebar list of replayable generation sessions; click one to load the player. */
export function ReplaySessionList({
  sessions,
  isLoading,
  selectedId,
  onSelect,
}: ReplaySessionListProps) {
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
    <ul className="space-y-2">
      {sessions.map((session) => {
        const id = session.correlation_id ?? "";
        const active = id === selectedId;
        return (
          <li key={id || "untagged"}>
            <button
              type="button"
              disabled={!id}
              onClick={() => onSelect(id)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                active
                  ? "border-(--accent) bg-accent-soft/40"
                  : "border-(--line) bg-white hover:border-(--accent-soft)"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-(--ink)">
                  {sessionLabel(session)}
                </span>
                <Badge variant="outline">{session.event_count} calls</Badge>
              </div>
              <p className="mt-1 truncate text-xs text-(--muted)" title={id}>
                {id || "(untagged)"}
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
