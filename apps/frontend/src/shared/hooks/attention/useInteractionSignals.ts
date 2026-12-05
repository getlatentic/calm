import type { Session } from "@calm/attention";

import { useEffect } from "react";

/** No pointer, key, wheel or scroll input for this long counts as idle. */
export const IDLE_MS = 30_000;
/** A scroll ends once the page has been still for this long; one event is recorded per scroll. */
const SCROLL_SETTLE_MS = 400;
const INPUT = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;

type Noter = Pick<Session, "noteInteraction">;
type Timer = ReturnType<typeof setTimeout>;

function createIdleTracker(session: Noter) {
  let timer: null | Timer = null;
  let idleSince: null | number = null;
  const goIdle = () => {
    idleSince = Date.now() - IDLE_MS;
    session.noteInteraction("idle", "start");
  };
  const onInput = () => {
    if (idleSince !== null) {
      session.noteInteraction("idle", `end:${Date.now() - idleSince}ms`);
      idleSince = null;
    }
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(goIdle, IDLE_MS);
  };
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
  };
  return { onInput, stop };
}

function createScrollTracker(session: Noter, onInput: () => void) {
  let timer: null | Timer = null;
  let scrolled = 0;
  const lastTop = new WeakMap<EventTarget, number>();
  const settle = () => {
    if (scrolled > 0) session.noteInteraction("scroll", `${Math.round(scrolled)}px`);
    scrolled = 0;
  };
  const onScroll = (event: Event) => {
    const { target } = event;
    const top = target instanceof Element ? target.scrollTop : window.scrollY;
    const key = target ?? window;
    scrolled += Math.abs(top - (lastTop.get(key) ?? top));
    lastTop.set(key, top);
    onInput();
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(settle, SCROLL_SETTLE_MS);
  };
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
  };
  return { onScroll, stop };
}

function attachInteractionSignals(session: Noter): () => void {
  const idle = createIdleTracker(session);
  const scroll = createScrollTracker(session, idle.onInput);
  const onBlur = () => session.noteInteraction("window", "left");
  const onFocus = () => session.noteInteraction("window", "back");

  idle.onInput();
  INPUT.forEach((kind) => window.addEventListener(kind, idle.onInput, { passive: true }));
  window.addEventListener("scroll", scroll.onScroll, { capture: true, passive: true });
  window.addEventListener("blur", onBlur);
  window.addEventListener("focus", onFocus);
  return () => {
    idle.stop();
    scroll.stop();
    INPUT.forEach((kind) => window.removeEventListener(kind, idle.onInput));
    window.removeEventListener("scroll", scroll.onScroll, { capture: true });
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("focus", onFocus);
  };
}

/**
 * Records what the learner does on the page besides reading, while the lesson runs: leaving and
 * returning to the window, going idle and coming back (with how long), and each scroll with how
 * far it went. The tab itself is handled by the session's visibility context.
 */
export function useInteractionSignals(session: Noter, active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    return attachInteractionSignals(session);
  }, [session, active]);
}
