import type { ComponentProps } from "react";

import { type NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import { XIcon } from "lucide-react";

import { Button } from "../button";
import { MathField } from "../MathField";

const SELECTION_CLASS = {
  selected: "group relative inline-flex items-center rounded-sm align-middle ring-1 ring-primary",
  unselected: "group relative inline-flex items-center rounded-sm align-middle ",
} as const;

/**
 * The in-editor view of an inline math node: a MathLive field embedded directly in
 * the line of text. It renders the formatted maths in place and is edited where it
 * sits — click it and use MathLive's symbol toolbar — so there is no popover and no
 * separate preview. A freshly inserted (empty) node is focused for immediate entry;
 * the small × (shown on hover) removes it.
 */
export function InlineMathView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const latex = typeof node.attrs.latex === "string" ? node.attrs.latex : "";
  const isEmpty = latex.trim() === "";
  const wrapperClass = selected ? SELECTION_CLASS.selected : SELECTION_CLASS.unselected;

  const remove = {
    variant: "ghost",
    size: "icon-sm",
    "aria-label": "Remove equation",
    onMouseDown: (event) => event.preventDefault(),
    onClick: () => deleteNode(),
    className: "ml-0.5 hidden size-5 text-muted-foreground hover:text-destructive group-hover:inline-flex",
  } satisfies ComponentProps<typeof Button>;

  return (
    <NodeViewWrapper
      as="span"
      className={wrapperClass}
      contentEditable={false}
    >
      <MathField
        inline
        focusOnMount={isEmpty}
        initialLatex={latex}
        onChange={(value) => updateAttributes({ latex: value })}
      />
      <Button {...remove}>
        <XIcon />
      </Button>
    </NodeViewWrapper>
  );
}
