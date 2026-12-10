import { useState } from "react";

import { clearHeld, dropHeld, holdMessage, readHeld } from "../lib/heldMessages";

/** Whether this chat saw the agent write, as opposed to opening on something already there. */
export function useSawWriting(writing: boolean): boolean {
  const [saw, setSaw] = useState(false);
  if (writing && !saw) {
    setSaw(true);
  }
  return saw;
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
