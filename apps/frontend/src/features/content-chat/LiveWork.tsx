import { type ReactNode, useEffect, useMemo, useState } from "react";

import type { ProgressLine } from "./useProgressLines";

import { ChatTranscript } from "./ChatTranscript";
import { PanelBody, PanelClock, PanelFooter, PanelHeader, PanelLayout, PanelTitle, StatusDot, StatusHeading, ThreadPanel, WorkEmpty } from "./LivePanel";
import { empty, reduce, type Transcript } from "./transcript";

/** Seconds as minutes and seconds, such as 2:05. */
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** How long the agent has been at it, counted from when this is shown. */
export function Elapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{clock(seconds)}</span>;
}

/** The transcript of an agent's work from the lines of its progress. A `stopped` agent is idle. */
function useLiveTranscript(events: readonly ProgressLine[], stopped: boolean) {
  // The progress channel carries no status: an agent that has not stopped is at work.
  return useMemo(
    () => ({
      ...events.reduce(
        (state, event) =>
          reduce(state, { seq: event.id, kind: event.kind, data: event.data }),
        empty,
      ),
      working: !stopped,
    }),
    [events, stopped],
  );
}

/** What the agent thought, said and did, without the line saying it is at work. */
export function WorkLog({ events }: { events: readonly ProgressLine[] }) {
  const transcript = useLiveTranscript(events, false);
  if (events.length === 0) return null;
  return <ChatTranscript queued={[]} transcript={transcript} />;
}

function ThreadStatus({ stopped }: { stopped: boolean }) {
  if (stopped) return <>Stopped</>;
  return (
    <>
      Working · <Elapsed />
    </>
  );
}

function TranscriptOrEmpty({
  events,
  transcript,
  empty: placeholder,
}: {
  empty: ReactNode;
  events: readonly ProgressLine[];
  transcript: Transcript;
}) {
  if (events.length === 0) return <>{placeholder}</>;
  return <ChatTranscript queued={[]} transcript={transcript} />;
}

/**
 * An agent's work as a thread, for a panel: a line saying it is at work, then what it thought,
 * said and did.
 */
export function LiveThread({
  events,
  stopped = false,
}: {
  events: readonly ProgressLine[];
  stopped?: boolean;
}) {
  const transcript = useLiveTranscript(events, stopped);
  return (
    <ThreadPanel>
      <StatusHeading>
        <StatusDot stopped={stopped} />
        <ThreadStatus stopped={stopped} />
      </StatusHeading>
      <TranscriptOrEmpty empty={null} events={events} transcript={transcript} />
    </ThreadPanel>
  );
}

/**
 * What an agent that is writing something does, drawn as a chat is, from the moment it starts.
 * `footer` says what the teacher can do meanwhile. A `stopped` agent is no longer at work: the
 * panel keeps what it did, and `footer` says why it stopped.
 */
export function LiveWork({
  events,
  title,
  footer,
  stopped = false,
}: {
  events: readonly ProgressLine[];
  footer: string;
  stopped?: boolean;
  title: string;
}) {
  const transcript = useLiveTranscript(events, stopped);
  const showClock = !stopped;
  return (
    <PanelLayout>
      <PanelHeader>
        <PanelTitle stopped={stopped}>{title}</PanelTitle>
        {showClock && (
          <PanelClock>
            <Elapsed />
          </PanelClock>
        )}
      </PanelHeader>
      <PanelBody>
        <TranscriptOrEmpty empty={<WorkEmpty />} events={events} transcript={transcript} />
      </PanelBody>
      <PanelFooter stopped={stopped}>{footer}</PanelFooter>
    </PanelLayout>
  );
}
