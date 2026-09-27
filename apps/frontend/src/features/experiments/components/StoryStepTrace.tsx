import { useState } from "react";

import { GenerationTracePlayer } from "@/shared/components/generation-trace/GenerationTracePlayer";

type StoryStepTraceProps = {
  correlationId: string | null;
  runCount: number;
};

/**
 * Per-step "How this was generated" drill-down for the Experiment Story: reveals the raw LLM
 * trace (the generation-log player) behind this step. A step with no recorded trace shows
 * nothing; the rendered artefact is the story and the trace only its evidence.
 */
export function StoryStepTrace({ correlationId, runCount }: StoryStepTraceProps) {
  const [open, setOpen] = useState(false);
  if (!correlationId) return null;

  return (
    <div className="border-t border-(--line) pt-3 text-sm">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="text-(--muted) hover:text-(--ink)"
      >
        {open ? "Hide how this was generated" : "How this was generated"}
      </button>
      {open ? (
        <div className="mt-3 space-y-2">
          {runCount > 1 ? (
            <p className="text-xs text-(--muted)">{runCount} runs recorded; the latest is shown.</p>
          ) : null}
          <GenerationTracePlayer correlationId={correlationId} />
        </div>
      ) : null}
    </div>
  );
}
