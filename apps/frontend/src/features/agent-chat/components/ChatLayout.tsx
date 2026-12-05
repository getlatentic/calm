import { createContext, useContext, type ReactNode } from "react";

import { useChatLayout } from "../hooks/useChatLayout";
import { ChatFoot, ChatScroll, ChatSection, PaneSection, SideBySide, TwoTabs } from "./ChatLayoutParts";

/** On a phone, a way for the chat to bring what it made into view; null when both are in view. */
const ShowPaneContext = createContext<(() => void) | null>(null);

export const useShowPane = () => useContext(ShowPaneContext);

/**
 * A lesson's chat beside what it makes: side by side on a wide screen. On a phone they are two
 * tabs, the chat first; `paneStatus` says how what it makes stands, such as Writing or Draft.
 */
export function ChatLayout({
  thread,
  composer,
  pane,
  paneLabel,
  paneStatus,
  arriving,
  intro,
}: {
  thread: ReactNode;
  composer: ReactNode;
  pane: ReactNode;
  paneLabel: string;
  paneStatus: string | null;
  arriving: boolean;
  /** Before anything is said: shown with the composer in the middle, then both move to the foot. */
  intro?: ReactNode;
}) {
  const { wide, view, setView, showPane, scope } = useChatLayout(arriving);

  const chat = (
    <ChatSection>
      <ChatScroll>
        {thread}
        <ChatFoot intro={intro} composer={composer} />
      </ChatScroll>
    </ChatSection>
  );
  const made = <PaneSection label={paneLabel}>{pane}</PaneSection>;
  const tabs = { scope, value: view, onChange: setView, paneLabel, paneStatus, chat, pane: made };

  if (wide) {
    return (
      <SideBySide scope={scope}>
        {chat}
        {made}
      </SideBySide>
    );
  }
  return (
    <ShowPaneContext.Provider value={showPane}>
      <TwoTabs {...tabs} />
    </ShowPaneContext.Provider>
  );
}
