import { useEffect, useEffectEvent } from "react";

import type { Transcript } from "@/features/content-chat/transcript";

import type { Attached } from "../lib/attachments";

import { latestShown } from "../lib/latestShown";

/** What the chat shows while she watches opens beside it, at the version it showed. */
export function useOpenWhatChatShowed(transcript: Transcript, open: (what: Attached) => void) {
  const shown = latestShown(transcript);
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
