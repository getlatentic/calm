import { useMemo, useState } from "react";

import type { OnBehalfRequest } from "../api/onBehalf";
import type { WorkedQuestion } from "../lib/markedWork";

import { useClassRoster, useEnterOnBehalfResponses, useExperimentClass, useOnBehalfContext } from "./useOnBehalf";

/** Which student is open, who is already recorded, and the request that records the open student. */
export function useOnBehalfEntry(experimentId: string, planVersionId: string) {
  const context = useOnBehalfContext(planVersionId);
  const experimentClass = useExperimentClass(experimentId);
  const roster = useClassRoster(experimentClass.data?.class_id);
  const enter = useEnterOnBehalfResponses();

  const [submittedLocal, setSubmittedLocal] = useState<Set<string>>(new Set());
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [savedFor, setSavedFor] = useState<null | string>(null);
  const [questions, setQuestions] = useState<WorkedQuestion[]>([]);

  const submitted = useMemo(
    () => new Set([...(context.data?.submitted_student_ids ?? []), ...submittedLocal]),
    [context.data, submittedLocal],
  );
  const learners = roster.data?.items ?? [];
  const available = learners.filter((learner) => !submitted.has(learner.student_id));
  const selected = learners.find((learner) => learner.student_id === selectedStudentId);

  const submit = (payload: Omit<OnBehalfRequest, "student_id">) => {
    if (!selectedStudentId) {
      return;
    }
    const studentName = selected?.full_name ?? selectedStudentId;
    enter.mutate(
      { planVersionId, request: { ...payload, student_id: selectedStudentId } },
      {
        onSuccess: () => {
          setSubmittedLocal((current) => new Set(current).add(selectedStudentId));
          setSavedFor(studentName);
          setSelectedStudentId("");
        },
      },
    );
  };

  return {
    context,
    enter,
    loading: context.isLoading || experimentClass.isLoading || roster.isLoading,
    learners,
    available,
    selected,
    selectedStudentId,
    setSelectedStudentId,
    savedFor,
    questions,
    setQuestions,
    submit,
  };
}
