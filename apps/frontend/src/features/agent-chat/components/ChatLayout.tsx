import { createContext, useContext, useRef, useState, type ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import { useChatEntrance } from "../motion/useChatEntrance";

/** On a phone, a way for the chat to bring what it made into view; null when both are in view. */
const ShowPaneContext = createContext<(() => void) | null>(null);

export const useShowPane = () => useContext(ShowPaneContext);

type View = "chat" | "pane";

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
  const wide = useMediaQuery(LG_UP);
  const [view, setView] = useState<View>("chat");
  const scope = useRef<HTMLDivElement>(null);
  useChatEntrance(scope, arriving);

  const chat = (
    <section aria-label="Chat with the agent" className="flex min-h-0 flex-1 flex-col [--chat-surface:var(--background)] lg:border-r">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6">
        {thread}
        {intro ? (
          <div className="my-auto flex flex-col gap-6 pb-10" data-testid="chat-intro">
            {intro}
            {composer}
          </div>
        ) : (
          <div className="sticky bottom-0 mt-auto bg-background pt-2">{composer}</div>
        )}
      </div>
    </section>
  );
  const made = (
    <section data-chat="pane" aria-label={paneLabel} className="min-h-0 flex-1 overflow-y-auto bg-card px-4 py-5 sm:px-6 lg:py-6">
      {pane}
    </section>
  );

  if (wide) {
    return (
      <div ref={scope} className="grid min-h-0 flex-1 grid-cols-[minmax(22rem,1fr)_minmax(0,1.15fr)]">
        {chat}
        {made}
      </div>
    );
  }
  return (
    <ShowPaneContext.Provider value={() => setView("pane")}>
      <Tabs ref={scope} value={view} onValueChange={(next) => setView(next as View)} className="min-h-0 flex-1 gap-0">
        <TabsList className="mx-4 mt-3 grid h-9 w-auto grid-cols-2">
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="pane" data-testid="chat-pane-tab">
            {paneLabel}
            {paneStatus ? <span className="font-normal text-muted-foreground">· {paneStatus}</span> : null}
          </TabsTrigger>
        </TabsList>
        {/* An inactive panel is marked hidden; its flex class would otherwise show it. */}
        <TabsContent value="chat" className="flex min-h-0 flex-col [&[hidden]]:hidden">
          {chat}
        </TabsContent>
        <TabsContent value="pane" className="flex min-h-0 flex-col [&[hidden]]:hidden">
          {made}
        </TabsContent>
      </Tabs>
    </ShowPaneContext.Provider>
  );
}
