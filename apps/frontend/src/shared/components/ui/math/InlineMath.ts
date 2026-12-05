import { mergeAttributes, Node, ReactNodeViewRenderer } from "@tiptap/react";

import { InlineMathView } from "./InlineMathView";

type InlineMathToken = { attrs: [string, string][]; content: string; markup: string };

type InlineState = {
  pos: number;
  posMax: number;
  push: (type: string, tag: string, nesting: number) => InlineMathToken;
  src: string;
};

type MarkdownIt = {
  inline: { ruler: { before: (a: string, b: string, fn: unknown) => void } };
  renderer: { rules: Record<string, (tokens: { content: string }[], idx: number) => string> };
};

/** Where the `$...$` span at the parser's position ends, or -1 when there is none. */
function mathSpanEnd(state: InlineState): number {
  if (state.src[state.pos] !== "$") {
    return -1;
  }
  const start = state.pos + 1;
  const close = state.src.indexOf("$", start);
  if (close === -1 || close >= state.posMax || close === start) {
    return -1;
  }
  return close;
}

/** A markdown-it inline rule: recognises `$latex$` and turns it into an inlineMath token. */
function inlineMathRule(state: InlineState, silent: boolean): boolean {
  const end = mathSpanEnd(state);
  if (end === -1) {
    return false;
  }
  if (!silent) {
    const latex = state.src.slice(state.pos + 1, end);
    const token = state.push("inlineMath", "span", 0);
    Object.assign(token, { content: latex, attrs: [["latex", latex]], markup: "$" });
  }
  // Markdown-it advances through the source by mutating the state it hands each rule.
  Object.assign(state, { pos: end + 1 });
  return true;
}

function renderInlineMath(tokens: { content: string }[], idx: number): string {
  const latex = tokens[idx].content.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  return `<span data-inline-math data-latex="${latex}"></span>`;
}

/**
 * Teaches markdown-it to read inline `$...$` and render it as the node's HTML. tiptap-markdown
 * parses by rendering Markdown to HTML, so without the renderer the maths is dropped on load.
 */
function setupInlineMath(markdownit: MarkdownIt): void {
  markdownit.inline.ruler.before("escape", "inlineMath", inlineMathRule);
  Object.assign(markdownit.renderer.rules, { inlineMath: renderInlineMath });
}

/**
 * An inline atomic math node. Stores LaTeX in `latex`, renders/edits in place as an
 * embedded MathLive field (see InlineMathView), and serialises to `$latex$` so the
 * content stays in the Markdown + LaTeX format the generation pipeline and pack
 * renderer expect.
 */
export const InlineMath = Node.create({
  name: "inlineMath",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-latex") ?? "",
        renderHTML: (attributes) => ({ "data-latex": typeof attributes.latex === "string" ? attributes.latex : "" }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-inline-math]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-inline-math": "" })];
  },

  addNodeView() {
    // The embedded MathLive field owns its own editing; ProseMirror must not also
    // process events that originate inside it.
    return ReactNodeViewRenderer(InlineMathView, { stopEvent: () => true });
  },

  addStorage() {
    return {
      markdown: {
        serialize(state: { write: (text: string) => void }, node: { attrs: { latex: string } }) {
          state.write(`$${node.attrs.latex}$`);
        },
        parse: {
          setup: setupInlineMath,
        },
      },
    };
  },
});
