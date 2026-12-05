import { useRef, useState } from "react";

import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import { useChatEntrance } from "../motion/useChatEntrance";

export type ChatLayoutView = "chat" | "pane";

/** Which of the chat and what it made is in view, whether both fit side by side, and the entrance motion's scope. */
export function useChatLayout(arriving: boolean) {
  const wide = useMediaQuery(LG_UP);
  const [view, setView] = useState<ChatLayoutView>("chat");
  const scope = useRef<HTMLDivElement>(null);
  useChatEntrance(scope, arriving);
  return { wide, view, setView, showPane: () => setView("pane"), scope };
}
