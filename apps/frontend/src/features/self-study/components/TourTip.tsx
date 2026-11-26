import { useLayoutEffect, useState, type RefObject } from "react";

import { Button } from "@/shared/components/ui/button";

interface Props {
  target: RefObject<HTMLElement | null>;
  title: string;
  body: string;
  /** "1 of 2" and so on. */
  count: string;
  /** Under the target (for the panel) or above it (for the corner launcher). */
  place: "below" | "above";
  onDone: () => void;
}

type Box = { top: number; left: number; width: number; height: number };

const GAP = 8;
const TIP_WIDTH = 320;

function boxOf(element: HTMLElement): Box {
  const rect = element.getBoundingClientRect();
  return { top: rect.top - GAP, left: rect.left - GAP, width: rect.width + GAP * 2, height: rect.height + GAP * 2 };
}

/**
 * One step of the guided tour: everything but the target is dimmed, and a short tip sits beside it.
 * The target stays usable, and the tip follows it as the page scrolls or resizes.
 */
export function TourTip({ target, title, body, count, place, onDone }: Props) {
  const [box, setBox] = useState<Box | null>(null);

  useLayoutEffect(() => {
    const element = target.current;
    if (element === null) return;
    const measure = () => setBox(boxOf(element));
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [target]);

  if (box === null) return null;
  const left = Math.max(12, Math.min(box.left + box.width - TIP_WIDTH, window.innerWidth - TIP_WIDTH - 12));
  const position = place === "below" ? { top: box.top + box.height + 12 } : { bottom: window.innerHeight - box.top + 12 };

  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed z-50 rounded-2xl shadow-[0_0_0_9999px_rgba(18,30,41,0.5)] outline-2 outline-white transition-all duration-300 motion-reduce:transition-none"
        style={box}
      />
      <div
        role="dialog"
        aria-label={title}
        data-testid="tour-tip"
        className="fixed z-50 grid w-80 max-w-[calc(100vw-24px)] animate-in gap-2.5 rounded-2xl bg-surface p-4 shadow-2xl duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
        style={{ left, ...position }}
      >
        <p className="font-semibold text-ink">{title}</p>
        <p className="text-sm text-ink-2">{body}</p>
        <div className="flex items-center justify-between">
          <span className="text-xs text-faint">{count}</span>
          <Button size="sm" onClick={onDone} data-testid="tour-tip-done">
            Got it
          </Button>
        </div>
      </div>
    </>
  );
}
