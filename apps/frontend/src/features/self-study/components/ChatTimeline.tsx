import type { LessonManifest } from "@calm/attention";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import { assertNever } from "@/shared/lib/assertNever";

import { chatTimeline, type TimelineEntry } from "../services/chatTimeline";
import { TimelineItem } from "./ChatLines";
import { CheckinOutcome } from "./checkin/CheckinOutcome";
import { NoteExchange, type Exchange } from "./NoteQuestions";

type Props = {
  history: {
    exchanges: readonly Exchange[];
    checkins: readonly CheckinRecord[];
    manifest: LessonManifest;
    /** The support under way in the note, which belongs to the latest check-in. */
    strategy: StrategyInNote | null;
    reflecting: boolean;
  };
  onSeeHow: () => void;
}

function TimelineRow({ entry, onSeeHow }: { entry: TimelineEntry; onSeeHow: () => void }) {
  switch (entry.kind) {
    case "question":
      return <NoteExchange exchange={entry.exchange} />;
    case "checkin":
      return <CheckinOutcome record={entry.record} number={entry.number} where={entry.where} underway={entry.underway} onSeeHow={onSeeHow} />;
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
