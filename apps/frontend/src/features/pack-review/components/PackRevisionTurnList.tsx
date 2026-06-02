"use client";

import { PackRevisionTurn } from "../types";

/** Renders the revision conversation: each teacher instruction + what changed. */
export function PackRevisionTurnList({ turns }: { turns: PackRevisionTurn[] }) {
  if (turns.length === 0) {
    return (
      <p className="text-xs italic text-gray-400">
        No revisions yet — this is the auto-generated pack.
      </p>
    );
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
      {turns.map((turn) => (
        <div key={turn.revision_turn_id} className="space-y-1">
          <div className="rounded-lg bg-accent-soft/40 p-2 text-sm">
            <p className="text-gray-800">{turn.instruction}</p>
          </div>
          <div className="rounded-lg border border-(--line) p-2 text-xs text-gray-600">
            <span className="font-semibold text-gray-700">Revised:</span>{" "}
            {turn.summary || "Updated the pack."}
          </div>
        </div>
      ))}
    </div>
  );
}
