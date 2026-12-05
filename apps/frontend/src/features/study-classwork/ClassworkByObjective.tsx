import { ClassworkAnswers } from "./ClassworkAnswers";
import { MutedNote, ObjectiveSection, ObjectiveStack } from "./ClassworkParts";
import { objectivesWithQuestions, scriptNote } from "./classworkView";
import { LearnerClasswork } from "./types";

/** A learner's class work, objective by objective, with the teacher's total. */
export function ClassworkByObjective({
  classwork,
  objectives,
}: {
  classwork: LearnerClasswork;
  objectives: { id: string; text: string }[];
}) {
  const covered = objectivesWithQuestions(classwork, objectives);
  const note = scriptNote(classwork);
  return (
    <ObjectiveStack>
      <MutedNote>{note}</MutedNote>
      {covered.map((objective) => (
        <ObjectiveSection key={objective.id} title={objective.text}>
          <ClassworkAnswers classwork={classwork} objectiveId={objective.id} />
        </ObjectiveSection>
      ))}
    </ObjectiveStack>
  );
}
