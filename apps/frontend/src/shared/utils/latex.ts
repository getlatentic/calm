/**
 * Normalise LaTeX math delimiters to the `$`/`$$` form `remark-math` understands.
 *
 * The generation model emits inline math as `\(…\)` and block math as `\[…\]`
 * (the LaTeX-native delimiters), but `remark-math` + `rehype-katex` only
 * recognise `$…$` / `$$…$$`. Without this rewrite the delimiters render as
 * literal text (`\(\frac{2}{5}\)`) instead of typeset math.
 *
 * @param content - Markdown/LaTeX content that may use `\(…\)` / `\[…\]`.
 * @returns The content with math delimiters rewritten to `$…$` / `$$…$$`.
 */
export function normalizeMathDelimiters(content: string): string {
  return content
    .replace(/\\\[([\s\S]*?)\\\]/g, (_full, inner: string) => `$$${inner}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_full, inner: string) => `$${inner}$`);
}

/**
 * Repair malformed LaTeX `array` rows before MathJax sees them.
 *
 * LLM-generated tables sometimes separate rows with a bare `\hline` and omit the
 * `\\` row terminator that LaTeX requires before it — e.g.
 *   `… {Powers of ten}  \hline \text{Ten} …`
 * which MathJax rejects with "Misplaced \hline", collapsing the whole table.
 *
 * This deterministically inserts the missing `\\` before every `\hline` that
 * follows row content, while leaving alone (a) the leading top-border `\hline`
 * straight after the column spec and (b) rows already terminated with `\\`.
 * Valid arrays pass through unchanged.
 *
 * @param content - Markdown/LaTeX content that may contain `array` environments.
 * @returns The content with missing `\\` row terminators inserted before `\hline`.
 */
export function repairArrayRowSeparators(content: string): string {
  return content.replace(
    /(\\begin\{array\}\{[^}]*\})([\s\S]*?)(\\end\{array\})/g,
    (_full, open: string, body: string, close: string) => {
      const segments = body.split(/\s*\\hline\s*/);
      let out = segments[0] ?? "";
      for (let i = 1; i < segments.length; i += 1) {
        const previous = (segments[i - 1] ?? "").trim();
        const needsRowTerminator = previous !== "" && !previous.endsWith("\\\\");
        out += (needsRowTerminator ? " \\\\ \\hline " : " \\hline ") + (segments[i] ?? "");
      }
      return open + out + close;
    },
  );
}
