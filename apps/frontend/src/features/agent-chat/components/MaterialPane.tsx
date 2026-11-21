import { ContentView } from "@/features/content/components/ContentView";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";

import type { useMaterialChat } from "../hooks/useMaterialChat";
import { MadeHeader } from "./ChatParts";

/** The material beside the chat: once made, to read and approve; until then, where it will show. */
export function MaterialPane({ chat }: { chat: ReturnType<typeof useMaterialChat> }) {
  if (chat.phase === "done" && chat.item && chat.made) {
    return (
      <div className="flex flex-col gap-5">
        <MadeHeader
          title={chat.label}
          approved={chat.approved}
          approveLabel={`Approve ${chat.label.toLowerCase()}`}
          onApprove={chat.approve}
          isApproving={chat.isApproving}
          canApprove={!chat.made.read_only}
          openHref={`/app/content/${encodeURIComponent(chat.made.id)}`}
        />
        <ContentView item={chat.item} />
      </div>
    );
  }
  const what = chat.label.toLowerCase();
  const ended = chat.phase === "stopped" || chat.phase === "failed";
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{ended ? "Nothing saved" : `The ${what} will show here`}</EmptyTitle>
        <EmptyDescription>
          {ended ? "Try again from the chat." : chat.phase === "writing" ? "The agent is at work." : chat.hasPlan ? "Once the agent has finished." : "Once the lesson plan is approved."}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
