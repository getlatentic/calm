import { useEffect, useMemo, useState } from "react";

import { ChatTranscript } from "./ChatTranscript";
import { empty, reduce } from "./transcript";
import type { ProgressLine } from "./useProgressLines";

/** Seconds as minutes and seconds, such as 2:05. */
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** How long the agent has been at it, counted from when this is shown. */
function Elapsed() {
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

/**
 * What an agent that is writing something does, drawn as a chat is, from the moment it starts.
 * `footer` says what the teacher can do meanwhile.
 */
export function LiveWork({
  events,
  title,
  footer,
}: {
  events: readonly ProgressLine[];
  title: string;
  footer: string;
}) {
  // This is shown only while the agent works, and the progress channel carries no status.
  const transcript = useMemo(
    () => ({
      ...events.reduce(
        (state, event) =>
          reduce(state, { seq: event.id, kind: event.kind, data: event.data }),
        empty,
      ),
      working: true,
    }),
    [events],
  );
  return (
    <section
      aria-label="The agent at work"
      className="flex max-h-[34rem] min-h-[18rem] flex-col border border-(--line) bg-(--surface)"
    >
      <header className="flex items-center justify-between gap-3 border-b border-(--line) px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-2 w-2 animate-pulse rounded-full bg-(--accent)"
          />
          <h3 className="text-sm font-semibold text-(--ink)">{title}</h3>
        </div>
        <span className="text-xs text-(--muted)">
          <Elapsed />
        </span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-4 py-3">
        {events.length === 0 ? (
          <p className="text-sm text-(--muted)">Starting the agent…</p>
        ) : (
          <ChatTranscript transcript={transcript} queued={[]} />
        )}
      </div>
      <footer className="border-t border-(--line) px-4 py-2 text-xs text-(--muted)">
        {footer}
      </footer>
    </section>
  );
}
