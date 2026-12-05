import { humanNumber } from "../lib/humanNumber";
import { RichText } from "../text/RichText";
import { stripSourceCitations } from "../text/strip-source-citations";
import { BlockTitle, ExampleStep, ExampleSteps, FinalAnswer, ProblemText, WorkedExampleCard } from "./BlockParts";
import { WorkedExampleBlock as WorkedExampleBlockType } from "./lesson-schema";

export function WorkedExampleBlock({ block }: { block: WorkedExampleBlockType }) {
  return (
    <WorkedExampleCard>
      <BlockTitle tone="primary">Worked Example</BlockTitle>
      <ProblemText>
        <RichText prepare={stripSourceCitations} text={block.problem} />
      </ProblemText>

      <ExampleSteps>
        {block.steps.map((step, idx) => (
          <ExampleStep key={idx} number={humanNumber(idx)}>
            <RichText prepare={stripSourceCitations} text={step.content} />
          </ExampleStep>
        ))}
      </ExampleSteps>

      <FinalAnswer>
        <RichText prepare={stripSourceCitations} text={block.final_answer} />
      </FinalAnswer>
    </WorkedExampleCard>
  );
}
