import type { QueryClient } from "@tanstack/react-query";

import type { ServerEvent } from "./sse";

import { withoutFirst } from "./queuedMessages";

const TURN_ENDS = ["turn_done", "turn_failed", "turn_stopped"];

type Reaction = {
  /** The list of chats a finished turn refreshes. */
  chatsKey: readonly unknown[];
  queryClient: Pick<QueryClient, "invalidateQueries">;
  setQueued: (change: (waiting: string[]) => string[]) => void;
};

/** What an event changes outside the transcript: a started message leaves the queue, a finished turn refreshes what it touched. */
export function reactToEvent(event: ServerEvent, { queryClient, chatsKey, setQueued }: Reaction): void {
  if (event.kind === "user_message") {
    const said = typeof event.data.text === "string" ? event.data.text : "";
    setQueued((waiting) => withoutFirst(waiting, said));
  }
  if (event.kind === "turn_done" && event.data.changed !== false) {
    void queryClient.invalidateQueries({ queryKey: ["content"] });
    void queryClient.invalidateQueries({ queryKey: ["plan"] });
    void queryClient.invalidateQueries({ queryKey: ["sessionPlans"] });
  }
  if (TURN_ENDS.includes(event.kind)) {
    void queryClient.invalidateQueries({ queryKey: chatsKey });
  }
}
