import { useRef, useState } from "react";

import { useStoredWidth, type WidthBounds } from "@/shared/components/workspace/panelWidth";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import { useChatEntrance } from "../motion/useChatEntrance";
import { usePaneEntrance } from "../motion/usePaneEntrance";
import { type ChatLayoutView, type PaneStatus, usePaneNews } from "./usePaneNews";

/** The chat beside what it makes: narrow enough to leave the room to the work, wide enough to read. */
export const CHAT_COLUMN: WidthBounds = { key: "chat-column-width", initial: 370, min: 320, max: 480 };

/** Which of the chat and what it made is in view, whether both fit side by side, the chat's width, and the entrance motion's scope. */
export function useChatLayout(arriving: boolean, paneStatus: PaneStatus, paneShown: boolean) {
  const wide = useMediaQuery(LG_UP);
  const [view, setView] = useState<ChatLayoutView>("chat");
  const [chatWidth, setChatWidth] = useStoredWidth(CHAT_COLUMN);
  const scope = useRef<HTMLDivElement>(null);
  useChatEntrance(scope, arriving);
  usePaneEntrance(scope, paneShown);
  return {
    wide,
    view,
    setView,
    showPane: () => setView("pane"),
    showChat: () => setView("chat"),
    scope,
    paneNews: usePaneNews(view, paneStatus),
    resize: { width: chatWidth, onChange: setChatWidth },
  };
}
