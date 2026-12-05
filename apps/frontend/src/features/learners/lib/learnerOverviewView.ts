import type { LearnerObjectiveResult } from "../types";
import type { LearnerOverview } from "./learnerOverview";
import { noteHref, scoreChange, scoreText } from "./learnerResults";
import { lessonShort } from "./lessonTitle";
import { trendOf, type Trend } from "./trend";

const NOTE_STATE: Record<string, string> = { to_review: "Waiting for you", approved: "Approved" };
const TREND_WORDS: Record<Trend, string> = { up: "Going up", down: "Going down", level: "Holding level" };

/** How many gaps the learner's page lists before "Show all". */
export const GAPS_SHOWN = 5;

export type StatView = { label: string; value: string; detail: string | undefined };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The four things to know first: latest score, the way it is going, objectives, the note. */
export function overviewStats({ latest, recent, trend, counts, note }: LearnerOverview): StatView[] {
  const direction = trendOf(recent);
  const trendDetail = trend ?? (direction ? TREND_WORDS[direction] : "Fewer than two tests to compare");
  return [
    {
      label: "Latest test",
      value: latest ? scoreText(latest.correct, latest.out_of) : "—",
      detail: latest ? lessonShort(latest.lesson_title) : undefined,
    },
    { label: `Last ${recent.length} tests`, value: scoreChange(recent), detail: trendDetail },
    {
      label: "Objectives",
      value: plural(counts.gaps, "gap", "gaps"),
      detail: `${counts.onTrack} on track · ${plural(counts.strengths, "strength", "strengths")}`,
    },
    {
      label: "Revision note",
      value: (note && NOTE_STATE[note.revision_note]) || "None yet",
      detail: note ? lessonShort(note.lesson_title) : undefined,
    },
  ];
}

export type NeedsHelpView = {
  hasGaps: boolean;
  shown: LearnerObjectiveResult[];
  canToggle: boolean;
  toggleLabel: string;
  /** The revision note waiting for the teacher, if there is one. */
  reviewNote: { href: string; lessonTitle: string } | null;
};

/** What the "needs help" card lists: the gaps shown, the toggle, and the note waiting for review. */
export function needsHelpView({ gaps, note }: LearnerOverview, showAll: boolean): NeedsHelpView {
  const waiting = note?.revision_note === "to_review" && note.revision_note_id;
  return {
    hasGaps: gaps.length > 0,
    shown: showAll ? gaps : gaps.slice(0, GAPS_SHOWN),
    canToggle: gaps.length > GAPS_SHOWN,
    toggleLabel: showAll ? "Show fewer" : `Show all ${gaps.length}`,
    reviewNote: note && waiting ? { href: noteHref(waiting), lessonTitle: lessonShort(note.lesson_title) } : null,
  };
}
