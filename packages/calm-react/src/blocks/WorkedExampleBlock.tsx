import { WorkedExampleBlock as WorkedExampleBlockType } from "./lesson-schema";
import { stripSourceCitations } from "../text/strip-source-citations";

import { RichText } from "../text/RichText";
import { humanNumber } from "../lib/humanNumber";
import { BlockTitle, ExampleStep, ExampleSteps, FinalAnswer, ProblemText, WorkedExampleCard } from "./BlockParts";

export function WorkedExampleBlock({ block }: { block: WorkedExampleBlockType }) {
  return (
    <WorkedExampleCard>
      <BlockTitle tone="primary">Worked Example</BlockTitle>
      <ProblemText>
        <RichText text={block.problem} prepare={stripSourceCitations} />
      </ProblemText>

      <ExampleSteps>
        {block.steps.map((step, idx) => (
          <ExampleStep key={idx} number={humanNumber(idx)}>
            <RichText text={step.content} prepare={stripSourceCitations} />
          </ExampleStep>
        ))}
      </ExampleSteps>

      <FinalAnswer>
        <RichText text={block.final_answer} prepare={stripSourceCitations} />
      </FinalAnswer>
    </WorkedExampleCard>
  );
}
