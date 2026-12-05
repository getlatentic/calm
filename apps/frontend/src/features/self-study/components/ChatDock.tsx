import type { ReactNode, RefObject } from "react";

import { useChatScroll } from "../hooks/useChatScroll";
import { showsWaiting } from "../services/chatLauncher";
import { ChatFooter, ChatHeader, ChatPanel, CheckinPeek, Launcher, LauncherButton, Messages } from "./ChatDockParts";

type Props = {
  chat: {
    onOpenChange: (open: boolean) => void;
    open: boolean;
    /** A check-in is waiting and the chat is closed: the launcher ripples and a preview shows. */
    waiting: boolean;
  };
  children: ReactNode;
  footer: ReactNode;
  refs: {
    /** The launcher, which the guided tour points to. */
    launcher: RefObject<HTMLDivElement | null>;
    /** The panel, which gaze on it counts as neither on nor away from the lesson. */
    panel: RefObject<HTMLElement | null>;
  };
};

/**
 * The conversation as a round launcher in the corner, always there. It opens a panel over the
 * page, so the lesson never moves; a waiting check-in makes the launcher ripple and shows a
 * one-line preview above it.
 */
export function ChatDock({ chat, refs, footer, children }: Props) {
  const { open, onOpenChange, waiting } = chat;
  const { scroller, content } = useChatScroll(open);
  const peeking = showsWaiting(open, waiting);
  const toggle = () => onOpenChange(!open);

  return (
    <>
      <ChatPanel open={open} panelRef={refs.panel}>
        <ChatHeader onClose={() => onOpenChange(false)} />
        <Messages contentRef={content} scrollerRef={scroller}>
          {children}
        </Messages>
        <ChatFooter>{footer}</ChatFooter>
      </ChatPanel>
      <Launcher launcherRef={refs.launcher}>
        {peeking && <CheckinPeek onClick={() => onOpenChange(true)} />}
        <LauncherButton open={open} waiting={waiting} onToggle={toggle} />
      </Launcher>
    </>
  );
}
