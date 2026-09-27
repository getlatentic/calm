import { RevisionSummary } from "@/shared/components/renderer/RevisionSummary";

import { RevisionTurn } from "../api/revisionChat";

/** Renders the revision conversation: each teacher instruction + what changed. */
export function RevisionTurnList({ turns }: { turns: RevisionTurn[] }) {
  if (turns.length === 0) {
    return (
      <p className="text-xs italic text-(--faint)">
        No revisions yet — this is the original generated plan.
      </p>
    );
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
      {turns.map((turn) => (
        <div key={turn.revision_turn_id} className="space-y-1">
          <div className="rounded-lg bg-accent-soft/40 p-2 text-sm">
            <p className="text-(--ink)">{turn.instruction}</p>
            {turn.highlight?.selected_text ? (
              <p className="mt-1 line-clamp-1 text-[11px] text-(--ink-2)">
                on: “{turn.highlight.selected_text}”
              </p>
            ) : null}
          </div>
          <div className="rounded-lg border border-(--line) p-2 text-xs text-(--ink-2)">
            <span className="font-semibold text-(--ink-2)">Revised:</span>{" "}
            <RevisionSummary text={turn.summary || "Updated the plan."} className="inline" />
            {!turn.validation_passed ? (
              <span className="ml-2 text-(--warning-ink)">(needs review)</span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
