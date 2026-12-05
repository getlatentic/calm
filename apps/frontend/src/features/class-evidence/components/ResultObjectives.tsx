import type { LearnerObjectiveResult } from "@/features/learners/types";

import { STANDING_LABEL } from "@/features/learners/lib/bands";
import { scoreText } from "@/features/learners/lib/learnerResults";

import { Row, RowDetail, RowLabel, RowList, RowStatus, RowText } from "./EvidenceParts";

export function ResultObjectives({ objectives }: { objectives: LearnerObjectiveResult[] }) {
  return (
    <RowList>
      {objectives.map((objective) => (
        <Row key={objective.objective_text}>
          <RowText>
            <RowLabel>{objective.objective_text}</RowLabel>
            <RowDetail>{scoreText(objective.correct, objective.out_of)}</RowDetail>
          </RowText>
          <RowStatus>{STANDING_LABEL[objective.band]}</RowStatus>
        </Row>
      ))}
    </RowList>
  );
}
