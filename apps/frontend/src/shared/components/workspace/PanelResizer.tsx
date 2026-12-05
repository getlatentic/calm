import { DEFAULT_PANEL_WIDTH, MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from "./panelWidth";
import { usePanelResize } from "./usePanelResize";

/** The edge of the right panel: drag it to change the panel's width, or focus it and use the arrows. */
export function PanelResizer({
  width,
  onChange,
}: {
  onChange: (width: number) => void;
  width: number;
}) {
  const resize = usePanelResize(width, onChange);
  /* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- a focusable separator with aria-valuenow is the WAI-ARIA window splitter, an interactive widget */
  const splitter = (
    <div
      aria-label="Resize the panel"
      aria-orientation="vertical"
      aria-valuemax={MAX_PANEL_WIDTH}
      aria-valuemin={MIN_PANEL_WIDTH}
      aria-valuenow={width}
      className="absolute inset-y-0 left-0 z-20 hidden w-1.5 cursor-col-resize touch-none hover:bg-primary/30 focus-visible:bg-primary/40 focus-visible:outline-hidden lg:block"
      role="separator"
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      onDoubleClick={() => onChange(DEFAULT_PANEL_WIDTH)}
      onKeyDown={resize.onKeyDown}
      onPointerDown={resize.onPointerDown}
      onPointerMove={resize.onPointerMove}
      onPointerUp={resize.onPointerUp}
    />
  );
  /* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- the splitter ends here */
  return splitter;
}
