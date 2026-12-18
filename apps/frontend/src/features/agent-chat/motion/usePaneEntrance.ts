import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { type RefObject, useRef } from "react";

gsap.registerPlugin(useGSAP);

/**
 * The pane beside the chat slides in and fades up when it first appears in a chat she is already
 * in, such as when the plan starts to be written. A pane there from the start is not animated, and
 * nothing moves when she asks for reduced motion.
 */
export function usePaneEntrance(scope: RefObject<HTMLElement | null>, paneShown: boolean) {
  const wasShown = useRef(paneShown);
  useGSAP(
    () => {
      const appeared = paneShown && !wasShown.current;
      wasShown.current = paneShown;
      if (!appeared) {
        return undefined;
      }
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-chat=pane]", { xPercent: 6, autoAlpha: 0, duration: 0.9, ease: "power3.out" });
      });
      return () => media.revert();
    },
    { scope, dependencies: [paneShown] },
  );
}
