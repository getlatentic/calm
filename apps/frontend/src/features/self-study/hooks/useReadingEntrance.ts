import { useEffect, useState, type RefObject } from "react";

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
    if (!opened.includes(sessionId)) sessionStorage.setItem(SEEN_KEY, [...opened, sessionId].slice(-20).join(","));
  } catch {
    // Without storage the entrance plays again on a reload, which is harmless.
  }
}

/**
 * The first time a session opens in this tab, it plays in order: the request arrives in the chat,
 * CALM answers, the note slides in, and its sections follow one by one. Returns true once that
 * has finished (at once on a revisit or with reduced motion), so the next step can wait for it.
 */
export function useReadingEntrance(scope: RefObject<HTMLElement | null>, sessionId: string): boolean {
  const [play] = useState(() => !openedBefore(sessionId));
  const [done, setDone] = useState(!play);
  useEffect(() => markOpened(sessionId), [sessionId]);

  useGSAP(
    () => {
      if (!play) return;
      const mm = gsap.matchMedia();
      mm.add({ full: MOTION.full, reduce: MOTION.reduce }, (context) => {
        const timeline = gsap.timeline({ onComplete: () => setDone(true) });
        if (context.conditions?.reduce) {
          timeline.from("[data-enter]", { autoAlpha: 0, duration: 0.15 });
          return;
        }
        timeline
          .from('[data-enter="request"]', { y: 28, autoAlpha: 0, duration: 0.4, ease: "power2.out" })
          .from('[data-enter="reply"]', { y: 12, autoAlpha: 0, duration: 0.35, ease: "power2.out" }, "+=0.35")
          .from('[data-enter="note"]', { x: 56, autoAlpha: 0, duration: 0.55, ease: "power3.out" }, "<0.15")
          .from('[data-enter="section"]', { y: 18, autoAlpha: 0, duration: 0.35, stagger: 0.14, ease: "power2.out" }, "-=0.2");
      });
      return () => mm.revert();
    },
    { scope, dependencies: [play] },
  );
  return done;
}
