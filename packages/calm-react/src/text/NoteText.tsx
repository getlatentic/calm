import { RichText } from "./RichText";

/** A run of note text: markdown with $LaTeX$ maths, and the teacher's drawings drawn. */
export function NoteText({ text }: { text: string }) {
  return (
    <div className="prose prose-slate max-w-none text-sm text-foreground">
      <RichText tables text={text} />
    </div>
  );
}
