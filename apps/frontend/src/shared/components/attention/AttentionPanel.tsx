import type { SessionState } from "@calm/attention";
import { CameraIcon, PauseIcon, PlayIcon, SproutIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

interface Props {
  state: SessionState;
  onSetup: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onReview: () => void;
}

function statusOf(state: SessionState): string {
  if (state.phase === "active") {
    const paused = state.sensor.consent === "paused";
    if (state.sensor.kind === "replay") return "On · Recorded gaze, not your camera";
    const camera = state.sensor.kind === "camera" ? (paused ? "Camera paused" : "Camera on") : "No camera";
    return `On · ${camera}`;
  }
  return state.phase === "review" ? "This session has ended." : "Optional. Helps you notice when your attention drifts.";
}

/**
 * Where the learner starts, pauses and ends learning support. Support is off until they set it up,
 * and what it is doing is always in view: whether it is on, and whether the camera is running.
 */
export function AttentionPanel({ state, onSetup, onPause, onResume, onFinish, onReview }: Props) {
  const active = state.phase === "active";
  const paused = state.sensor.consent === "paused";
  return (
    <section aria-label="Learning support" data-testid="attention-panel" className="flex items-center justify-between gap-3 rounded-xl bg-sunken px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", active ? "bg-success-tint text-success-ink" : "bg-accent-soft text-accent-deep")} aria-hidden>
          {active && state.sensor.kind === "camera" && !paused ? <CameraIcon className="size-4" /> : <SproutIcon className="size-4" />}
        </span>
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-medium text-ink">Learning support</p>
          <p className="truncate text-xs text-ink-2" role="status">
            {statusOf(state)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-1.5">
        {state.phase === "idle" || state.phase === "setup" ? (
          <Button size="sm" onClick={onSetup}>
            Set up
          </Button>
        ) : null}
        {active && state.sensor.kind === "camera" ? (
          <Button variant="ghost" size="sm" onClick={paused ? onResume : onPause}>
            {paused ? <PlayIcon /> : <PauseIcon />}
            {paused ? "Resume" : "Pause"}
          </Button>
        ) : null}
        {active ? (
          <Button variant="outline" size="sm" onClick={onFinish}>
            End session
          </Button>
        ) : null}
        {state.phase === "review" ? (
          <Button variant="outline" size="sm" onClick={onReview}>
            See summary
          </Button>
        ) : null}
      </div>
    </section>
  );
}
