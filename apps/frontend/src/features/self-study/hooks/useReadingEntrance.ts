import { type RefObject, useEffect, useState } from "react";

import { gsap, MOTION, useGSAP } from "@/shared/lib/motion/gsap";

const SEEN_KEY = "calm:self-study:opened";

function openedBefore(sessionId: string): boolean {
  try {
    return (sessionStorage.getItem(SEEN_KEY) ?? "").split(",").includes(sessionId);
  } catch {
    return true;
  }
}

function markOpened(sessionId: string): void {
  try {
    const opened = (sessionStorage.getItem(SEEN_KEY) ?? "").split(",").filter(Boolean);
    if (!opened.includes(sessionId)) {
      sessionStorage.setItem(SEEN_KEY, [...opened, sessionId].slice(-20).join(","));
    }
  } catch {
    // Without storage the entrance plays again on a reload, which is harmless.
  }
}

/**
 * The first time a session opens in this tab, its start screen plays in: the title, then each
 * section row, then focus support. When the lesson starts, its sections rise in one by one.
 * Reduced motion shows both at once.
 */
export function useReadingEntrance(scope: RefObject<HTMLElement | null>, sessionId: string, started: boolean): void {
  const [play] = useState(() => !openedBefore(sessionId));
  useEffect(() => markOpened(sessionId), [sessionId]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION.full, () => {
        if (!started && play) {
          gsap.from('[data-enter="start"]', { y: 16, autoAlpha: 0, duration: 0.4, stagger: 0.08, ease: "power2.out" });
        }
        if (started) {
          gsap.from('[data-enter="section"]', {
            y: 18,
            autoAlpha: 0,
            duration: 0.35,
            stagger: 0.12,
            ease: "power2.out",
          });
        }
      });
      return () => mm.revert();
    },
    { scope, dependencies: [play, started] },
  );
}
