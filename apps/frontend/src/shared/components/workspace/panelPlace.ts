/** Where a page's right panel is drawn: in the page's own column, or in a column its frame keeps (not yet there while `slot` is null). */
export type PanelPlace = { kind: "frameColumn"; slot: HTMLElement | null } | { kind: "ownColumn" };

export function resolvePanelPlace(slot: HTMLElement | null | undefined): PanelPlace {
  if (slot === undefined) {
    return { kind: "ownColumn" };
  }
  return { kind: "frameColumn", slot };
}
