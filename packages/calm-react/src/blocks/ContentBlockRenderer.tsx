import { ContentBlock } from "./lesson-schema";
import { ExplanationBlock } from "./ExplanationBlock";
import { VisualBlock } from "./VisualBlock";
import { WorkedExampleBlock } from "./WorkedExampleBlock";
import { PracticeBlock } from "./PracticeBlock";

export function ContentBlockRenderer({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case "explanation":
      return <ExplanationBlock block={block} />;
    case "visual":
      return <VisualBlock block={block} />;
    case "worked_example":
      return <WorkedExampleBlock block={block} />;
    case "practice":
      return <PracticeBlock block={block} />;
    default:
      // Content from a newer server can carry a block type this version cannot draw; it is skipped.
      return null;
  }
}
