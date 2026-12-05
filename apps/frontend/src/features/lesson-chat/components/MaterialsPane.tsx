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
  shown: PaneMaterials;
  navigate: PaneNavigation;
  making: PaneMaking;
}) {
  const view = materialsPaneViewOf(shown.materials, shown.isLoading, shown.open);
  switch (view.kind) {
    case "loading":
      return <MutedText>Loading the materials…</MutedText>;
    case "detail":
      return (
        <MaterialDetail
          at={view}
          chatNameOf={navigate.chatNameOf}
          onVersion={(version) => navigate.onOpen(view.material.contentId, version)}
          onBack={navigate.onClose}
          onChange={(version) => navigate.onChange(view.material.contentId, version)}
        />
      );
    case "list":
      return (
        <MaterialsListView
          materials={shown.materials}
          making={making}
          onOpen={navigate.onOpen}
          onChange={navigate.onChange}
        />
      );
    default:
      return assertNever(view);
  }
}
