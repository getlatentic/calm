import type { LessonManifest } from "@calm/attention";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import type { Exchange } from "../components/NoteQuestions";
import type { StrategyInNote } from "../hooks/useReadingCompanion";

import { sectionName } from "../components/checkin/copy";

/** One line of the chat, with what its row needs to be drawn. */
export type TimelineEntry =
  | { at: number; exchange: Exchange; key: string; kind: "question" }
  | {
      at: number;
      key: string;
      kind: "checkin";
      number: number;
      record: CheckinRecord;
      underway: boolean;
      where: null | string;
    };

/**
 * The questions about the note and the finished check-ins, in the order they happened.
 * A question asked when the log held n events came after events 0..n-1 and before event n.
 */
export function chatTimeline(input: {
  checkins: readonly CheckinRecord[];
  exchanges: readonly Exchange[];
  manifest: LessonManifest;
  reflecting: boolean;
  strategy: null | StrategyInNote;
}): TimelineEntry[] {
  const { exchanges, checkins, manifest, strategy, reflecting } = input;
  const sectionIds = manifest.sections.map((section) => section.id);
  const whereOf = (record: CheckinRecord) => {
    const actionId = record.outcome.kind === "chose" ? record.outcome.actionId : null;
    return sectionName(sectionIds, manifest.actions.find((action) => action.id === actionId)?.sectionId ?? null);
  };
  const entries: TimelineEntry[] = [
    ...exchanges.map((exchange, index): TimelineEntry => ({
      kind: "question",
      key: `q${index}`,
      at: exchange.logLength - 0.5,
      exchange,
    })),
    ...checkins.map((record, index): TimelineEntry => {
      const latest = index === checkins.length - 1;
      const underway = latest && strategy !== null && (reflecting || !strategy.finished);
      return {
        kind: "checkin",
        key: record.id,
        at: record.logIndex,
        record,
        number: index + 1,
        where: whereOf(record),
        underway,
      };
    }),
  ];
  return entries.sort((a, b) => a.at - b.at);
}
