import type { Options } from "react-markdown";

import rehypeKatex from "rehype-katex";

import { asKatex } from "./katexDialect";

type HastNode = {
  children?: HastNode[];
  properties?: { className?: unknown };
  tagName?: string;
  type: string;
  value?: string;
};

/**
 * Indentation is layout here, never code: the textbook's working comes indented from
 * its HTML, and four spaces made it a monospaced block. Fenced code still reads as code.
 */
export function remarkNoIndentedCode(this: { data(): object }) {
  const data = this.data() as { micromarkExtensions?: object[] };
  data.micromarkExtensions = [...(data.micromarkExtensions ?? []), { disable: { null: ["codeIndented"] } }];
}

function isMathCode(node: HastNode): boolean {
  const classes = node.properties?.className;
  return node.tagName === "code" && Array.isArray(classes) && classes.includes("language-math");
}

function textOf(node: HastNode): string {
  return node.value ?? (node.children ?? []).map(textOf).join("");
}

function rewriteMath(node: HastNode): HastNode {
  if (isMathCode(node)) {
    return { ...node, children: [{ type: "text", value: asKatex(textOf(node)) }] };
  }
  if (node.children === undefined) {
    return node;
  }
  return { ...node, children: node.children.map(rewriteMath) };
}

/** Each piece of maths, rewritten for KaTeX before KaTeX reads it. */
function rehypeKatexDialect() {
  return (tree: HastNode) => rewriteMath(tree);
}

/**
 * Maths that still cannot be set shows its source in the text's own colour: red read
 * as the reader's mistake. KaTeX keeps its `katex-error` class and message for review.
 */
export const mathRehypePlugins: NonNullable<Options["rehypePlugins"]> = [
  rehypeKatexDialect,
  [rehypeKatex, { strict: "ignore", errorColor: "inherit" }],
];
