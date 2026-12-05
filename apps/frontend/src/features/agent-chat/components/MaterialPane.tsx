import type { ReactElement } from "react";

import { ContentView } from "@/features/content/components/ContentView";
import { assertNever } from "@/shared/lib/assertNever";

import type { useMaterialChat } from "../hooks/useMaterialChat";

import { madeHeaderFacts, materialPaneView } from "../lib/chatViews";
import { EmptyPane, MadePaneLayout } from "./ChatCards";
import { MadeHeader } from "./ChatParts";

/** The material beside the chat: once made, to read and approve; until then, where it will show. */
export function MaterialPane({ chat }: { chat: ReturnType<typeof useMaterialChat> }): ReactElement {
  const view = materialPaneView({ phase: chat.phase, label: chat.label, item: chat.item, made: chat.made });
  switch (view.kind) {
    case "empty":
      return <EmptyPane description={view.description} title={view.title} />;
    case "made": {
      const facts = madeHeaderFacts(chat.label, view.made);
      const approval = {
        approved: chat.approved,
        label: facts.approveLabel,
        canApprove: facts.canApprove,
        isApproving: chat.isApproving,
        onApprove: chat.approve,
      };
      return (
        <MadePaneLayout>
          <MadeHeader approval={approval} openHref={facts.openHref} title={chat.label} />
          <ContentView item={view.item} />
        </MadePaneLayout>
      );
    }
    default:
      return assertNever(view);
  }
}
