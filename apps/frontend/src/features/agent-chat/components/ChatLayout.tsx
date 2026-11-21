import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import { useChatEntrance } from "../motion/useChatEntrance";

/**
 * A lesson's chat beside what it makes: side by side on a wide screen, and on a phone the chat with
 * what it makes a tap away. `view` names that tap, or is null while there is nothing to see yet.
 */
export function ChatLayout({
  thread,
  composer,
  pane,
  paneLabel,
  view,
  arriving,
}: {
  thread: ReactNode;
  composer: ReactNode;
  pane: ReactNode;
  paneLabel: string;
  view: string | null;
  arriving: boolean;
}) {
  const wide = useMediaQuery(LG_UP);
  const [viewing, setViewing] = useState(false);
  const scope = useRef<HTMLDivElement>(null);
  useChatEntrance(scope, arriving);
  return (
    <div ref={scope} className="grid min-h-0 flex-1 lg:grid-cols-[minmax(22rem,1fr)_minmax(0,1.15fr)]">
      <section aria-label="Chat with the agent" className="flex min-h-0 flex-col lg:border-r">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6">
          {thread}
          {!wide && view ? (
            <Button variant="outline" size="sm" className="self-start" onClick={() => setViewing(true)}>
              {view}
            </Button>
          ) : null}
          <div className="mt-auto">{composer}</div>
        </div>
      </section>
      {wide ? (
        <section data-chat="pane" aria-label={paneLabel} className="min-h-0 overflow-y-auto bg-card px-6 py-6">
          {pane}
        </section>
      ) : (
        <Sheet open={viewing} onOpenChange={setViewing}>
          <SheetContent side="bottom" className="h-[90dvh] overflow-y-auto p-5">
            <SheetTitle className="sr-only">{paneLabel}</SheetTitle>
            {pane}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
