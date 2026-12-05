import { RichText } from "../text/RichText";
import { stripSourceCitations } from "../text/strip-source-citations";
import { AnswerBox, BlockTitle, CheckAnswerButton, Hints, PracticeCard, QuestionText } from "./BlockParts";
import { PracticeBlock as PracticeBlockType } from "./lesson-schema";
import { usePracticeAnswer } from "./usePracticeAnswer";

function PracticeAnswer({ answer, shown, onReveal }: { answer: string; onReveal: () => void; shown: boolean; }) {
  if (!shown) return <CheckAnswerButton onCheck={onReveal} />;
  return (
    <AnswerBox>
      <RichText prepare={stripSourceCitations} text={answer} />
    </AnswerBox>
  );
}

export function PracticeBlock({ block }: { block: PracticeBlockType }) {
  const { showAnswer, reveal, boxRef } = usePracticeAnswer(block.answer);
  const hints = block.hints ?? [];
  const hasHints = hints.length > 0;

  return (
    <PracticeCard boxRef={boxRef}>
      <BlockTitle tone="foreground">Your Turn</BlockTitle>
      <QuestionText>
        <RichText prepare={stripSourceCitations} text={block.question} />
      </QuestionText>

      <PracticeAnswer answer={block.answer} shown={showAnswer} onReveal={reveal} />

      {hasHints && (
        <Hints hints={hints}>{(hint) => <RichText prepare={stripSourceCitations} text={hint} />}</Hints>
      )}
    </PracticeCard>
  );
}
