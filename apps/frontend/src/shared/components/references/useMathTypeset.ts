import { type RefObject, useEffect } from "react";

type MathJaxGlobal = {
  startup?: { promise?: Promise<unknown> };
  typesetPromise?: (elements?: Element[]) => Promise<unknown>;
};

/**
 * Typesets the math in `box` when `content` arrives. Source content loads after the page's one-shot
 * MathJax pass, so its `\(…\)` and `\[…\]` must be typeset on arrival. Best effort: if typesetting
 * fails the raw text stays.
 */
export function useMathTypeset(box: RefObject<HTMLElement | null>, content: unknown) {
  useEffect(() => {
    const element = box.current;
    const mathJax = (window as unknown as { MathJax?: MathJaxGlobal }).MathJax;
    if (!content || !element || !mathJax?.typesetPromise) {
      return;
    }
    void (async () => {
      try {
        await mathJax.startup?.promise;
        await mathJax.typesetPromise?.([element]);
      } catch {
        /* Leave the raw text */
      }
    })();
  }, [box, content]);
}
