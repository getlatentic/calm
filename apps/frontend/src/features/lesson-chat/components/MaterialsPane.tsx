import { MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import {
  materialsPaneViewOf,
  type PaneMaking,
  type PaneMaterials,
  type PaneNavigation,
} from "../lib/materialsPaneView";
import { MaterialDetail } from "./MaterialDetail";
import { MaterialsListView } from "./MaterialsListView";

/**
 * The materials of the lesson beside its chats: each with what it is at; one opened shows its
 * page, its versions, and the chat that made each.
 */
export function MaterialsPane({
  shown,
  navigate,
  making,
}: {
  making: PaneMaking;
  navigate: PaneNavigation;
  shown: PaneMaterials;
}) {
  const view = materialsPaneViewOf(shown.materials, shown.isLoading, shown.open);
  switch (view.kind) {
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
    case "list":
      return (
        <MaterialsListView
          making={making}
          materials={shown.materials}
          onChange={navigate.onChange}
          onOpen={navigate.onOpen}
        />
      );
    case "loading":
      return <MutedText>Loading the materials…</MutedText>;
    default:
      return assertNever(view);
  }
}
