import { createElement, useEffect, useRef, useState } from "react";

type MathfieldEl = HTMLElement & { value: string };

/**
 * A MathLive WYSIWYG math editor that emits LaTeX via `onChange`. MathLive is
 * browser-only and registers a custom element as a side effect, so it is loaded
 * with a dynamic import inside an effect (MathLive's own guidance for React/SSR).
 * The field is seeded once and left uncontrolled thereafter to avoid caret fights.
 */
export function MathField({
  initialLatex = "",
  onChange,
}: {
  initialLatex?: string;
  onChange: (latex: string) => void;
}) {
  const ref = useRef<MathfieldEl | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void import("mathlive").then((mod) => {
      if (!active) return;
      // Serve glyph fonts from the CDN (the default relative paths 404 under the
      // bundler) and disable keypress sounds.
      mod.MathfieldElement.fontsDirectory = "https://unpkg.com/mathlive@0.110.0/fonts";
      mod.MathfieldElement.soundsDirectory = null;
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const el = ref.current;
    if (!el) return;
    if (initialLatex && el.value !== initialLatex) el.value = initialLatex;
    const handler = () => onChangeRef.current(el.value);
    el.addEventListener("input", handler);
    return () => el.removeEventListener("input", handler);
    // Seed once on ready; uncontrolled thereafter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready) {
    return <div className="px-3 py-2 text-xs text-(--muted)">Loading math editor…</div>;
  }
  return createElement("math-field", {
    ref,
    style: {
      display: "block",
      width: "100%",
      border: "1px solid var(--line-2)",
      padding: "8px 12px",
      fontSize: "1.1rem",
      background: "var(--surface)",
    },
  });
}
