import type { SessionState } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";

interface Props {
  state: SessionState;
  onSetup: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onReview: () => void;
}

const SENSOR_COPY = { camera: "Camera on", replay: "Replay", none: "Camera off" } as const;

/**
 * Where the learner starts, pauses and ends learning support. Support is off until they set it up,
 * and what it is doing is always in view: whether the camera is on, and whether it is paused.
 */
export function AttentionPanel({ state, onSetup, onPause, onResume, onFinish, onReview }: Props) {
  const paused = state.sensor.consent === "paused";
  const usingCamera = state.sensor.kind === "camera";
  return (
    <section aria-label="Learning support" data-testid="attention-panel" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      <div className="min-w-0 text-sm">
        <p className="font-medium text-ink">Learning support</p>
        <p className="text-ink-2" role="status">
          {state.phase === "idle" || state.phase === "setup" ? "Optional. Off until you turn it on." : null}
          {state.phase === "active" ? `On · ${SENSOR_COPY[state.sensor.kind]}${paused ? " · paused" : ""}` : null}
          {state.phase === "review" ? "This session has ended." : null}
        </p>
      </div>
      <div className="flex gap-2">
        {state.phase === "idle" || state.phase === "setup" ? <Button onClick={onSetup}>Set up</Button> : null}
        {state.phase === "active" && usingCamera ? (
          <Button variant="outline" size="sm" onClick={paused ? onResume : onPause}>
            {paused ? "Resume" : "Pause"}
          </Button>
        ) : null}
        {state.phase === "active" ? (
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
