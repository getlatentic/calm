import { useState } from "react";

export type ChatLayoutView = "chat" | "pane";

/** How what the chat made stands, such as "1 to read"; null for nothing to say, undefined while it is read. */
export type PaneStatus = null | string | undefined;

/**
 * Whether the pane changed while the chat was in view: what it shows when last seen, kept as the
 * pane's status, so a change made while she reads the chat marks the pane's tab. A status not yet
 * known is undefined; the first one known is taken as seen.
 */
export function usePaneNews(view: ChatLayoutView, paneStatus: PaneStatus): boolean {
  const [seen, setSeen] = useState(paneStatus);
  const takeAsSeen = view === "pane" || seen === undefined;
  if (takeAsSeen && seen !== paneStatus) {
    setSeen(paneStatus);
  }
  return !takeAsSeen && seen !== paneStatus;
}
