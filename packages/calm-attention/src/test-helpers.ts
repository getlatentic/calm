import type { ApprovedCatalog } from "./catalog";
import type { AnySessionEvent, EventKind, EventPayloads, ProbeOrigin } from "./events";

const OBJECTIVE = "obj-compare-fractions";
const SESSION = "session-test";

type Options = {
  eventId?: string;
  objectiveId?: string;
  origin?: ProbeOrigin;
  sectionId?: string;
  tsMs?: number;
};

let counter = 0;

/** Builds one event; ids are sequential so a test can name the events a decision rests on. */
export function ev<K extends EventKind>(kind: K, payload: EventPayloads[K], options: Options = {}): AnySessionEvent {
  counter += 1;
  const event = {
    eventId: options.eventId ?? `e${counter}`,
    sessionId: SESSION,
    tsMs: options.tsMs ?? counter * 1000,
    objectiveId: options.objectiveId ?? OBJECTIVE,
    kind,
    payload,
    ...(options.sectionId === undefined ? {} : { sectionId: options.sectionId }),
    ...(options.origin === undefined ? {} : { origin: options.origin }),
  };
  return event as AnySessionEvent;
}

export function answer(itemId: string, correct: boolean, options: Options = {}): AnySessionEvent {
  return ev("item_answered", { itemId, correct, confidence: null, responseMs: 4000, followsEventId: null }, options);
}

export const CATALOG: ApprovedCatalog = {
  materialVersion: "2026.11",
  actions: [
    {
      id: "recap-s2",
      kind: "recap",
      label: "Recap of comparing fractions",
      sectionId: "s2",
      objectiveId: OBJECTIVE,
      approvedVersion: "2026.11",
      status: "approved",
    },
    {
      id: "reread-s2",
      kind: "reread",
      label: "Reread section 2",
      sectionId: "s2",
      objectiveId: OBJECTIVE,
      approvedVersion: "2026.11",
      status: "approved",
    },
    {
      id: "example-s3",
      kind: "worked_example",
      label: "Worked example",
      sectionId: "s3",
      objectiveId: OBJECTIVE,
      approvedVersion: "2026.11",
      status: "approved",
    },
    {
      id: "practice-s4",
      kind: "practice",
      label: "Two practice questions",
      sectionId: "s4",
      objectiveId: OBJECTIVE,
      approvedVersion: "2026.11",
      status: "approved",
    },
    {
      id: "extension-1",
      kind: "extension",
      label: "Compare three fractions",
      objectiveId: OBJECTIVE,
      approvedVersion: "2026.11",
      status: "approved",
    },
    {
      id: "noticing-1",
      kind: "noticing_support",
      label: "Notice where your attention goes",
      approvedVersion: "2026.11",
      status: "approved",
    },
  ],
};
