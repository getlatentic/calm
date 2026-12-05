import { type ReactNode, useRef } from "react";

import { gsap, MOTION, useGSAP } from "./gsap";

/** Its children rise gently into place when it mounts; with reduced motion they simply appear. */
export function Appear({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const box = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION.full, () => {
        gsap.from(box.current, { y: 14, autoAlpha: 0, duration: 0.4, delay, ease: "power2.out" });
      });
      return () => mm.revert();
    },
    { scope: box },
  );
  return (
    <div ref={box} className="grid">
      {children}
    </div>
  );
}
