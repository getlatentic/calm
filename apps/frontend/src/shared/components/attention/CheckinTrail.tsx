import type { SupportKind, ThoughtState } from "@calm/attention";
import { EyeIcon, HandIcon, TimerIcon } from "lucide-react";

import type { CheckinRecord, CheckinStart } from "@/shared/lib/attention/checkinRecords";

const STARTS: Record<CheckinStart, { label: string; icon: typeof EyeIcon }> = {
  gaze: { label: "Gaze check-in", icon: EyeIcon },
  self: { label: "You flagged a drift", icon: HandIcon },
  scheduled: { label: "Thought check", icon: TimerIcon },
};

const THOUGHTS: Record<ThoughtState, string> = {
  task_related: "thinking about the note",
  task_unrelated: "thinking about something else",
  unsure: "not sure what you were thinking",
};

const SUPPORTS: Record<SupportKind, string> = {
  continue: "carried on",
  reread_section: "reread the section",
  worked_example: "chose a worked example",
  practice: "chose a practice question",
  hint: "chose a hint",
  noticing: "chose a noticing exercise",
};

function clock(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function sentence(record: CheckinRecord): string {
  if (record.outcome.kind === "declined") return "You said not now";
  if (record.outcome.kind === "skipped") return "You skipped it";
  const parts = [record.thought ? `You were ${THOUGHTS[record.thought]}` : null, record.noticed === null ? null : record.noticed ? "had already noticed" : "hadn't noticed yet", SUPPORTS[record.outcome.support]];
  return parts.filter(Boolean).join(", ");
}

/** Each finished check-in in a line: what began it, when, what the learner reported and chose. */
export function CheckinTrail({ records }: { records: CheckinRecord[] }) {
  if (records.length === 0) return null;
  return (
    <ol className="grid gap-1.5" aria-label="Check-ins so far" data-testid="checkin-trail">
      {records.map((record) => {
        const { label, icon: Icon } = STARTS[record.start];
        return (
          <li key={record.id} className="flex items-start gap-2 rounded-lg bg-sunken px-3 py-2 text-xs text-ink-2">
            <Icon className="mt-0.5 size-3.5 shrink-0 text-accent-deep" aria-hidden />
            <span>
              <span className="font-medium text-ink">
                {label} · {clock(record.atMs)}
              </span>{" "}
              {sentence(record)}.
            </span>
          </li>
        );
      })}
    </ol>
  );
}
