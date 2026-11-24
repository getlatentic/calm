import type { SessionState } from "@calm/attention";

/** The latest gaze window as the agent sees it, in words a learner can check against what they did. */
function describe(gaze: NonNullable<SessionState["gaze"]>): string {
  if (gaze.quality !== "valid") return "Tracking is unsure right now";
  const onNote = Math.round((1 - gaze.outsideProportion) * 100);
  return onNote >= 50 ? `Looking at the note · ${onNote}% of the last few seconds` : `Looking away · ${100 - onNote}% of the last few seconds`;
}

/**
 * What gaze tracking currently reports, shown while it runs so the learner sees the evidence the
 * helper acts on. It is an estimate of where the eyes point, never a judgement of attention.
 */
export function GazeReadout({ gaze }: { gaze: SessionState["gaze"] }) {
  if (gaze === null) return null;
  const onNote = gaze.quality === "valid" ? 1 - gaze.outsideProportion : 0;
  return (
    <div className="grid gap-1 px-1" data-testid="gaze-readout">
      <div className="h-1 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.round(onNote * 100)}%` }} />
      </div>
      <p className="text-xs text-ink-2" role="status">
        {describe(gaze)}
      </p>
    </div>
  );
}
