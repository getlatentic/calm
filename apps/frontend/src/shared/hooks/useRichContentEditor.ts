import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "tiptap-markdown";

import { InlineMath } from "@/shared/components/ui/math/InlineMath";

const EMPTY_MIN_HEIGHT_PX = 80;
const LINE_HEIGHT_PX = 24;
const EDITOR_PADDING_PX = 16;

/** The Markdown + `$latex$` editor; it reports the content as Markdown on every change and is null until it is ready. */
export function useRichContentEditor({
  value,
  onChange,
  placeholder,
  rows,
}: {
  onChange: (markdown: string) => void;
  placeholder?: string;
  /** Approximate visible lines, mapped to a min-height. */
  rows?: number;
  value: string;
}) {
  const minHeight = rows ? rows * LINE_HEIGHT_PX + EDITOR_PADDING_PX : EMPTY_MIN_HEIGHT_PX;
  return useEditor({
    extensions: [
      StarterKit,
      Markdown.configure({ html: false, transformPastedText: true, breaks: true }),
      InlineMath,
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none focus:outline-none text-foreground px-3 py-2",
        style: `min-height:${minHeight}px`,
        ...(placeholder ? { "data-placeholder": placeholder } : {}),
      },
    },
    onUpdate: ({ editor: ed }) => {
      const storage = ed.storage as { markdown?: { getMarkdown: () => string } };
      onChange(storage.markdown?.getMarkdown() ?? "");
    },
  });
}
