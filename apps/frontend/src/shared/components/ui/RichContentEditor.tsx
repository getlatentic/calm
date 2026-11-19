import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "tiptap-markdown";

import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { InlineMath } from "./math/InlineMath";
import { Separator } from "./separator";
import { Toggle } from "./toggle";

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
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  /** Approximate visible lines, mapped to a min-height (kept for call-site parity). */
  rows?: number;
}) {
  const minHeight = rows ? rows * 24 + 16 : 80;
  const editor = useEditor({
    extensions: [
      StarterKit,
      Markdown.configure({ html: false, transformPastedText: true, breaks: true }),
      InlineMath,
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none focus:outline-none text-(--ink) px-3 py-2",
        style: `min-height:${minHeight}px`,
        ...(placeholder ? { "data-placeholder": placeholder } : {}),
      },
    },
    onUpdate: ({ editor: ed }) => {
      const storage = ed.storage as { markdown?: { getMarkdown: () => string } };
      onChange(storage.markdown?.getMarkdown() ?? "");
    },
  });

  if (!editor) {
    return <div className="border border-(--line-2) px-3 py-2 text-xs text-(--muted)">Loading editor…</div>;
  }

  return (
    <div className="border border-(--line-2) bg-(--surface) focus-within:border-(--accent)">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}

type Mark = { label: string; name: string; className?: string; toggle: (editor: Editor) => void };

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
    <div className="flex flex-wrap items-center gap-0.5 border-b border-(--line) bg-(--surface-2) px-1 py-1">
      {MARKS.map((mark) => (
        <Toggle
          key={mark.name}
          size="sm"
          pressed={editor.isActive(mark.name)}
          className={cn("text-xs font-semibold text-ink-2 aria-pressed:bg-accent-soft aria-pressed:text-accent-deep", mark.className)}
          onMouseDown={cmd(() => mark.toggle(editor))}
        >
          {mark.label}
        </Toggle>
      ))}
      <Separator orientation="vertical" className="mx-1 h-4" />
      <Button
        variant="ghost"
        size="sm"
        className="text-accent-deep"
        onMouseDown={cmd(() =>
          editor.chain().focus().insertContent({ type: "inlineMath", attrs: { latex: "" } }).run()
        )}
      >
        ∑ Insert equation
      </Button>
    </div>
  );
}
