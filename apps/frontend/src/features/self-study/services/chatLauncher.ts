/** What the chat launcher says to a screen reader: close when open, else open, with a note when a check-in waits. */
export function launcherLabel(open: boolean, waiting: boolean): string {
  if (open) {
    return "Close chat";
  }
  return waiting ? "Open chat: a check-in is waiting" : "Open chat";
}

/** A waiting check-in is shown only while the chat is closed. */
export const showsWaiting = (open: boolean, waiting: boolean): boolean => waiting && !open;
