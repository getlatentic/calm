import type { Attached, Material } from "./attachments";

/** Which materials the pane has and which one is open. */
export type PaneMaterials = {
  isLoading: boolean;
  materials: readonly Material[];
  /** The material and version open, if one is. */
  open: Attached | null;
};

/** How the pane moves between the board, one material, and the chat. */
export type PaneNavigation = {
  chatNameOf: (chatId: string) => null | string;
  /** Attach a version of a material to the next message. */
  onChange: (contentId: string, version: number) => void;
  onClose: () => void;
  onOpen: (contentId: string, version: number) => void;
};

/** A material open at one version. */
export type OpenMaterial = { material: Material; version: number };

/** What the pane shows: a wait for the material opened, that material, or the lesson board. */
export type MaterialsPaneView = (OpenMaterial & { kind: "detail" }) | { kind: "board" } | { kind: "loading" };

export function materialsPaneViewOf(
  materials: readonly Material[],
  isLoading: boolean,
  open: Attached | null,
): MaterialsPaneView {
  if (open === null) {
    return { kind: "board" };
  }
  if (isLoading) {
    return { kind: "loading" };
  }
  const material = materials.find((m) => m.contentId === open.contentId);
  return material ? { kind: "detail", material, version: open.version } : { kind: "board" };
}
