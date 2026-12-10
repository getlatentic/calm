import type { QueryClient } from "@tanstack/react-query";

import type { ServerEvent } from "./sse";

import { withoutFirst } from "./queuedMessages";

const TURN_ENDS = ["turn_done", "turn_failed", "turn_stopped"];

type Reaction = {
  /** The list of chats a finished turn refreshes. */
  chatsKey: readonly unknown[];
  queryClient: Pick<QueryClient, "invalidateQueries">;
  setQueued: (change: (waiting: string[]) => string[]) => void;
  /** What a finished tool refreshes; none when nothing shows the work as it goes. */
  workKey: null | readonly unknown[];
};

/** What an event changes outside the transcript: a started message leaves the queue, a finished turn refreshes what it touched. */
export function reactToEvent(event: ServerEvent, { queryClient, chatsKey, setQueued, workKey }: Reaction): void {
  if (event.kind === "user_message") {
    const said = typeof event.data.text === "string" ? event.data.text : "";
    setQueued((waiting) => withoutFirst(waiting, said));
  }
  if (event.kind === "turn_done" && event.data.changed !== false) {
    void queryClient.invalidateQueries({ queryKey: ["content"] });
    void queryClient.invalidateQueries({ queryKey: ["plan"] });
    void queryClient.invalidateQueries({ queryKey: ["sessionPlans"] });
  }
  if (workKey !== null && event.kind === "tool") {
    // A chat's kept events replay all at once when it opens: a read already under way answers them.
    void queryClient.invalidateQueries({ queryKey: workKey }, { cancelRefetch: false });
  }
  if (TURN_ENDS.includes(event.kind)) {
    if (workKey !== null) {
      void queryClient.invalidateQueries({ queryKey: workKey });
    }
    void queryClient.invalidateQueries({ queryKey: chatsKey });
  }
}
