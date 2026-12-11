import type { Edge } from "./resizeStep";

import { RIGHT_PANEL, type WidthBounds } from "./panelWidth";
import { usePanelResize } from "./usePanelResize";

const EDGE_PLACE: Record<Edge, string> = { left: "left-0", right: "right-0" };

type Resizer = {
  /** The column's limits; the right panel's unless given. */
  bounds?: WidthBounds;
  /** Which side of the column the edge is on; the right panel's left unless given. */
  edge?: Edge;
  label?: string;
  onChange: (width: number) => void;
  width: number;
};

/** The edge of a column: drag it to change the column's width, or focus it and use the arrows. */
export function PanelResizer({
  width,
  onChange,
  bounds = RIGHT_PANEL,
  edge = "left",
  label = "Resize the panel",
}: Resizer) {
  const resize = usePanelResize(width, onChange, edge);
  /* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- a focusable separator with aria-valuenow is the WAI-ARIA window splitter, an interactive widget */
  const splitter = (
    <div
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemax={bounds.max}
      aria-valuemin={bounds.min}
      aria-valuenow={width}
      className={`absolute inset-y-0 ${EDGE_PLACE[edge]} z-20 hidden w-1.5 cursor-col-resize touch-none hover:bg-primary/30 focus-visible:bg-primary/40 focus-visible:outline-hidden lg:block`}
      role="separator"
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      onDoubleClick={() => onChange(bounds.initial)}
      onKeyDown={resize.onKeyDown}
      onPointerDown={resize.onPointerDown}
      onPointerMove={resize.onPointerMove}
      onPointerUp={resize.onPointerUp}
    />
  );
  /* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- the splitter ends here */
  return splitter;
}
