import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { canvasScale, smallerFit, TEXT_FITS } from "./slideStage";

/** The scale that fits the 16:9 canvas inside ``stage``, kept up to date as the stage resizes. */
export function useCanvasScale(stage: RefObject<HTMLElement | null>): number {
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) {
      return undefined;
    }
    const measure = () => setScale(canvasScale(element.clientWidth, element.clientHeight));
    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [stage]);
  return scale;
}

/**
 * The text size at which a slide's ``body`` fits the canvas without scrolling: full size when it
 * fits, else the largest smaller step that does. Mount a slide afresh, by key, to start again.
 */
export function useTextFit(body: RefObject<HTMLElement | null>): number {
  const [fit, setFit] = useState<number>(TEXT_FITS[0]);
  const settled = useRef(false);
  useLayoutEffect(() => {
    const element = body.current;
    if (!element || settled.current) {
      return;
    }
    const overflows = element.scrollHeight > element.clientHeight + 1;
    const next = overflows ? smallerFit(fit) : null;
    if (next === null) {
      settled.current = true;
    } else {
      setFit(next);
    }
  }, [body, fit]);
  return fit;
}
