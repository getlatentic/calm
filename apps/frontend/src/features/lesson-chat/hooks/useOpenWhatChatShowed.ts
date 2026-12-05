import { useEffect, useEffectEvent } from "react";

import type { Line } from "@/features/content-chat/transcript";

import type { Attached } from "../lib/attachments";

import { latestShown } from "../lib/latestShown";

/** What the chat last showed opens beside it, at the version it showed. */
export function useOpenWhatChatShowed(lines: readonly Line[], open: (what: Attached) => void) {
  const shown = latestShown(lines);
  const shownId = shown?.lineId ?? null;
  const openShown = useEffectEvent(() => {
    if (shown) {
      open({ contentId: shown.contentId, version: shown.version });
    }
  });
  useEffect(() => {
    if (shownId !== null) {
      openShown();
    }
  }, [shownId]);
}
