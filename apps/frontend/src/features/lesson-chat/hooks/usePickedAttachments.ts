import { useEffect, useState } from "react";

import { effectiveAttached, isAttached, toggled, type Attached } from "../lib/attachments";

/** What the next message attaches: what she picked by hand, else the material open beside the chat. */
export function usePickedAttachments(chatId: string, open: Attached | null) {
  const [picked, setPicked] = useState<Attached[] | null>(null);
  const attached = effectiveAttached(picked, open);

  // A new chat follows the open material again.
  useEffect(() => setPicked(null), [chatId]);

  return {
    attached,
    toggleAttached: (item: Attached) => setPicked(toggled(attached, item)),
    /** Attach a version, keeping it if it already is. */
    attach: (item: Attached) => setPicked(isAttached(attached, item) ? attached : toggled(attached, item)),
    clearAttached: () => setPicked([]),
    followOpen: () => setPicked(null),
  };
}
