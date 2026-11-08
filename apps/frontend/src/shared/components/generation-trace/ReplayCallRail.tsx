import { Badge } from "@/shared/components/ui/Badge";

import { durationLabel, eventHadError, kindLabel } from "./replayPresentation";
import { engineStep, stepFailed, stepLabel } from "./engineSteps";
import { ReplayEvent } from "./types";

type ReplayCallRailProps = {
  events: ReplayEvent[];
  revealed: number;
  onJump: (index: number) => void;
};

/**
 * The timeline rail: every recorded call in the session as one scannable row
 * (number · kind · duration). The current call is highlighted, calls not yet
 * reached are dimmed, and clicking a row jumps the focus straight to it.
 */
export function ReplayCallRail({ events, revealed, onJump }: ReplayCallRailProps) {
  const currentIndex = revealed - 1;
  return (
    <ol className="space-y-1.5">
      {events.map((event, index) => {
        const isCurrent = index === currentIndex;
        const reached = index < revealed;
        const step = engineStep(event);
        const errored = step ? stepFailed(step) : eventHadError(event);
        return (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => onJump(index)}
              className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                isCurrent
                  ? "border-(--accent) bg-accent-soft/40"
                  : "border-(--line) bg-white hover:border-(--accent-soft)"
              } ${reached ? "opacity-100" : "opacity-50"}`}
            >
              <span className="w-5 shrink-0 text-xs font-semibold text-(--muted)">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-(--ink)">
                {step ? stepLabel(step) : kindLabel(event.kind)}
              </span>
              {errored ? (
                <Badge variant="error">!</Badge>
              ) : (
                <span className="shrink-0 text-xs text-(--muted)">{durationLabel(event) ?? ""}</span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
