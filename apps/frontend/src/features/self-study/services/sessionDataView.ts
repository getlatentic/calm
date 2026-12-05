import type { AnySessionEvent, LessonManifest } from "@calm/attention";

import { type CheckinStory, clock, sessionStory, type StoryLine, type StoryStep } from "./sessionStory";

type NumberedStory = { number: number; story: CheckinStory };

export type SessionDataView = {
  caveat: { body: string; title: string };
  noCheckinsYet: boolean;
  origin: number;
  stories: NumberedStory[];
};

export type LineTone = "estimate" | "fact";

export type StepLineView = { text: string; time: string; tone: LineTone };

export type NumberedStep = { number: number; step: StoryStep };

export type EventRow = { id: string; text: string };

const CAVEATS = {
  replay: { title: "Recorded gaze", body: "This shows how CALM decides. It can’t show that the strategy worked." },
  camera: { title: "Webcam gaze is an estimate", body: "This shows how CALM decided, not what you were thinking." },
};

/** What the session-data panel shows: the caveat for this kind of gaze, then each check-in numbered. */
export function sessionDataView(
  events: readonly AnySessionEvent[],
  manifest: LessonManifest,
  replay: boolean,
): SessionDataView {
  const stories = sessionStory(events, manifest, replay);
  return {
    origin: events.find((event) => event.kind === "session_started")?.tsMs ?? 0,
    caveat: replay ? CAVEATS.replay : CAVEATS.camera,
    noCheckinsYet: stories.length === 0,
    stories: stories.map((story, index) => ({ story, number: index + 1 })),
  };
}

export function numberedSteps(steps: readonly StoryStep[]): NumberedStep[] {
  return steps.map((step, index) => ({ step, number: index + 1 }));
}

function lineView(line: StoryLine): StepLineView {
  return {
    text: line.text,
    time: line.atMs === null ? "" : clock(line.atMs),
    tone: line.estimate ? "estimate" : "fact",
  };
}

export function stepLines(step: StoryStep): StepLineView[] {
  return step.lines.map(lineView);
}

/** The raw log, one row per event, timed from the start of the session. */
export function eventRows(events: readonly AnySessionEvent[], origin: number): EventRow[] {
  return events.map((event) => ({ id: event.eventId, text: `${clock(event.tsMs - origin)} ${event.kind}` }));
}
