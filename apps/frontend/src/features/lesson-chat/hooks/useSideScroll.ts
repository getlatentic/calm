import { useEffect, useState } from "react";

import { scrollRoom, scrollStep } from "../lib/sideScroll";

const NO_ROOM = { back: false, forward: false };

/** A box that scrolls sideways, handed over by `watch`: whether there is more on each side, and a press to move there. */
export function useSideScroll() {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [room, setRoom] = useState(NO_ROOM);

  useEffect(() => {
    if (!box) {
      return undefined;
    }
    const measure = () => setRoom(scrollRoom(box));
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(box);
    // The box keeps its width while rows and steps arrive; its content is what grows.
    if (box.firstElementChild) {
      resized.observe(box.firstElementChild);
    }
    box.addEventListener("scroll", measure, { passive: true });
    return () => {
      resized.disconnect();
      box.removeEventListener("scroll", measure);
    };
  }, [box]);

  const move = (direction: -1 | 1) =>
    box?.scrollBy({ left: direction * scrollStep(box.clientWidth), behavior: "smooth" });
  return { watch: setBox, room, back: () => move(-1), forward: () => move(1) };
}
