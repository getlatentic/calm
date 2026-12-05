import type { LessonManifest } from "@calm/attention";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import { sectionName } from "../components/checkin/copy";
import type { StrategyInNote } from "../hooks/useReadingCompanion";
import type { Exchange } from "../components/NoteQuestions";

/** One line of the chat, with what its row needs to be drawn. */
export type TimelineEntry =
  | { kind: "question"; key: string; at: number; exchange: Exchange }
  | { kind: "checkin"; key: string; at: number; record: CheckinRecord; number: number; where: string | null; underway: boolean };

/**
 * The questions about the note and the finished check-ins, in the order they happened.
 * A question asked when the log held n events came after events 0..n-1 and before event n.
 */
export function chatTimeline(input: {
  exchanges: readonly Exchange[];
  checkins: readonly CheckinRecord[];
  manifest: LessonManifest;
  strategy: StrategyInNote | null;
  reflecting: boolean;
}): TimelineEntry[] {
  const { exchanges, checkins, manifest, strategy, reflecting } = input;
  const sectionIds = manifest.sections.map((section) => section.id);
  const whereOf = (record: CheckinRecord) => {
    const actionId = record.outcome.kind === "chose" ? record.outcome.actionId : null;
    return sectionName(sectionIds, manifest.actions.find((action) => action.id === actionId)?.sectionId ?? null);
  };
  const entries: TimelineEntry[] = [
    ...exchanges.map((exchange, index): TimelineEntry => ({ kind: "question", key: `q${index}`, at: exchange.logLength - 0.5, exchange })),
    ...checkins.map((record, index): TimelineEntry => {
      const latest = index === checkins.length - 1;
      const underway = latest && strategy !== null && (reflecting || !strategy.finished);
      return { kind: "checkin", key: record.id, at: record.logIndex, record, number: index + 1, where: whereOf(record), underway };
    }),
  ];
  return entries.sort((a, b) => a.at - b.at);
}
