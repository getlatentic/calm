import type { ReactNode } from "react";
import type { LessonManifest } from "@calm/attention";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

import { CheckinOutcome } from "./checkin/CheckinOutcome";
import { sectionName } from "./checkin/copy";
import { NoteExchange, type Exchange } from "./NoteQuestions";

interface Props {
  exchanges: readonly Exchange[];
  checkins: readonly CheckinRecord[];
  manifest: LessonManifest;
  /** The support under way in the note, which belongs to the latest check-in. */
  strategy: StrategyInNote | null;
  reflecting: boolean;
  onSeeHow: () => void;
}

/**
 * The questions about the note and the finished check-ins, in the order they happened, so the
 * chat reads as one conversation rather than two lists.
 */
export function ChatTimeline({ exchanges, checkins, manifest, strategy, reflecting, onSeeHow }: Props) {
  const sectionIds = manifest.sections.map((section) => section.id);
  const whereOf = (record: CheckinRecord) => {
    const actionId = record.outcome.kind === "chose" ? record.outcome.actionId : null;
    return sectionName(sectionIds, manifest.actions.find((action) => action.id === actionId)?.sectionId ?? null);
  };
  // A question asked when the log held n events came after events 0..n-1 and before event n.
  const items: { at: number; key: string; node: ReactNode }[] = [
    ...exchanges.map((exchange, index) => ({ at: exchange.logLength - 0.5, key: `q${index}`, node: <NoteExchange exchange={exchange} /> })),
    ...checkins.map((record, index) => {
      const latest = index === checkins.length - 1;
      const underway = latest && strategy !== null && (reflecting || !strategy.finished);
      return { at: record.logIndex, key: record.id, node: <CheckinOutcome record={record} number={index + 1} where={whereOf(record)} underway={underway} onSeeHow={onSeeHow} /> };
    }),
  ];
  items.sort((a, b) => a.at - b.at);
  return (
    <>
      {items.map((item) => (
        <div key={item.key} className="grid gap-3.5">
          {item.node}
        </div>
      ))}
    </>
  );
}
