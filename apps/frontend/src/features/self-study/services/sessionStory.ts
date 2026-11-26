import type { AnySessionEvent, LessonManifest, SupportKind, ThoughtState } from "@calm/attention";

/** Who a line of the story comes from: the gaze sensor, a rule or model, or the learner. */
export type Source = "sensor" | "rule" | "learner";

/** One timed line of a step. `estimate` marks what replayed or estimated gaze says, not the learner. */
export interface StoryLine {
  atMs: number | null;
  text: string;
  estimate?: boolean;
}

/** One stage of a check-in, in the order the loop runs. */
export interface StoryStep {
  title: "Observed" | "Decided" | "Reflected" | "Chose and acted" | "Afterwards";
  source: Source | "learner and sensor";
  lines: StoryLine[];
}

/** One check-in told from its cause to what followed. */
export interface CheckinStory {
  id: string;
  steps: StoryStep[];
}

const THOUGHTS: Record<ThoughtState, string> = {
  task_related: "the lesson",
  task_unrelated: "something unrelated",
  unsure: "not sure",
};

const SUPPORT_NAMES: Record<SupportKind, string> = {
  continue: "carry on",
  reread_section: "reread the section",
  worked_example: "a worked example",
  practice: "a practice question",
  hint: "a hint",
  noticing: "a short pause to notice",
};

const DONE: Record<SupportKind, string> = {
  continue: "Carried on",
  reread_section: "Reread it",
  worked_example: "Worked through it",
  practice: "Answered it",
  hint: "Answered it",
  noticing: "Took the pause",
};

const HELPED = { yes: "yes", somewhat: "a bit", no: "not really" } as const;

const pct = (share: number): string => `${Math.round(share * 100)}%`;
const seconds = (ms: number): string => `${Math.round(ms / 1000)} s`;

type Thresholds = { offContentDwellMs?: number; minOutsideProportion?: number };

/** The part of the log one check-in owns: from its start up to the next check-in's start. */
function slices(events: readonly AnySessionEvent[]): AnySessionEvent[][] {
  const starts = (e: AnySessionEvent) => e.kind === "checkin_triggered" || e.kind === "self_caught_drift" || (e.kind === "probe_shown" && e.origin === "random");
  const out: AnySessionEvent[][] = [];
  for (const event of events) {
    if (starts(event)) out.push([event]);
    else out.at(-1)?.push(event);
  }
  return out;
}

function observed(first: AnySessionEvent, at: (e: AnySessionEvent) => number, replay: boolean): StoryStep {
  if (first.kind === "checkin_triggered") {
    const f = first.payload.features;
    return {
      title: "Observed",
      source: "sensor",
      lines: [
        { atMs: at(first), text: `Away from the lesson for ${pct(f.outsideProportion)} of the last ${seconds(f.windowMs)}`, estimate: true },
        { atMs: null, text: `${replay ? "Recorded gaze" : "Webcam gaze"} · ${pct(f.validProportion)} of the window tracked` },
      ],
    };
  }
  if (first.kind === "self_caught_drift") return { title: "Observed", source: "learner", lines: [{ atMs: at(first), text: "You asked for help to refocus" }] };
  return { title: "Observed", source: "rule", lines: [{ atMs: at(first), text: "A thought check at a random time, the same for every learner" }] };
}

/** The decision logged just before a check-in was shown, which names the rule or model behind it. */
function deciderOf(events: readonly AnySessionEvent[], shown: AnySessionEvent) {
  const index = events.indexOf(shown);
  const considered = events[index - 1];
  return considered?.kind === "checkin_considered" && considered.payload.outcome === "trigger" ? considered.payload.decider : undefined;
}

function decided(slice: AnySessionEvent[], events: readonly AnySessionEvent[], at: (e: AnySessionEvent) => number, thresholds: Thresholds): StoryStep | null {
  const first = slice[0];
  if (first?.kind !== "checkin_triggered") return null;
  const decider = deciderOf(events, first);
  const rule =
    decider?.score !== null && decider?.score !== undefined
      ? `The model fitted to your own answers scored ${pct(decider.score)}, above 50%, so a check-in was offered`
      : `Away for at least ${pct(thresholds.minOutsideProportion ?? 0.9)} of ${seconds(thresholds.offContentDwellMs ?? first.payload.features.windowMs)} with tracking good enough, so a check-in was offered`;
  const lines: StoryLine[] = [{ atMs: at(first), text: rule }];
  const response = slice.find((e) => e.kind === "learner_response");
  if (response?.kind === "learner_response") lines.push({ atMs: at(response), text: response.payload.choice === "check_in" ? "You chose to check in" : "You said not now" });
  const timeout = slice.find((e) => e.kind === "checkin_dismissed" && e.payload.reason === "timeout");
  if (timeout !== undefined) lines.push({ atMs: at(timeout), text: "Nobody answered, so it closed itself" });
  return { title: "Decided", source: "rule", lines };
}

function reflected(slice: AnySessionEvent[], at: (e: AnySessionEvent) => number): StoryStep | null {
  const lines: StoryLine[] = [];
  for (const e of slice) {
    if (e.kind === "thought_reported") lines.push({ atMs: at(e), text: `Thinking about: ${THOUGHTS[e.payload.state]}` });
    if (e.kind === "awareness_reported") lines.push({ atMs: at(e), text: `Had noticed: ${e.payload.priorAwareness ? "yes" : "no"}` });
    if (e.kind === "probe_dismissed") lines.push({ atMs: at(e), text: "You skipped the question" });
  }
  return lines.length > 0 ? { title: "Reflected", source: "learner", lines } : null;
}

function chose(slice: AnySessionEvent[], at: (e: AnySessionEvent) => number, manifest: LessonManifest): StoryStep | null {
  const lines: StoryLine[] = [];
  for (const e of slice) {
    if (e.kind === "strategy_selected") {
      const action = manifest.actions.find((a) => a.id === e.payload.actionId);
      const section = manifest.sections.findIndex((s) => s.id === action?.sectionId);
      lines.push({ atMs: at(e), text: `Chose: ${SUPPORT_NAMES[e.payload.support]}${section >= 0 ? ` (section ${section + 1})` : ""}` });
    }
    if (e.kind === "strategy_enacted" && e.payload.support !== "continue") lines.push({ atMs: at(e), text: DONE[e.payload.support] });
  }
  return lines.length > 0 ? { title: "Chose and acted", source: "learner", lines } : null;
}

function afterwards(slice: AnySessionEvent[], at: (e: AnySessionEvent) => number, replay: boolean): StoryStep | null {
  const reflection = slice.find((e) => e.kind === "reflection");
  if (reflection?.kind !== "reflection") return null;
  const lines: StoryLine[] = [];
  if (reflection.payload.helped !== null) lines.push({ atMs: at(reflection), text: `Said it helped: ${HELPED[reflection.payload.helped]} (your own report)` });
  // A logged window covers the time before it, so the first one wholly after the answer is used.
  const later = slice.find((e) => e.kind === "gaze_window_observed" && e.tsMs - e.payload.windowMs >= reflection.tsMs);
  if (later?.kind === "gaze_window_observed") {
    lines.push({ atMs: at(later), text: `On the lesson for ${pct(1 - later.payload.outsideProportion)} of the ${seconds(later.payload.windowMs)} after${replay ? " (recorded gaze)" : ""}`, estimate: true });
  }
  return lines.length > 0 ? { title: "Afterwards", source: "learner and sensor", lines } : null;
}

/**
 * The session's check-ins as a reviewer reads them: what the sensor saw, what the rule decided,
 * what the learner said and chose, and what followed. Every line comes from the event log; lines
 * that rest on gaze are marked as estimates, and the learner's answers as their own reports.
 */
export function sessionStory(events: readonly AnySessionEvent[], manifest: LessonManifest, replay: boolean): CheckinStory[] {
  const started = events.find((e) => e.kind === "session_started");
  const origin = started?.tsMs ?? 0;
  const thresholds: Thresholds = started?.kind === "session_started" ? started.payload.thresholds : {};
  const at = (e: AnySessionEvent) => e.tsMs - origin;
  return slices(events).map((slice) => {
    const first = slice[0]!;
    const steps = [observed(first, at, replay), decided(slice, events, at, thresholds), reflected(slice, at), chose(slice, at, manifest), afterwards(slice, at, replay)];
    return { id: first.eventId, steps: steps.filter((step): step is StoryStep => step !== null) };
  });
}

/** Session time as minutes and seconds. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
