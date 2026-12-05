import type { RefObject } from "react";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

/**
 * Arriving from Home: her words rise into place, the agent's first line follows, and the plan's
 * pane slides in beside the chat. Only when she has just asked; never on a reload of a chat she is
 * coming back to, and nothing moves when she asks for reduced motion.
 */
export function useChatEntrance(scope: RefObject<HTMLElement | null>, arriving: boolean) {
  useGSAP(
    () => {
      if (!arriving) {
        return undefined;
      }
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .from("[data-chat=ask]", { y: 180, autoAlpha: 0, scale: 0.97, duration: 0.6 })
          .from("[data-chat=intro]", { y: 8, autoAlpha: 0, duration: 0.4 }, "-=0.15")
          .from("[data-chat=pane]", { xPercent: 8, autoAlpha: 0, duration: 0.7, ease: "power3.inOut" }, "-=0.25")
          .from("[data-chat=steps]", { y: 8, autoAlpha: 0, duration: 0.35 }, "-=0.3");
      });
      return () => media.revert();
    },
    { scope, dependencies: [arriving] },
  );
}
