import { type Editor, EditorContent } from "@tiptap/react";

import { Skeleton } from "@/shared/components/ui/skeleton";
import { useRichContentEditor } from "@/shared/hooks/useRichContentEditor";
import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { Separator } from "./separator";
import { Toggle } from "./toggle";

type Mark = { className?: string; label: string; name: string; toggle: (editor: Editor) => void };

const MARKS: Mark[] = [
  { label: "B", name: "bold", toggle: (editor) => editor.chain().focus().toggleBold().run() },
  { label: "I", name: "italic", className: "italic", toggle: (editor) => editor.chain().focus().toggleItalic().run() },
  { label: "• List", name: "bulletList", toggle: (editor) => editor.chain().focus().toggleBulletList().run() },
  { label: "1. List", name: "orderedList", toggle: (editor) => editor.chain().focus().toggleOrderedList().run() },
];

// The toolbar acts on mouse down, before the editor would lose its selection to the press.
function Toolbar({ editor }: { editor: Editor }) {
  const cmd = (run: () => void) => (event: React.MouseEvent) => {
    event.preventDefault();
    run();
  };
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-(--surface-2) px-1 py-1">
      {MARKS.map((mark) => (
        <Toggle
          key={mark.name}
          className={cn("text-xs font-semibold text-muted-foreground aria-pressed:bg-accent aria-pressed:text-primary", mark.className)}
          pressed={editor.isActive(mark.name)}
          size="sm"
          onMouseDown={cmd(() => mark.toggle(editor))}
        >
          {mark.label}
        </Toggle>
      ))}
      <Separator className="mx-1 h-4" orientation="vertical" />
      <Button
        className="text-primary"
        size="sm"
        variant="ghost"
        onMouseDown={cmd(() =>
          editor.chain().focus().insertContent({ type: "inlineMath", attrs: { latex: "" } }).run()
        )}
      >
        ∑ Insert equation
      </Button>
    </div>
  );
}

/**
 * A rich-text WYSIWYG editor for prose + mathematics. Formatting and an "Insert
 * equation" control live in a toolbar; maths is an inline MathLive field edited in
 * place with its symbol toolbar (see InlineMathView) — what you edit is the
 * formatted content, not raw LaTeX. Reads/writes Markdown + `$latex$`, the format
 * the generation pipeline and pack renderer use.
 */
export function RichContentEditor({
  value,
  onChange,
  placeholder,
  rows,
}: {
  onChange: (markdown: string) => void;
  placeholder?: string;
  /** Approximate visible lines, mapped to a min-height (kept for call-site parity). */
  rows?: number;
  value: string;
}) {
  const editor = useRichContentEditor({ value, onChange, placeholder, rows });

  if (!editor) {
    return <Skeleton aria-label="Loading editor" className="h-10 w-full" role="status" />;
  }

  return (
    <div className="border border-input bg-card focus-within:border-primary">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
