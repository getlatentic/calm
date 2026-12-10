import type { ReactNode } from "react";

import { MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import { materialsPaneViewOf, type PaneMaterials, type PaneNavigation } from "../lib/materialsPaneView";
import { MaterialDetail } from "./MaterialDetail";

/**
 * Beside the lesson's chats: the lesson board, or one material opened from it with its page,
 * its versions, and the chat that made each.
 */
export function MaterialsPane({
  shown,
  navigate,
  board,
}: {
  board: ReactNode;
  navigate: PaneNavigation;
  shown: PaneMaterials;
}) {
  const view = materialsPaneViewOf(shown.materials, shown.isLoading, shown.open);
  switch (view.kind) {
    case "board":
      return <>{board}</>;
    case "detail":
      return (
        <MaterialDetail
          at={view}
          chatNameOf={navigate.chatNameOf}
          onBack={navigate.onClose}
          onChange={(version) => navigate.onChange(view.material.contentId, version)}
          onVersion={(version) => navigate.onOpen(view.material.contentId, version)}
        />
      );
    case "loading":
      return <MutedText>Loading the material…</MutedText>;
    default:
      return assertNever(view);
  }
}
