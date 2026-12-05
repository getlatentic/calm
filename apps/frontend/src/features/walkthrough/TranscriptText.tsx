import { RichText } from "@calm/react";

const TEXT_CLASS = {
  muted: "prose max-w-none text-sm text-muted-foreground",
  normal: "prose max-w-none text-sm text-foreground",
} as const;

/** A published transcript's markdown: hard-wrapped, so its newlines are not line breaks. */
export function TranscriptText({ text, muted = false }: { text: string; muted?: boolean }) {
  const className = muted ? TEXT_CLASS.muted : TEXT_CLASS.normal;
  return (
    <div className={className}>
      <RichText text={text} tables breaks={false} />
    </div>
  );
}
