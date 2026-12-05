import { useQuery } from "@tanstack/react-query";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { classLearnersQuery } from "../lib/classLearnersQuery";
import { classFacts, learnerDisplayName, learnerLine } from "../lib/learnerPage";
import { learnerRecordQuery } from "../lib/learnerRecordQuery";

/** The open learner: their record and what the class list says of them, with the name, line and counts the page shows. */
export function useOpenLearner(learnerId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const inClass = useQuery(classLearnersQuery(currentWorkspace?.id ?? "")).data?.learners.find(
    (learner) => learner.student_id === learnerId,
  );
  const record = useQuery(learnerRecordQuery(learnerId));
  return {
    learner: record.data,
    isError: record.isError,
    name: learnerDisplayName(record.data, inClass),
    line: learnerLine(record.data, currentWorkspace?.subject_name),
    ...classFacts(inClass),
  };
}
