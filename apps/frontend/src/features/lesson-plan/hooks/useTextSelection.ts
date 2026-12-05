import { useCallback, useEffect, useState } from "react";

import type { ChatHighlight } from "@/features/content-chat/chatApi";

/** Container id the plan content is rendered under; selections outside it are ignored. */
const PLAN_CONTENT_ID = "lesson-plan-content";

/** The element a node is, or the one holding it. */
const elementOf = (node: Node | null): Element | null =>
  node instanceof Element ? node : (node?.parentElement ?? null);

/** The node's element and every one above it, up to the plan content. */
function ancestorsUnderPlan(node: Node | null): Element[] {
  const chain: Element[] = [];
  let element = elementOf(node);
  while (element && element.id !== PLAN_CONTENT_ID) {
    chain.push(element);
    element = element.parentElement;
  }
  return chain;
}

/** Walk up from a selected node to collect the nearest step/block/objective anchors. */
function resolveAnchor(node: Node | null): Partial<ChatHighlight> {
  const chain = ancestorsUnderPlan(node);
  const nearest = (key: keyof ChatHighlight, attribute: string) => {
    const value = chain.map((element) => element.getAttribute(attribute)).find(Boolean);
    return value ? { [key]: value } : {};
  };
  return {
    ...nearest("block_id", "data-block-id"),
    ...nearest("step_id", "data-step-id"),
    ...nearest("lesson_objective_id", "data-objective-id"),
  };
}

/** The text selected inside the plan content with the ids it falls under, and where it is on screen; null for any other selection. */
function readPlanSelection(): null | { rect: DOMRect; selection: ChatHighlight } {
  const current = window.getSelection();
  const node = current?.anchorNode;
  const container = document.getElementById(PLAN_CONTENT_ID);
  if (!current || !node || !container?.contains(node)) {
    return null;
  }
  const text = current.toString().trim();
  if (!text) {
    return null;
  }
  return {
    selection: { selected_text: text, ...resolveAnchor(node) },
    rect: current.getRangeAt(0).getBoundingClientRect(),
  };
}

/**
 * Capture the teacher's current text selection inside the plan content and the
 * stable ids it falls under, so it can be sent as revision context.
 */
export function useTextSelection() {
  const [selection, setSelection] = useState<ChatHighlight | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const handler = () => {
      const found = readPlanSelection();
      if (!found) {
        return;
      }
      setSelection(found.selection);
      setRect(found.rect);
    };
    document.addEventListener("mouseup", handler);
    return () => document.removeEventListener("mouseup", handler);
  }, []);

  const clear = useCallback(() => {
    setSelection(null);
    setRect(null);
  }, []);
  /** Hides the bubble but keeps the selection, which is now the message's Pointing at. */
  const hideBubble = useCallback(() => setRect(null), []);
  return { selection, rect, clear, hideBubble };
}
