import { useRef, useState } from "react";

import { MarkdownMath } from "./MarkdownMath";
import { MathField } from "./MathField";

const fieldClass =
  "w-full border border-(--line-2) bg-(--surface) px-3 py-2 text-sm text-(--ink) outline-none focus:border-(--accent)";

/**
 * A content field for prose mixed with mathematics. The teacher writes Markdown +
 * `$LaTeX$` (the format generated packs use); an "Insert equation" button opens a
 * MathLive WYSIWYG editor that drops `$<latex>$` at the caret, and a live KaTeX
 * preview shows the formatted result so they don't have to read raw LaTeX.
 */
export function MathTextArea({
  value,
  onChange,
  rows = 3,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [latex, setLatex] = useState("");

  const insert = () => {
    const trimmed = latex.trim();
    if (!trimmed) {
      setOpen(false);
      return;
    }
    const ta = taRef.current;
    const start = ta?.selectionStart ?? value.length;
    const end = ta?.selectionEnd ?? value.length;
    onChange(`${value.slice(0, start)}$${trimmed}$${value.slice(end)}`);
    setLatex("");
    setOpen(false);
  };

  return (
    <div className="space-y-2">
      <textarea
        ref={taRef}
        rows={rows}
        className={fieldClass}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="text-xs font-semibold text-(--accent-deep) hover:underline"
      >
        {open ? "Close equation editor" : "∑ Insert equation"}
      </button>
      {open ? (
        <div className="space-y-2 border border-(--line-2) bg-(--surface-2) p-3">
          <MathField key={value.length} onChange={setLatex} />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={insert}
              className="inline-flex h-8 items-center bg-(--accent) px-3 text-xs font-semibold text-white hover:bg-(--accent-bright)"
            >
              Insert into text
            </button>
            <span className="font-mono text-xs text-(--muted)">
              {latex ? `$${latex}$` : "build an expression, then insert…"}
            </span>
          </div>
        </div>
      ) : null}
      {value.trim() ? (
        <div className="border-l-2 border-(--line) pl-3">
          <p className="mb-1 text-[10px] uppercase tracking-[0.14em] text-(--muted)">Preview</p>
          <MarkdownMath text={value} />
        </div>
      ) : null}
    </div>
  );
}
