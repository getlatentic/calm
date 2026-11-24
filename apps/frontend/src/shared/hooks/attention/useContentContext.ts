import { useEffect, type RefObject } from "react";
import type { Session } from "@calm/attention";

const ANSWER_FIELDS = "input, textarea, [contenteditable='true']";

/**
 * Tells the session where the note is on screen and what the learner is doing in it: the rectangle
 * gaze is compared with, whether the note is in view, and whether they are typing an answer. A
 * check-in is never raised while the learner is answering.
 */
export function useContentContext(session: Session, content: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = content.current;
    if (element === null) return;
    const update = () => {
      const r = element.getBoundingClientRect();
      const visible = r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
      session.setContext({ contentRect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, sectionVisible: visible });
    };
    const onFocus = (event: FocusEvent, active: boolean) => {
      if (event.target instanceof Element && event.target.matches(ANSWER_FIELDS)) session.setContext({ answerEntryActive: active });
    };
    const focusIn = (event: FocusEvent) => onFocus(event, true);
    const focusOut = (event: FocusEvent) => onFocus(event, false);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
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
  }, [session, content]);
}
