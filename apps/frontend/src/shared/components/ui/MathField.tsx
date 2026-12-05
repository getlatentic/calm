import { createElement } from "react";

import { Skeleton } from "@/shared/components/ui/skeleton";
import { useMathField } from "@/shared/hooks/useMathField";

const INLINE_STYLE = {
  display: "inline-block",
  verticalAlign: "middle",
  border: "none",
  background: "transparent",
  padding: "0 2px",
  fontSize: "1.05em",
};

const BLOCK_STYLE = {
  display: "block",
  width: "100%",
  border: "1px solid var(--input)",
  padding: "8px 12px",
  fontSize: "1.1rem",
  background: "var(--card)",
};

function MathFieldPlaceholder({ inline }: { inline: boolean }) {
  return inline ? (
    <span className="px-1 text-xs text-muted-foreground">…</span>
  ) : (
    <Skeleton aria-label="Loading math editor" className="h-10 w-full" role="status" />
  );
}

/**
 * A MathLive WYSIWYG math editor that emits LaTeX via `onChange`.
 *
 * The `inline` variant embeds the field in a line of text (no chrome) so an inline
 * math node can be edited where it sits; `focusOnMount` opens a freshly inserted node
 * straight into entry.
 */
export function MathField({
  initialLatex = "",
  onChange,
  inline = false,
  focusOnMount = false,
}: {
  focusOnMount?: boolean;
  initialLatex?: string;
  inline?: boolean;
  onChange: (latex: string) => void;
}) {
  const { ref, ready } = useMathField({ initialLatex, onChange, focusOnMount });

  if (!ready) {
    return <MathFieldPlaceholder inline={inline} />;
  }
  return createElement("math-field", {
    ref,
    className: inline ? "lp-inline-math" : undefined,
    style: inline ? INLINE_STYLE : BLOCK_STYLE,
  });
}
