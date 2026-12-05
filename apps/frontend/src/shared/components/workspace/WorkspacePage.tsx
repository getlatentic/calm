import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { assertNever } from "@/shared/lib/assertNever";

import { resolvePanelPlace } from "./panelPlace";

/**
 * Where a page's right panel goes. A frame that keeps its own panel column provides it: `null`
 * until the column exists, then the column itself, so moving between pages swaps what is in the
 * column and leaves the column where it is. Outside such a frame it is `undefined`, and the page
 * carries its own column.
 */
export const PanelSlotContext = createContext<HTMLElement | null | undefined>(
  undefined,
);

export const PANEL_COLUMN_CLASS =
  "relative w-full shrink-0 border-t border-border bg-card lg:w-(--panel-width,360px) lg:overflow-y-auto lg:border-l lg:border-t-0";

function PageBody({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-8 sm:py-6">
      {children}
    </div>
  );
}

/** A page inside the teacher shell: the page on the left, the right panel beside it. */
export function WorkspacePage({
  children,
  panel,
}: {
  children: ReactNode;
  panel: ReactNode;
}) {
  const place = resolvePanelPlace(useContext(PanelSlotContext));

  switch (place.kind) {
    case "ownColumn":
      return (
        <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
          <PageBody>{children}</PageBody>
          <aside aria-label="Needs you and agent" className={PANEL_COLUMN_CLASS}>
            {panel}
          </aside>
        </div>
      );
    case "frameColumn": {
      const panelInSlot = place.slot ? createPortal(panel, place.slot) : null;
      return (
        <>
          <PageBody>{children}</PageBody>
          {panelInSlot}
        </>
      );
    }
    default:
      return assertNever(place);
  }
}
