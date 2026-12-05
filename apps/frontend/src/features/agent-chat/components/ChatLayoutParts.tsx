import type { ReactNode, Ref } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

export function ChatSection({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Chat with the agent"
      className="flex min-h-0 flex-1 flex-col [--chat-surface:var(--background)] lg:border-r"
    >
      {children}
    </section>
  );
}

export function ChatScroll({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>;
}

/** Before anything is said: the intro and the composer, in the middle. */
function ChatIntro({ children }: { children: ReactNode }) {
  return (
    <div className="my-auto flex flex-col gap-6 pb-10" data-testid="chat-intro">
      {children}
    </div>
  );
}

function StickyComposer({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 mt-auto bg-background pt-2">{children}</div>;
}

/** The foot of the chat: before anything is said, the intro with the composer in the middle; after, the composer alone. */
export function ChatFoot({ intro, composer }: { composer: ReactNode; intro?: ReactNode }) {
  if (intro) {
    return (
      <ChatIntro>
        {intro}
        {composer}
      </ChatIntro>
    );
  }
  return <StickyComposer>{composer}</StickyComposer>;
}

export function PaneSection({ label, children }: { children: ReactNode; label: string }) {
  return (
    <section
      aria-label={label}
      className="min-h-0 flex-1 overflow-y-auto bg-card px-4 py-5 sm:px-6 lg:py-6"
      data-chat="pane"
    >
      {children}
    </section>
  );
}

export function SideBySide({ scope, children }: { children: ReactNode; scope: Ref<HTMLDivElement> }) {
  return (
    <div ref={scope} className="grid min-h-0 flex-1 grid-cols-[minmax(22rem,1fr)_minmax(0,1.15fr)]">
      {children}
    </div>
  );
}

/** On a phone: the chat and what it makes as two tabs, the chat first. */
export function TwoTabs({
  scope,
  value,
  onChange,
  paneLabel,
  paneStatus,
  chat,
  pane,
}: {
  chat: ReactNode;
  onChange: (next: "chat" | "pane") => void;
  pane: ReactNode;
  paneLabel: string;
  paneStatus: null | string;
  scope: Ref<HTMLDivElement>;
  value: "chat" | "pane";
}) {
  return (
    <Tabs
      ref={scope}
      className="min-h-0 flex-1 gap-0"
      value={value}
      onValueChange={(next) => onChange(next as "chat" | "pane")}
    >
      <TabsList className="mx-4 mt-3 grid h-9 w-auto grid-cols-2">
        <TabsTrigger value="chat">Chat</TabsTrigger>
        <TabsTrigger data-testid="chat-pane-tab" value="pane">
          {paneLabel}
          {paneStatus && <span className="font-normal text-muted-foreground">· {paneStatus}</span>}
        </TabsTrigger>
      </TabsList>
      {/* An inactive panel is marked hidden; its flex class would otherwise show it. */}
      <TabsContent className="flex min-h-0 flex-col [&[hidden]]:hidden" value="chat">
        {chat}
      </TabsContent>
      <TabsContent className="flex min-h-0 flex-col [&[hidden]]:hidden" value="pane">
        {pane}
      </TabsContent>
    </Tabs>
  );
}
