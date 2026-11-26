import { useEffect } from "react";
import type { Session } from "@calm/attention";

/** No pointer, key, wheel or scroll input for this long counts as idle. */
export const IDLE_MS = 30_000;
/** A scroll ends once the page has been still for this long; one event is recorded per scroll. */
const SCROLL_SETTLE_MS = 400;
const INPUT = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * Records what the learner does on the page besides reading, while the lesson runs: leaving and
 * returning to the window, going idle and coming back (with how long), and each scroll with how
 * far it went. The tab itself is handled by the session's visibility context.
 */
export function useInteractionSignals(session: Pick<Session, "noteInteraction">, active: boolean): void {
  useEffect(() => {
    if (!active) return;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let idleSince: number | null = null;
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    let scrolled = 0;
    const lastTop = new WeakMap<EventTarget, number>();

    const goIdle = () => {
      idleSince = Date.now() - IDLE_MS;
      session.noteInteraction("idle", "start");
    };
    const onInput = () => {
      if (idleSince !== null) {
        session.noteInteraction("idle", `end:${Date.now() - idleSince}ms`);
        idleSince = null;
      }
      if (idleTimer !== null) clearTimeout(idleTimer);
      idleTimer = setTimeout(goIdle, IDLE_MS);
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      const top = target instanceof Element ? target.scrollTop : window.scrollY;
      const key = target ?? window;
      scrolled += Math.abs(top - (lastTop.get(key) ?? top));
      lastTop.set(key, top);
      onInput();
      if (scrollTimer !== null) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        if (scrolled > 0) session.noteInteraction("scroll", `${Math.round(scrolled)}px`);
        scrolled = 0;
      }, SCROLL_SETTLE_MS);
    };
    const onBlur = () => session.noteInteraction("window", "left");
    const onFocus = () => session.noteInteraction("window", "back");

    onInput();
    for (const kind of INPUT) window.addEventListener(kind, onInput, { passive: true });
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      if (idleTimer !== null) clearTimeout(idleTimer);
      if (scrollTimer !== null) clearTimeout(scrollTimer);
      for (const kind of INPUT) window.removeEventListener(kind, onInput);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [session, active]);
}
