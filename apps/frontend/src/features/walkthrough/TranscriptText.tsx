import { RichText } from "@calm/react";

const TEXT_CLASS = {
  muted: "prose max-w-none text-sm text-muted-foreground",
  normal: "prose max-w-none text-sm text-foreground",
} as const;

/** A published transcript's markdown: hard-wrapped, so its newlines are not line breaks. */
export function TranscriptText({ text, muted = false }: { muted?: boolean; text: string; }) {
  const className = muted ? TEXT_CLASS.muted : TEXT_CLASS.normal;
  return (
    <div className={className}>
      <RichText tables breaks={false} text={text} />
    </div>
  );
}
