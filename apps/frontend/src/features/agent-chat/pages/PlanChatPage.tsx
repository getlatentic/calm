import { useRef, useState } from "react";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import { PlanComposer, PlanThread } from "../components/PlanThread";
import { PlanPane } from "../components/PlanPane";
import { usePlanChat } from "../hooks/usePlanChat";
import { readAsk } from "../lib/chatRequest";
import { useChatEntrance } from "../motion/useChatEntrance";

/**
 * ``/app/lessons/:id/chat``: a lesson's chat with the agent about its plan, the plan beside it on a
 * wide screen and a tap away on a phone.
 */
export function PlanChatPage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const chat = usePlanChat(lessonPeriodId);
  const wide = useMediaQuery(LG_UP);
  const [viewing, setViewing] = useState(false);
  const scope = useRef<HTMLDivElement>(null);
  // Read once: she has just asked on Home, so the chat arrives with motion.
  const [arriving] = useState(() => readAsk(lessonPeriodId)?.start === true);
  useChatEntrance(scope, arriving && !chat.isLoading);

  if (chat.isLoading) return <PageSkeleton label="Opening the chat" className="p-6" />;
  return (
    <div ref={scope} className="grid min-h-0 flex-1 lg:grid-cols-[minmax(22rem,1fr)_minmax(0,1.15fr)]">
      <section aria-label="Chat with the agent" className="flex min-h-0 flex-col lg:border-r">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6">
          <PlanThread chat={chat} />
          {!wide && (chat.phase === "writing" || chat.phase === "done") ? (
            <Button variant="outline" size="sm" className="self-start" onClick={() => setViewing(true)}>
              {chat.phase === "writing" ? "Watch the plan being written" : "View the plan"}
            </Button>
          ) : null}
          <div className="mt-auto">
            <PlanComposer chat={chat} />
          </div>
        </div>
      </section>
      {wide ? (
        <section data-chat="pane" aria-label="The plan" className="min-h-0 overflow-y-auto bg-card px-6 py-6">
          <PlanPane chat={chat} />
        </section>
      ) : (
        <Sheet open={viewing} onOpenChange={setViewing}>
          <SheetContent side="bottom" className="h-[90dvh] overflow-y-auto p-5">
            <SheetTitle className="sr-only">The plan</SheetTitle>
            <PlanPane chat={chat} />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
