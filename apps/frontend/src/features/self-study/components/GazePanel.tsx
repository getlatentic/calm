import { TRAIL_SPAN_MS, type GazeSlot, type SessionState } from "@calm/attention";

import { cn } from "@/shared/lib/utils";

interface Props {
  state: SessionState;
  /** How long gaze must be mostly away before a check-in may be offered. */
  dwellMs: number;
  /** Finished check-ins the learner has not yet looked at in the session data. */
  unseen: number;
  onOpenData: () => void;
  /** Offers the helper again after the learner said continue without it. */
  onTurnOn: () => void;
  onPause: () => void;
  onResume: () => void;
}

type Look = { label: string; dot: string };

/** What the panel says gaze is doing now. A check-in on screen pauses counting. */
function lookOf(state: SessionState, last: GazeSlot | undefined): Look {
  if (state.phase !== "active") return { label: "Attention helper off", dot: "bg-faint" };
  if (state.sensor.consent === "paused") return { label: "Camera paused", dot: "bg-faint" };
  if (state.overlay !== null) return { label: "Paused during the check-in", dot: "bg-faint" };
  if (last === "away") return { label: "Looking away from your note", dot: "bg-warning" };
  if (last === "on") return { label: "Looking at your note", dot: "bg-accent" };
  return { label: "Can’t tell where you’re looking", dot: "bg-faint" };
}

function sourceOf(state: SessionState): string | null {
  if (state.phase !== "active") return null;
  if (state.sensor.kind === "replay") return "Recorded gaze · camera off";
  if (state.sensor.kind === "camera") return state.sensor.consent === "paused" ? "Webcam gaze · paused" : "Webcam gaze · camera on";
  return null;
}

const SLOT_COLOUR: Record<GazeSlot, string> = { on: "bg-accent", away: "bg-warning", unknown: "bg-line-2" };

/**
 * Where the helper thinks the learner is looking, at the top of the note: the state now, the last
 * half-minute as a labelled strip, and the way into the session data. Gaze is an estimate, so a
 * stretch it cannot judge is shown as unknown, never as away.
 */
export function GazePanel({ state, dwellMs, unseen, onOpenData, onTurnOn, onPause, onResume }: Props) {
  const trail = state.trail;
  const look = lookOf(state, trail?.at(-1));
  const source = sourceOf(state);
  const counting = state.overlay === null && state.sensor.consent === "granted";
  return (
    <section aria-label="Attention helper" data-testid="gaze-panel" className="grid gap-2 rounded-xl bg-sunken px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn("size-2.5 shrink-0 rounded-full", look.dot)} aria-hidden />
        <p className="text-[13px] font-semibold text-ink" role="status">
          {look.label}
        </p>
        <span className="flex-1" />
        {source !== null ? <span className="text-xs text-ink-2">{source}</span> : null}
        {state.sensor.kind === "camera" ? (
          <button type="button" onClick={state.sensor.consent === "paused" ? onResume : onPause} className="text-xs font-medium text-accent-deep hover:underline">
            {state.sensor.consent === "paused" ? "Resume" : "Pause"}
          </button>
        ) : null}
        {state.phase === "idle" ? (
          <button type="button" onClick={onTurnOn} className="text-xs font-medium text-accent-deep hover:underline">
            Turn on
          </button>
        ) : (
          <button type="button" onClick={onOpenData} className="text-xs font-medium text-accent-deep hover:underline" data-testid="open-session-data">
            Session data{unseen > 0 ? ` · ${unseen} new` : ""} ›
          </button>
        )}
      </div>
      {trail !== null && state.phase === "active" ? <Trail trail={trail} counting={counting} dwellMs={dwellMs} /> : null}
    </section>
  );
}

/**
 * The last half-minute as a strip read left to right, with its time ends marked and a legend that
 * names each colour in words: on the note, looking away, or not able to tell.
 */
function Trail({ trail, counting, dwellMs }: { trail: readonly GazeSlot[]; counting: boolean; dwellMs: number }) {
  const span = Math.round(TRAIL_SPAN_MS / 1000);
  const secondsPerSlot = span / trail.length;
  const seconds = (kind: GazeSlot) => Math.round(trail.filter((slot) => slot === kind).length * secondsPerSlot);
  return (
    <div className="grid gap-1.5">
      <div className="flex justify-between text-[11px] text-faint">
        <span>Where your eyes were, last {span} seconds</span>
        <span>now</span>
      </div>
      <div className={cn("flex h-3 gap-0.5 overflow-hidden rounded", !counting && "opacity-45")} aria-hidden>
        {trail.map((slot, index) => (
          <span key={index} className={cn("h-full flex-1", SLOT_COLOUR[slot])} />
        ))}
      </div>
      <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-ink-2">
        <Legend colour={SLOT_COLOUR.on} text={`Blue: on your note (${seconds("on")} s)`} />
        <Legend colour={SLOT_COLOUR.away} text={`Yellow: looking away (${seconds("away")} s)`} />
        <Legend colour={SLOT_COLOUR.unknown} text="Grey: can’t tell" />
      </p>
      <p className="text-[11px] text-ink-2">
        {counting ? `A check-in may come after about ${Math.round(dwellMs / 1000)} seconds mostly looking away.` : "Paused while you answer, so this time isn’t counted."}
      </p>
    </div>
  );
}

function Legend({ colour, text }: { colour: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium">
      <span className={cn("size-2.5 rounded-sm", colour)} aria-hidden />
      {text}
    </span>
  );
}
