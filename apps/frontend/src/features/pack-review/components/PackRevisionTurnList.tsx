import { RevisionSummary } from "@/shared/components/renderer/RevisionSummary";

import { PackRevisionTurn } from "../types";

/** Renders the revision conversation: each teacher instruction + what changed. */
export function PackRevisionTurnList({ turns }: { turns: PackRevisionTurn[] }) {
  if (turns.length === 0) {
    return (
      <p className="text-xs italic text-(--faint)">
        No revisions yet — this is the auto-generated pack.
      </p>
    );
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
      {turns.map((turn) => (
        <div key={turn.revision_turn_id} className="space-y-1">
          <div className="rounded-lg bg-accent-soft/40 p-2 text-sm">
            <p className="text-(--ink)">{turn.instruction}</p>
          </div>
          <div className="rounded-lg border border-(--line) p-2 text-xs text-(--ink-2)">
            <span className="font-semibold text-(--ink-2)">Revised:</span>{" "}
            <RevisionSummary
              text={turn.summary || "Updated the pack."}
              className="inline"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
