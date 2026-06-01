"use client";

import { RevisionTurn } from "../api/revisionChat";

/** Renders the revision conversation: each teacher instruction + what changed. */
export function RevisionTurnList({ turns }: { turns: RevisionTurn[] }) {
  if (turns.length === 0) {
    return (
      <p className="text-xs italic text-gray-400">
        No revisions yet — this is the original generated plan.
      </p>
    );
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
      {turns.map((turn) => (
        <div key={turn.revision_turn_id} className="space-y-1">
          <div className="rounded-lg bg-accent-soft/40 p-2 text-sm">
            <p className="text-gray-800">{turn.instruction}</p>
            {turn.highlight?.selected_text ? (
              <p className="mt-1 line-clamp-1 text-[11px] text-gray-500">
                on: “{turn.highlight.selected_text}”
              </p>
            ) : null}
          </div>
          <div className="rounded-lg border border-(--line) p-2 text-xs text-gray-600">
            <span className="font-semibold text-gray-700">Revised:</span>{" "}
            {turn.summary || "Updated the plan."}
            {!turn.validation_passed ? (
              <span className="ml-2 text-amber-600">(needs review)</span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
