import type { AnySessionEvent } from "./events";
import type { LessonManifest } from "./lesson";
import type { SessionSummary } from "./session-types";

import { summariseEvidence } from "./evidence";

/** What the review screen reports: observations and choices, never a score of attention. */
export function summariseSession(manifest: LessonManifest, events: readonly AnySessionEvent[]): SessionSummary {
  const e = summariseEvidence(events);
  const labelOf = (id: null | string) => manifest.actions.find((a) => a.id === id)?.label ?? "Continue";
  const reflection = [...events].reverse().find((x) => x.kind === "reflection");
  return {
    lessonTitle: manifest.title,
    selfCaught: e.attention.selfCaught.length,
    randomProbes: e.attention.thoughtReports.filter((r) => r.origin === "random").length,
    checkins: e.attention.checkins.filter((c) => c.outcome === "shown").length,
    actionsChosen: e.strategies.enacted.filter((s) => s.support !== "continue").map((s) => labelOf(s.actionId)),
    itemsAnswered: e.items.length,
    itemsCorrect: e.items.filter((i) => i.correct).length,
    reflection: reflection?.kind === "reflection" ? reflection.payload.text : null,
  };
}
