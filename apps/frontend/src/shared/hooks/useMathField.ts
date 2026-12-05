import { useEffect, useRef, useState } from "react";

type MathfieldEl = HTMLElement & { value: string };

const INLINE_STYLE_ID = "lp-inline-math-style";

/**
 * Strip the field's built-in chrome for the inline variant: no menu toggle, and the
 * symbol-keyboard toggle only while the field is focused — so at rest an inline node
 * reads as plain rendered maths.
 */
function ensureInlineStyles() {
  if (document.getElementById(INLINE_STYLE_ID)) {
    return;
  }
  const style = document.createElement("style");
  style.id = INLINE_STYLE_ID;
  style.textContent = `
    math-field.lp-inline-math::part(menu-toggle) { display: none; }
    math-field.lp-inline-math:not(:focus-within)::part(virtual-keyboard-toggle) { display: none; }
  `;
  document.head.appendChild(style);
}

/** Forwards the field's edits to the latest `onChange` and keeps its keystrokes from reaching the host; returns the detach function. */
function attachFieldListeners(
  el: MathfieldEl,
  onChangeRef: { current: (latex: string) => void },
  focusOnMount: boolean,
): () => void {
  const handler = () => onChangeRef.current(el.value);
  el.addEventListener("input", handler);
  // When embedded in the rich-text editor the host must not also act on keystrokes
  // (e.g. Backspace deleting the surrounding node).
  const stop = (event: Event) => event.stopPropagation();
  el.addEventListener("keydown", stop);
  el.addEventListener("keyup", stop);
  if (focusOnMount) {
    el.focus();
  }
  return () => {
    el.removeEventListener("input", handler);
    el.removeEventListener("keydown", stop);
    el.removeEventListener("keyup", stop);
  };
}

/**
 * Loads MathLive, which is browser-only and registers a custom element as a side effect, so it
 * is imported inside an effect (MathLive's own guidance for React/SSR). Once loaded, the field
 * is seeded once and left uncontrolled thereafter to avoid caret fights.
 */
export function useMathField({
  initialLatex,
  onChange,
  focusOnMount,
}: {
  focusOnMount: boolean;
  initialLatex: string;
  onChange: (latex: string) => void;
}) {
  const ref = useRef<MathfieldEl | null>(null);
  const onChangeRef = useRef(onChange);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    let active = true;
    void import("mathlive").then((mod) => {
      if (!active) {
        return;
      }
      // Serve glyph fonts from the CDN (the default relative paths 404 under the
      // bundler) and disable keypress sounds.
      const { MathfieldElement } = mod;
      MathfieldElement.fontsDirectory = "https://unpkg.com/mathlive@0.110.0/fonts";
      MathfieldElement.soundsDirectory = null;
      ensureInlineStyles();
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    const el = ref.current;
    if (!el) {
      return undefined;
    }
    if (initialLatex && el.value !== initialLatex) {
      el.value = initialLatex;
    }
    return attachFieldListeners(el, onChangeRef, focusOnMount);
    // Seed once on ready; uncontrolled thereafter.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seeded once when the field is ready
  }, [ready]);

  return { ref, ready };
}
