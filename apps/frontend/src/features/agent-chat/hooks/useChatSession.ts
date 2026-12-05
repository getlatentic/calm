import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { classChatsKey } from "../api/classChats";
import { clearHeld, dropHeld, holdMessage, readHeld } from "../lib/heldMessages";

/**
 * The class's chats list a lesson from the moment its agent writes, or is spoken to. Returns what
 * to call after she speaks; the list is also refreshed when the agent starts writing.
 */
export function useChatsRefresh(workspaceId: null | string, writing: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (writing) {
      void queryClient.invalidateQueries({ queryKey: classChatsKey(workspaceId) });
    }
  }, [writing, queryClient, workspaceId]);
  return () => {
    void queryClient.invalidateQueries({ queryKey: classChatsKey(workspaceId) });
  };
}

/** Whether this chat saw the agent write, as opposed to opening on something already there. */
export function useSawWriting(writing: boolean): boolean {
  const [saw, setSaw] = useState(false);
  if (writing && !saw) {
    setSaw(true);
  }
  return saw;
}

/** Runs `start` once, the first time `shouldStart` holds, and never twice. */
export function useStartOnce(shouldStart: boolean, start: () => void) {
  const started = useRef(false);
  const startNow = useEffectEvent(() => {
    started.current = true;
    start();
  });
  useEffect(() => {
    if (shouldStart && !started.current) {
      startNow();
    }
  }, [shouldStart]);
}

/** What she typed while the agent was writing, kept to send into the chat once there is one. */
export function useHeldMessages(lessonPeriodId: string, type?: string) {
  const [held, setHeld] = useState(() => readHeld(lessonPeriodId, type));
  return {
    held,
    hold: (text: string) => setHeld(holdMessage(lessonPeriodId, text, type)),
    unhold: (index: number) => setHeld(dropHeld(lessonPeriodId, index, type)),
    heldSent: () => {
      clearHeld(lessonPeriodId, type);
      setHeld([]);
    },
  };
}
