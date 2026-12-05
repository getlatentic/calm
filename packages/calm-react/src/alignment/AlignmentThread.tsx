import { ApprovedMark, ObjectiveChip, StackedLink, StageCard, StageItem, StageKind, StageList } from "./AlignmentParts";

/**
 * One curriculum objective, carried through everything CALM makes from it. The objective and
 * the lesson are real: JSS1 Mathematics, Fractions, Mixed fractions.
 */
const OBJECTIVE = "Convert improper fractions to mixed fractions and vice versa";

type Stage = {
  approved: boolean;
  item: string;
  kind: string;
};

const STAGES: Stage[] = [
  { kind: "Curriculum", item: "JSS1 Mathematics · Fractions", approved: false },
  { kind: "Lesson plan", item: "Mixed fractions, week 4", approved: true },
  { kind: "Class materials", item: "Lesson note · Class test", approved: true },
  { kind: "Learner's note", item: "A revision note for one learner", approved: true },
];

const CARDS = STAGES.map((stage, index) => ({ ...stage, position: index, stacked: index < STAGES.length - 1 }));

export function AlignmentThread() {
  return (
    <figure aria-label={`One objective in every material: ${OBJECTIVE}`}>
      <StageList>
        {CARDS.map((card) => (
          <StageCard key={card.kind}>
            {card.stacked && <StackedLink />}
            <StageKind>{card.kind}</StageKind>
            <StageItem>{card.item}</StageItem>
            <ObjectiveChip position={card.position}>{OBJECTIVE}</ObjectiveChip>
            {card.approved && <ApprovedMark />}
          </StageCard>
        ))}
      </StageList>
    </figure>
  );
}
