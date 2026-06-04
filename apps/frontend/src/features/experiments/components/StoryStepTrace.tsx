"use client";

import { useState } from "react";

import { GenerationTracePlayer } from "@/shared/components/generation-trace/GenerationTracePlayer";

type StoryStepTraceProps = {
  correlationId: string | null;
  runCount: number;
  note: string | null;
};

/**
 * Per-step "Show how this was generated" drill-down for the Experiment Story:
 * progressively reveals the raw LLM trace (the generation-log player) that produced
 * this step, or explains why no trace is available. Collapsed by default — the
 * rendered artefact is the story; the trace is the evidence behind it.
 */
export function StoryStepTrace({ correlationId, runCount, note }: StoryStepTraceProps) {
  const [open, setOpen] = useState(false);

  if (!correlationId) {
    return note ? (
      <p className="rounded-xl border border-dashed border-(--line) bg-(--panel)/40 px-3 py-2 text-xs italic text-(--muted)">
        {note}
      </p>
    ) : null;
  }

  return (
    <div className="rounded-xl border border-(--line) bg-(--surface) p-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="text-xs font-semibold text-(--accent-deep) hover:underline"
      >
        {open ? "Hide generation trace" : "Show how this was generated"}
      </button>
      {open ? (
        <div className="mt-3 space-y-2">
          {runCount > 1 ? (
            <p className="text-[11px] text-(--muted)">
              {runCount} runs recorded — showing the most recent.
            </p>
          ) : null}
          <GenerationTracePlayer correlationId={correlationId} />
        </div>
      ) : null}
    </div>
  );
}
