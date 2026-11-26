import { TRAIL_SPAN_MS, type GazeSlot, type SessionState } from "@calm/attention";
import { PauseIcon, PlayIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

interface Props {
  state: SessionState;
  /** How long gaze must be mostly away before a check-in may be offered. */
  dwellMs: number;
  /** Finished check-ins the learner has not yet looked at in the session data. */
  unseen: number;
  onOpenData: () => void;
  /** Opens the choice of how to track gaze again, after the learner studied without it. */
  onTurnOn: () => void;
  onPause: () => void;
  onResume: () => void;
  /** Ends focus support for this lesson: the camera goes off and no more check-ins come. */
  onStop: () => void;
  /** Opens the chat at the waiting check-in. */
  onShowCheckin: () => void;
}

type Look = { label: string; dot: string };

/** What the panel says gaze is doing now. A check-in on screen pauses counting. */
function lookOf(state: SessionState, last: GazeSlot | undefined): Look {
  if (state.phase === "review") return { label: "Focus support stopped", dot: "bg-faint" };
  if (state.phase !== "active") return { label: "Focus support off", dot: "bg-faint" };
  if (state.sensor.consent === "paused") return { label: "Focus support paused", dot: "bg-faint" };
  if (state.overlay !== null) return { label: "Paused during the check-in", dot: "bg-faint" };
  if (last === "away") return { label: "Looking away from the lesson", dot: "bg-warning" };
  if (last === "noface") return { label: "No face in view", dot: "bg-warning" };
  if (last === "on") return { label: "Looking at the lesson", dot: "bg-success" };
  if (last === "neutral") return { label: "Looking at the chat", dot: "bg-faint" };
  return { label: "Not sure where you’re looking", dot: "bg-faint" };
}

function sourceOf(state: SessionState): string | null {
  if (state.phase !== "active") return null;
  const paused = state.sensor.consent === "paused";
  if (state.sensor.kind === "replay") return paused ? "Recorded gaze · paused" : "Recorded gaze";
  if (state.sensor.kind === "camera") return paused ? "Camera off while paused" : "Camera on";
  return null;
}

/**
 * Green is on the lesson, amber is looking away, grey is not sure. Time on the chat and time before
 * tracking began are left blank: neither is counted.
 */
function pauseLabel(camera: boolean, paused: boolean): string {
  if (camera) return paused ? "Resume camera" : "Pause camera";
  return paused ? "Resume" : "Pause";
}

const SLOT_COLOUR: Record<GazeSlot, string> = { on: "bg-success", away: "bg-warning", noface: "bg-warning", unknown: "bg-line-2", neutral: "bg-surface", none: "bg-surface" };

const LINK = "text-xs font-medium text-accent-deep hover:underline";

/**
 * Where focus support thinks the learner is looking, above the lesson: the state now, the last
 * half-minute as a strip with the seconds in each colour, and the controls. Gaze is an estimate,
 * so a stretch it cannot judge is "not sure", never away.
 */
export function GazePanel({ state, dwellMs, unseen, onOpenData, onTurnOn, onPause, onResume, onStop, onShowCheckin }: Props) {
  const trail = state.trail;
  const look = lookOf(state, trail?.at(-1));
  const source = sourceOf(state);
  const counting = state.overlay === null && state.sensor.consent === "granted";
  return (
    <section aria-label="Focus support" data-testid="gaze-panel" className="grid gap-2 rounded-xl bg-sunken px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn("size-2.5 shrink-0 rounded-full", look.dot)} aria-hidden />
        <p className="text-[13px] font-semibold text-ink" role="status">
          {look.label}
        </p>
        <span className="flex-1" />
        {source !== null ? <span className="text-xs text-ink-2">{source}</span> : null}
        <Controls state={state} unseen={unseen} onOpenData={onOpenData} onPause={onPause} onResume={onResume} onStop={onStop} />
      </div>
      {state.phase === "idle" ? (
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-ink-2">
          No check-ins while it’s off.
          <button type="button" onClick={onTurnOn} className={LINK} data-testid="turn-on-focus">
            Turn on focus support
          </button>
        </p>
      ) : null}
      {trail !== null && state.phase === "active" ? <Trail trail={trail} counting={counting} dwellMs={dwellMs} /> : null}
      {state.phase === "active" && state.overlay !== null ? (
        <button
          type="button"
          onClick={onShowCheckin}
          data-testid="checkin-cue"
          className="inline-flex items-center gap-1.5 justify-self-start rounded-full border border-accent bg-accent-soft px-3 py-1 text-xs font-medium text-accent-deep shadow-[0_0_0_3px] shadow-accent/20 hover:bg-accent-soft/70 focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
        >
          A check-in is waiting <span aria-hidden>↘</span>
        </button>
      ) : null}
    </section>
  );
}

/**
 * Pausing is a button of its own, named for what it does: with the camera it turns the camera off.
 * Stop and the session data stay as links.
 */
function Controls({ state, unseen, onOpenData, onPause, onResume, onStop }: Pick<Props, "state" | "unseen" | "onOpenData" | "onPause" | "onResume" | "onStop">) {
  if (state.phase === "idle") return null;
  const sensing = state.phase === "active" && (state.sensor.consent === "granted" || state.sensor.consent === "paused");
  const paused = state.sensor.consent === "paused";
  return (
    <>
      {sensing ? (
        <Button variant="outline" size="sm" onClick={paused ? onResume : onPause} data-testid="pause-helper">
          {paused ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
          {pauseLabel(state.sensor.kind === "camera", paused)}
        </Button>
      ) : null}
      {state.phase === "active" ? (
        <button type="button" onClick={onStop} className={LINK} data-testid="stop-helper">
          Stop
        </button>
      ) : null}
      <button type="button" onClick={onOpenData} className={LINK} data-testid="open-session-data">
        Session data{unseen > 0 ? ` · ${unseen} new` : ""} ›
      </button>
    </>
  );
}

/** The last half-minute read left to right, each colour named with its seconds beside the strip. */
function Trail({ trail, counting, dwellMs }: { trail: readonly GazeSlot[]; counting: boolean; dwellMs: number }) {
  const span = Math.round(TRAIL_SPAN_MS / 1000);
  const seconds = (...kinds: GazeSlot[]) => Math.round((trail.filter((slot) => kinds.includes(slot)).length * span) / trail.length);
  return (
    <div className="grid gap-1.5" data-testid="gaze-trail">
      <div className={cn("flex h-3 gap-0.5", !counting && "opacity-45")} aria-hidden>
        {trail.map((slot, index) => (
          <span key={index} className={cn("h-full flex-1 rounded-[2px]", SLOT_COLOUR[slot])} />
        ))}
      </div>
      <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-ink-2">
        <span className="text-[11px] text-faint">{span} s ago</span>
        <Count colour={SLOT_COLOUR.on} label="On the lesson" seconds={seconds("on")} />
        <Count colour={SLOT_COLOUR.away} label="Looking away" seconds={seconds("away", "noface")} />
        <Count colour={SLOT_COLOUR.unknown} label="Not sure" seconds={seconds("unknown")} />
        <span className="flex-1" />
        <span className="text-[11px] text-faint">now</span>
      </p>
      <p className="text-[11px] text-ink-2">
        {counting ? `Check-in offered after about ${Math.round(dwellMs / 1000)} s looking away.` : "Not counted while you answer."}
      </p>
    </div>
  );
}

function Count({ colour, label, seconds }: { colour: string; label: string; seconds: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2.5 rounded-sm", colour)} aria-hidden />
      {label} <b className="font-semibold text-ink">{seconds} s</b>
    </span>
  );
}
