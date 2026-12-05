import type { LessonManifest } from "@calm/attention";

import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import { assertNever } from "@/shared/lib/assertNever";

import { chatTimeline, type TimelineEntry } from "../services/chatTimeline";
import { TimelineItem } from "./ChatLines";
import { CheckinOutcome } from "./checkin/CheckinOutcome";
import { type Exchange, NoteExchange } from "./NoteQuestions";

type Props = {
  history: {
    checkins: readonly CheckinRecord[];
    exchanges: readonly Exchange[];
    manifest: LessonManifest;
    reflecting: boolean;
    /** The support under way in the note, which belongs to the latest check-in. */
    strategy: null | StrategyInNote;
  };
  onSeeHow: () => void;
};

function TimelineRow({ entry, onSeeHow }: { entry: TimelineEntry; onSeeHow: () => void }) {
  switch (entry.kind) {
    case "checkin":
      return (
        <CheckinOutcome
          number={entry.number}
          record={entry.record}
          underway={entry.underway}
          where={entry.where}
          onSeeHow={onSeeHow}
        />
      );
    case "question":
      return <NoteExchange exchange={entry.exchange} />;
    default:
      return assertNever(entry);
  }
}

/**
 * The questions about the note and the finished check-ins, in the order they happened, so the
 * chat reads as one conversation rather than two lists.
 */
export function ChatTimeline({ history, onSeeHow }: Props) {
  const entries = chatTimeline(history);
  return (
    <>
      {entries.map((entry) => (
        <TimelineItem key={entry.key}>
          <TimelineRow entry={entry} onSeeHow={onSeeHow} />
        </TimelineItem>
      ))}
    </>
  );
}
