import { ExplanationBlock } from "./ExplanationBlock";
import { ContentBlock } from "./lesson-schema";
import { PracticeBlock } from "./PracticeBlock";
import { VisualBlock } from "./VisualBlock";
import { WorkedExampleBlock } from "./WorkedExampleBlock";

export function ContentBlockRenderer({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case "explanation":
      return <ExplanationBlock block={block} />;
    case "practice":
      return <PracticeBlock block={block} />;
    case "visual":
      return <VisualBlock block={block} />;
    case "worked_example":
      return <WorkedExampleBlock block={block} />;
    default:
      // Content from a newer server can carry a block type this version cannot draw; it is skipped.
      return null;
  }
}
