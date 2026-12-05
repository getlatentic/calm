import type { UseFormReturn } from "react-hook-form";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";
import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

import {
  type SurveyScaleOption,
  SurveyScaleSelect,
} from "@/features/student/components/SurveyScaleSelect";
import { objectiveTitle } from "@/features/student/lib/exitAssessmentRows";

import { Panel, SurveyHeading, SurveyStack } from "./ExitAssessmentParts";

/** 1-5 answer options per the learner-model survey spec. */
const CONFIDENCE_OPTIONS: readonly SurveyScaleOption[] = [
  { value: 1, label: "1 · Not sure at all" },
  { value: 2, label: "2 · A little sure" },
  { value: 3, label: "3 · Somewhat sure" },
  { value: 4, label: "4 · Mostly sure" },
  { value: 5, label: "5 · Very sure" },
];
const DIFFICULTY_OPTIONS: readonly SurveyScaleOption[] = [
  { value: 1, label: "1 · Very easy" },
  { value: 2, label: "2 · Easy" },
  { value: 3, label: "3 · Okay" },
  { value: 4, label: "4 · Difficult" },
  { value: 5, label: "5 · Very difficult" },
];

/**
 * One objective's SURVEY card — shown after the test questions, per objective
 * ("About Objective N: ..."), per the learner-model spec: Confidence(s,o) and
 * Difficulty(s,o) on 1-5 scales. The test questions themselves render as a flat
 * list with the objective hidden (see ExitAssessmentQuestionList).
 */
export function ExitAssessmentObjectiveCard({
  objective,
  objectiveNumber,
  surveyIndex,
  form,
}: {
  form: UseFormReturn<AssessmentFormValues>;
  objective: ExitAssessmentObjective;
  objectiveNumber: number;
  surveyIndex: number;
}) {
  const title = objectiveTitle(objective);
  return (
    <Panel as="article">
      <SurveyHeading>
        About Objective {objectiveNumber}:{" "}
        {title}
      </SurveyHeading>
      <SurveyStack>
        <SurveyScaleSelect
          form={form}
          name={`survey.${surveyIndex}.confidence`}
          options={CONFIDENCE_OPTIONS}
          question="How sure are you that you can do this by yourself?"
        />
        <SurveyScaleSelect
          form={form}
          name={`survey.${surveyIndex}.perceived_difficulty`}
          options={DIFFICULTY_OPTIONS}
          question="How difficult was this for you?"
        />
      </SurveyStack>
    </Panel>
  );
}
