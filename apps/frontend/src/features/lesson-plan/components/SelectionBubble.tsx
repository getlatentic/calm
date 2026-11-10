import { useEffect } from "react";

type Props = {
  /** Where the selected text is on screen. */
  rect: DOMRect;
  onAsk: () => void;
  /** Present when the plan can be edited by hand. */
  onEdit?: () => void;
  onDismiss: () => void;
};

/** What can be done with the words the teacher selected in the plan: ask the agent, or edit. */
export function SelectionBubble({ rect, onAsk, onEdit, onDismiss }: Props) {
  useEffect(() => {
    const away = (event: Event) => {
      if (!(event.target as Element | null)?.closest("[data-selection-bubble]"))
        onDismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [onDismiss]);

  return (
    <div
      data-selection-bubble
      role="toolbar"
      aria-label="What to do with the selected text"
      style={{ position: "fixed", left: rect.left, top: rect.bottom + 8 }}
      className="z-30 flex items-center gap-4 bg-(--ink) px-3 py-2 text-xs text-(--surface)"
    >
      <button type="button" className="font-semibold" onClick={onAsk}>
        Ask the agent about this
      </button>
      {onEdit ? (
        <button type="button" onClick={onEdit}>
          Edit this by hand
        </button>
      ) : null}
    </div>
  );
}
