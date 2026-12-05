import type { Rect, Session } from "@calm/attention";

import { type RefObject, useEffect } from "react";

const NO_REGIONS: readonly RefObject<HTMLElement | null>[] = [];
const ANSWER_FIELDS = "input, textarea, [contenteditable='true']";

const rectOf = (element: Element): Rect => {
  const r = element.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
};

/**
 * Tells the session where the note is on screen and what the learner is doing in it: the rectangle
 * gaze is compared with, whether the note is in view, and whether they are typing an answer. A
 * check-in is never raised while the learner is answering. Gaze on a neutral region (the chat
 * beside the note) counts as neither on the note nor away from it.
 */
export function useContentContext(
  session: Session,
  content: RefObject<HTMLElement | null>,
  neutral: readonly RefObject<HTMLElement | null>[] = NO_REGIONS,
): void {
  useEffect(() => {
    const element = content.current;
    if (element === null) {
      return undefined;
    }
    const update = () => {
      const r = rectOf(element);
      const visible = r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
      const neutralRects = neutral.flatMap((ref) => (ref.current === null ? [] : [rectOf(ref.current)]));
      session.setContext({ contentRect: r, neutralRects, sectionVisible: visible });
    };
    const onFocus = (event: FocusEvent, active: boolean) => {
      if (event.target instanceof Element && event.target.matches(ANSWER_FIELDS)) {
        session.setContext({ answerEntryActive: active });
      }
    };
    const focusIn = (event: FocusEvent) => onFocus(event, true);
    const focusOut = (event: FocusEvent) => onFocus(event, false);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    neutral.forEach((ref) => {
      if (ref.current !== null) {
        observer.observe(ref.current);
      }
    });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    element.addEventListener("focusin", focusIn);
    element.addEventListener("focusout", focusOut);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      element.removeEventListener("focusin", focusIn);
      element.removeEventListener("focusout", focusOut);
    };
  }, [session, content, neutral]);
}
