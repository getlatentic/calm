import { type RefObject, useLayoutEffect, useState } from "react";

import { SPOTLIGHT_GAP, type TargetBox } from "../services/tipPlacement";

function boxOf(element: HTMLElement): TargetBox {
  const rect = element.getBoundingClientRect();
  return {
    top: rect.top - SPOTLIGHT_GAP,
    left: rect.left - SPOTLIGHT_GAP,
    width: rect.width + SPOTLIGHT_GAP * 2,
    height: rect.height + SPOTLIGHT_GAP * 2,
  };
}

/** Where the target is on screen, kept current as the page scrolls or resizes; null until it is measured. */
export function useTargetBox(target: RefObject<HTMLElement | null>) {
  const [box, setBox] = useState<null | TargetBox>(null);

  useLayoutEffect(() => {
    const element = target.current;
    if (element === null) {
      return undefined;
    }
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

  return box;
}
