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

/** On a phone, a way for the pane to bring the chat back into view, such as after it sends the agent a request; null when both are in view. */
const ShowChatContext = createContext<(() => void) | null>(null);

export const useShowChat = () => useContext(ShowChatContext);

/** The chat's own parts. */
export type ChatParts = {
  composer: ReactNode;
  /** Above the chat, staying put while it scrolls: what the chat is about, and its chats. */
  header?: ReactNode;
  /** Before anything is said: shown with the composer in the middle, then both move to the foot. On a phone it also keeps the pane's tab away. */
  intro?: ReactNode;
  /** Before anything is said: ways to begin, shown under the composer. */
  suggestions?: ReactNode;
  thread: ReactNode;
};

/** What the chat makes, shown beside it; no `content` while nothing is made. */
export type PaneParts = {
  content?: ReactNode;
  label: string;
  status: PaneStatus;
};

/**
 * A lesson's chat beside what it makes: side by side on a wide screen, the chat a column she can
 * resize. On a phone they are two tabs, the chat first; the pane's `status` says how what it makes
 * stands, such as Writing or Draft. Without pane `content`, the chat is shown on its own.
 */
export function ChatLayout({ chat, pane, arriving }: { arriving: boolean; chat: ChatParts; pane: PaneParts }) {
  const { header, thread, composer, intro, suggestions } = chat;
  const { wide, view, setView, showPane, showChat, scope, paneNews, resize } = useChatLayout(
    arriving,
    pane.status,
    pane.content !== undefined,
  );

  const chatUnder = (top: ReactNode) => (
    <ChatSection header={top}>
      <ChatScroll>
        {thread}
        <ChatFoot composer={composer} intro={intro} suggestions={suggestions} />
      </ChatScroll>
    </ChatSection>
  );
  if (pane.content === undefined || (!wide && intro)) {
    return <ChatAlone scope={scope}>{chatUnder(header)}</ChatAlone>;
  }
  const made = <PaneSection label={pane.label}>{pane.content}</PaneSection>;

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
    label: { name: pane.label, news: paneNews },
  };
  return (
    <ShowPaneContext.Provider value={showPane}>
      <ShowChatContext.Provider value={showChat}>
        <PhoneFrame>
          {header}
          <TwoTabs {...tabs} />
        </PhoneFrame>
      </ShowChatContext.Provider>
    </ShowPaneContext.Provider>
  );
}
