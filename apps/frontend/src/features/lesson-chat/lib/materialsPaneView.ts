import type { Attached, Material } from "./attachments";
import type { PlanState, ToMake } from "./notMade";

/** Which materials the pane has and which one is open. */
export type PaneMaterials = {
  isLoading: boolean;
  materials: readonly Material[];
  /** The material and version open, if one is. */
  open: Attached | null;
};

/** How the pane moves between the list, one material, and the chat. */
export type PaneNavigation = {
  chatNameOf: (chatId: string) => null | string;
  /** Attach a version of a material to the next message. */
  onChange: (contentId: string, version: number) => void;
  onClose: () => void;
  onOpen: (contentId: string, version: number) => void;
};

/** What the lesson can still have, how to ask for it, and where its plan stands. */
export type PaneMaking = {
  onMake: (item: ToMake) => void;
  planState: PlanState;
  toMake: readonly ToMake[];
};

/** A material open at one version. */
export type OpenMaterial = { material: Material; version: number };

/** What the materials pane shows: a wait, one material opened, or the list of them. */
export type MaterialsPaneView = (OpenMaterial & { kind: "detail" }) | { kind: "list" } | { kind: "loading" };

export function materialsPaneViewOf(
  materials: readonly Material[],
  isLoading: boolean,
  open: Attached | null,
): MaterialsPaneView {
  if (isLoading) {
    return { kind: "loading" };
  }
  const material = open ? materials.find((m) => m.contentId === open.contentId) : undefined;
  if (open && material) {
    return { kind: "detail", material, version: open.version };
  }
  return { kind: "list" };
}

/** What stands in place of the list when nothing is made: and why nothing can be, when it cannot. */
export function nothingMadeText(canMakeMore: boolean): string {
  return canMakeMore
    ? "Nothing is made for this lesson yet."
    : "Nothing is made for this lesson yet. Materials open once its plan is approved.";
}
