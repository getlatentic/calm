import { useState } from "react";

/**
 * Whether the session data is open, and how many finished check-ins have come since the learner
 * last looked at it, for the "1 new" count beside the link.
 */
export function useSessionDataToggle(finished: number) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const show = (next: boolean) => {
    setOpen(next);
    setSeen(finished);
  };
  return { open, unseen: open ? 0 : Math.max(0, finished - seen), show };
}
