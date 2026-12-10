import { createContext, type ReactNode, useContext } from "react";

import type { PaneStatus } from "../hooks/usePaneNews";

import { useChatLayout } from "../hooks/useChatLayout";
import {
  ChatAlone,
  ChatFoot,
  ChatScroll,
  ChatSection,
  PaneSection,
  PhoneFrame,
  SideBySide,
  TwoTabs,
} from "./ChatLayoutParts";

/** On a phone, a way for the chat to bring what it made into view; null when both are in view. */
const ShowPaneContext = createContext<(() => void) | null>(null);

export const useShowPane = () => useContext(ShowPaneContext);

/**
 * A lesson's chat beside what it makes: side by side on a wide screen, the chat a column she can
 * resize. On a phone they are two tabs, the chat first; `paneStatus` says how what it makes
 * stands, such as Writing or Draft. Without a `pane`, while nothing is made, the chat is shown on
 * its own.
 */
export function ChatLayout({
  header,
  thread,
  composer,
  pane,
  paneLabel,
  paneStatus,
  arriving,
  intro,
}: {
  arriving: boolean;
  composer: ReactNode;
  /** Above the chat, staying put while it scrolls: what the chat is about, and its chats. */
  header?: ReactNode;
  /** Before anything is said: shown with the composer in the middle, then both move to the foot. */
  intro?: ReactNode;
  pane?: ReactNode;
  paneLabel: string;
  paneStatus: PaneStatus;
  thread: ReactNode;
}) {
  const { wide, view, setView, showPane, scope, paneNews, resize } = useChatLayout(arriving, paneStatus);

  const chatUnder = (top: ReactNode) => (
    <ChatSection header={top}>
      <ChatScroll>
        {thread}
        <ChatFoot composer={composer} intro={intro} />
      </ChatScroll>
    </ChatSection>
  );
  if (pane === undefined) {
    return <ChatAlone scope={scope}>{chatUnder(header)}</ChatAlone>;
  }
  const made = <PaneSection label={paneLabel}>{pane}</PaneSection>;

  if (wide) {
    return <SideBySide chat={chatUnder(header)} pane={made} resize={resize} scope={scope} />;
  }
  // On a phone the header names the lesson over both tabs.
  const tabs = {
    scope,
    value: view,
    onChange: setView,
    pane: made,
    chat: chatUnder(null),
    label: { name: paneLabel, news: paneNews },
  };
  return (
    <ShowPaneContext.Provider value={showPane}>
      <PhoneFrame>
        {header}
        <TwoTabs {...tabs} />
      </PhoneFrame>
    </ShowPaneContext.Provider>
  );
}
