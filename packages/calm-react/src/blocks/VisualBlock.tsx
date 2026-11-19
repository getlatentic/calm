import { VisualBlock as VisualBlockType } from "./lesson-schema";
import { stripSourceCitations } from "../text/strip-source-citations";

import { RichText } from "../text/RichText";
import { TextbookImage } from "../figures/TextbookImage";
import { TikzFigure } from "../figures/TikzFigure";

export function VisualBlock({ block }: { block: VisualBlockType }) {
  return (
    <div className="my-6 flex flex-col items-center justify-center rounded-lg border border-[color:var(--line)] bg-[color:var(--surface-sunken)] p-6">
      {block.variant === "image" && block.url ? (
        <TextbookImage
          src={block.url}
          alt={block.caption || "Lesson visual"}
          className="max-h-64 rounded"
        />
      ) : block.variant === "diagram_tikz" && block.source_tikz ? (
        <TikzFigure source={block.source_tikz} caption={block.caption} />
      ) : block.variant === "image" ? (
        <div className="flex h-32 w-full items-center justify-center rounded bg-(--sunken) text-(--faint)">
          No image available
        </div>
      ) : null}
      {/* TODO: Implement Clock/NumberLine diagrams */}
      <div className="mt-2 text-sm text-[color:var(--muted)] italic prose prose-sm max-w-none">
        <RichText text={block.caption || ""} prepare={stripSourceCitations} />
      </div>
    </div>
  );
}
