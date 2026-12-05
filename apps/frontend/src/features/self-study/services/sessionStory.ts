import type { AnySessionEvent, LessonManifest, SupportKind, ThoughtState } from "@calm/attention";

/** Who a line of the story comes from: the gaze sensor, a rule or model, or the learner. */
type Source = "learner" | "rule" | "sensor";

/** One timed line of a step. `estimate` marks what replayed or estimated gaze says, not the learner. */
export type StoryLine = {
  atMs: null | number;
  estimate?: boolean;
  text: string;
};

/** One stage of a check-in, in the order the loop runs. */
export type StoryStep = {
  lines: StoryLine[];
  source: "learner and sensor" | Source;
  title: "Afterwards" | "Chose and acted" | "Decided" | "Observed" | "Reflected";
};

/** One check-in told from its cause to what followed. */
export type CheckinStory = {
  id: string;
  steps: StoryStep[];
};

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

type Thresholds = { minOutsideProportion?: number; offContentDwellMs?: number };

const startsCheckin = (e: AnySessionEvent): boolean =>
  e.kind === "checkin_triggered" ||
  e.kind === "self_caught_drift" ||
  (e.kind === "probe_shown" && e.origin === "random");

/** The part of the log one check-in owns: from its start up to the next check-in's start. */
function slices(events: readonly AnySessionEvent[]): AnySessionEvent[][] {
  return events.reduce<AnySessionEvent[][]>((out, event) => {
    if (startsCheckin(event)) {
      out.push([event]);
    } else {
      out.at(-1)?.push(event);
    }
    return out;
  }, []);
}

function observed(first: AnySessionEvent, at: (e: AnySessionEvent) => number, replay: boolean): StoryStep {
  if (first.kind === "checkin_triggered") {
    const f = first.payload.features;
    return {
      title: "Observed",
      source: "sensor",
      lines: [
        {
          atMs: at(first),
          text: `Away from the lesson for ${pct(f.outsideProportion)} of the last ${seconds(f.windowMs)}`,
          estimate: true,
        },
        {
          atMs: null,
          text: `${replay ? "Recorded gaze" : "Webcam gaze"} · ${pct(f.validProportion)} of the window tracked`,
        },
      ],
    };
  }
  if (first.kind === "self_caught_drift") {
    return {
      title: "Observed",
      source: "learner",
      lines: [{ atMs: at(first), text: "You asked for help to refocus" }],
    };
  }
  return {
    title: "Observed",
    source: "rule",
    lines: [{ atMs: at(first), text: "A thought check at a random time, the same for every learner" }],
  };
}

/** The decision logged just before a check-in was shown, which names the rule or model behind it. */
function deciderOf(events: readonly AnySessionEvent[], shown: AnySessionEvent) {
  const index = events.indexOf(shown);
  const considered = index > 0 ? events.at(index - 1) : undefined;
  return considered?.kind === "checkin_considered" && considered.payload.outcome === "trigger"
    ? considered.payload.decider
    : undefined;
}

/** Why the check-in was offered: the fitted model's score, or the gaze thresholds. */
function offerRule(decider: ReturnType<typeof deciderOf>, first: AnySessionEvent, thresholds: Thresholds): string {
  if (decider?.score !== null && decider?.score !== undefined) {
    return `The model fitted to your own answers scored ${pct(decider.score)}, above 50%, so a check-in was offered`;
  }
  const window = seconds(
    thresholds.offContentDwellMs ?? (first.kind === "checkin_triggered" ? first.payload.features.windowMs : 0),
  );
  return `Away for at least ${pct(thresholds.minOutsideProportion ?? 0.9)} of ${window} with tracking good enough, so a check-in was offered`;
}

/** What the learner did with the offer, as lines: their choice, or the offer timing out. */
function offerResponse(slice: AnySessionEvent[], at: (e: AnySessionEvent) => number): StoryLine[] {
  const lines: StoryLine[] = [];
  const response = slice.find((e) => e.kind === "learner_response");
  if (response?.kind === "learner_response") {
    lines.push({
      atMs: at(response),
      text: response.payload.choice === "check_in" ? "You chose to check in" : "You said not now",
    });
  }
  const timeout = slice.find((e) => e.kind === "checkin_dismissed" && e.payload.reason === "timeout");
  if (timeout !== undefined) {
    lines.push({ atMs: at(timeout), text: "Nobody answered, so it closed itself" });
  }
  return lines;
}

function decided(
  slice: AnySessionEvent[],
  events: readonly AnySessionEvent[],
  at: (e: AnySessionEvent) => number,
  thresholds: Thresholds,
): null | StoryStep {
  const first = slice.at(0);
  if (first?.kind !== "checkin_triggered") {
    return null;
  }
  const rule = offerRule(deciderOf(events, first), first, thresholds);
  return { title: "Decided", source: "rule", lines: [{ atMs: at(first), text: rule }, ...offerResponse(slice, at)] };
}

function reflectedLine(e: AnySessionEvent, at: (e: AnySessionEvent) => number): StoryLine[] {
  switch (e.kind) {
    case "awareness_reported":
      return [{ atMs: at(e), text: `Had noticed: ${e.payload.priorAwareness ? "yes" : "no"}` }];
    case "probe_dismissed":
      return [{ atMs: at(e), text: "You skipped the question" }];
    case "thought_reported":
      return [{ atMs: at(e), text: `Thinking about: ${THOUGHTS[e.payload.state]}` }];
    default:
      return [];
  }
}

function reflected(slice: AnySessionEvent[], at: (e: AnySessionEvent) => number): null | StoryStep {
  const lines = slice.flatMap((e) => reflectedLine(e, at));
  return lines.length > 0 ? { title: "Reflected", source: "learner", lines } : null;
}

function choseLine(e: AnySessionEvent, at: (e: AnySessionEvent) => number, manifest: LessonManifest): StoryLine[] {
  if (e.kind === "strategy_enacted") {
    return e.payload.support === "continue" ? [] : [{ atMs: at(e), text: DONE[e.payload.support] }];
  }
  if (e.kind !== "strategy_selected") {
    return [];
  }
  const action = manifest.actions.find((a) => a.id === e.payload.actionId);
  const section = manifest.sections.findIndex((s) => s.id === action?.sectionId);
  const where = section >= 0 ? ` (section ${section + 1})` : "";
  return [{ atMs: at(e), text: `Chose: ${SUPPORT_NAMES[e.payload.support]}${where}` }];
}

function chose(
  slice: AnySessionEvent[],
  at: (e: AnySessionEvent) => number,
  manifest: LessonManifest,
): null | StoryStep {
  const lines = slice.flatMap((e) => choseLine(e, at, manifest));
  return lines.length > 0 ? { title: "Chose and acted", source: "learner", lines } : null;
}

function afterwards(slice: AnySessionEvent[], at: (e: AnySessionEvent) => number, replay: boolean): null | StoryStep {
  const reflection = slice.find((e) => e.kind === "reflection");
  if (reflection?.kind !== "reflection") {
    return null;
  }
  const lines: StoryLine[] = [];
  if (reflection.payload.helped !== null) {
    lines.push({
      atMs: at(reflection),
      text: `Said it helped: ${HELPED[reflection.payload.helped]} (your own report)`,
    });
  }
  // A logged window covers the time before it, so the first one wholly after the answer is used.
  const later = slice.find((e) => e.kind === "gaze_window_observed" && e.tsMs - e.payload.windowMs >= reflection.tsMs);
  if (later?.kind === "gaze_window_observed") {
    lines.push({
      atMs: at(later),
      text: `On the lesson for ${pct(1 - later.payload.outsideProportion)} of the ${seconds(later.payload.windowMs)} after${replay ? " (recorded gaze)" : ""}`,
      estimate: true,
    });
  }
  return lines.length > 0 ? { title: "Afterwards", source: "learner and sensor", lines } : null;
}

/**
 * The session's check-ins as a reviewer reads them: what the sensor saw, what the rule decided,
 * what the learner said and chose, and what followed. Every line comes from the event log; lines
 * that rest on gaze are marked as estimates, and the learner's answers as their own reports.
 */
export function sessionStory(
  events: readonly AnySessionEvent[],
  manifest: LessonManifest,
  replay: boolean,
): CheckinStory[] {
  const started = events.find((e) => e.kind === "session_started");
  const origin = started?.tsMs ?? 0;
  const thresholds: Thresholds = started?.kind === "session_started" ? started.payload.thresholds : {};
  const at = (e: AnySessionEvent) => e.tsMs - origin;
  return slices(events).map((slice) => {
    const first = slice[0];
    const steps = [
      observed(first, at, replay),
      decided(slice, events, at, thresholds),
      reflected(slice, at),
      chose(slice, at, manifest),
      afterwards(slice, at, replay),
    ];
    return { id: first.eventId, steps: steps.filter((step): step is StoryStep => step !== null) };
  });
}

/** Session time as minutes and seconds. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
