import { PracticeBlock as PracticeBlockType } from "./lesson-schema";
import { stripSourceCitations } from "../text/strip-source-citations";

import { RichText } from "../text/RichText";
import { AnswerBox, BlockTitle, CheckAnswerButton, Hints, PracticeCard, QuestionText } from "./BlockParts";
import { usePracticeAnswer } from "./usePracticeAnswer";

function PracticeAnswer({ answer, shown, onReveal }: { answer: string; shown: boolean; onReveal: () => void }) {
  if (!shown) return <CheckAnswerButton onCheck={onReveal} />;
  return (
    <AnswerBox>
      <RichText text={answer} prepare={stripSourceCitations} />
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
        <RichText text={block.question} prepare={stripSourceCitations} />
      </QuestionText>

      <PracticeAnswer answer={block.answer} shown={showAnswer} onReveal={reveal} />

      {hasHints && (
        <Hints hints={hints}>{(hint) => <RichText text={hint} prepare={stripSourceCitations} />}</Hints>
      )}
    </PracticeCard>
  );
}
