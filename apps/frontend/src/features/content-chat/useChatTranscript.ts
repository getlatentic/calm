import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useReducer, useState } from "react";

import type { ServerEvent } from "./sse";

import { type ChatSource, contentChats } from "./chatApi";
import { reactToEvent } from "./chatEvents";
import { withoutLast } from "./queuedMessages";
import { followWithReconnect } from "./reconnect";
import { empty, reduce, type Transcript } from "./transcript";

type Action = { event: ServerEvent; type: "event" } | { type: "reset" };

const step = (state: Transcript, action: Action): Transcript =>
  action.type === "reset" ? empty : reduce(state, action.event);

/** The messages sent and not yet started by the agent, shown as queued. */
function useQueuedMessages() {
  const [queued, setQueued] = useState<string[]>([]);
  const addQueued = useCallback((text: string) => setQueued((waiting) => [...waiting, text]), []);
  const dropQueued = useCallback((text: string) => setQueued((waiting) => withoutLast(waiting, text)), []);
  const clearQueued = useCallback(() => setQueued([]), []);
  return { queued, setQueued, addQueued, dropQueued, clearQueued };
}

/**
 * A chat (on content, or on a lesson, by `source`) as it happens: its kept events replayed, then what comes next, drawn as it arrives. A
 * dropped connection is followed again from the last kept event, so nothing is missed or
 * repeated. A message sent and not yet started is shown as queued.
 */
export function useChatTranscript(scopeId: string, chatId: null | string, source: ChatSource = contentChats) {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(step, empty);
  const { setQueued, ...shown } = useQueuedMessages();

  useEffect(() => {
    dispatch({ type: "reset" });
    setQueued([]);
    if (chatId === null) {
      return undefined;
    }
    const controller = new AbortController();
    const reaction = {
      queryClient,
      chatsKey: source.chatsKey(scopeId),
      setQueued,
      workKey: source.workKey?.(scopeId) ?? null,
    };
    followWithReconnect({
      follow: (after, onEvent) => source.follow(scopeId, chatId, after, controller.signal, onEvent),
      signal: controller.signal,
      onEvent: (event) => {
        reactToEvent(event, reaction);
        dispatch({ type: "event", event });
      },
    });
    return () => controller.abort();
  }, [scopeId, chatId, source, queryClient, setQueued]);

  return { transcript: state, ...shown };
}
