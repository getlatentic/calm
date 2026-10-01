import { useEffect, useMemo, useState } from "react";

import { ChatTranscript } from "@/features/content-chat/ChatTranscript";
import { empty, reduce } from "@/features/content-chat/transcript";

import type { ProgressLine } from "../hooks/useDraftingProgress";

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
 * The chat with the agent that is drafting the plan, drawn as the plan's chat is, from the
 * moment it starts. A message can be sent once the plan is saved: until then there is no plan
 * for the agent to change.
 */
export function DraftingChat({ events }: { events: readonly ProgressLine[] }) {
  const transcript = useMemo(
    () =>
      events.reduce(
        (state, event) =>
          reduce(state, { seq: event.id, kind: event.kind, data: event.data }),
        empty,
      ),
    [events],
  );
  return (
    <section
      aria-label="Chat with the agent"
      className="flex max-h-[34rem] min-h-[18rem] flex-col border border-(--line) bg-(--surface)"
    >
      <header className="flex items-center justify-between gap-3 border-b border-(--line) px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="h-2 w-2 animate-pulse rounded-full bg-(--accent)"
          />
          <h3 className="text-sm font-semibold text-(--ink)">
            The agent is drafting this plan
          </h3>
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
        From the curriculum and the textbook. It takes a few minutes. You can message the
        agent once the plan is saved.
      </footer>
    </section>
  );
}
