import { useState } from "react";

const SKIPPED_KEY = "calm:try:tour-skipped";

function skippedBefore(): boolean {
  try {
    return localStorage.getItem(SKIPPED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Whether the tour card shows: it does until the visitor skips it in this browser, and can be reopened. */
export function useTourCard() {
  const [open, setOpen] = useState(() => !skippedBefore());
  return {
    open,
    skip: () => {
      setOpen(false);
      try {
        localStorage.setItem(SKIPPED_KEY, "1");
      } catch {
        // Without storage the card shows again next visit, which is harmless.
      }
    },
    reopen: () => setOpen(true),
  };
}
