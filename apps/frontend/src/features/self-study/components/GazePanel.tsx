import { useState } from "react";
import type { GazeSlot, SessionState } from "@calm/attention";

import { cn } from "@/shared/lib/utils";
import { gazeRuns, gazeSentence, type GazeRun } from "@/features/self-study/services/gazeSummary";

interface Props {
  state: SessionState;
  /** Finished check-ins the learner has not yet looked at in the session data. */
  unseen: number;
  onOpenData: () => void;
  /** Offers the helper again after the learner said continue without it. */
  onTurnOn: () => void;
  onPause: () => void;
  onResume: () => void;
  /** Ends the helper for this note: the camera goes off and no more check-ins come. */
  onStop: () => void;
  /** Brings the open check-in into view in the chat. */
  onShowCheckin: () => void;
}

type Look = { label: string; dot: string };

/** What the panel says gaze is doing now. A check-in on screen pauses counting. */
function lookOf(state: SessionState, last: GazeSlot | undefined): Look {
  if (state.phase === "review") return { label: "Attention helper stopped", dot: "bg-faint" };
  if (state.phase !== "active") return { label: "Attention helper off", dot: "bg-faint" };
  if (state.sensor.consent === "paused") return { label: "Helper paused", dot: "bg-faint" };
  if (state.overlay !== null) return { label: "Paused during the check-in", dot: "bg-warning" };
  if (last === "away") return { label: "Looking away from your note", dot: "bg-warning" };
  if (last === "on") return { label: "Looking at your note", dot: "bg-accent" };
  if (last === "neutral") return { label: "Looking at the chat", dot: "bg-accent/40" };
  return { label: "Can’t tell where you’re looking", dot: "bg-faint" };
}

function sourceOf(state: SessionState): string | null {
  if (state.phase !== "active") return null;
  const paused = state.sensor.consent === "paused";
  if (state.sensor.kind === "replay") return paused ? "Recorded gaze · paused" : "Recorded gaze";
  if (state.sensor.kind === "camera") return paused ? "Camera off while paused" : "Camera on";
  return null;
}

const LINK = "text-xs font-medium text-accent-deep hover:underline";

/**
 * Where the helper thinks the learner is looking, at the top of the note. The state and one plain
 * sentence are the readout; the last half-minute as a timeline is there for anyone who opens it.
 * While a check-in waits in the chat, the panel points to it, since the eyes are here on the note.
 */
export function GazePanel({ state, unseen, onOpenData, onTurnOn, onPause, onResume, onStop, onShowCheckin }: Props) {
  const [timeline, setTimeline] = useState(false);
  const trail = state.trail;
  const look = lookOf(state, trail?.at(-1));
  const source = sourceOf(state);
  const sensing = state.phase === "active" && state.sensor.consent === "granted" && trail !== null;
  return (
    <section aria-label="Attention helper" data-testid="gaze-panel" className="grid gap-2 rounded-xl bg-sunken px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn("size-2.5 shrink-0 rounded-full", look.dot)} aria-hidden />
        <p className="text-[13px] font-semibold text-ink" role="status">
          {look.label}
        </p>
        <span className="flex-1" />
        {source !== null ? <span className="text-xs text-ink-2">{source}</span> : null}
        <Controls state={state} unseen={unseen} onOpenData={onOpenData} onTurnOn={onTurnOn} onPause={onPause} onResume={onResume} onStop={onStop} />
      </div>
      {state.phase === "active" && state.overlay !== null ? <CheckinCue onClick={onShowCheckin} /> : null}
      {sensing && state.overlay === null ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-ink-2">
            {gazeSentence(trail)}
            <button type="button" className={LINK} aria-expanded={timeline} onClick={() => setTimeline(!timeline)} data-testid="toggle-timeline">
              {timeline ? "Hide timeline" : "Show timeline"}
            </button>
          </p>
          {timeline ? <Timeline runs={gazeRuns(trail)} /> : null}
        </>
      ) : null}
    </section>
  );
}

/** Points from the note to the check-in in the chat: left on a wide screen, down on a narrow one. */
function CheckinCue({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="checkin-cue"
      className="inline-flex items-center gap-2 justify-self-start rounded-full border border-accent bg-accent-soft px-3 py-1 text-xs font-medium text-accent-deep shadow-[0_0_0_3px] shadow-accent/20 hover:bg-accent-soft/70 focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
    >
      <span aria-hidden className="hidden lg:inline">
        ←
      </span>
      <span aria-hidden className="lg:hidden">
        ↓
      </span>
      A check-in is waiting in the chat
    </button>
  );
}

/** Turn on when off; pause or resume and stop while running; the session data once it has begun. */
function Controls({ state, unseen, onOpenData, onTurnOn, onPause, onResume, onStop }: Omit<Props, "onShowCheckin">) {
  if (state.phase === "idle") {
    return (
      <button type="button" onClick={onTurnOn} className={LINK}>
        Turn on
      </button>
    );
  }
  const sensing = state.phase === "active" && (state.sensor.consent === "granted" || state.sensor.consent === "paused");
  const paused = state.sensor.consent === "paused";
  return (
    <>
      {sensing ? (
        <button type="button" onClick={paused ? onResume : onPause} className={LINK} data-testid="pause-helper">
          {paused ? "Resume" : "Pause"}
        </button>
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

const RUN_STYLE: Record<GazeSlot, string> = { on: "bg-accent text-white", away: "bg-warning text-ink", neutral: "bg-transparent", unknown: "bg-line-2 text-ink" };

/** A run names itself when it is wide enough to hold a label, so the strip needs no colour key. */
function runLabel({ slot, seconds }: GazeRun): string {
  const s = Math.round(seconds);
  if (slot === "on") return s >= 6 ? `on note ${s} s` : s >= 3 ? `${s} s` : "";
  if (slot === "away") return s >= 5 ? `away ${s} s` : s >= 3 ? `${s} s` : "";
  if (slot === "unknown") return s >= 2 ? "?" : "";
  return "";
}

/** The last half-minute, oldest on the left. Time on the chat is left blank because it isn't counted. */
function Timeline({ runs }: { runs: readonly GazeRun[] }) {
  return (
    <div className="grid gap-1" data-testid="gaze-timeline">
      <div className="flex justify-between text-[11px] text-faint">
        <span>30 s ago</span>
        <span>now</span>
      </div>
      <div className="flex h-5 gap-0.5" aria-hidden>
        {runs.map((run, index) => (
          <span
            key={index}
            style={{ flexGrow: run.seconds }}
            className={cn("grid min-w-0 basis-0 place-items-center overflow-hidden rounded text-[11px] font-medium whitespace-nowrap", RUN_STYLE[run.slot])}
          >
            {runLabel(run)}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-ink-2">Chat time isn’t counted, so it’s left blank. Grey means the camera couldn’t tell.</p>
    </div>
  );
}
