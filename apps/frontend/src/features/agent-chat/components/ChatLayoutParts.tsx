import type { ReactNode, Ref } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { PanelResizer } from "@/shared/components/workspace/PanelResizer";

import { CHAT_COLUMN } from "../hooks/useChatLayout";

export function ChatSection({ header, children }: { children: ReactNode; header?: ReactNode }) {
  return (
    <section
      aria-label="Chat with the agent"
      className="flex min-h-0 flex-1 flex-col bg-card [--chat-surface:var(--card)] lg:border-r"
    >
      {header}
      {children}
    </section>
  );
}

export function ChatScroll({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6" data-chat="scroll">
      {children}
    </div>
  );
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
  return <div className="sticky bottom-0 mt-auto bg-(--chat-surface) pt-2">{children}</div>;
}

/** The foot of the chat: before anything is said, the intro, the composer and what to try, in the middle; after, the composer alone. */
export function ChatFoot({
  intro,
  composer,
  suggestions,
}: {
  composer: ReactNode;
  intro?: ReactNode;
  suggestions?: ReactNode;
}) {
  if (intro) {
    return (
      <ChatIntro>
        {intro}
        {composer}
        {suggestions}
      </ChatIntro>
    );
  }
  return <StickyComposer>{composer}</StickyComposer>;
}

export function PaneSection({ label, children }: { children: ReactNode; label: string }) {
  return (
    <section
      aria-label={label}
      className="min-h-0 flex-1 overflow-y-auto bg-background px-4 py-5 sm:px-6 lg:py-6"
      data-chat="pane"
    >
      {children}
    </section>
  );
}

/**
 * The pane's title strip: white, across the pane's full width and level with the chat's header,
 * staying put while the pane scrolls. It undoes the pane's padding, which is set just above; a sticky box keeps
 * to that padding, so it sticks as far up as the padding reaches.
 */
export function PaneBar({ children }: { children: ReactNode }) {
  return (
    <header className="sticky -top-5 z-20 -mx-4 -mt-5 mb-4 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2 sm:-mx-6 sm:px-6 lg:-top-6 lg:-mt-6">
      {children}
    </header>
  );
}

/**
 * The chat on its own, while there is nothing beside it to show. The surface and header span the
 * screen; only the messages and the composer keep a reading width, by padding the scroller in
 * from both sides.
 */
export function ChatAlone({ scope, children }: { children: ReactNode; scope: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={scope}
      className="flex min-h-0 w-full flex-1 flex-col [&_[data-chat=scroll]]:px-[max(1rem,calc((100%-48rem)/2))] lg:[&>section]:border-r-0"
    >
      {children}
    </div>
  );
}

type ColumnWidth = { onChange: (width: number) => void; width: number };

/** The chat as a column she can resize, and what it made filling the rest. */
export function SideBySide({
  scope,
  chat,
  pane,
  resize,
}: {
  chat: ReactNode;
  pane: ReactNode;
  resize: ColumnWidth;
  scope: Ref<HTMLDivElement>;
}) {
  const columns = { gridTemplateColumns: `${resize.width}px minmax(0, 1fr)` };
  return (
    <div ref={scope} className="grid min-h-0 flex-1" style={columns}>
      <div className="relative flex min-h-0 min-w-0 flex-col">
        {chat}
        <PanelResizer bounds={CHAT_COLUMN} edge="right" label="Resize the chat" {...resize} />
      </div>
      {pane}
    </div>
  );
}

/** A small dot on the pane's tab: it changed while the chat was in view. */
function NewsDot() {
  return <span aria-label="New" className="size-1.5 rounded-full bg-primary" role="img" />;
}

/** The pane's tab: its name, and whether it changed since she last looked. */
type PaneTabLabel = { name: string; news: boolean };

/** Plain tabs on a rule: the one in view is underlined, and a focused one is shaded rather than framed. */
const TAB =
  "rounded-none text-[13px] focus-visible:border-transparent focus-visible:bg-muted/60 focus-visible:ring-0 focus-visible:outline-0 group-data-horizontal/tabs:after:bottom-0";

/** On a phone: the header over the two tabs. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-card">{children}</div>;
}

/** On a phone: the chat and what it makes as two tabs, the chat first. */
export function TwoTabs({
  scope,
  value,
  onChange,
  label,
  chat,
  pane,
}: {
  chat: ReactNode;
  label: PaneTabLabel;
  onChange: (next: "chat" | "pane") => void;
  pane: ReactNode;
  scope: Ref<HTMLDivElement>;
  value: "chat" | "pane";
}) {
  return (
    <Tabs
      ref={scope}
      className="min-h-0 min-w-0 flex-1 gap-0"
      value={value}
      onValueChange={(next) => onChange(next as "chat" | "pane")}
    >
      <TabsList className="grid h-10 w-full grid-cols-2 gap-0 rounded-none border-b p-0" variant="line">
        <TabsTrigger className={TAB} value="chat">
          Chat
        </TabsTrigger>
        <TabsTrigger className={TAB} data-testid="chat-pane-tab" value="pane">
          {label.name}
          {label.news && <NewsDot />}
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
