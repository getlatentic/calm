import { useMemo } from "react";

import { ChatTranscript } from "@/features/content-chat/ChatTranscript";
import { empty, reduce } from "@/features/content-chat/transcript";

import type { ProgressLine } from "../hooks/useDraftingProgress";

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
      className="flex max-h-[28rem] w-full max-w-2xl flex-col gap-3 border border-(--line) bg-(--surface) p-4 text-left"
    >
      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-(--faint)">
        Chat with the agent
      </h3>
      <ChatTranscript transcript={transcript} queued={[]} />
      <p className="border-t border-(--line) pt-2 text-xs text-(--muted)">
        You can message the agent once the plan is saved.
      </p>
    </section>
  );
}
